#ifndef SWIFT_BRIDGE_H
#define SWIFT_BRIDGE_H

#include <string>
#include <map>
#include <vector>

class SwiftBridge {
public:
    SwiftBridge();
    ~SwiftBridge();

    // Registration methods
    std::map<std::string, std::string> generateRegistration();
    bool validateRegistration(const std::map<std::string, std::string>& registration);
    std::map<std::string, std::string> refreshRegistration();

    // Connection methods
    bool connect(const std::map<std::string, std::string>& registration);
    void disconnect();
    bool isConnected();

    // Messaging methods
    std::map<std::string, std::string> sendMessage(const std::string& recipient, const std::string& text);
    std::vector<std::map<std::string, std::string>> getMessages();

private:
    void* bridge; // Opaque pointer to Swift object
};

#endif // SWIFT_BRIDGE_H