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
  const body: RegisterRequest = {
    email: payload.email,
    password: payload.password,
    fullName: payload.fullName,
    ...(payload.specialty ? { specialty: payload.specialty } : {}),
    ...(payload.licenseNumber ? { licenseNumber: payload.licenseNumber } : {}),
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
  const body: UpdateTherapistProfileRequest = {
    ...(payload.fullName !== undefined ? { fullName: payload.fullName } : {}),
    ...(payload.specialty !== undefined ? { specialty: payload.specialty } : {}),
    ...(payload.therapeuticPreferences !== undefined
      ? { therapeuticPreferences: payload.therapeuticPreferences }
      : {}),
  };
  const response = await apiClient.put<Therapist>('/therapists/me', body);
  return response.data;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export async function changeTherapistPassword(
  payload: ChangePasswordRequest,
): Promise<void> {
  await apiClient.put('/therapists/me/password', {
    currentPassword: payload.currentPassword,
    newPassword: payload.newPassword,
  });
}
