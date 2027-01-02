import SwiftUI
import Translation
import PhotosUI
import Vision

struct MainView: View {
    @ObservedObject var model: Interpreter
    @State private var tab = 0
    @State private var text = ""
    @State private var prepare: TranslationSession.Configuration?
    @State private var key = ""
    @State private var showKey = false
    @State private var clearConfirm = false
    @State private var presented: Entry?
    @State private var photo: PhotosPickerItem?
    @State private var photoText = ""
    @State private var photoStatus = ""
    @State private var scanning = false
    private let blue = Color(red:0.24,green:0.51,blue:0.96)
    var body: some View {
        TabView(selection:$tab) {
            NavigationStack { live }.tabItem { Label("통역",systemImage:"waveform") }.tag(0)
            NavigationStack { history }.tabItem { Label("기록",systemImage:"text.bubble") }.tag(1)
            NavigationStack { devices }.tabItem { Label("안경",systemImage:"eyeglasses") }.tag(2)
            NavigationStack { settings }.tabItem { Label("설정",systemImage:"gearshape") }.tag(3)
        }
        .tint(blue).task { key = KeyStore.read(); model.launch() }
        .translationTask(prepare) { session in
            do {
                try await session.prepareTranslation()
                await MainActor.run { model.notice = "언어 준비 완료. 자동 통역을 시작합니다."; model.start() }
            } catch { await MainActor.run { model.notice = "언어 준비 실패: " + error.localizedDescription } }
        }
        .safeAreaInset(edge:.top,spacing:0) {
            if !model.notice.isEmpty {
                HStack(alignment:.top) {
                    Image(systemName:"info.circle.fill").foregroundStyle(.blue)
                    Text(model.notice).font(.footnote).frame(maxWidth:.infinity,alignment:.leading)
                    Button { model.notice = "" } label: { Image(systemName:"xmark").font(.caption.bold()).padding(7) }.accessibilityLabel("알림 닫기")
                }.padding(12).background(.regularMaterial)
            }
        }
        .sheet(item:$presented) { entry in
            VStack(spacing:24) {
                Text(entry.target.title).font(.headline).foregroundStyle(.secondary)
                Spacer(); ScrollView { Text(entry.translated).font(.system(size:44,weight:.bold)).multilineTextAlignment(.center).frame(maxWidth:.infinity) }
                Spacer(); Button { model.replay(entry) } label: { Label("음성 재생",systemImage:"speaker.wave.2.fill").frame(maxWidth:.infinity) }.buttonStyle(.borderedProminent)
                Button("닫기") { presented = nil }
            }.padding(28)
        }
    }
    var live: some View {
        ScrollView {
            VStack(spacing:14) {
                HStack {
                    VStack(alignment:.leading,spacing:2) { Text("Lingua Live").font(.system(size:29,weight:.heavy,design:.rounded)); Text("AI 실시간 통역").foregroundStyle(.secondary).font(.caption) }
                    Spacer(); Label(model.translator == .apple ? "기기 내 번역" : "Google",systemImage:"shield.lefthalf.filled").font(.caption.weight(.semibold)).foregroundStyle(.teal)
                }
                HStack {
                    languagePicker("내 언어",selection:$model.mine)
                    Button { model.swap() } label: { Image(systemName:"arrow.left.arrow.right").font(.title3).padding(11).background(.thinMaterial,in:Circle()) }
                    languagePicker("상대 언어",selection:$model.theirs)
                }.padding(14).background(.thinMaterial,in:RoundedRectangle(cornerRadius:20))
                .disabled(model.desired || model.preparing)
                Picker("통역 방향",selection:$model.direction) {
                    ForEach(Direction.allCases.filter { model.recognizer != .apple || $0 != .auto }) { Text($0.title).tag($0) }
                }.pickerStyle(.segmented).onChange(of:model.direction) { _,_ in if model.desired { model.stop(); model.start() } }
                VStack(alignment:.leading,spacing:14) {
                    HStack(spacing:14) {
                        ZStack {
                            Circle().fill(.white.opacity(0.10)).frame(width:76,height:76)
                            Circle().stroke(.white.opacity(0.18),lineWidth:1).frame(width:76,height:76)
                            HStack(spacing:3) { ForEach(0..<9,id:\.self) { index in Capsule().fill(model.state == "듣는 중" ? Color.mint : Color.white.opacity(0.6)).frame(width:3,height:6 + CGFloat(max(0,min(1,model.level*22)))*CGFloat(16+(index%4)*7)) } }
                        }
                        VStack(alignment:.leading,spacing:5) {
                            Text(model.state).font(.title2.bold())
                            Text(model.detail).font(.caption).foregroundStyle(.white.opacity(0.72)).fixedSize(horizontal:false,vertical:true)
                        }
                        Spacer(minLength:0)
                    }
                    HStack { Image(systemName:"headphones"); Text(model.outputRoute).lineLimit(1); Spacer(); Text("입력 \(Int(20*log10(max(model.level,0.00001)))) dBFS").monospacedDigit() }.font(.caption).foregroundStyle(.white.opacity(0.8))
                    if model.needLanguages {
                        Button("Apple 번역 언어 준비") {
                            model.stop()
                            if prepare?.source == model.mine.translationLanguage && prepare?.target == model.theirs.translationLanguage { prepare?.invalidate() }
                            else { prepare = .init(source:model.mine.translationLanguage,target:model.theirs.translationLanguage) }
                        }.buttonStyle(.borderedProminent).frame(maxWidth:.infinity)
                    }
                    Button { if model.desired || model.preparing { model.stop() } else { model.start() } } label: {
                        Label(model.desired || model.preparing ? "일시정지" : "자동 통역 시작",systemImage:model.desired || model.preparing ? "pause.fill":"mic.fill").font(.headline).frame(maxWidth:.infinity).padding(.vertical,8)
                    }.buttonStyle(.borderedProminent).tint(.blue)
                }.padding(18).foregroundStyle(.white).background(LinearGradient(colors:[Color(red:0.07,green:0.13,blue:0.24),Color(red:0.11,green:0.25,blue:0.41)],startPoint:.topLeading,endPoint:.bottomTrailing),in:RoundedRectangle(cornerRadius:24))
                HStack {
                    Toggle("양쪽 번역 자동 재생",isOn:$model.speakBoth).font(.subheadline)
                    Button { model.testOutput() } label: { Image(systemName:"speaker.wave.2").padding(6) }.buttonStyle(.bordered).disabled(model.preparing || model.state == "음성 인식 중" || model.state == "번역 중")
                }.padding(12).background(.thinMaterial,in:RoundedRectangle(cornerRadius:16))
                HStack { Text("최근 대화").font(.headline); Spacer(); Button("전체 기록") { tab = 1 }.font(.subheadline) }
                if !model.interim.isEmpty && model.state != "듣는 중" { Text(model.interim).font(.callout).foregroundStyle(.secondary).frame(maxWidth:.infinity,alignment:.leading) }
                if model.entries.isEmpty { Text("대화가 시작되면 번역이 여기에 표시됩니다.").foregroundStyle(.secondary).frame(maxWidth:.infinity,minHeight:100) }
                ForEach(Array(model.entries.suffix(3).reversed())) { entry in bubble(entry) }
                HStack {
                    TextField("직접 입력하여 번역",text:$text).textFieldStyle(.roundedBorder)
                    Button("번역") { model.submit(text); text = "" }.buttonStyle(.borderedProminent).disabled(model.preparing || text.trimmingCharacters(in:.whitespaces).isEmpty)
                }
            }.padding(16)
        }.toolbar(.hidden,for:.navigationBar)
    }
    func languagePicker(_ title:String,selection:Binding<Language>) -> some View {
        VStack(alignment:.leading,spacing:3) {
            Text(title).font(.caption).foregroundStyle(.secondary)
            Picker(title,selection:selection) { ForEach(Language.allCases) { Text($0.title).tag($0) } }.labelsHidden().frame(maxWidth:.infinity,alignment:.leading)
        }.frame(maxWidth:.infinity,alignment:.leading)
    }
    func bubble(_ entry:Entry) -> some View {
        VStack(alignment:.leading,spacing:8) {
            Text("\(entry.source == model.mine ? "나" : "상대방") · \(entry.source.title) → \(entry.target.title)").font(.caption.weight(.medium)).foregroundStyle(.secondary)
            Text(entry.original).font(.subheadline).foregroundStyle(.secondary)
            Text(entry.translated).font(.system(size:24,weight:.semibold)).textSelection(.enabled)
            if let back = entry.back { Text("역번역: "+back).font(.caption).foregroundStyle(.secondary) }
            HStack {
                Button { model.replay(entry) } label: { Label("듣기",systemImage:"speaker.wave.2") }.disabled(model.preparing || model.state == "음성 인식 중" || model.state == "번역 중")
                Button { presented = entry } label: { Label("크게 보기",systemImage:"arrow.up.left.and.arrow.down.right") }
            }.buttonStyle(.bordered).font(.caption)
        }.padding(15).frame(maxWidth:.infinity,alignment:.leading).background(.thinMaterial,in:RoundedRectangle(cornerRadius:18))
    }
    var history: some View {
        ScrollView { LazyVStack(spacing:12) {
            if model.entries.isEmpty { ContentUnavailableView("대화 기록 없음",systemImage:"text.bubble") }
            ForEach(model.entries.reversed()) { bubble($0) }
        }.padding() }.navigationTitle("대화 기록").toolbar {
            ShareLink(item:model.exportText) { Image(systemName:"square.and.arrow.up") }.disabled(model.entries.isEmpty)
            Button(role:.destructive) { clearConfirm = true } label: { Image(systemName:"trash") }.disabled(model.entries.isEmpty)
        }.confirmationDialog("모든 대화를 삭제할까요?",isPresented:$clearConfirm,titleVisibility:.visible) { Button("삭제",role:.destructive) { model.clear() } }
    }
    var devices: some View {
        Form {
            Section("오디오 경로") {
                LabeledContent("실제 마이크",value:model.inputRoute)
                LabeledContent("실제 출력",value:model.outputRoute)
                Picker("선호 마이크",selection:$model.inputChoice) {
                    Text("iOS 자동 선택").tag("")
                    ForEach(model.ports) { Text($0.label).tag($0.id) }
                    if !model.inputChoice.isEmpty && !model.ports.contains(where:{$0.id == model.inputChoice}) { Text("이전 기기 (미연결)").tag(model.inputChoice) }
                }.onChange(of:model.inputChoice) { _,_ in if model.desired { model.stop(); model.start() } }
                Button("오디오 경로 확인") { model.testRoute() }.disabled(model.preparing || model.state == "음성 인식 중" || model.state == "번역 중")
                Button("이어폰·안경 소리 테스트") { model.testOutput() }.disabled(model.preparing || model.state == "음성 인식 중" || model.state == "번역 중")
                ProgressView(value:Double(min(1,model.level*20)))
                Text("입력 레벨 \(Int(20*log10(max(model.level,0.00001)))) dBFS · 통역 중 측정").font(.caption).foregroundStyle(.secondary)
                Toggle("작은 목소리 우선",isOn:$model.sensitive).onChange(of:model.sensitive) { _,_ in if model.desired { model.stop();model.start() } }
            }
            Section("안경 사진 번역") {
                Text("AIBuds에서 촬영한 사진을 아이폰 사진 보관함에 저장한 후 선택하세요. 글자 인식은 기기에서 처리합니다.").font(.footnote).foregroundStyle(.secondary)
                PhotosPicker(selection:$photo,matching:.images) { Label("사진 선택",systemImage:"photo") }.disabled(scanning)
                if scanning { ProgressView("사진 속 글자 인식 중") }
                if !photoStatus.isEmpty { Text(photoStatus).font(.caption).foregroundStyle(.secondary) }
                TextField("인식한 글자 (수정 가능)",text:$photoText,axis:.vertical).lineLimit(3...8)
                Button("사진 글자를 내 언어로 번역") { model.submit(photoText,source:model.theirs); tab = 0 }.disabled(photoText.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty || model.preparing || scanning)
                Text("사진의 언어는 통역 화면의 상대 언어 설정을 따릅니다.").font(.caption).foregroundStyle(.secondary)
            }.onChange(of:photo) { _,item in
                guard let item else { return }
                scanning = true; photoText = ""; photoStatus = ""
                let language = model.theirs == .zh ? "zh-Hans" : model.theirs.locale
                Task {
                    do {
                        guard let bytes = try await item.loadTransferable(type:Data.self), bytes.count <= 20*1024*1024 else { throw AppError.message("20MB 이하의 사진을 선택하세요.") }
                        photoText = try await Task.detached(priority:.userInitiated) {
                            let request = VNRecognizeTextRequest()
                            request.recognitionLevel = .accurate
                            request.usesLanguageCorrection = true
                            let supported = try request.supportedRecognitionLanguages()
                            if supported.contains(language) { request.recognitionLanguages = [language] }
                            try VNImageRequestHandler(data:bytes,options:[:]).perform([request])
                            return (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }.joined(separator:"\n")
                        }.value
                        photoStatus = photoText.isEmpty ? "글자를 찾지 못했습니다." : "인식 완료 · 글자를 확인한 후 번역하세요."
                    } catch { photoStatus = "OCR 실패: " + error.localizedDescription }
                    scanning = false
                }
            }
            Section("MT9 · OpenDot One 820 Pro") {
                Text("아이폰 설정의 Bluetooth에서 연결하고 오디오 경로를 확인하세요. HFP 연결에서는 마이크와 출력이 같은 기기로 묶일 수 있습니다.")
                Text("MT9 카메라·렌즈·배터리 직접 제어는 전용 SDK가 확인되지 않아 지원하지 않습니다.").font(.footnote).foregroundStyle(.secondary)
            }
        }.navigationTitle("AI 안경").onAppear { model.refreshRoutes() }
    }
    var settings: some View {
        Form {
            Section("AI 엔진") {
                Picker("음성 인식",selection:$model.recognizer) { ForEach(RecognizerChoice.allCases) { Text($0.title).tag($0) } }
                Picker("번역",selection:$model.translator) { ForEach(TranslatorChoice.allCases) { Text($0.title).tag($0) } }
                Text("Whisper 모델은 최초 다운로드 후 기기에서 실행됩니다. Apple 음성 인식은 선택한 하나의 언어만 인식하며 기기 내 지원이 필요합니다.").font(.footnote).foregroundStyle(.secondary)
                if model.translator == .google {
                    HStack { Group { if showKey { TextField("Cloud API 키",text:$key) } else { SecureField("Cloud API 키",text:$key) } }.textInputAutocapitalization(.never).autocorrectionDisabled(); Button { showKey.toggle() } label: { Image(systemName:showKey ? "eye.slash":"eye") } }
                    Button("키 저장") { model.notice = KeyStore.save(key.trimmingCharacters(in:.whitespacesAndNewlines)) ? "API 키를 저장했습니다." : "키 저장 실패" }
                    Button("키 삭제",role:.destructive) { key = ""; _ = KeyStore.save("") }
                    Text("Google Cloud 결제 계정과 Translation API Basic 키가 필요합니다. 무료 크레딧 초과 시 과금됩니다. 텍스트는 Google에 전송됩니다. 키는 기기 Keychain에 저장합니다.").font(.footnote).foregroundStyle(.secondary)
                }
                if model.translator == .apple {
                    Button("Apple 번역 언어 다운로드") {
                        model.stop(); tab = 0
                        if prepare?.source == model.mine.translationLanguage && prepare?.target == model.theirs.translationLanguage { prepare?.invalidate() }
                        else { prepare = .init(source:model.mine.translationLanguage,target:model.theirs.translationLanguage) }
                    }
                }
            }
            Section("자동 통역") {
                Toggle("앱 열 때 자동 시작",isOn:$model.autoStart)
                Toggle("양쪽 번역 음성 자동 재생",isOn:$model.speakBoth)
                Toggle("역번역 확인",isOn:$model.reverse)
            }
            Section("앱 정보") {
                LabeledContent("버전",value:"3.0.0 · Native Beta 1")
                Text("화면 잠금 시 녹음 세션 유지가 가능하도록 구성했지만, 통화·iOS 절전·오디오 경로 변경 등 시스템 상황에 따라 중단될 수 있습니다.").font(.footnote)
                Link("GitHub 프로젝트",destination:URL(string:"https://github.com/shepherdsdesk/shepherds-desk/tree/main/lingua-live-native")!)
            }
        }.navigationTitle("설정").onAppear { model.stop() }
    }
}
