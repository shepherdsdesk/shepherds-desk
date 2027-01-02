import AVFoundation
import Foundation

// Audio tap owns a small, lock-protected segmenter. No model, network or UI work runs on its callback.
final class Segmenter: @unchecked Sendable {
    private let lock = NSLock()
    private var pre: [Float] = [], frames: [Float] = []
    private var noise: Float = 0.0015
    private var voiced = false, quiet = 0.0, speech = 0.0, elapsed = 0.0, finished = false
    let sensitivity: Bool
    let onLevel: @Sendable (Float) -> Void
    let onSegment: @Sendable ([Float]) -> Void
    init(sensitivity: Bool, onLevel: @escaping @Sendable (Float) -> Void, onSegment: @escaping @Sendable ([Float]) -> Void) {
        self.sensitivity = sensitivity; self.onLevel = onLevel; self.onSegment = onSegment
    }
    func process(_ samples: [Float], sampleRate: Double) {
        guard !samples.isEmpty, sampleRate > 0 else { return }
        let rms = sqrt(samples.reduce(Float(0)) { $0 + $1 * $1 } / Float(samples.count))
        let dt = Double(samples.count) / sampleRate
        let n = Int(Double(samples.count) * 16000 / sampleRate)
        guard n > 0 else { return }
        let resampled = (0..<n).map { i -> Float in
            let index = Double(i) * sampleRate / 16000
            let a = min(Int(index), samples.count - 1), b = min(a + 1, samples.count - 1)
            let f = Float(index - Double(a))
            return samples[a] * (1-f) + samples[b] * f
        }
        lock.lock()
        if finished { lock.unlock(); return }
        onLevel(rms)
        let floor: Float = sensitivity ? 0.003 : 0.006
        let threshold = max(floor, min(0.035, noise * 3.0))
        if !voiced {
            pre.append(contentsOf: resampled)
            if pre.count > 6400 { pre.removeFirst(pre.count - 6400) }
            if rms < threshold { noise = noise * 0.97 + rms * 0.03; lock.unlock(); return }
            voiced = true; frames = pre; pre.removeAll(); elapsed = Double(frames.count) / 16000; speech = dt; quiet = 0
        } else {
            frames.append(contentsOf: resampled); elapsed += dt
            if rms < max(floor * 0.65, min(0.025, noise * 1.8)) { quiet += dt } else { quiet = 0; speech += dt }
        }
        if elapsed >= 12 || quiet >= 0.65 {
            let output = frames
            let valid = speech >= 0.22 && output.count >= 4800
            frames.removeAll(); voiced = false; quiet = 0; speech = 0; elapsed = 0
            if valid { finished = true }
            lock.unlock()
            if valid {
                let peak = output.reduce(Float(0)) { max($0, abs($1)) }
                let mean = sqrt(output.reduce(Float(0)) { $0 + $1*$1 } / Float(output.count))
                let gain = max(1, min(4, min(0.035 / max(mean, 0.0001), 0.90 / max(peak, 0.0001))))
                onSegment(output.map { $0 * gain })
            }
        } else { lock.unlock() }
    }
}

@MainActor final class AudioCapture {
    private var engine: AVAudioEngine?
    private var segmenter: Segmenter?
    let session = AVAudioSession.sharedInstance()
    func configure(input: String) throws {
        // HFP permits headset microphone; A2DP is output-only. Actual route remains under iOS control.
        try session.setCategory(.playAndRecord, mode: .voiceChat, options: [.allowBluetoothHFP, .allowBluetoothA2DP, .defaultToSpeaker])
        try session.setActive(true)
        if !input.isEmpty {
            guard let port = session.availableInputs?.first(where: { $0.uid == input }) else { throw AppError.message("선택한 마이크가 연결되어 있지 않습니다. 자동 선택으로 변경하세요.") }
            try session.setPreferredInput(port)
        } else { try session.setPreferredInput(nil) }
    }
    func start(input: String, sensitive: Bool, level: @escaping @Sendable (Float) -> Void, segment: @escaping @Sendable ([Float]) -> Void) throws {
        stop()
        try configure(input: input)
        let e = AVAudioEngine()
        let node = e.inputNode
        let format = node.outputFormat(forBus: 0)
        guard format.sampleRate > 0, format.channelCount > 0 else { throw AppError.message("사용 가능한 마이크가 없습니다.") }
        let processor = Segmenter(sensitivity: sensitive, onLevel: level, onSegment: segment)
        node.installTap(onBus: 0, bufferSize: 1024, format: format) { buffer, _ in
            guard let channels = buffer.floatChannelData else { return }
            let count = Int(buffer.frameLength)
            guard count > 0 else { return }
            processor.process(Array(UnsafeBufferPointer(start: channels[0], count: count)), sampleRate: buffer.format.sampleRate)
        }
        engine = e; segmenter = processor
        do { e.prepare(); try e.start() } catch { stop(); throw error }
    }
    func stop() {
        if let engine { engine.inputNode.removeTap(onBus: 0); engine.stop() }
        engine = nil; segmenter = nil
    }
    func deactivate() { stop(); try? session.setActive(false, options: .notifyOthersOnDeactivation) }
    var inputs: [InputPort] { (session.availableInputs ?? []).map { InputPort(id: $0.uid, label: $0.portName) } }
    var currentInput: String { session.currentRoute.inputs.map(\.portName).joined(separator: ", ") }
    var currentOutput: String { session.currentRoute.outputs.map(\.portName).joined(separator: ", ") }
}
