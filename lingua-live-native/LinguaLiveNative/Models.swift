import Foundation
import Security

enum Language: String, CaseIterable, Codable, Identifiable {
    case ko, en, ja, zh
    var id: String { rawValue }
    var title: String { switch self { case .ko: "한국어"; case .en: "English"; case .ja: "日本語"; case .zh: "简体中文" } }
    var locale: String { switch self { case .ko: "ko-KR"; case .en: "en-US"; case .ja: "ja-JP"; case .zh: "zh-CN" } }
    var translationLanguage: Locale.Language { Locale.Language(identifier: self == .zh ? "zh-Hans" : rawValue) }
    var googleCode: String { self == .zh ? "zh-CN" : rawValue }
    static func detected(_ value: String) -> Self? {
        let code = value.lowercased().replacingOccurrences(of: "<|", with: "").replacingOccurrences(of: "|>", with: "")
        return Self(rawValue: String(code.prefix(2)))
    }
}
enum Direction: String, CaseIterable, Identifiable {
    case auto, incoming, outgoing
    var id: String { rawValue }
    var title: String { switch self { case .auto: "자동 양방향"; case .incoming: "상대방"; case .outgoing: "내 말" } }
}
enum RecognizerChoice: String, CaseIterable, Identifiable {
    case whisperBase, whisperSmall, apple
    var id: String { rawValue }
    var title: String { switch self { case .whisperBase: "Whisper Base · 기본"; case .whisperSmall: "Whisper Small · 정밀"; case .apple: "Apple 음성 인식 · 지정 언어" } }
}
enum TranslatorChoice: String, CaseIterable, Identifiable {
    case apple, google
    var id: String { rawValue }
    var title: String { self == .apple ? "Apple 번역 · 무료" : "Google Cloud 번역" }
}
struct Entry: Identifiable, Codable {
    var id = UUID()
    var date = Date()
    var source: Language
    var target: Language
    var original: String
    var translated: String
    var back: String?
}
struct InputPort: Identifiable, Equatable {
    let id: String
    let label: String
}
enum AppError: LocalizedError {
    case message(String)
    var errorDescription: String? { if case let .message(s) = self { return s }; return nil }
}
enum KeyStore {
    static let service = "kr.shepherdsdesk.lingua-native"
    static func read() -> String {
        let query: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service, kSecAttrAccount as String: "google", kSecReturnData as String: true, kSecMatchLimit as String: kSecMatchLimitOne]
        var result: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &result) == errSecSuccess, let data = result as? Data else { return "" }
        return String(data: data, encoding: .utf8) ?? ""
    }
    @discardableResult static func save(_ key: String) -> Bool {
        let query: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service, kSecAttrAccount as String: "google"]
        if key.isEmpty { let s = SecItemDelete(query as CFDictionary); return s == errSecSuccess || s == errSecItemNotFound }
        let data = Data(key.utf8)
        let status = SecItemUpdate(query as CFDictionary, [kSecValueData as String: data] as CFDictionary)
        if status == errSecSuccess { return true }
        guard status == errSecItemNotFound else { return false }
        var add = query; add[kSecValueData as String] = data; add[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        return SecItemAdd(add as CFDictionary, nil) == errSecSuccess
    }
}
