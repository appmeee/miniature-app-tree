#include <napi.h>
#include "swift_bridge.h"

class IMessageNative : public Napi::ObjectWrap<IMessageNative> {
public:
    static Napi::Object Init(Napi::Env env, Napi::Object exports);
    IMessageNative(const Napi::CallbackInfo& info);
    ~IMessageNative();

private:
    static Napi::FunctionReference constructor;
    std::unique_ptr<SwiftBridge> bridge;

    // Registration methods
    Napi::Value GenerateRegistrationData(const Napi::CallbackInfo& info);
    Napi::Value ValidateRegistration(const Napi::CallbackInfo& info);
    Napi::Value RefreshRegistration(const Napi::CallbackInfo& info);

    // Connection methods
    Napi::Value Connect(const Napi::CallbackInfo& info);
    Napi::Value Disconnect(const Napi::CallbackInfo& info);
    Napi::Value IsConnected(const Napi::CallbackInfo& info);

    // Messaging methods
    Napi::Value SendMessage(const Napi::CallbackInfo& info);
    Napi::Value GetMessages(const Napi::CallbackInfo& info);

    // Helper methods
    std::map<std::string, std::string> JSObjectToMap(Napi::Object obj);
    Napi::Object MapToJSObject(Napi::Env env, const std::map<std::string, std::string>& map);
};

Napi::FunctionReference IMessageNative::constructor;

Napi::Object IMessageNative::Init(Napi::Env env, Napi::Object exports) {
    Napi::HandleScope scope(env);

    Napi::Function func = DefineClass(env, "IMessageNative", {
        InstanceMethod("generateRegistrationData", &IMessageNative::GenerateRegistrationData),
        InstanceMethod("validateRegistration", &IMessageNative::ValidateRegistration),
        InstanceMethod("refreshRegistration", &IMessageNative::RefreshRegistration),
        InstanceMethod("connect", &IMessageNative::Connect),
        InstanceMethod("disconnect", &IMessageNative::Disconnect),
        InstanceMethod("isConnected", &IMessageNative::IsConnected),
        InstanceMethod("sendMessage", &IMessageNative::SendMessage),
        InstanceMethod("getMessages", &IMessageNative::GetMessages)
    });

    constructor = Napi::Persistent(func);
    constructor.SuppressDestruct();

    exports.Set("IMessageNative", func);
    return exports;
}

IMessageNative::IMessageNative(const Napi::CallbackInfo& info)
    : Napi::ObjectWrap<IMessageNative>(info) {
    bridge = std::make_unique<SwiftBridge>();
}

IMessageNative::~IMessageNative() = default;

Napi::Value IMessageNative::GenerateRegistrationData(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();

    try {
        auto registration = bridge->generateRegistration();

        if (registration.find("error") != registration.end()) {
            Napi::Error::New(env, registration["error"]).ThrowAsJavaScriptException();
            return env.Null();
        }

        Napi::Object result = Napi::Object::New(env);

        // Extract registration fields
        if (registration.find("deviceId") != registration.end()) {
            result.Set("deviceId", Napi::String::New(env, registration["deviceId"]));
        }
        if (registration.find("pushToken") != registration.end()) {
            result.Set("pushToken", Napi::String::New(env, registration["pushToken"]));
        }
        if (registration.find("certificateData") != registration.end()) {
            const std::string& certData = registration["certificateData"];
            result.Set("certificateData", Napi::Buffer<char>::Copy(env, certData.data(), certData.length()));
        }
        if (registration.find("validationData") != registration.end()) {
            const std::string& validData = registration["validationData"];
            result.Set("validationData", Napi::Buffer<char>::Copy(env, validData.data(), validData.length()));
        }

        // Add timestamps
        result.Set("timestamp", Napi::Date::New(env, std::chrono::system_clock::now().time_since_epoch().count() / 1000000));
        result.Set("expiresAt", Napi::Date::New(env, (std::chrono::system_clock::now() + std::chrono::hours(24)).time_since_epoch().count() / 1000000));

        return result;
    } catch (const std::exception& e) {
        Napi::Error::New(env, e.what()).ThrowAsJavaScriptException();
        return env.Null();
    }
}

Napi::Value IMessageNative::ValidateRegistration(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();

    if (info.Length() < 1 || !info[0].IsObject()) {
        Napi::TypeError::New(env, "Registration data object expected").ThrowAsJavaScriptException();
        return env.Null();
    }

    try {
        Napi::Object registrationObj = info[0].As<Napi::Object>();
        auto registration = JSObjectToMap(registrationObj);
        bool isValid = bridge->validateRegistration(registration);
        return Napi::Boolean::New(env, isValid);
    } catch (const std::exception& e) {
        Napi::Error::New(env, e.what()).ThrowAsJavaScriptException();
        return env.Null();
    }
}

Napi::Value IMessageNative::RefreshRegistration(const Napi::CallbackInfo& info) {
    return GenerateRegistrationData(info);
}

Napi::Value IMessageNative::Connect(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();

    if (info.Length() < 1 || !info[0].IsObject()) {
        Napi::TypeError::New(env, "Registration data object expected").ThrowAsJavaScriptException();
        return env.Null();
    }

    try {
        Napi::Object registrationObj = info[0].As<Napi::Object>();
        auto registration = JSObjectToMap(registrationObj);
        bool connected = bridge->connect(registration);
        return Napi::Boolean::New(env, connected);
    } catch (const std::exception& e) {
        Napi::Error::New(env, e.what()).ThrowAsJavaScriptException();
        return env.Null();
    }
}

Napi::Value IMessageNative::Disconnect(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    bridge->disconnect();
    return Napi::Boolean::New(env, true);
}

Napi::Value IMessageNative::IsConnected(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    return Napi::Boolean::New(env, bridge->isConnected());
}

Napi::Value IMessageNative::SendMessage(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();

    if (info.Length() < 2 || !info[0].IsString() || !info[1].IsString()) {
        Napi::TypeError::New(env, "Recipient and message text expected").ThrowAsJavaScriptException();
        return env.Null();
    }

    try {
        std::string recipient = info[0].As<Napi::String>().Utf8Value();
        std::string messageText = info[1].As<Napi::String>().Utf8Value();

        auto result = bridge->sendMessage(recipient, messageText);
        return MapToJSObject(env, result);
    } catch (const std::exception& e) {
        Napi::Error::New(env, e.what()).ThrowAsJavaScriptException();
        return env.Null();
    }
}

Napi::Value IMessageNative::GetMessages(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();

    try {
        auto messages = bridge->getMessages();
        Napi::Array array = Napi::Array::New(env, messages.size());

        for (size_t i = 0; i < messages.size(); ++i) {
            array.Set(i, MapToJSObject(env, messages[i]));
        }

        return array;
    } catch (const std::exception& e) {
        Napi::Error::New(env, e.what()).ThrowAsJavaScriptException();
        return env.Null();
    }
}

// Helper methods
std::map<std::string, std::string> IMessageNative::JSObjectToMap(Napi::Object obj) {
    std::map<std::string, std::string> map;

    Napi::Array propertyNames = obj.GetPropertyNames();
    uint32_t length = propertyNames.Length();

    for (uint32_t i = 0; i < length; i++) {
        Napi::Value key = propertyNames[i];
        Napi::Value value = obj.Get(key);

        std::string keyStr = key.As<Napi::String>().Utf8Value();

        if (value.IsString()) {
            map[keyStr] = value.As<Napi::String>().Utf8Value();
        } else if (value.IsNumber()) {
            map[keyStr] = std::to_string(value.As<Napi::Number>().DoubleValue());
        } else if (value.IsBoolean()) {
            map[keyStr] = value.As<Napi::Boolean>().Value() ? "true" : "false";
        } else if (value.IsBuffer()) {
            Napi::Buffer<char> buffer = value.As<Napi::Buffer<char>>();
            map[keyStr] = std::string(buffer.Data(), buffer.Length());
        }
    }

    return map;
}

Napi::Object IMessageNative::MapToJSObject(Napi::Env env, const std::map<std::string, std::string>& map) {
    Napi::Object obj = Napi::Object::New(env);

    for (const auto& pair : map) {
        obj.Set(pair.first, Napi::String::New(env, pair.second));
    }

    return obj;
}

// Module initialization
Napi::Object InitAll(Napi::Env env, Napi::Object exports) {
    return IMessageNative::Init(env, exports);
}

NODE_API_MODULE(imessage_native, InitAll)