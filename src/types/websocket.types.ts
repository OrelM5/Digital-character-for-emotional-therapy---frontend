// ─────────────────────────────────────────────────────────────────────────────
// OWNER: Team Lead  |  DO NOT EDIT without Team Lead approval
// Team 5 Real-Time Orchestrator WebSocket Schema — contract-2-therapist.md (v1.0.0)
// Endpoint: /ws/therapist?sessionId=<sessionId>
// Note: Session lifecycle (start & end) is owned strictly by Team 2 REST API.
// Do NOT include or send `session_start` or `session_end` over WebSocket.
// ─────────────────────────────────────────────────────────────────────────────

export type ConnectionStatus =
  | 'connecting'
  | 'connected'
  | 'disconnected'
  | 'reconnecting'
  | 'error';

export type LiveSpeaker = 'CHILD' | 'CHARACTER' | 'SYSTEM';

// ── Inbound WebSocket event (Team 5 → Team 1, flat JSON object) ──────────
export interface TherapistTranscriptEvent {
  sessionId: string;
  turnId?: string;
  speaker: LiveSpeaker;
  text: string;
  animationTriggerId?: string;
  timestampMs: number;
}

// ── UI display item (supports optimistic local THERAPIST_STEERING items) ─
export interface LiveTranscriptItem {
  id: string;
  sessionId: string;
  turnId?: string;
  speaker: LiveSpeaker | 'THERAPIST_STEERING';
  text: string;
  animationTriggerId?: string;
  timestampMs: number;
}

// ── Outbound WebSocket control messages (Team 1 → Team 5) ────────────────
export type TherapistControlMessage =
  | { type: 'auth'; sessionId: string; token: string; timestampMs: number }
  | { type: 'live_steering'; sessionId: string; instruction: string; timestampMs: number }
  | { type: 'ping'; sessionId: string; timestampMs: number }
  | { type: 'pong'; sessionId: string; timestampMs: number };
