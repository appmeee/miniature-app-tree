import Foundation
import SQLite3

/// Handles sending and receiving iMessages
class MessageHandler {
    private var messageQueue: [QueuedMessage] = []
    private let queueLock = NSLock()
    private var isProcessing = false

    /// Last message timestamp we've seen (for incremental sync)
    private var lastMessageDate: Int64 = 0

    /// Path to iMessage database
    private var chatDbPath: String {
        let home = FileManager.default.homeDirectoryForCurrentUser.path
        return "\(home)/Library/Messages/chat.db"
    }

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
        return fetchMessagesFromChatDb(sinceDate: lastMessageDate, limit: 100)
    }

    /// Fetch messages since a specific date for incremental sync
    func getMessagesSince(_ sinceDate: Int64) -> [Message] {
        return fetchMessagesFromChatDb(sinceDate: sinceDate, limit: 100)
    }

    /// Update the last sync timestamp
    func updateLastSyncDate(_ date: Int64) {
        lastMessageDate = date
    }

    // MARK: - SQLite Database Access

    private func fetchMessagesFromChatDb(sinceDate: Int64, limit: Int) -> [Message] {
        var messages: [Message] = []
        var db: OpaquePointer?

        // Check if database file exists
        guard FileManager.default.fileExists(atPath: chatDbPath) else {
            print("[MessageHandler] chat.db not found at \(chatDbPath)")
            return []
        }

        // Open database in read-only mode
        let flags = SQLITE_OPEN_READONLY | SQLITE_OPEN_FULLMUTEX
        guard sqlite3_open_v2(chatDbPath, &db, flags, nil) == SQLITE_OK else {
            print("[MessageHandler] Failed to open chat.db: \(String(cString: sqlite3_errmsg(db)))")
            return []
        }

        defer {
            sqlite3_close(db)
        }

        // Query to fetch recent messages with conversation info
        // macOS stores timestamps as nanoseconds since 2001-01-01 (Apple epoch)
        let sql = """
            SELECT
                m.ROWID as id,
                m.guid,
                COALESCE(m.text, '') as text,
                COALESCE(h.id, '') as sender,
                COALESCE(c.chat_identifier, '') as conversation_id,
                c.display_name as conversation_name,
                m.is_from_me,
                m.date as message_date,
                m.service
            FROM message m
            LEFT JOIN handle h ON m.handle_id = h.ROWID
            LEFT JOIN chat_message_join cmj ON m.ROWID = cmj.message_id
            LEFT JOIN chat c ON cmj.chat_id = c.ROWID
            WHERE m.date > ?
            ORDER BY m.date DESC
            LIMIT ?
        """

        var statement: OpaquePointer?
        guard sqlite3_prepare_v2(db, sql, -1, &statement, nil) == SQLITE_OK else {
            print("[MessageHandler] Failed to prepare statement: \(String(cString: sqlite3_errmsg(db)))")
            return []
        }

        defer {
            sqlite3_finalize(statement)
        }

        // Bind parameters
        sqlite3_bind_int64(statement, 1, sinceDate)
        sqlite3_bind_int(statement, 2, Int32(limit))

        // Execute and fetch results
        while sqlite3_step(statement) == SQLITE_ROW {
            let rowId = sqlite3_column_int64(statement, 0)
            let guid = String(cString: sqlite3_column_text(statement, 1) ?? UnsafePointer<UInt8>(bitPattern: 0)!)
            let text = String(cString: sqlite3_column_text(statement, 2) ?? UnsafePointer<UInt8>(bitPattern: 0)!)
            let sender = String(cString: sqlite3_column_text(statement, 3) ?? UnsafePointer<UInt8>(bitPattern: 0)!)
            let conversationId = String(cString: sqlite3_column_text(statement, 4) ?? UnsafePointer<UInt8>(bitPattern: 0)!)
            let isFromMe = sqlite3_column_int(statement, 6) != 0
            let messageDate = sqlite3_column_int64(statement, 7)

            // Convert Apple epoch (2001-01-01) nanoseconds to Unix timestamp
            let appleEpochOffset: Int64 = 978307200 // Seconds from 1970 to 2001
            let unixTimestamp = Double(messageDate) / 1_000_000_000.0 + Double(appleEpochOffset)
            let timestamp = Date(timeIntervalSince1970: unixTimestamp)

            // Determine 'from' and 'to' based on direction
            let from = isFromMe ? "me" : sender
            let to = isFromMe ? conversationId : "me"

            let message = Message(
                id: guid.isEmpty ? String(rowId) : guid,
                conversationId: conversationId,
                text: text,
                from: from,
                to: to,
                timestamp: timestamp,
                isFromMe: isFromMe
            )

            messages.append(message)

            // Update last seen date
            if messageDate > lastMessageDate {
                lastMessageDate = messageDate
            }
        }

        print("[MessageHandler] Fetched \(messages.count) messages from chat.db")
        return messages
    }

    /// Check if Full Disk Access is available by attempting to read chat.db
    func checkFullDiskAccess() -> Bool {
        return FileManager.default.isReadableFile(atPath: chatDbPath)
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