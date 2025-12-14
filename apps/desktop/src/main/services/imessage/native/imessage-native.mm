#include <napi.h>
#import <Foundation/Foundation.h>
#import <Cocoa/Cocoa.h>

// Forward declarations for private frameworks
// Note: These are private APIs and their usage should be carefully considered
@interface IMCore : NSObject
+ (instancetype)sharedInstance;
- (NSDictionary*)registrationData;
- (BOOL)connectWithRegistration:(NSDictionary*)registration;
- (void)disconnect;
@end

@interface IDSService : NSObject
- (instancetype)initWithService:(NSString*)service;
- (NSDictionary*)registrationInfo;
- (void)sendMessage:(NSDictionary*)message toDestinations:(NSArray*)destinations;
@end

class IMessageNative : public Napi::ObjectWrap<IMessageNative> {
public:
    static Napi::Object Init(Napi::Env env, Napi::Object exports);
    IMessageNative(const Napi::CallbackInfo& info);
    ~IMessageNative();

private:
    static Napi::FunctionReference constructor;
    IDSService* idsService;
    NSObject* imCore;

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
    NSDictionary* JSObjectToNSDictionary(Napi::Object obj);
    Napi::Object NSDictionaryToJSObject(Napi::Env env, NSDictionary* dict);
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
    @autoreleasepool {
        // Initialize IDS service for iMessage
        idsService = [[IDSService alloc] initWithService:@"com.apple.madrid"];

        // Get IMCore instance
        Class IMCoreClass = NSClassFromString(@"IMCore");
        if (IMCoreClass) {
            imCore = [IMCoreClass performSelector:@selector(sharedInstance)];
        }
    }
}

IMessageNative::~IMessageNative() {
    @autoreleasepool {
        if (idsService) {
            [idsService release];
            idsService = nil;
        }
    }
}

Napi::Value IMessageNative::GenerateRegistrationData(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();

    @autoreleasepool {
        // Check if we have the necessary permissions
        if (!imCore) {
            Napi::Error::New(env, "IMCore not available. Full Disk Access may be required.")
                .ThrowAsJavaScriptException();
            return env.Null();
        }

        // Generate registration data
        NSDictionary* registrationData = nil;

        // Try to get registration from IDS
        if (idsService) {
            registrationData = [idsService registrationInfo];
        }

        // Fallback to IMCore if needed
        if (!registrationData && imCore) {
            SEL registrationSelector = @selector(registrationData);
            if ([imCore respondsToSelector:registrationSelector]) {
                registrationData = [imCore performSelector:registrationSelector];
            }
        }

        if (!registrationData) {
            Napi::Error::New(env, "Failed to generate registration data")
                .ThrowAsJavaScriptException();
            return env.Null();
        }

        // Convert to JavaScript object
        Napi::Object result = Napi::Object::New(env);

        // Extract key registration fields
        NSString* deviceId = registrationData[@"device-id"];
        NSString* pushToken = registrationData[@"push-token"];
        NSData* certificateData = registrationData[@"certificate"];
        NSData* validationData = registrationData[@"validation-data"];

        if (deviceId) {
            result.Set("deviceId", Napi::String::New(env, [deviceId UTF8String]));
        }
        if (pushToken) {
            result.Set("pushToken", Napi::String::New(env, [pushToken UTF8String]));
        }
        if (certificateData) {
            result.Set("certificateData",
                Napi::Buffer<char>::Copy(env,
                    (const char*)[certificateData bytes],
                    [certificateData length]));
        }
        if (validationData) {
            result.Set("validationData",
                Napi::Buffer<char>::Copy(env,
                    (const char*)[validationData bytes],
                    [validationData length]));
        }

        // Add timestamp and expiry
        result.Set("timestamp", Napi::Date::New(env, [[NSDate date] timeIntervalSince1970] * 1000));
        result.Set("expiresAt", Napi::Date::New(env,
            [[NSDate dateWithTimeIntervalSinceNow:86400] timeIntervalSince1970] * 1000)); // 24 hours

        return result;
    }
}

Napi::Value IMessageNative::ValidateRegistration(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();

    if (info.Length() < 1 || !info[0].IsObject()) {
        Napi::TypeError::New(env, "Registration data object expected")
            .ThrowAsJavaScriptException();
        return env.Null();
    }

    @autoreleasepool {
        Napi::Object registrationObj = info[0].As<Napi::Object>();
        NSDictionary* registration = JSObjectToNSDictionary(registrationObj);

        // Validate required fields
        BOOL isValid = registration[@"deviceId"] != nil &&
                      registration[@"pushToken"] != nil &&
                      registration[@"certificateData"] != nil;

        // Check expiry
        if (isValid && registration[@"expiresAt"]) {
            NSDate* expiryDate = registration[@"expiresAt"];
            isValid = [expiryDate timeIntervalSinceNow] > 0;
        }

        return Napi::Boolean::New(env, isValid);
    }
}

Napi::Value IMessageNative::RefreshRegistration(const Napi::CallbackInfo& info) {
    // For now, just generate new registration data
    // In a real implementation, this would refresh the existing registration
    return GenerateRegistrationData(info);
}

Napi::Value IMessageNative::Connect(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();

    if (info.Length() < 1 || !info[0].IsObject()) {
        Napi::TypeError::New(env, "Registration data object expected")
            .ThrowAsJavaScriptException();
        return env.Null();
    }

    @autoreleasepool {
        Napi::Object registrationObj = info[0].As<Napi::Object>();
        NSDictionary* registration = JSObjectToNSDictionary(registrationObj);

        BOOL connected = NO;

        if (imCore) {
            SEL connectSelector = @selector(connectWithRegistration:);
            if ([imCore respondsToSelector:connectSelector]) {
                NSInvocation* invocation = [NSInvocation invocationWithMethodSignature:
                    [imCore methodSignatureForSelector:connectSelector]];
                [invocation setSelector:connectSelector];
                [invocation setTarget:imCore];
                [invocation setArgument:&registration atIndex:2];
                [invocation invoke];
                [invocation getReturnValue:&connected];
            }
        }

        return Napi::Boolean::New(env, connected);
    }
}

Napi::Value IMessageNative::Disconnect(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();

    @autoreleasepool {
        if (imCore) {
            SEL disconnectSelector = @selector(disconnect);
            if ([imCore respondsToSelector:disconnectSelector]) {
                [imCore performSelector:disconnectSelector];
            }
        }

        return Napi::Boolean::New(env, true);
    }
}

Napi::Value IMessageNative::IsConnected(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();

    @autoreleasepool {
        BOOL connected = NO;

        if (imCore) {
            SEL isConnectedSelector = @selector(isConnected);
            if ([imCore respondsToSelector:isConnectedSelector]) {
                NSInvocation* invocation = [NSInvocation invocationWithMethodSignature:
                    [imCore methodSignatureForSelector:isConnectedSelector]];
                [invocation setSelector:isConnectedSelector];
                [invocation setTarget:imCore];
                [invocation invoke];
                [invocation getReturnValue:&connected];
            }
        }

        return Napi::Boolean::New(env, connected);
    }
}

Napi::Value IMessageNative::SendMessage(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();

    if (info.Length() < 2 || !info[0].IsString() || !info[1].IsString()) {
        Napi::TypeError::New(env, "Recipient and message text expected")
            .ThrowAsJavaScriptException();
        return env.Null();
    }

    @autoreleasepool {
        std::string recipient = info[0].As<Napi::String>().Utf8Value();
        std::string messageText = info[1].As<Napi::String>().Utf8Value();

        NSString* recipientNS = [NSString stringWithUTF8String:recipient.c_str()];
        NSString* messageNS = [NSString stringWithUTF8String:messageText.c_str()];

        NSDictionary* message = @{
            @"text": messageNS,
            @"service": @"iMessage",
            @"guid": [[NSUUID UUID] UUIDString]
        };

        if (idsService) {
            [idsService sendMessage:message toDestinations:@[recipientNS]];
        }

        Napi::Object result = Napi::Object::New(env);
        result.Set("success", Napi::Boolean::New(env, true));
        result.Set("messageId", Napi::String::New(env, [message[@"guid"] UTF8String]));

        return result;
    }
}

Napi::Value IMessageNative::GetMessages(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();

    // This would implement fetching messages from IMCore
    // For now, return empty array
    return Napi::Array::New(env);
}

// Helper methods
NSDictionary* IMessageNative::JSObjectToNSDictionary(Napi::Object obj) {
    NSMutableDictionary* dict = [NSMutableDictionary dictionary];

    Napi::Array propertyNames = obj.GetPropertyNames();
    uint32_t length = propertyNames.Length();

    for (uint32_t i = 0; i < length; i++) {
        Napi::Value key = propertyNames[i];
        Napi::Value value = obj.Get(key);

        NSString* keyStr = [NSString stringWithUTF8String:key.As<Napi::String>().Utf8Value().c_str()];

        if (value.IsString()) {
            dict[keyStr] = [NSString stringWithUTF8String:value.As<Napi::String>().Utf8Value().c_str()];
        } else if (value.IsNumber()) {
            dict[keyStr] = @(value.As<Napi::Number>().DoubleValue());
        } else if (value.IsBoolean()) {
            dict[keyStr] = @(value.As<Napi::Boolean>().Value());
        } else if (value.IsBuffer()) {
            Napi::Buffer<char> buffer = value.As<Napi::Buffer<char>>();
            dict[keyStr] = [NSData dataWithBytes:buffer.Data() length:buffer.Length()];
        } else if (value.IsDate()) {
            double timestamp = value.As<Napi::Date>().ValueOf() / 1000.0;
            dict[keyStr] = [NSDate dateWithTimeIntervalSince1970:timestamp];
        }
    }

    return dict;
}

Napi::Object IMessageNative::NSDictionaryToJSObject(Napi::Env env, NSDictionary* dict) {
    Napi::Object obj = Napi::Object::New(env);

    for (NSString* key in dict) {
        id value = dict[key];
        const char* keyStr = [key UTF8String];

        if ([value isKindOfClass:[NSString class]]) {
            obj.Set(keyStr, Napi::String::New(env, [(NSString*)value UTF8String]));
        } else if ([value isKindOfClass:[NSNumber class]]) {
            obj.Set(keyStr, Napi::Number::New(env, [(NSNumber*)value doubleValue]));
        } else if ([value isKindOfClass:[NSData class]]) {
            NSData* data = (NSData*)value;
            obj.Set(keyStr, Napi::Buffer<char>::Copy(env, (const char*)[data bytes], [data length]));
        } else if ([value isKindOfClass:[NSDate class]]) {
            obj.Set(keyStr, Napi::Date::New(env, [(NSDate*)value timeIntervalSince1970] * 1000));
        }
    }

    return obj;
}

// Module initialization
Napi::Object InitAll(Napi::Env env, Napi::Object exports) {
    return IMessageNative::Init(env, exports);
}

NODE_API_MODULE(imessage_native, InitAll)