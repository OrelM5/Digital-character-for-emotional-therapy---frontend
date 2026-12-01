import { apiClient } from '@/core/api/axiosClient';
import type { PatientSummary } from '@/types/patient.types';
import type {
  Session,
  SessionDetails,
  TranscriptMessage,
  UpdateSessionNotesRequest,
} from '@/types/session.types';

function normalizeSessionDetails(
  raw: Session & { transcript?: TranscriptMessage[] | null },
): SessionDetails {
  return {
    ...raw,
    sessionGoals: raw.sessionGoals ?? '',
    focusTopics: raw.focusTopics ?? '',
    sensitiveBoundaries: raw.sensitiveBoundaries ?? '',
    transcript: Array.isArray(raw.transcript) ? raw.transcript : [],
  };
}

export async function getSessionsByPatient(patientId: string): Promise<SessionDetails[]> {
  const response = await apiClient.get<
    (Session & { transcript?: TranscriptMessage[] | null })[]
  >(`/patients/${patientId}/sessions`);
  return response.data.map(normalizeSessionDetails);
}

export async function getAllSessions(): Promise<SessionDetails[]> {
  const { data: patients } = await apiClient.get<PatientSummary[]>('/patients');
  const nested = await Promise.all(
    patients.map(async (p) => {
      try {
        return await getSessionsByPatient(p.id);
      } catch {
        return [] as SessionDetails[];
      }
    }),
  );

  return nested.flat().sort((a, b) => {
    const timeA = a.startedAt ? new Date(a.startedAt).getTime() : 0;
    const timeB = b.startedAt ? new Date(b.startedAt).getTime() : 0;
    return timeB - timeA;
  });
}

export async function getSessionDetails(sessionId: string): Promise<SessionDetails> {
  const response = await apiClient.get<
    Session & { transcript?: TranscriptMessage[] | null }
  >(`/sessions/${sessionId}`);
  return normalizeSessionDetails(response.data);
}

export async function updateTherapistNotes(
  sessionId: string,
  therapistSessionNotes: string,
): Promise<SessionDetails> {
  const payload: UpdateSessionNotesRequest = { therapistSessionNotes };
  const response = await apiClient.patch<
    Session & { transcript?: TranscriptMessage[] | null }
  >(`/sessions/${sessionId}/notes`, payload);
  return normalizeSessionDetails(response.data);
}

export const historyApi = {
  getSessionsByPatient,
  getAllSessions,
  getSessionDetails,
  updateTherapistNotes,
};
