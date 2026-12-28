// ─────────────────────────────────────────────────────────────────────────────
// OWNER: Team Lead  |  DO NOT EDIT without Team Lead approval
// Team 2 Real-Time Session WebSocket Schema (Plain JSON, no STOMP)
// Endpoint: wss://<VITE_WS_BASE_URL>/ws/sessions/<sessionId>
// Note: Session lifecycle (start, steering, end) is owned by Team 2 REST API:
//   - POST /api/v1/sessions
//   - POST /api/v1/sessions/{sessionId}/steering
//   - POST /api/v1/sessions/{sessionId}/end
// ─────────────────────────────────────────────────────────────────────────────

import type { TranscriptSpeaker } from '@/types/session.types';

export type ConnectionStatus =
  | 'connecting'
  | 'connected'
  | 'disconnected'
  | 'reconnecting'
  | 'error';

export type LiveTranscriptSpeaker = TranscriptSpeaker | 'SYSTEM';

// ── Inbound TRANSCRIPT_ENTRY payload (matches Contract 1 TranscriptMessage) ─
export interface WsTranscriptEntryData {
  sequenceNumber: number;
  timestamp: string | number;
  speaker: LiveTranscriptSpeaker;
  content: string;
  ttsDirectives?: string | null;
  animationTriggerId?: string | null;
}

// ── Inbound WebSocket events (Team 2 → Frontend) ──────────────────────────
export type ServerWsEvent =
  | { type: 'AUTH_OK'; sessionId: string }
  | { type: 'AUTH_ERROR'; message?: string; error?: string }
  | { type: 'TRANSCRIPT_ENTRY'; data: WsTranscriptEntryData }
  | { type: 'SESSION_ENDED'; sessionId: string }
  | { type: 'PONG' }
  | { type: 'PING' };

// ── Outbound WebSocket messages (Frontend → Team 2) ───────────────────────
export type ClientWsMessage =
  | { type: 'AUTH'; token: string }
  | { type: 'PING' }
  | { type: 'PONG' };

// ── UI display item (supports server entries & optimistic local items) ────
export interface LiveTranscriptItem {
  id: string;
  sequenceNumber?: number;
  speaker: LiveTranscriptSpeaker;
  content: string;
  ttsDirectives?: string | null;
  animationTriggerId?: string | null;
  timestampMs: number;
  optimistic?: boolean;
}
