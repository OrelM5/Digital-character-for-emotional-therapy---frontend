import { apiClient } from '@/core/api/axiosClient';
import type { Character } from '@/types/character.types';
import type { Session, CreateSessionRequest } from '@/types/session.types';

export async function getCharacters(): Promise<Character[]> {
  const response = await apiClient.get<Character[]>('/characters');
  return response.data.map((c) => ({
    ...c,
    description: c.description ?? '',
    avatarUrl: c.avatarUrl ?? null,
    availableAnimations: Array.isArray(c.availableAnimations)
      ? c.availableAnimations
      : [],
  }));
}

export async function createSession(
  payload: CreateSessionRequest,
): Promise<Session> {
  const response = await apiClient.post<Session>('/sessions', payload);
  return response.data;
}

export const sessionSetupApi = {
  getCharacters,
  createSession,
};
