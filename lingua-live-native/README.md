# Lingua Live 3.0 Native · Beta 1

iPhone 전용 SwiftUI 앱. 기존 GitHub Pages 웹앱(lingua-live)은 별도로 유지합니다.

## Xcode 설치 및 아이폰 실행
1. Xcode 26 이상이 설치된 Mac에서 이 폴더의 **LinguaLiveNative.xcodeproj**를 더블클릭합니다.
2. Swift Package Dependencies가 완료될 때까지 기다립니다. WhisperKit (Argmax OSS Swift v1.0.0) 및 폰에서 사용할 모델은 인터넷 다운로드가 필요합니다.
3. Xcode 상단 메뉴 Xcode → Settings → Accounts에서 Apple 계정으로 로그인합니다.
4. 프로젝트 파란 아이콘 → TARGETS: LinguaLiveNative → Signing & Capabilities → Automatically manage signing 활성화, Team에 자신의 Personal Team을 선택합니다. Bundle Identifier 충돌 시 본인 이름을 포함한 고유 ID로 바꾸세요.
5. USB로 iPhone을 연결하고 Mac/기기에서 신뢰를 승인합니다. iOS 26 이상 필요. iPhone의 설정 → 개인정보 보호 및 보안 → 개발자 모드에서 개발자 모드를 켜고 필요한 재시작을 진행합니다.
6. Xcode 상단 실행 대상에서 해당 iPhone을 선택하고 ▶ Run(⌘R)을 누릅니다. 첫 빌드는 패키지 다운로드·기기 준비로 오래 걸릴 수 있습니다. 앱이 뜨면 마이크 권한을 허용합니다.
7. 무료 Apple 계정은 기기 설치의 프로비저닝이 7일 만료됩니다. 동일 Bundle ID와 Team으로 Xcode에서 다시 Run하면 일반적으로 앱 데이터가 유지됩니다. 앱을 삭제하지 마세요.

## 사용 방법
- 기본 무료 Apple Translation 엔진: 첫 실행 시 'Apple 번역 언어 준비'를 눌러 한·영 등 선택한 언어를 다운로드합니다. 이후 선택한 두 언어로 통역합니다. 한국어/영어/일본어/중국어(간체) 지원은 iOS 언어 가용성에 따라 확인합니다.
- Whisper Base는 다국어 모델이며 첫 실행 시 모델 다운로드/컴파일이 필요합니다. 작은 모델로 시작한 후 설정에서 Small로 바꿔 비교하세요. 자동 양방향은 Whisper가 판별한 언어가 설정된 두 언어 중 하나일 때만 진행합니다. 발화 단위 VAD 기반이며 완전 동시통역이 아닙니다.
- Apple 음성 인식 옵션은 기기 내 인식 지원 및 권한이 필요하고 지정한 단일 언어 방향으로 동작합니다. 음성분석 결과가 좋지 않으면 Whisper Small 또는 다른 마이크로 시험하세요.
- 아이폰 Bluetooth 설정에서 MT9 또는 OpenDot One 820 Pro를 연결. 안경 탭의 오디오 경로 확인을 눌러 실제 입력 및 출력 장치를 확인. HFP 입력·출력은 iOS가 함께 변경할 수 있으며 A2DP는 재생 전용입니다. 출력 기기가 맞는지 실제 음성을 들어 확인하세요. 작은 목소리 우선 모드는 VAD 감도를 높이고 녹음 음성을 최대 4배까지 제한 증폭합니다.
- 상대방의 말과 내 말의 번역이 모두 자동 재생됩니다. 스피커 재생 중에는 녹음 엔진이 멈추며 끝나면 재개합니다. 한 장치에서 동시에 Bluetooth와 스피커를 별개로 출력하는 기능은 지원하지 않습니다.
- AIBuds 사진을 사진 보관함에서 선택하면 Apple Vision OCR로 글자를 읽어 번역할 수 있습니다. 직접 수정 가능. MT9 원격 카메라·배터리·HUD 제어는 SDK를 확인하지 못해 미지원.
- Google Cloud Translation Basic은 선택형. 결제 계정과 API 키 필요, NMT 월 무료 크레딧 이후 과금. 키는 기기 Keychain에 저장하며 소스·GitHub에 넣지 않습니다. Apple 번역 언어가 다운로드되어 있으면 Google 실패 시 폴백합니다.
- 통역 기록은 아이폰 앱의 로컬 저장소(웹앱과 별개)에 저장되며 공유/삭제 가능. 사진은 자동 기록하지 않습니다. 통역 전 상대방에게 녹음을 알리고 동의를 받으세요.
- 백그라운드 오디오 모드를 선언했지만 잠금 상태 동작은 실기기 및 시스템 정책에 따라 달라집니다. 통화나 시스템 오디오 중단 시 정지하며 가능한 경우 재개합니다. 완전 상시 녹음은 보장하지 않습니다.
- 앱 업데이트는 GitHub에서 변경된 소스를 받아 Xcode에서 다시 빌드/설치합니다. iOS 네이티브 앱 자체가 실행 코드를 다운로드해 업데이트하지 않습니다. 무료 서명을 7일마다 갱신하는 제한도 동일합니다.

## 구조
- Models.swift: 언어, 엔진, 기록, Google 키(Keychain)
- AudioCapture.swift: AVAudioSession, AVAudioEngine, 적응형 RMS VAD, 16kHz PCM, 녹음 증폭
- Engines.swift: WhisperKit, Apple Speech, Apple TranslationSession, Google NMT
- Interpreter.swift: 권한, 시작/중지, 번역, TTS, 기록, 오디오 경로와 인터럽트
- MainView.swift: 통역, 기록, 안경/기기, 설정, 사진 OCR 및 언어 다운로드
- Info.plist: 음성, 마이크, 백그라운드 오디오 권한
- LinguaLiveNative.xcodeproj: iOS 26+, SwiftUI, 자동 서명, WhisperKit Swift Package

## 테스트 체크리스트 (실기기)
1. Xcode Build가 성공하는지 확인하고 마이크 권한 허용.
2. 언어 다운로드 후 Apple 번역으로 한→영, 영→한.
3. Whisper Base 첫 모델 로딩이 끝난 뒤 각 언어를 한 번씩 말해 자동 방향 인식.
4. MT9 및 이어폰을 하나씩 연결하여 실제 입력/출력 이름, dBFS, TTS 출력 확인.
5. 음성 재생 중 마이크 입력이 정지하고 종료 직후 재개되는지 확인.
6. 화면 잠금, 전화 수신, Bluetooth 전환 시의 동작 기록.
7. 사진 OCR, 기록 저장/공유, 구글 키 없는 상태의 오류 안내 확인.
8. 통역을 일시정지하면 실제 녹음이 종료되는지 확인.

검증 범위: 프로젝트 생성 및 파일 구조/권한/XML/패키지 참조 정적 확인. 작성 환경은 Linux이며 Xcode/iOS SDK가 없어 실제 Swift 빌드·실기기 테스트는 수행하지 못했습니다. Beta 1은 첫 기기 빌드에서 컴파일/API 호환 문제를 수정할 수 있습니다.

참고: https://github.com/argmaxinc/argmax-oss-swift (WhisperKit v1.0.0), https://developer.apple.com/documentation/translation/, https://developer.apple.com/documentation/avfaudio/avaudiosession.
