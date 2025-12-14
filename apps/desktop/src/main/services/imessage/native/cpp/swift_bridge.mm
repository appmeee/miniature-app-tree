#include "swift_bridge.h"
#include <Foundation/Foundation.h>
#include <objc/runtime.h>
#include <iostream>

// Forward declare the Swift class
@interface IMessageBridge : NSObject
- (NSDictionary*)generateRegistration;
- (BOOL)validateRegistration:(NSDictionary*)registration;
- (NSDictionary*)refreshRegistration;
- (BOOL)connectWithRegistration:(NSDictionary*)registration;
- (void)disconnect;
- (BOOL)isConnected;
- (NSDictionary*)sendMessageTo:(NSString*)recipient text:(NSString*)text;
- (NSArray*)getMessages;
@end

// Helper functions to convert between C++ and Objective-C types
namespace {
    NSDictionary* mapToDict(const std::map<std::string, std::string>& map) {
        NSMutableDictionary* dict = [NSMutableDictionary dictionary];
        for (const auto& pair : map) {
            NSString* key = @(pair.first.c_str());
            NSString* value = @(pair.second.c_str());

            // Convert base64 strings back to NSData for specific keys
            if ([key isEqualToString:@"certificateData"] || [key isEqualToString:@"validationData"]) {
                NSData* data = [[NSData alloc] initWithBase64EncodedString:value options:0];
                if (data) {
                    dict[key] = data;
                } else {
                    dict[key] = value; // Fallback to string if decode fails
                }
            }
            // Convert ISO8601 strings back to NSDate for timestamp fields
            else if ([key isEqualToString:@"timestamp"] || [key isEqualToString:@"expiresAt"]) {
                NSDateFormatter* formatter = [[NSDateFormatter alloc] init];
                formatter.dateFormat = @"yyyy-MM-dd'T'HH:mm:ss'Z'";
                formatter.timeZone = [NSTimeZone timeZoneWithName:@"UTC"];
                NSDate* date = [formatter dateFromString:value];
                if (date) {
                    dict[key] = date;
                } else {
                    dict[key] = value; // Fallback to string if parse fails
                }
            }
            else {
                dict[key] = value;
            }
        }
        return dict;
    }

    std::map<std::string, std::string> dictToMap(NSDictionary* dict) {
        std::map<std::string, std::string> map;
        for (NSString* key in dict) {
            id value = dict[key];
            if ([value isKindOfClass:[NSString class]]) {
                map[key.UTF8String] = [(NSString*)value UTF8String];
            } else if ([value isKindOfClass:[NSNumber class]]) {
                map[key.UTF8String] = [value stringValue].UTF8String;
            } else if ([value isKindOfClass:[NSData class]]) {
                // Convert NSData to base64 string for transport
                NSData* data = (NSData*)value;
                NSString* base64 = [data base64EncodedStringWithOptions:0];
                map[key.UTF8String] = base64.UTF8String;
            } else if ([value isKindOfClass:[NSDate class]]) {
                // Convert NSDate to ISO8601 string
                NSDate* date = (NSDate*)value;
                NSDateFormatter* formatter = [[NSDateFormatter alloc] init];
                formatter.dateFormat = @"yyyy-MM-dd'T'HH:mm:ss'Z'";
                formatter.timeZone = [NSTimeZone timeZoneWithName:@"UTC"];
                NSString* dateStr = [formatter stringFromDate:date];
                map[key.UTF8String] = dateStr.UTF8String;
            }
        }
        return map;
    }
}

SwiftBridge::SwiftBridge() {
    @autoreleasepool {
        // The Swift library should already be loaded by the linker
        // Just try to get the class directly
        Class bridgeClass = NSClassFromString(@"IMessageBridge");
        if (!bridgeClass) {
            // Try with module prefix
            bridgeClass = NSClassFromString(@"IMessageBridge.IMessageBridge");
        }

        if (!bridgeClass) {
            std::cerr << "Failed to find IMessageBridge class. Make sure the Swift library is linked." << std::endl;
            bridge = nullptr;
            return;
        }

        bridge = (__bridge_retained void*)[[bridgeClass alloc] init];
        if (!bridge) {
            std::cerr << "Failed to create IMessageBridge instance" << std::endl;
        }
    }
}

SwiftBridge::~SwiftBridge() {
    if (bridge) {
        @autoreleasepool {
            (__bridge_transfer id)bridge;
        }
    }
}

std::map<std::string, std::string> SwiftBridge::generateRegistration() {
    if (!bridge) return {};

    @autoreleasepool {
        IMessageBridge* swiftBridge = (__bridge IMessageBridge*)bridge;
        NSDictionary* result = [swiftBridge generateRegistration];
        return dictToMap(result);
    }
}

bool SwiftBridge::validateRegistration(const std::map<std::string, std::string>& registration) {
    if (!bridge) return false;

    @autoreleasepool {
        IMessageBridge* swiftBridge = (__bridge IMessageBridge*)bridge;
        NSDictionary* dict = mapToDict(registration);
        return [swiftBridge validateRegistration:dict];
    }
}

std::map<std::string, std::string> SwiftBridge::refreshRegistration() {
    if (!bridge) return {};

    @autoreleasepool {
        IMessageBridge* swiftBridge = (__bridge IMessageBridge*)bridge;
        NSDictionary* result = [swiftBridge refreshRegistration];
        return dictToMap(result);
    }
}

bool SwiftBridge::connect(const std::map<std::string, std::string>& registration) {
    if (!bridge) return false;

    @autoreleasepool {
        IMessageBridge* swiftBridge = (__bridge IMessageBridge*)bridge;
        NSDictionary* dict = mapToDict(registration);
        return [swiftBridge connectWithRegistration:dict];
    }
}

void SwiftBridge::disconnect() {
    if (!bridge) return;

    @autoreleasepool {
        IMessageBridge* swiftBridge = (__bridge IMessageBridge*)bridge;
        [swiftBridge disconnect];
    }
}

bool SwiftBridge::isConnected() {
    if (!bridge) return false;

    @autoreleasepool {
        IMessageBridge* swiftBridge = (__bridge IMessageBridge*)bridge;
        return [swiftBridge isConnected];
    }
}

std::map<std::string, std::string> SwiftBridge::sendMessage(const std::string& recipient, const std::string& text) {
    if (!bridge) return {{"success", "false"}, {"error", "Bridge not initialized"}};

    @autoreleasepool {
        IMessageBridge* swiftBridge = (__bridge IMessageBridge*)bridge;
        NSString* recipientStr = @(recipient.c_str());
        NSString* textStr = @(text.c_str());
        NSDictionary* result = [swiftBridge sendMessageTo:recipientStr text:textStr];
        return dictToMap(result);
    }
}

std::vector<std::map<std::string, std::string>> SwiftBridge::getMessages() {
    if (!bridge) return {};

    @autoreleasepool {
        IMessageBridge* swiftBridge = (__bridge IMessageBridge*)bridge;
        NSArray* messages = [swiftBridge getMessages];

        std::vector<std::map<std::string, std::string>> result;
        for (NSDictionary* message in messages) {
            result.push_back(dictToMap(message));
        }
        return result;
    }
}