# Lingua Live v3.2.0

블루투스 이어폰이나 AI 안경을 끼고 쓰는 통역 웹앱입니다. 설치 없이 휴대폰 브라우저에서 열립니다.

## 3.1 답하기와 한글 발음
- 상대방이 말을 멈추면 답장 후보 3개가 번역 아래에 바로 나옵니다(설정에서 끌 수 있음). 말이 이어지는 동안에는 요청하지 않고, 사용자가 후보를 소리 내어 읽은 문장에는 새 답장을 만들지 않습니다. 사용량 한도에 걸리면 1분 쉽니다.
- **다른 답** 또는 후보를 누르면 한글 발음, 상대방 언어, 뜻으로 보여줍니다. 하고 싶은 말을 한국어로 적어 발음을 받을 수도 있습니다.
- 내 말의 번역에는 한글 발음이 붙습니다(키가 있을 때). 기본 문장은 영어·일본어·중국어에 한해 키 없이도 나옵니다.
- js/reply.js: gemini-3.5-flash-lite에 JSON 형식으로 요청하며, 동시통역과 같은 키를 씁니다. 들은 문장과 직전 대화 최대 4개가 Google로 전송됩니다.

## 3.0에서 달라진 점
- **이어폰 동시통역**: 마이크를 끄지 않고 상대방 말을 계속 들으며 번역 음성을 이어서 재생합니다. Gemini 4 Live Translate(음성 대 음성)에 WebSocket으로 연결하며 사용자의 Google API 키가 필요합니다.
- **듣기 통역 / 대화 통역**: 듣기는 내 언어로만, 대화는 두 언어를 자동으로 구분해 양쪽으로 통역합니다. 대화 통역은 연결을 두 개 쓰므로 사용량도 두 배입니다.
- **이어폰·안경 / 휴대폰 스피커**: 스피커를 고르면 번역이 나오는 동안 마이크 입력을 무음으로 보내 되울림을 막습니다.
- **마주보기**: 화면을 위아래로 나눠 상대방 쪽 글자를 거꾸로 보여줍니다.
- **기기 점검**: 마이크를 켠 채 소리를 내어 실제 사용 때와 같은 경로를 확인하고, 휴대폰·이어폰 마이크를 고릅니다.
- **직접 입력**: 누른 버튼과 상관없이 입력한 글자의 언어에 맞춰 번역합니다.
- **외부 전송 동의**: 첫 실행 때 묻고, 답하기 전에는 듣기와 공개 번역을 시작하지 않습니다.
- 베트남어, 몽골어, 러시아어, 스페인어, 프랑스어, 태국어, 인도네시아어를 추가했습니다.

### 동시통역 구조
- js/live.js: 연결(LiveChannel), 자막 묶기(Captions), 세션 관리(LiveInterpreter). 연결 수명이 약 10분이라 8분 30초마다, 또는 서버의 goAway 신호에 새 연결로 바꿉니다. 끊기면 최근 5초 음성을 보관했다가 다시 보냅니다.
- js/live-audio.js, workers/mic.worklet.js: 16kHz PCM 100ms 전송, 24kHz 연속 재생, 마이크 선택.
- js/lang.js: 글자 종류로 언어 구분. 영어와 스페인어처럼 같은 글자를 쓰는 언어끼리는 구분하지 않습니다.
- 키는 lingua-live-key에 평문 저장합니다. "기억하기"를 끄면 탭을 닫을 때 지워집니다. 무료 등급의 내용은 Google 서비스 개선에 쓰일 수 있습니다.

### 검증 범위
단위 시험과, 가짜 마이크·가짜 서버를 쓴 Chromium 시험(tests/live-browser.cjs)을 통과했습니다. 실제 Google 서버, 실제 아이폰, 샥즈·에어팟·MT9에서는 아직 시험하지 않았습니다.

아래는 2.x에서 이어지는 기본 통역과 개인 API 설명입니다.

## 1. 실행
압축 해제 후 터미널에서:
```sh
cd lingua-live
python3 -m http.server 8080
```
Mac Safari 또는 Chrome에서 http://localhost:8080 을 엽니다. localhost는 개발용 보안 컨텍스트입니다. 파일을 더블 클릭하여 file://로 열지 마세요.

### iPhone 설치
GitHub에 새 저장소를 만들고 이 폴더 내부 전체 파일을 업로드합니다. Settings → Pages → Deploy from a branch → main / (root) → Save. 발급된 HTTPS 주소를 iPhone Safari에서 열고 공유 메뉴 → 홈 화면에 추가를 선택합니다. 파일 수정 시 sw.js VERSION을 변경합니다. 시험판 배포 경로: https://shepherdsdesk.github.io/shepherds-desk/lingua-live/ 기존 배포 파일이 있다면 폴더 내부 파일 전체를 교체하고 Safari를 재실행하세요. 기존 키/기록은 같은 출처의 localStorage에서 유지됩니다.

### Tailwind
즉시 실행을 위해 app.css 디자인과 utilities.css 로컬 유틸리티를 포함했습니다. CDN 없이 앱 셸이 실행됩니다. 실제 Tailwind CLI로 유틸리티를 다시 빌드하려면 인터넷이 가능한 개발환경에서:
```sh
npm install
npm run build:css
```
Tailwind 설정/입력은 tailwind.config.cjs 및 css/tailwind.css입니다. 핵심 화면 스타일은 app.css에 있습니다.

## 2. 사용법
1. iPhone 설정 → Bluetooth에서 오픈닷원 820 프로 또는 MT9 안경을 연결하고 통화/미디어 오디오가 해당 장치로 나오는지 확인합니다.
2. 앱을 열고 내 언어/상대방 언어를 지정합니다.
3. 앱을 열면 자동 듣기를 시도합니다. 최초 iOS 마이크 허용 또는 오디오 활성화가 필요하면 한 번만 화면을 터치하거나 자동 듣기 다시 연결을 누르세요. 상대방 → 나: 상대방 발언 인식 후 번역을 자동 음성 출력하고 자동 재인식합니다.
4. 나 → 상대방: 번역문을 상대에게 보여주고, 크게 보기로 전체 화면을 열거나 재생 버튼을 누릅니다. 역번역은 내 발언에 한해 표시됩니다.
5. 대화가 끝나면 자동 통역 일시정지 및 TXT 저장을 사용합니다. 수동으로 일시정지한 상태는 창을 전환해도 재개하지 않습니다.
6. 자동 양방향은 개인 API STT Soniox 또는 OpenAI whisper-1 선택 후 누르면 사용합니다. 두 언어를 지정해 두면 API가 감지한 발화 언어에 따라 번역 방향을 결정합니다. 불명확하거나 선택하지 않은 언어는 다시 발화하도록 안내합니다. 내 말까지 자동 재생하려면 설정에서 내 말도 자동 음성 재생을 활성화합니다. 무료 Web Speech는 지정 언어의 연속 자동 듣기이며 자동 언어 판별을 지원하지 않습니다.
7. 설정의 모드 전환 및 3개 엔진을 원하는 조합으로 지정합니다. 키/모델/리전/음성 ID는 제공자 콘솔에서 확인합니다.

## 3. 모듈 계약
- js/config.js: LANGS, PROVIDERS, FREE, engine(config,stage), cred(config,stage,provider); localStorage 설정/기록.
- js/adapters/stt.js: createSTT(provider,config) → { start({lang,onFinal,onInterim,onLevel,onError,onStatus}), stop() }; transcribe(provider, Float32Array, lang, config, progress)
- js/adapters/translation.js: translate(provider,text,from,to,config,progress) → Promise<string>.
- js/adapters/tts.js: synth(provider,text,lang,config) → Promise<void> (재생 완료까지); synthBlob → Blob.
- js/audio.js: 마이크 PCM 캡처, RMS, 리샘플링, WAV 인코딩, 첫 터치 오디오 컨텍스트 활성화, 음성 재생.
- js/handsfree.js: 앱 진입·권한·화면 전환에 따라 자동 마이크 시작과 일시정지, 언어 감지 결과의 방향 라우팅.
- js/pipeline.js: 입력/번역/재생 큐 직렬화, pause → output → resume, STT 오류 시 무료 STT로 전환, 번역/TTS 단계별 무료 폴백.
- js/services/api.js: request, llm, transport. 프록시 도입 시 이 모듈의 request를 변경하며 서버에서 제공자별 키를 보관합니다. proxyBase는 인증 및 허용 목록을 갖춘 별도의 서버 구현을 위한 연결 지점이지 동작하는 프록시 서버가 아닙니다.
- js/worker-client.js + workers/inference.worker.js: 작업별 별도 Worker와 캐시, q8 WASM 추론, 진행률/타임아웃.
- PWA manifest, 아이콘, service worker: 앱 셸 오프라인 캐시. API 데이터/키는 캐시에 넣지 않습니다.

## 4. 엔진별 세부 동작
| 단계 | 엔진 | 방식 |
|---|---|---|
| STT | Web Speech | 연속 인식 시도, 지원 시 중간 텍스트, onend 자동 재시작 |
| STT | Whisper-tiny | PCM 16kHz, 음성 구간별 Worker 추론 |
| STT | Soniox | 파일 업로드 → 비동기 작업 생성 → 완료 폴링 → 결과 및 임시 파일 삭제 시도 |
| STT | OpenAI | Whisper 오디오 전사 REST |
| STT | Azure | 단문 WAV REST (model 입력은 conversation 등 인식 경로) |
| 번역 | 무료 기본 | Translator API 우선, 미지원/실패 시 MyMemory 공개 엔드포인트 |
| 번역 | NLLB | 4개 언어 코드 매핑, Worker에서 q8 모델 추론 및 브라우저 캐시 |
| 번역 | Gemini / Claude / GPT | LLM API 요청, 선택 프리셋·용어집 반영 |
| TTS | 기기 내장 | SpeechSynthesis, 언어별 로컬 음성 우선 |
| TTS | Azure / OpenAI / ElevenLabs | API에서 오디오 Blob 수신, Web Audio 또는 HTMLAudio 재생 |

Web Speech는 브라우저의 음성 인식 서비스에 의존할 수 있어 네트워크가 필요합니다. 인식 실패 시 직접 입력을 이용할 수 있습니다. 브라우저 Translator API가 없으면 기본 모드는 MyMemory로 넘어가며, 공개 번역을 설정에서 해제할 수 있습니다. 무키 모드는 과금 API를 자동 호출하지 않습니다. 공개 서비스 이용량 제한, 오류, 번역 품질 편차가 있을 수 있습니다. LLM 외에는 프리셋/용어집의 의미 기반 반영을 보장하지 않습니다.

Cloud/Whisper STT는 발화 종료(약 0.75초 무음) 또는 최대 12초 단위의 구간 처리입니다. 클라우드용 STT는 토큰 스트리밍이 아니며 Soniox 비동기 방식은 실시간 대화에 다소 느릴 수 있습니다. STT 실패 시 이후 발화가 무료 인식기로 전환되며 실패한 녹음의 내용이 자동으로 보존되지는 않습니다. LLM 및 TTS 실패는 해당 발화에서 무료 엔진으로 재시도합니다.

## 5. iOS 제한/보안
- HTTPS 필수. Safari/홈 화면 PWA, iOS 버전에 따라 Web Speech 동작이 달라질 수 있습니다. 권한이 차단되면 Safari 설정을 확인하세요.
- Bluetooth 입출력 장치를 웹이 임의 선택하거나 상대/내 음성을 두 장치에 강제 분리할 수 없습니다. 실제 오디오 라우팅은 iOS에 맡깁니다. 마이크/이어폰/안경 동시 사용, 프로파일 및 음질은 하드웨어에 따라 다릅니다.
- 화면 유지 기능은 가능한 경우 Wake Lock API을 사용합니다. 화면을 끄거나 앱을 벗어나면 통역이 중단되며, 화면을 다시 열면 자동 듣기가 활성 상태였을 때 재연결을 시도합니다. 일시정지 선택 후에는 자동 재개하지 않습니다. 화면 잠금 또는 백그라운드에서 계속 듣는 기능은 지원하지 않습니다.
- Web Speech 파형은 소리 이벤트 기반 인식 상태 표시이며 실제 RMS는 Whisper/클라우드 PCM 캡처 시 제공됩니다.
- TTS 동안 인식을 중단하고 재생 완료 후 자동으로 재개합니다. 첫 번 터치에서 오디오 컨텍스트 잠금 해제를 시도하지만 iOS가 재생을 차단하면 음성 재생 버튼을 직접 눌러주세요.
- 최초 Whisper/NLLB 실행 시 Hugging Face와 CDN에 접근하고 모델을 다운로드합니다. 캐시 삭제/저장 쿼터/메모리 부족으로 재다운로드 또는 실패할 수 있습니다. NLLB 모델은 CC BY-NC 4.0 라이선스이므로 비상업 용도만 사용하세요.
- 키는 localStorage 평문 저장이며 비밀번호 마스킹은 암호화가 아닙니다. API 키가 실제 네트워크 요청에 노출될 수 있습니다. 공개 배포에는 서버 프록시 방식이 권장됩니다. CORS 정책상 브라우저 직통 연결이 막힐 수 있습니다. 호출은 각 계정의 비용/쿼터에 포함될 수 있습니다. 연결 테스트 역시 실제 요청(음성 생성 또는 인식)을 수행할 수 있습니다.
- 대화 및 원문은 기기 내에 저장되고 공개 번역/LLM/STT를 사용하면 해당 제공자에게 전송됩니다. 환자 정보, 비공개 목양 내용 등 민감한 대화는 승인된 서비스 없이 전송하지 마세요.
- 개인 API의 모델명/음성은 제공자 정책에 따라 바뀔 수 있습니다. 실제 키가 없으므로 3자 API 정상 응답은 검증되지 않았습니다.

## 6. 검증
```sh
npm test
# 별도 브라우저 테스트 (개발 환경에서):
npm install --no-save playwright
npx playwright install chromium
python3 -m http.server 8080
# 다른 터미널:
node tests/browser.cjs
```
Node 24에서 12개 단위 테스트 통과(설정, 언어 매핑, WAV, 브라우저 번역/공개 번역 제한, 폴백, TTS 전후 마이크 제어, 자동 시작과 사용자 일시정지, 화면 전환, 언어 라우팅).
JS 전체 구문 검사 통과. 브라우저 자동화 테스트는 제공 환경에 Chromium 실행 파일이 없어 실행되지 않았습니다. 실제 iPhone, Bluetooth 장치, 외부 API 및 모델 다운로드는 배포 후 기기 테스트가 필요합니다.

## 7. 참고 문서
- MDN SpeechRecognition: https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition
- Soniox Async STT: https://docs.soniox.com/stt/async/async-transcription
- Azure short audio REST: https://learn.microsoft.com/en-us/azure/ai-services/speech-service/rest-speech-to-text-short
- NLLB Transformers.js: https://huggingface.co/Xenova/nllb-200-distilled-600M

첫 공개 시험판에서는 브라우저 번역 모델이 설치되어 있지 않으면 곧바로 MyMemory를 시도하며, 공개 번역이 늦거나 실패한 경우 오류를 표시합니다. 인사·감사 등 7개 내장 정형 문장은 정확히 일치할 때만 네트워크 없이 번역합니다. 일반 문장 번역을 대체하지 않습니다.


## 2.0 화면 및 자동 업데이트
- 자동 듣기 상태와 새 번역문을 중심으로 디자인했습니다. 하단 통역/기록/문장/설정으로 이동하며 대화 기록은 동일 기기에 유지합니다. 라이트/다크/시스템 테마를 상단에서 전환합니다.
- 서비스 워커가 새 버전을 다운로드하면 앱 상단의 업데이트 배너가 표시됩니다. 60초마다, 앱 복귀/네트워크 연결 시 자동 확인합니다. 통역 중에는 자동 적용하지 않으며, 일시정지 상태에서 자동 적용하거나 지금 적용을 선택할 수 있습니다. 나중에를 누르면 현재 실행 중 자동 적용을 보류합니다.
- 앱이 닫힌 동안의 OS 푸시 알림은 제공하지 않습니다. 앱을 열거나 복귀했을 때 업데이트를 확인합니다.
- 1.x에서 처음 전환할 때는 기존 서비스 워커가 남아 있을 수 있습니다. Safari/PWA를 완전히 종료 후 재실행하거나 새 버전 배너를 적용하세요. 2.0 이후 SW 버전을 변경하고 변경 파일 전체를 커밋하면 자동 업데이트 흐름이 동작합니다.

## 2.1 AI 안경
- 안경 탭에서 MT9 / OpenDot / 기타 Bluetooth 기기를 선택합니다. 선택은 기기별 안내용이며 실제 Bluetooth 연결을 뜻하지 않습니다.
- iPhone에서 기기를 Bluetooth로 연결하고 제어 센터에서 출력을 선택한 뒤 출력 테스트를 실행합니다. 마이크 테스트는 3초 입력 레벨과 브라우저가 공개한 이름만 표시합니다. 실제 HFP 경로는 iOS가 선택합니다.
- AIBuds로 촬영한 사진을 사진 보관함에 저장하고 사진 선택 → 언어 선택 → 글자 읽기 → 수정 → 번역 → 음성 듣기 순서로 사용합니다. Tesseract.js 5.1.1 CDN 및 Worker 언어 모델 다운로드가 필요하며 이미지 인식은 브라우저에서 수행합니다. 번역 엔진에 따라 텍스트는 외부 전송될 수 있습니다.
- 개인 API 모드에서는 설정된 LLM으로 질문할 수 있고, Gemini 선택 시 JPEG/PNG/WebP 8MB 이하 사진을 명시적 버튼으로 분석합니다. API 이용료 및 외부 전송에 유의하세요. 사진과 AI 응답은 대화 기록에 자동 저장하지 않습니다.
- 음성 테스트/OCR/음성 재생 중 자동 통역을 정지하고 가능한 경우 다시 시작합니다. 앱은 화면 잠금 상태의 상시 듣기, BLE 직접 연결, MT9 카메라 원격 제어, HUD 및 배터리 정보는 지원하지 않습니다.
- 참고: https://github.com/naptha/tesseract.js (OCR), https://github.com/Mentra-Community/LinkLingo-Miniapp 및 https://github.com/Mentra-Community/mentra-bluetooth-sdk-ios (별도 안경 플랫폼 사례, MT9 지원 확인되지 않음).

### 2.1 음성 출력 및 인식 개선
양쪽 번역 자동 음성 출력이 기본값으로 변경됩니다. 메인 화면에서 즉시 끌 수 있습니다. 처음 화면을 터치하면 Safari의 음성 합성 활성화를 시도하며, 소리 확인 버튼으로 실제 재생을 점검합니다. PCM 기반 인식 엔진에 대해서는 약한 발화 감지 및 주변 잡음 기반 문장 구분을 조절했습니다. Web Speech 자체 인식 기능이나 iOS Bluetooth 라우팅을 변경하는 기능은 아닙니다.
향후 실시간 스트리밍 엔진 후보: WhisperLiveKit (Apache-2.0 서버), whisper.cpp (MIT, Apple Silicon/iOS 네이티브), MentraOS LiveTranslationOnSmartGlasses (Mentra 전용). 별도 서버 또는 네이티브 앱이 필요하므로 현재 배포에서는 이 엔진을 연결하지 않았습니다.

## 2.2 Google Cloud 및 마이크
Google Cloud Translation Basic (NMT)을 개인 API 번역 엔진에 추가. Google Cloud 프로젝트에서 Cloud Translation API를 활성화하고 결제 계정과 제한된 API 키를 설정해야 합니다. 월 50만 자 크레딧 이후 과금됩니다. Google Cloud는 대화 요약/AI 질문을 지원하는 LLM과 별개입니다. Apple Translation framework는 Safari PWA에서 직접 호출할 수 없으므로 네이티브 앱 후보입니다.
안경 탭 마이크 점검은 5초, dBFS 레벨과 시스템이 공개한 입력 이름을 표시합니다. Web AudioSession 지원 브라우저에서 녹음용 세션을 요청하며, 마이크 목록/선택은 브라우저 노출 범위 안에서만 동작합니다. PCM STT (Whisper/개인 API)의 마이크 선택 및 감도 옵션과 최대 4배의 정규화가 추가됐습니다. Web Speech 자체는 지정 마이크/감도 적용이 불가능합니다. iOS가 출력 경로를 결정합니다.
