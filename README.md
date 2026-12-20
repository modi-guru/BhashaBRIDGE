# BhashaBridge

**Speak. Learn. Belong.**

An AI-powered regional language learning companion that helps people build confidence in everyday conversations across India. BhashaBridge combines interactive role-play, voice-based coaching, multilingual explanations and vocabulary practice to bridge the gap between learning a language and actually speaking it.

![Next.js](https://img.shields.io/badge/Next.js-Frontend-black) ![FastAPI](https://img.shields.io/badge/FastAPI-Backend-009688) ![Gemini](https://img.shields.io/badge/Gemini-Generative_AI-4285F4) ![Cloud Run](https://img.shields.io/badge/Google_Cloud-Cloud_Run-4285F4)

**[Live demo](https://bhashabridge-web-740793523929.asia-south1.run.app)** · [API documentation](https://bhashabridge-740793523929.asia-south1.run.app/docs)

> Developed as a hackathon prototype for Gemini 4 Sprints, December 2026. The demo runs on a temporary workshop cloud environment; availability is subject to credits and model access.

## Problem statement

People relocating to unfamiliar Indian cities often struggle with everyday interactions: renting accommodation, commuting, shopping and communicating with local residents. Conventional language learning resources may teach vocabulary without providing opportunities to practise realistic conversations. BhashaBridge provides a contextual, low-pressure environment to practise these interactions before encountering them in real life.

## Capabilities

- **Multilingual learning:** Marathi, Gujarati, Kannada and Tamil, with region-specific experiences.
- **Interactive role-play:** five everyday scenarios and twelve conversational roles.
- **Voice interaction:** push-to-talk recording, speech transcription and synthesized spoken replies.
- **Contextual coaching:** corrections, natural phrases, Hindi explanations, English translations and suggested replies.
- **Pronunciation assistance:** Hindi and English pronunciation guidance.
- **Language Essentials:** 1,076 bundled vocabulary entries across four languages, organized by category.
- **Spaced repetition:** browser-local learning progress and review scheduling.
- **Conversation export:** downloadable session transcripts.

### Supported languages

| Language | Code | Bundled vocabulary entries |
|---|---|---:|
| Marathi | `mr` | 300 |
| Gujarati | `gu` | 300 |
| Kannada | `kn` | 176 |
| Tamil | `ta` | 300 |
| **Total** | | **1,076** |

### Real-world scenarios

| Scenario | Available roles |
|---|---|
| Renting | Landlord, broker |
| Travel | Bus conductor, auto driver, cab driver |
| Local conversations | Local resident |
| Shopping | Grocery shopkeeper, medical store attendant, electronics salesperson |
| Emergencies | Hospital receptionist, police officer, helpful local |

Emergency role-play is educational practice, not an emergency response service.

## System architecture

```mermaid
flowchart TB
    U[User browser] -->|HTTPS: pages| FE
    U -->|HTTPS: JSON and audio API requests| BE
    FE -->|HTML and JavaScript| U
    subgraph GCP[Google Cloud - asia-south1]
        FE[Cloud Run: Next.js frontend]
        BE[Cloud Run: FastAPI backend]
        SM[Secret Manager]
        BE --> SESSION[In-memory conversation sessions]
        BE --> VOCAB[Bundled vocabulary JSON]
        SM -->|Runtime secret injection| BE
    end
    U --> LS[Browser localStorage: review progress]
    BE -->|Role-play and coaching| LLM[Gemini text generation]
    BE -->|Audio transcription| STT[Gemini speech-to-text]
    BE -->|Speech synthesis| TTS[Gemini text-to-speech]
```

The browser calls the backend directly rather than routing API requests through the Next.js server. The public backend URL is embedded into the frontend at build time. FastAPI CORS configuration allows the deployed frontend origin and local development origins.

### Component responsibilities

| Component | Responsibility |
|---|---|
| Next.js / React | Regional pages, conversation UI, recording, audio playback and vocabulary experience |
| FastAPI / Uvicorn | HTTP APIs, request validation, session orchestration and Gemini integration |
| Gemini text model | Context-aware role-play and structured learning feedback |
| Gemini STT | Converts recorded speech into text |
| Gemini TTS | Generates spoken audio for learning and conversation |
| In-memory session store | Maintains conversation context within a backend process |
| Vocabulary JSON | Bundled learning content without text-generation calls for vocabulary retrieval |
| Browser localStorage | Device-local spaced repetition progress |
| Cloud Run | Managed container execution for frontend and backend |
| Secret Manager | Runtime injection of the backend Gemini API key |
| Cloud Build | Repository-triggered builds and deployment |

### Voice conversation flow

```mermaid
sequenceDiagram
    actor User
    participant UI as Browser UI
    participant API as FastAPI
    participant AI as Gemini APIs
    User->>UI: Select language, scenario and role
    UI->>API: POST /sessions
    API->>AI: Generate opening role-play response
    AI-->>API: Structured learning feedback
    API-->>UI: Session ID and response
    User->>UI: Record spoken reply
    UI->>API: POST /voice/transcribe
    API->>AI: Transcribe audio
    AI-->>API: Transcript
    API-->>UI: Transcript
    UI->>API: POST /chat with session ID and message
    API->>AI: Generate contextual reply
    AI-->>API: Reply and coaching feedback
    API-->>UI: Structured response
    UI->>API: POST /voice/speak
    API->>AI: Synthesize speech
    AI-->>API: Audio
    API-->>UI: Audio response
    UI-->>User: Display feedback and play audio
```

## Technology stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS, Lucide icons |
| Backend | Python 3.13, FastAPI, Uvicorn, Pydantic |
| AI integration | Google Gen AI SDK, Gemini text generation, transcription and TTS |
| Storage | In-memory Python sessions, JSON vocabulary files, browser localStorage |
| Cloud | Google Cloud Run, Cloud Build, Artifact Registry, Secret Manager, IAM |
| Source control | Git and GitHub |

## Repository structure

```text
BhashaBRIDGE/
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── gemini_service.py
│   │   ├── voice_service.py
│   │   ├── prompts.py
│   │   ├── languages.py
│   │   └── vocabulary/
│   ├── scripts/
│   ├── requirements.txt
│   ├── Procfile
│   └── .python-version
├── frontend/
│   ├── app/
│   │   ├── page.tsx
│   │   ├── explore/
│   │   └── [language]/
│   ├── components/
│   ├── config/
│   ├── lib/
│   ├── public/
│   ├── next.config.ts
│   ├── package.json
│   └── package-lock.json
└── README.md
```

## API reference

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | Application health |
| GET | `/languages` | Supported languages |
| GET | `/scenarios` | Available role-play scenarios |
| POST | `/sessions` | Create a conversation session |
| POST | `/chat` | Continue a conversation |
| GET | `/sessions/{session_id}/download` | Export a transcript |
| POST | `/voice/transcribe` | Transcribe uploaded audio |
| POST | `/voice/speak` | Generate speech from text |
| GET | `/languages/{language}/vocabulary/categories` | List vocabulary categories |
| GET | `/languages/{language}/vocabulary?category=greetings` | Retrieve vocabulary by category |

Interactive OpenAPI documentation is available at `/docs`.

Example session creation:

```bash
curl -X POST http://127.0.0.1:8000/sessions \
  -H 'Content-Type: application/json' \
  -d '{"language":"mr","scenario_id":"renting","role_id":"landlord"}'
```

## Local development

### Prerequisites

- Python 3.13
- Node.js and npm compatible with the frontend dependencies
- A Google AI Studio API key with access to the configured models
- A browser with microphone support

### Backend

```bash
git clone https://github.com/modi-guru/BhashaBRIDGE.git
cd BhashaBRIDGE/backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
```

Create `backend/.env` locally (never commit the API key):

```dotenv
GEMINI_API_KEY=your_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_STT_MODEL=gemini-transcribe-1
GEMINI_TTS_MODEL=gemini-3.8-flash-tts
GEMINI_TTS_VOICE=Fola
```

These are the prototype's configured model identifiers; access and availability may vary by account. Substitute compatible models if necessary.

```bash
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Verify with `curl http://127.0.0.1:8000/health`.

### Frontend

In a separate terminal, from the repository root:

```bash
cd frontend
npm ci
printf '%s\n' 'NEXT_PUBLIC_API_URL=http://127.0.0.1:8000' > .env.local
npm run dev
```

Open [http://localhost:4173](http://localhost:4173).

To validate a production build:

```bash
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000 npm run build
npm start -- --port 4173
```

## Cloud deployment

The prototype uses two independent Cloud Run services in Mumbai (`asia-south1`). Source deployments use Google Cloud Buildpacks, without requiring custom Dockerfiles.

```mermaid
flowchart LR
    GH[GitHub main branch] --> CB[Cloud Build triggers]
    CB -->|backend context| AR[Artifact Registry]
    CB -->|frontend context| AR
    AR --> API[Cloud Run: bhashabridge]
    AR --> WEB[Cloud Run: bhashabridge-web]
    SM[Secret Manager] --> API
```

| Setting | Backend | Frontend |
|---|---|---|
| Service | `bhashabridge` | `bhashabridge-web` |
| Build context | `backend` | `frontend` |
| Startup | Uvicorn via Procfile | `npm start` |
| Container port | 8080 via `PORT` | 8080 via `PORT` |
| API key | Secret Manager | Not required |
| API connectivity | `FRONTEND_URL` at runtime | `NEXT_PUBLIC_API_URL` at build time |

### Deployment procedure

1. Connect the GitHub repository to Cloud Run and select Google Cloud Buildpacks with the `backend` build context.
2. Configure Gemini model variables and inject `GEMINI_API_KEY` from Secret Manager. Grant the backend runtime service account secret access.
3. Deploy the backend and verify `/health` and `/scenarios`.
4. Configure the frontend's public backend URL before building, using `frontend/.env.production` or an equivalent build-time variable.
5. Deploy a second Cloud Run service using the `frontend` context and `npm start`.
6. Set the backend runtime `FRONTEND_URL` to the exact frontend HTTPS origin, without a path, and redeploy.
7. Verify CORS, scenario retrieval, vocabulary, conversation creation, transcription, audio playback and transcript export.

Cloud Run manages revisions, HTTPS endpoints and instance scaling. Request-based billing and scale-to-zero are suitable for a small demonstration, but instance limits do not guarantee a spending cap. Repository triggers may rebuild both services on changes to `main` unless path filters are configured.

## Security and privacy

- Gemini credentials remain on the backend; cloud deployment uses Secret Manager and IAM.
- Local secret files should remain excluded from Git. The public frontend API URL is not a secret.
- HTTPS protects traffic in transit through Cloud Run endpoints.
- CORS restricts browser access to configured origins; it is not authentication.
- The prototype does not intentionally persist raw audio in application storage. Audio and text are sent to the configured AI provider for processing; provider retention policies apply.
- The public demo does not currently implement user authentication or application-level rate limiting. Do not submit sensitive personal information.

## Current limitations

- Conversation sessions are process-local and may be lost on restarts, redeployments or scale-to-zero. Multiple backend instances do not share session state.
- AI responses can occasionally drift into the wrong language; intermittent mismatches have been observed and the root cause remains under investigation.
- Kannada vocabulary coverage is smaller than the other supported languages.
- Learning progress is browser-local, without cross-device synchronization.
- Voice interaction is turn-based, not a continuous real-time audio stream.
- Temporary workshop credits and model availability can affect the hosted demo.
- Production load testing, automated regression coverage and reliability targets have not yet been established.

## Engineering roadmap

The following are planned improvements, not claims of existing production functionality.

| Priority | Planned improvement |
|---|---|
| Reliability | Enforce target-language response validation, bounded retries and language-switch regression tests |
| State management | Persistent session storage, expiration and concurrency-safe session handling |
| Security | Authentication, rate limiting, quotas and least-privilege service identities |
| Delivery | Path-filtered CI/CD, automated tests, dependency and container scanning |
| Infrastructure | Reproducible infrastructure as code and separate environments |
| Observability | Structured logs, request tracing, latency/error metrics and AI quality indicators |
| SRE | Define SLIs/SLOs, run load tests, document recovery and rollback procedures |
| Product | Complete vocabulary coverage, improve pronunciation coaching and add languages |

## Project status

Working cloud-hosted hackathon MVP with frontend and backend deployed separately. End-to-end reliability and production hardening remain ongoing engineering work.

---

**BhashaBridge — Speak. Learn. Belong.**
