# Kanana Vision Talk

음성 + 카메라 기반 멀티모달 AI 웹앱.  
사용자가 말로 질문하면 카메라로 주변을 촬영하고, 그 장면을 AI가 이해한 뒤 음성으로 설명해줍니다.

## 기술 스택

- **Next.js 14** (App Router)
- **TypeScript**
- **Kanana API** (KakaoCloud — OpenAI 호환)
- Web Speech API (STT / TTS)
- MediaDevices API (카메라 / 마이크)

## 주요 기능

| 기능 | 설명 |
|------|------|
| 카메라 프리뷰 | 후면 카메라 우선, 실시간 스트리밍 |
| 음성 입력 | Push-to-talk — 버튼을 누르는 동안 녹음, 떼면 자동 분석 |
| 이미지 캡처 | Canvas 기반 캡처, 수동 캡처 버튼도 제공 |
| AI 분석 | 이미지 + 질문을 Kanana API에 전송 |
| 음성 출력 | SpeechSynthesis로 응답을 자동 낭독 |

## 상태 흐름

```
idle → listening → capturing → loading → result
```

## 프로젝트 구조

```
kanana-vision-talk/
├── app/
│   ├── api/vision/route.ts      # Kanana API 호출 엔드포인트
│   ├── components/
│   │   ├── Camera.tsx           # 카메라 프리뷰 + 이미지 캡처
│   │   ├── VoiceInput.tsx       # 마이크 버튼 (STT + MediaRecorder)
│   │   └── Result.tsx           # AI 응답 표시 + TTS
│   ├── globals.css              # iOS 미니멀 다크 디자인
│   ├── layout.tsx
│   └── page.tsx                 # 메인 페이지 (상태 관리)
└── types/
    └── speech.d.ts              # Web Speech API 타입 선언
```

## 시작하기

### 1. 의존성 설치

```bash
npm install
```

### 2. 환경변수 설정

```bash
cp .env.local.example .env.local
```

`.env.local` 파일을 열어 Kanana API 키를 입력합니다.

```env
KANANA_API_KEY=your_api_key_here
KANANA_BASE_URL=https://kanana-o.a2s-endpoint.kr-central-2.kakaocloud.com/v1
KANANA_MODEL=kanana-o
```

> API 키가 없으면 mock 응답을 반환합니다. 기능 확인용으로 그냥 실행해도 됩니다.

### 3. 개발 서버 실행

```bash
npm run dev
```

브라우저에서 `http://localhost:3000` 접속.  
모바일에서 테스트하려면 같은 Wi-Fi 환경에서 PC IP로 접속하거나 ngrok 등을 사용하세요.

## Kanana API 연동 구조

Python 레퍼런스 코드를 Next.js API Route로 포팅했습니다.

```
Client                      Server (route.ts)            Kanana API
  │                               │                           │
  │── POST /api/vision ──────────>│                           │
  │   { image: base64, question } │                           │
  │                               │── chat/completions ──────>│
  │                               │   image_url (raw base64)  │
  │                               │   text (질문)             │
  │                               │<── { text } ─────────────│
  │<── { text } ─────────────────│                           │
```

오디오 응답이 필요한 경우 `route.ts`의 payload에 `modalities: ["text", "audio"]`를 추가하면 Kanana에서 PCM 오디오 청크를 반환합니다.

## 브라우저 지원

| 기능 | Chrome (Android) | Safari (iOS) |
|------|:---:|:---:|
| 카메라 | ✅ | ✅ |
| SpeechRecognition (STT) | ✅ | ✅ |
| SpeechSynthesis (TTS) | ✅ | ✅ |
| MediaRecorder | ✅ | ✅ (iOS 14.3+) |

> HTTPS 환경에서만 카메라/마이크 권한을 요청할 수 있습니다. (localhost 제외)
