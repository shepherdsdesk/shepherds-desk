import Foundation
import AVFoundation
import Speech
import Translation
import WhisperKit

actor WhisperEngine {
    private var kit: WhisperKit?
    private var current: String?
    func prepare(_ selection: RecognizerChoice) async throws {
        let name = selection == .whisperSmall ? "small" : "base"
        if current == name, kit != nil { return }
        kit = nil; current = nil
        let loaded = try await WhisperKit(WhisperKitConfig(model: name, verbose: false, load: true, download: true))
        kit = loaded; current = name
    }
    func transcribe(_ data: [Float], forced: Language?) async throws -> (String, Language?) {
        guard let kit else { throw AppError.message("Whisper 모델을 먼저 준비하세요.") }
        let options = DecodingOptions(language: forced?.rawValue, detectLanguage: forced == nil, skipSpecialTokens: true, withoutTimestamps: true)
        let result: [TranscriptionResult] = try await kit.transcribe(audioArray: data, decodeOptions: options)
        let text = result.map(\.text).joined(separator: " ").trimmingCharacters(in: .whitespacesAndNewlines)
        return (text, forced ?? result.first.flatMap { Language.detected($0.language) })
    }
}

final class RecognitionOnce: @unchecked Sendable {
    private let lock = NSLock()
    private var continuation: CheckedContinuation<String, Error>?
    init(_ c: CheckedContinuation<String, Error>) { continuation = c }
    func finish(_ result: Result<String, Error>) {
        lock.lock(); let c = continuation; continuation = nil; lock.unlock()
        c?.resume(with: result)
    }
}
@MainActor enum AppleSpeech {
    static func authorize() async -> Bool {
        await withCheckedContinuation { c in SFSpeechRecognizer.requestAuthorization { c.resume(returning: $0 == .authorized) } }
    }
    static func transcribe(_ samples: [Float], language: Language) async throws -> String {
        guard let recognizer = SFSpeechRecognizer(locale: Locale(identifier: language.locale)), recognizer.isAvailable else { throw AppError.message("Apple 음성 인식을 사용할 수 없습니다.") }
        guard recognizer.supportsOnDeviceRecognition else { throw AppError.message("이 언어의 기기 내 Apple 음성 인식이 지원되지 않습니다. Whisper를 선택하세요.") }
        guard let format = AVAudioFormat(standardFormatWithSampleRate: 16000, channels: 1),
              let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(samples.count)),
              let channel = buffer.floatChannelData?[0] else { throw AppError.message("음성 버퍼 생성 실패") }
        buffer.frameLength = AVAudioFrameCount(samples.count)
        samples.withUnsafeBufferPointer { if let p = $0.baseAddress { channel.update(from: p, count: samples.count) } }
        let request = SFSpeechAudioBufferRecognitionRequest()
        request.requiresOnDeviceRecognition = true
        request.shouldReportPartialResults = false
        var task: SFSpeechRecognitionTask?
        defer { task?.cancel() }
        return try await withCheckedThrowingContinuation { c in
            let once = RecognitionOnce(c)
            task = recognizer.recognitionTask(with: request) { result, error in
                if let result, result.isFinal { once.finish(.success(result.bestTranscription.formattedString)) }
                else if let error { once.finish(.failure(error)) }
            }
            request.append(buffer); request.endAudio()
            Task { try? await Task.sleep(for: .seconds(12)); once.finish(.failure(AppError.message("음성 인식 시간 초과"))) }
        }
    }
}
@MainActor enum TranslateEngine {
    static func installed(_ a: Language, _ b: Language) async -> Bool {
        await LanguageAvailability().status(from: a.translationLanguage, to: b.translationLanguage) == .installed
    }
    static func translate(_ text: String, from: Language, to: Language, choice: TranslatorChoice) async throws -> String {
        if from == to { return text }
        if choice == .apple {
            let session = TranslationSession(installedSource: from.translationLanguage, target: to.translationLanguage)
            let result = try await session.translate(text)
            return result.targetText
        }
        let key = KeyStore.read()
        guard !key.isEmpty else { throw AppError.message("설정에서 Google Cloud API 키를 입력하세요.") }
        var req = URLRequest(url: URL(string: "https://translation.googleapis.com/language/translate/v2")!)
        req.httpMethod = "POST"; req.timeoutInterval = 15
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.setValue(key, forHTTPHeaderField: "x-goog-api-key")
        req.httpBody = try JSONSerialization.data(withJSONObject: ["q": text, "source": from.googleCode, "target": to.googleCode, "format": "text", "model":"nmt"])
        let (data, response) = try await URLSession.shared.data(for: req)
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else { throw AppError.message("Google 번역 연결 실패 · 키, 결제 계정, 할당량을 확인하세요.") }
        struct Payload: Decodable { struct DataBody: Decodable { struct Item: Decodable { let translatedText: String }; let translations: [Item] }; let data: DataBody }
        let result = try JSONDecoder().decode(Payload.self, from: data).data.translations.first?.translatedText ?? ""
        guard !result.isEmpty else { throw AppError.message("번역 결과가 비어 있습니다.") }
        return result
    }
}
