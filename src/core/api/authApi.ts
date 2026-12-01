import { apiClient } from '@/core/api/axiosClient';
import type {
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  Therapist,
  UpdateTherapistProfileRequest,
} from '@/types/patient.types';

export async function loginTherapist(payload: LoginRequest): Promise<AuthResponse> {
  const response = await apiClient.post<AuthResponse>('/auth/login', payload);
  return response.data;
}

export async function registerTherapist(payload: RegisterRequest): Promise<AuthResponse> {
  const body: {
    email: string;
    password: string;
    fullName: string;
    specialty?: string;
  } = {
    email: payload.email,
    password: payload.password,
    fullName: payload.fullName,
    ...(payload.specialty ? { specialty: payload.specialty } : {}),
  };
  const response = await apiClient.post<AuthResponse>('/auth/register', body);
  return response.data;
}

export async function getCurrentTherapist(): Promise<Therapist> {
  const response = await apiClient.get<Therapist>('/therapists/me');
  return response.data;
}

export async function updateCurrentTherapist(
  payload: UpdateTherapistProfileRequest,
): Promise<Therapist> {
  const body: { fullName?: string; specialty?: string } = {
    fullName: payload.fullName,
    ...(payload.specialty !== undefined ? { specialty: payload.specialty } : {}),
  };
  const response = await apiClient.put<Therapist>('/therapists/me', body);
  return response.data;
}
