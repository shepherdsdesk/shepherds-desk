import SwiftUI
import AVFoundation
import Translation
import UIKit

@MainActor final class Interpreter: NSObject, ObservableObject, AVSpeechSynthesizerDelegate {
    @Published var mine: Language = Language(rawValue: UserDefaults.standard.string(forKey:"mine") ?? "") ?? .ko { didSet { UserDefaults.standard.set(mine.rawValue, forKey:"mine") } }
    @Published var theirs: Language = Language(rawValue: UserDefaults.standard.string(forKey:"theirs") ?? "") ?? .en { didSet { UserDefaults.standard.set(theirs.rawValue, forKey:"theirs") } }
    @Published var direction: Direction = .auto
    @Published var recognizer: RecognizerChoice = RecognizerChoice(rawValue: UserDefaults.standard.string(forKey:"recognizer") ?? "") ?? .whisperBase { didSet { UserDefaults.standard.set(recognizer.rawValue,forKey:"recognizer"); if recognizer == .apple && direction == .auto { direction = .incoming } } }
    @Published var translator: TranslatorChoice = TranslatorChoice(rawValue: UserDefaults.standard.string(forKey:"translator") ?? "") ?? .apple { didSet { UserDefaults.standard.set(translator.rawValue,forKey:"translator") } }
    @Published var autoStart = UserDefaults.standard.object(forKey:"autoStart") as? Bool ?? true { didSet { UserDefaults.standard.set(autoStart,forKey:"autoStart") } }
    @Published var speakBoth = UserDefaults.standard.object(forKey:"speakBoth") as? Bool ?? true { didSet { UserDefaults.standard.set(speakBoth,forKey:"speakBoth") } }
    @Published var reverse = UserDefaults.standard.object(forKey:"reverse") as? Bool ?? true { didSet { UserDefaults.standard.set(reverse,forKey:"reverse") } }
    @Published var sensitive = UserDefaults.standard.bool(forKey:"sensitive") { didSet { UserDefaults.standard.set(sensitive,forKey:"sensitive") } }
    @Published var inputChoice = "" { didSet { UserDefaults.standard.set(inputChoice,forKey:"inputChoice") } }
    @Published var entries: [Entry] = []
    @Published var state = "준비"
    @Published var detail = "처음에 언어 모델을 준비하면 자동으로 통역합니다."
    @Published var level: Float = 0
    @Published var desired = false
    @Published var preparing = false
    @Published var ports: [InputPort] = []
    @Published var inputRoute = "미확인"
    @Published var outputRoute = "미확인"
    @Published var needLanguages = false
    @Published var interim = ""
    @Published var notice = ""
    let capture = AudioCapture()
    private let whisper = WhisperEngine()
    private let speaker = AVSpeechSynthesizer()
    private var speaking: AVSpeechUtterance?
    private var generation = 0
    private var work: Task<Void,Never>?
    private var observers: [NSObjectProtocol] = []
    private var resumeAfterInterruption = false
    private var initialized = false
    private let storage = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("LinguaLive-history.json")
    override init() {
        super.init()
        inputChoice = UserDefaults.standard.string(forKey:"inputChoice") ?? ""
        if recognizer == .apple { direction = .incoming }
        speaker.delegate = self
        if let data = try? Data(contentsOf: storage), let decoded = try? JSONDecoder().decode([Entry].self,from:data) { entries = decoded }
        let center = NotificationCenter.default
        observers.append(center.addObserver(forName: AVAudioSession.routeChangeNotification, object:nil, queue:.main) { [weak self] n in
            let raw = n.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt ?? 0
            Task { @MainActor [weak self] in self?.routeChanged(raw) }
        })
        observers.append(center.addObserver(forName: AVAudioSession.interruptionNotification, object:nil, queue:.main) { [weak self] n in
            let raw = n.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt ?? 0
            let options = n.userInfo?[AVAudioSessionInterruptionOptionKey] as? UInt ?? 0
            Task { @MainActor [weak self] in self?.interruption(raw, options) }
        })
    }
    func launch() { guard !initialized else { return }; initialized = true; if autoStart { start() } }
    func refreshRoutes() {
        ports = capture.inputs
        inputRoute = capture.currentInput.isEmpty ? "미확인" : capture.currentInput
        outputRoute = capture.currentOutput.isEmpty ? "미확인" : capture.currentOutput
    }
    private func routeChanged(_ raw: UInt) {
        refreshRoutes()
        guard let reason = AVAudioSession.RouteChangeReason(rawValue:raw), [.newDeviceAvailable,.oldDeviceUnavailable].contains(reason) else { return }
        if desired && !preparing && speaking == nil { stop(); start() }
        else if reason == .oldDeviceUnavailable && speaking != nil { stop(); notice = "출력 기기가 분리되었습니다. 다시 연결하세요." }
    }
    private func interruption(_ raw: UInt, _ options: UInt) {
        if AVAudioSession.InterruptionType(rawValue:raw) == .began {
            resumeAfterInterruption = desired
            stop(); state = "오디오 중단"; detail = "통화 또는 다른 앱에서 오디오 사용 중"
        } else if resumeAfterInterruption && AVAudioSession.InterruptionOptions(rawValue:options).contains(.shouldResume) {
            resumeAfterInterruption = false; start()
        }
    }
    func stop() {
        generation += 1; desired = false; preparing = false; work?.cancel(); work = nil
        speaking = nil; speaker.stopSpeaking(at:.immediate); capture.deactivate()
        UIApplication.shared.isIdleTimerDisabled = false
        level = 0; state = "일시정지"; detail = "다시 시작하면 자동으로 음성을 감지합니다."
    }
    func swap() { stop(); let a = mine; mine = theirs; theirs = a; needLanguages = false }
    func changePair() { stop(); needLanguages = false; if mine == theirs { theirs = mine == .ko ? .en : .ko } }
    func start() {
        guard !desired, !preparing else { return }
        guard mine != theirs else { notice = "서로 다른 언어를 선택하세요."; return }
        if recognizer == .apple && direction == .auto { direction = .incoming }
        desired = true; preparing = true; generation += 1
        let token = generation
        UIApplication.shared.isIdleTimerDisabled = true
        state = "준비 중"; detail = "언어 및 마이크를 확인합니다."
        work = Task { [weak self] in
            guard let self else { return }
            do {
                if translator == .apple {
                    let forward = await TranslateEngine.installed(mine,theirs)
                    let backward = await TranslateEngine.installed(theirs,mine)
                    guard valid(token) else { return }
                    guard forward && backward else { needLanguages = true; throw AppError.message("Apple 번역 언어를 다운로드한 후 시작하세요.") }
                } else if KeyStore.read().isEmpty { throw AppError.message("Google Cloud API 키를 저장하세요.") }
                guard await AVAudioApplication.requestRecordPermission() else { throw AppError.message("설정 > 개인정보 보호 및 보안 > 마이크에서 권한을 허용하세요.") }
                guard valid(token) else { return }
                if recognizer == .apple {
                    guard await AppleSpeech.authorize() else { throw AppError.message("음성 인식 권한을 허용해 주세요.") }
                } else {
                    state = "AI 모델 준비 중"; detail = "첫 실행에는 모델 다운로드 및 Core ML 로딩이 필요합니다. Wi-Fi를 권장합니다."
                    try await whisper.prepare(recognizer)
                }
                guard valid(token) else { return }
                preparing = false; needLanguages = false; work = nil; listen(token)
            } catch { if valid(token) { fail(error) } }
        }
    }
    private func valid(_ token: Int) -> Bool { desired && generation == token && !Task.isCancelled }
    private func listen(_ token: Int) {
        guard valid(token) else { return }
        do {
            try capture.start(input:inputChoice,sensitive:sensitive,level:{ [weak self] value in
                Task { @MainActor [weak self] in guard let self, self.valid(token), self.state == "듣는 중" else { return }; self.level = value }
            },segment:{ [weak self] samples in Task { @MainActor [weak self] in self?.received(samples, token:token) } })
            refreshRoutes(); state = "듣는 중"; detail = "버튼을 누르지 않고 말씀하세요."; interim = ""
        } catch { fail(error) }
    }
    private func received(_ samples: [Float], token: Int) {
        guard valid(token), state == "듣는 중" else { return }
        capture.stop(); level = 0; state = "음성 인식 중"; detail = "음성을 텍스트로 변환합니다."
        let forced: Language? = direction == .auto ? nil : direction == .incoming ? theirs : mine
        work = Task { [weak self] in
            guard let self else { return }
            do {
                let result: (String, Language?)
                if recognizer == .apple, let forced { result = (try await AppleSpeech.transcribe(samples,language:forced),forced) }
                else { result = try await whisper.transcribe(samples,forced:forced) }
                guard valid(token) else { return }
                let text = result.0.trimmingCharacters(in:.whitespacesAndNewlines)
                guard !text.isEmpty else { listen(token); return }
                guard let source = result.1, source == mine || source == theirs else {
                    notice = "선택한 두 언어 중 하나로 인식하지 못했습니다. 다시 말씀해 주세요."
                    listen(token); return
                }
                interim = text
                await process(text,source:source,token:token)
            } catch { if valid(token) { notice = error.localizedDescription; listen(token) } }
        }
    }
    private func process(_ text: String, source: Language, token: Int) async {
        let target = source == mine ? theirs : mine
        state = "번역 중"; detail = "문장 번역을 생성합니다."
        do {
            let translated: String
            do { translated = try await TranslateEngine.translate(text,from:source,to:target,choice:translator) }
            catch {
                if translator == .google, await TranslateEngine.installed(source,target) {
                    notice = "Google 번역 실패 · Apple 번역으로 전환"
                    translated = try await TranslateEngine.translate(text,from:source,to:target,choice:.apple)
                } else { throw error }
            }
            guard valid(token) else { return }
            var row = Entry(source:source,target:target,original:text,translated:translated)
            // Speak first; reverse translation is optional and never delays audible output.
            entries.append(row); persist()
            if source == theirs || speakBoth { speak(translated, language:target) } else { listen(token) }
            if reverse && source == mine {
                let back = try? await TranslateEngine.translate(translated,from:target,to:source,choice:translator)
                guard valid(token) else { return }
                row.back = back
                if let i = entries.firstIndex(where:{$0.id == row.id}) { entries[i] = row; persist() }
            }
        } catch { if valid(token) { notice = "번역 실패: " + error.localizedDescription; listen(token) } }
    }
    func submit(_ text: String, source override: Language? = nil) {
        let trimmed = text.trimmingCharacters(in:.whitespacesAndNewlines)
        guard !trimmed.isEmpty, !preparing else { return }
        let resume = desired
        stop(); desired = true; generation += 1; let token = generation
        interim = trimmed
        work = Task { [weak self] in
            guard let self else { return }
            // Text mode can translate without microphone permission. Do not start listening if previously paused.
            let source = override ?? (direction == .incoming ? theirs : mine)
            let target = source == mine ? theirs : mine
            do {
                let translated = try await TranslateEngine.translate(trimmed,from:source,to:target,choice:translator)
                guard valid(token) else { return }
                entries.append(Entry(source:source,target:target,original:trimmed,translated:translated)); persist()
                desired = resume
                if source == theirs || speakBoth { speak(translated,language:target) }
                else if resume { listen(token) } else { state = "일시정지" }
            } catch { if valid(token) { fail(error) } }
        }
    }
    func replay(_ entry: Entry) { speak(entry.translated, language:entry.target) }
    func testOutput() { speak("오디오 연결 테스트입니다. 안경이나 이어폰에서 이 음성이 들리는지 확인하세요.",language:.ko) }
    func testRoute() {
        let resume = desired
        stop()
        Task { [weak self] in
            guard let self else { return }
            guard await AVAudioApplication.requestRecordPermission() else { notice = "마이크 권한이 필요합니다."; return }
            do { try capture.configure(input:inputChoice); refreshRoutes(); notice = "입력과 출력 경로를 확인했습니다. 소리 테스트를 눌러 실제 재생을 확인하세요."; if resume { start() } }
            catch { fail(error) }
        }
    }
    private func speak(_ text: String, language: Language) {
        capture.stop(); level = 0
        if speaking != nil { speaking = nil; speaker.stopSpeaking(at:.immediate) }
        do { try capture.configure(input:inputChoice) } catch { fail(error); return }
        refreshRoutes()
        let utterance = AVSpeechUtterance(string:text)
        utterance.voice = AVSpeechSynthesisVoice(language:language.locale)
        utterance.rate = AVSpeechUtteranceDefaultSpeechRate * 0.95; utterance.volume = 1
        speaking = utterance; state = "음성 재생 중"; detail = "재생이 끝나면 마이크를 다시 활성화합니다."
        speaker.speak(utterance)
    }
    nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) { Task { @MainActor [weak self] in self?.speechEnded(utterance) } }
    nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) { Task { @MainActor [weak self] in self?.speechEnded(utterance) } }
    private func speechEnded(_ utterance: AVSpeechUtterance) {
        guard speaking === utterance else { return }; speaking = nil
        if desired { listen(generation) } else { capture.deactivate(); state = "일시정지"; detail = "음성 재생 완료" }
    }
    private func fail(_ error: Error) { stop(); state = "확인 필요"; detail = error.localizedDescription; notice = detail }
    func persist() {
        do { try FileManager.default.createDirectory(at:storage.deletingLastPathComponent(),withIntermediateDirectories:true); try JSONEncoder().encode(entries).write(to:storage,options:[.atomic,.completeFileProtectionUntilFirstUserAuthentication]) }
        catch { notice = "기록 저장 실패: " + error.localizedDescription }
    }
    func clear() { entries.removeAll(); persist() }
    var exportText: String { entries.map { "\($0.date.formatted()) \($0.source.title) → \($0.target.title)\n\($0.original)\n\($0.translated)" }.joined(separator:"\n\n") }
}
