import Foundation
import Combine

/// Main bridge class for iMessage integration
@objc public class IMessageBridge: NSObject {
    private var registrationProvider: RegistrationProvider
    private var connectionManager: ConnectionManager
    private var messageHandler: MessageHandler

    @objc public override init() {
        self.registrationProvider = RegistrationProvider()
        self.connectionManager = ConnectionManager()
        self.messageHandler = MessageHandler()
        super.init()
    }

    // MARK: - Registration Methods

    @objc public func generateRegistration() -> [String: Any] {
        do {
            let registration = try registrationProvider.generateRegistration()
            return registration.toDictionary()
        } catch {
            return ["error": error.localizedDescription]
        }
    }

    @objc public func validateRegistration(_ registrationDict: [String: Any]) -> Bool {
        guard let registration = RegistrationData(from: registrationDict) else {
            return false
        }
        return registrationProvider.validate(registration)
    }

    @objc public func refreshRegistration() -> [String: Any] {
        do {
            let registration = try registrationProvider.refreshRegistration()
            return registration.toDictionary()
        } catch {
            return ["error": error.localizedDescription]
        }
    }

    // MARK: - Connection Methods

    @objc public func connect(withRegistration registrationDict: [String: Any]) -> Bool {
        guard let registration = RegistrationData(from: registrationDict) else {
            return false
        }

        do {
            try connectionManager.connect(with: registration)
            return true
        } catch {
            print("Connection failed: \(error)")
            return false
        }
    }

    @objc public func disconnect() {
        connectionManager.disconnect()
    }

    @objc public func isConnected() -> Bool {
        return connectionManager.isConnected
    }

    // MARK: - Messaging Methods

    @objc public func sendMessage(to recipient: String, text: String) -> [String: Any] {
        do {
            let messageId = try messageHandler.sendMessage(to: recipient, text: text)
            return [
                "success": true,
                "messageId": messageId
            ]
        } catch {
            return [
                "success": false,
                "error": error.localizedDescription
            ]
        }
    }

    @objc public func getMessages() -> [[String: Any]] {
        let messages = messageHandler.getRecentMessages()
        return messages.map { $0.toDictionary() }
    }
}

// MARK: - Supporting Types

public struct RegistrationData: Codable {
    let deviceId: String
    let pushToken: String
    let certificateData: Data
    let validationData: Data
    let timestamp: Date
    let expiresAt: Date

    init(deviceId: String, pushToken: String, certificateData: Data, validationData: Data, timestamp: Date, expiresAt: Date) {
        self.deviceId = deviceId
        self.pushToken = pushToken
        self.certificateData = certificateData
        self.validationData = validationData
        self.timestamp = timestamp
        self.expiresAt = expiresAt
    }

    init?(from dict: [String: Any]) {
        guard let deviceId = dict["deviceId"] as? String,
              let pushToken = dict["pushToken"] as? String,
              let certData = dict["certificateData"] as? Data,
              let validData = dict["validationData"] as? Data,
              let timestamp = dict["timestamp"] as? Date,
              let expiresAt = dict["expiresAt"] as? Date else {
            return nil
        }

        self.deviceId = deviceId
        self.pushToken = pushToken
        self.certificateData = certData
        self.validationData = validData
        self.timestamp = timestamp
        self.expiresAt = expiresAt
    }

    func toDictionary() -> [String: Any] {
        return [
            "deviceId": deviceId,
            "pushToken": pushToken,
            "certificateData": certificateData,
            "validationData": validationData,
            "timestamp": timestamp,
            "expiresAt": expiresAt
        ]
    }
}

public struct Message {
    let id: String
    let conversationId: String
    let text: String
    let from: String
    let to: String
    let timestamp: Date
    let isFromMe: Bool

    func toDictionary() -> [String: Any] {
        return [
            "id": id,
            "conversationId": conversationId,
            "text": text,
            "from": from,
            "to": to,
            "timestamp": timestamp,
            "isFromMe": isFromMe
        ]
    }
}