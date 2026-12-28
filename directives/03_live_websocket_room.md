# SOP-03 · Live Session Control Room (Team 2 WebSocket + Team 2 REST)
**Owner:** Yishai | **AI Agent Scope:** `src/live-session/**` only

---

## Mission
You own the real-time control room — the most critical feature for therapists during active sessions. All communication goes strictly through **Team 2** (no direct connection to Team 3 or Team 5):
- **Session Lifecycle & Live Steering via Team 2 REST (`apiClient`):**
  - Session creation: `POST /api/v1/sessions` (in Session Setup)
  - Session details: `GET /api/v1/sessions/{sessionId}`
  - Covert live steering: `POST /api/v1/sessions/{sessionId}/steering` (`{ instruction }`)
  - Session termination: `POST /api/v1/sessions/{sessionId}/end`
- **Live Transcript via Team 2 WebSocket (plain JSON, no STOMP):**
  - Connects to `${VITE_WS_BASE_URL}/ws/sessions/${encodeURIComponent(sessionId)}` (default `wss://team2-core-data-service-production.up.railway.app`).

---

## Allowed Directories
```
src/live-session/hooks/        ← WebSocket hook (Team 2 live transcript)
src/live-session/components/   ← LiveTranscript, LiveSteeringInput
src/live-session/              ← LiveControlRoomPage.tsx
```

**FORBIDDEN:** Do not write to `src/core/`, `src/features/`, `src/components/`, or `src/types/`. Do NOT use third-party WebSocket libraries (no STOMP, no `socket.io`) — use native `WebSocket` API only.

---

## Team 2 Live WebSocket Protocol (Plain JSON)

### Connection & Authentication
1. Connect to `${VITE_WS_BASE_URL}/ws/sessions/${encodeURIComponent(sessionId)}`.
2. Immediately on `onopen` (within 5 seconds), send:
   ```json
   { "type": "AUTH", "token": "<JWT>" }
   ```
3. Server validates JWT and responds with:
   ```json
   { "type": "AUTH_OK", "sessionId": "<UUID>" }
   ```
   *(If auth fails via `AUTH_ERROR` or auth close codes `4001`/`4003`/`1008`, stop auto-reconnecting and surface an error state.)*

### Inbound Events (`ServerWsEvent` in `@/types/websocket.types.ts`)
- `{ type: 'AUTH_OK', sessionId: string }` — marks connection authenticated & ready.
- `{ type: 'TRANSCRIPT_ENTRY', data: { sequenceNumber, timestamp, speaker, content, ttsDirectives, animationTriggerId } }` — streams both existing session backlog right after `AUTH_OK` and new real-time messages. Deduplicate and sort by `sequenceNumber`.
- `{ type: 'SESSION_ENDED', sessionId: string }` — marks the session as ended and closes the socket cleanly without reconnecting.
- `{ type: 'PING' }` / `{ type: 'PONG' }` — keepalive frames.

### Outbound Messages (`ClientWsMessage` in `@/types/websocket.types.ts`)
- `{ type: 'AUTH', token: string }` — sent immediately on `onopen`.
- `{ type: 'PING' }` — periodic keepalive while connected.
- `{ type: 'PONG' }` — reply to server `PING`.

---

## Live Steering (Covert Therapist Intervention via Team 2 REST)
- `LiveSteeringInput` submits hidden therapist instructions to `POST /api/v1/sessions/{sessionId}/steering` via `apiClient` (`LiveSteeringRequest`: `{ instruction: string }`).
- Optimistically appends a local `THERAPIST_STEERING` entry (marked `optimistic: true`). If Team 2 also broadcasts a `TRANSCRIPT_ENTRY` with `speaker: 'THERAPIST_STEERING'` matching the same text, replace/deduplicate the optimistic entry seamlessly.

---

## Animation Triggers (Team 2 Lowercase Standard)
The 10 canonical lowercase animation trigger IDs returned by `GET /api/v1/characters`:
`idle`, `listen`, `think`, `wave`, `talk_warm`, `talk_happy`, `talk_curious`, `talk_calm`, `clap`, `hug_gesture`.

---

## Rules
- Use native browser `WebSocket` API only.
- Implement auto-reconnect with exponential backoff (up to 5 attempts) and expose a manual `reconnect()` trigger.
- Clean up (`ws.close()` + clear all timers) on unmount.
- Never silently disguise a local demo/simulation mode as a live connection — display an explicit simulation badge if fallback mode is active.
- No `any`, no `console.log`, `@/` path aliases for all imports.
