# SOP-03 · Live Session Control Room (Team 5 WebSocket + Team 2 Lifecycle REST)
**Owner:** Yishai | **AI Agent Scope:** `src/live-session/**` only

---

## Mission
You own the real-time control room — the most critical feature for therapists during active sessions. This module implements our **Locked Real-Time Split**:
- **Session Lifecycle (Start & End) via Team 2 REST (`apiClient`):** Session creation (`POST /api/v1/sessions`) and session termination (`POST /api/v1/sessions/:sessionId/end`) go strictly to Team 2.
- **Live Transcript & Live Steering via Team 5 WebSocket (`contract-2-therapist.md` v1.0.0):** Connects to `/ws/therapist?sessionId=<sessionId>` for inbound real-time transcripts and outbound covert `live_steering` instructions. **There is NO direct frontend connection to Team 3.**

---

## Allowed Directories
```
src/live-session/hooks/        ← WebSocket hook (Team 5 live transcript & steering)
src/live-session/components/   ← LiveTranscript, LiveSteeringInput
src/live-session/              ← LiveControlRoomPage.tsx
```

**FORBIDDEN:** Do not write to `src/core/`, `src/features/`, `src/components/`, or `src/types/`. Do NOT use third-party WebSocket libraries — use native `WebSocket` API only. Do NOT create a separate API client or env variable for Team 3.

---

## Business Requirements & Data Models (`contract-2-therapist.md` v1.0.0)

### Live Transcript
- **Real-Time Dialogue:** Must display the real-time conversation between the child and the AI character as it happens.
- **Schema Alignment:** Inbound messages are flat `TherapistTranscriptEvent` JSON objects (`sessionId`, `turnId?`, `speaker: 'CHILD' | 'CHARACTER' | 'SYSTEM'`, `text`, `animationTriggerId?`, `timestampMs`).
- **UI Representation:** Uses `LiveTranscriptItem[]` to render all 4 speaker variants in RTL Hebrew: `CHILD`, `CHARACTER` (with optional `animationTriggerId` badge), `SYSTEM`, and optimistic `THERAPIST_STEERING`.

### Live Steering (Covert Therapist Intervention)
- **Covert Real-Time Prompt Injection:** The therapist sends hidden free-text instructions (`instruction` — including any desired tone/topic guidance) via Team 5 WebSocket (`{ type: 'live_steering', sessionId, instruction, timestampMs }`) without the child seeing or hearing the intervention.
- **Optimistic UI:** Because Team 5 does not echo `live_steering` back, `sendSteering(instruction)` immediately appends a local `LiveTranscriptItem` with `speaker: 'THERAPIST_STEERING'` and renders it with a `"נשלח ✓"` confirmation badge.

---

## Rules

### WebSocket Hook (`useLiveSessionSocket`)
- Use native browser `WebSocket` API (no `socket.io`, `ws` package, etc.).
- Connect to: `${VITE_WS_BASE_URL}/ws/therapist?sessionId=${encodeURIComponent(sessionId)}` (Team 5).
- **Immediate Auth Frame on `onopen`:** Send `{ type: 'auth', sessionId, token, timestampMs: Date.now() }` using the token from `useAuthStore`.
- **NEVER send `session_start` or `session_end` over WebSocket.** Session start (`POST /api/v1/sessions`) and session end (`POST /api/v1/sessions/:sessionId/end`) go strictly to Team 2 via `apiClient`.
- Implement auto-reconnect with exponential backoff (up to 5 attempts) and expose `status: ConnectionStatus`, `messages: LiveTranscriptItem[]`, `sendSteering(instruction: string): boolean`, and `disconnect(): void`.
- Clean up (`ws.close()` + clear reconnect timers) on unmount.

### Inbound WebSocket Protocol (`TherapistTranscriptEvent` from Team 5)
Flat JSON objects (NO `type` or `payload` wrapper) following `@/types/websocket.types.ts`:
- `{ sessionId: string, turnId?: string, speaker: 'CHILD' | 'CHARACTER' | 'SYSTEM', text: string, animationTriggerId?: string, timestampMs: number }`

### Outbound WebSocket Protocol (`TherapistControlMessage` to Team 5)
Discriminated union following `@/types/websocket.types.ts`:
- `{ type: 'auth', sessionId: string, token: string, timestampMs: number }` — sent immediately on `onopen`
- `{ type: 'live_steering', sessionId: string, instruction: string, timestampMs: number }` — sent via `sendSteering(instruction)`
- `{ type: 'ping', sessionId: string, timestampMs: number }`
- `{ type: 'pong', sessionId: string, timestampMs: number }`

### Session Lifecycle Control (Team 2 REST via `apiClient`)
- **Start Session:** `POST /api/v1/sessions` (handled in Session Setup)
- **End Session:** `POST /api/v1/sessions/:sessionId/end` (via `apiClient.post(\`/sessions/${sessionId}/end\`)`)
  - Response: `Session` (with `status: 'COMPLETED'`)
  - After calling `/end`, call `disconnect()` on the WebSocket hook and navigate to `/history`.

### Live Transcript (`LiveTranscript`)
- Display `LiveTranscriptItem[]` in a scrollable list with auto-scroll to the latest message.
- Format `timestampMs` with `new Date(item.timestampMs).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', second: '2-digit' })`.
- Visually distinguish `CHILD`, `CHARACTER` (with optional `animationTriggerId` badge), `SYSTEM`, and `THERAPIST_STEERING` ("נשלח ✓") entries.

### Live Steering Input (`LiveSteeringInput`)
- Accepts `onSendSteering: (instruction: string) => boolean` and `disabled?: boolean` (disabled whenever WS is not `'connected'`).
- Single free-text input for `instruction` (`Enter` to submit, `Shift+Enter` for newline). Clears input on successful send and shows confirmation feedback.
- Must NOT call `apiClient.post('/sessions/.../steering')`.

### TypeScript
- No `any`. Import all shared types from `@/types/websocket.types.ts` and `@/types/session.types.ts`.

---

## Team Contracts
- `LiveControlRoomPage` receives `sessionId` via `useParams`.
- `VITE_WS_BASE_URL` from `.env.local` — do not hardcode URLs.
- Session end calls `POST /sessions/:sessionId/end` on Team 2 REST, disconnects WS, and navigates to `/history`.
