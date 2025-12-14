import Foundation

/// Handles sending and receiving iMessages
class MessageHandler {
    private var messageQueue: [QueuedMessage] = []
    private let queueLock = NSLock()
    private var isProcessing = false

    struct QueuedMessage {
        let id: String
        let recipient: String
        let text: String
        let timestamp: Date
        var attempts: Int = 0
    }

    func sendMessage(to recipient: String, text: String) throws -> String {
        let messageId = UUID().uuidString
        let queuedMessage = QueuedMessage(
            id: messageId,
            recipient: recipient,
            text: text,
            timestamp: Date()
        )

        queueLock.lock()
        messageQueue.append(queuedMessage)
        queueLock.unlock()

        processQueue()

        return messageId
    }

    func getRecentMessages() -> [Message] {
        // In production, this would fetch from iMessage database
        // For now, return empty array
        return []
    }

    private func processQueue() {
        guard !isProcessing else { return }

        isProcessing = true
        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            self?.processNextMessage()
        }
    }

    private func processNextMessage() {
        queueLock.lock()
        guard let message = messageQueue.first else {
            queueLock.unlock()
            isProcessing = false
            return
        }
        queueLock.unlock()

        // Send the message
        do {
            try sendMessageToService(message)

            // Remove from queue on success
            queueLock.lock()
            messageQueue.removeFirst()
            queueLock.unlock()
        } catch {
            // Handle retry logic
            handleSendFailure(message, error: error)
        }

        // Process next message
        if !messageQueue.isEmpty {
            processNextMessage()
        } else {
            isProcessing = false
        }
    }

    private func sendMessageToService(_ message: QueuedMessage) throws {
        // In production, this would use the actual iMessage service
        // For now, simulate sending
        Thread.sleep(forTimeInterval: 0.1)

        // Simulate occasional failures for retry logic
        if Bool.random() && message.attempts == 0 {
            throw MessageError.sendFailed
        }
    }

    private func handleSendFailure(_ message: QueuedMessage, error: Error) {
        queueLock.lock()
        defer { queueLock.unlock() }

        guard var queuedMessage = messageQueue.first,
              queuedMessage.id == message.id else {
            return
        }

        queuedMessage.attempts += 1

        if queuedMessage.attempts < 3 {
            // Update attempt count
            messageQueue[0] = queuedMessage
        } else {
            // Max attempts reached, remove from queue
            messageQueue.removeFirst()
            print("Failed to send message after 3 attempts: \(error)")
        }
    }
}

enum MessageError: LocalizedError {
    case sendFailed
    case recipientNotFound
    case invalidContent

    var errorDescription: String? {
        switch self {
        case .sendFailed:
            return "Failed to send message"
        case .recipientNotFound:
            return "Recipient not found"
        case .invalidContent:
            return "Invalid message content"
        }
    }
}