import { apiClient } from '@/core/api/axiosClient';
import type {
  Patient,
  PatientSummary,
  CreatePatientRequest,
  UpdatePatientRequest,
} from '@/types/patient.types';

export interface PatientWithMeta {
  patient: Patient;
  lastSessionDate: string | null;
}

function normalizePatient(
  raw: Partial<Patient> & { id: string; displayAlias: string; age: number },
): Patient {
  return {
    id: raw.id,
    therapistId: raw.therapistId,
    displayAlias: raw.displayAlias,
    personalDetails: raw.personalDetails ?? '',
    age: raw.age,
    emotionalBackground: raw.emotionalBackground ?? '',
    interestsAndSafeTopics: raw.interestsAndSafeTopics ?? '',
    longTermGoals: raw.longTermGoals ?? '',
    therapistNotes: raw.therapistNotes ?? '',
    preferredCharacterIds: Array.isArray(raw.preferredCharacterIds)
      ? raw.preferredCharacterIds
      : [],
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

function matchesSearch(patient: Patient, search?: string): boolean {
  const term = (search || '').trim().toLowerCase();
  if (!term) return true;
  const inAlias = patient.displayAlias.toLowerCase().includes(term);
  const inPersonal = patient.personalDetails.toLowerCase().includes(term);
  const inBackground = patient.emotionalBackground.toLowerCase().includes(term);
  const inInterests = patient.interestsAndSafeTopics.toLowerCase().includes(term);
  return inAlias || inPersonal || inBackground || inInterests;
}

export async function getPatientsWithMeta(search?: string): Promise<PatientWithMeta[]> {
  const { data: summaries } = await apiClient.get<PatientSummary[]>('/patients');
  const enriched = await Promise.all(
    summaries.map(async (summary) => {
      try {
        const patient = await getPatientById(summary.id);
        return {
          patient,
          lastSessionDate: summary.lastSessionDate ?? null,
        };
      } catch {
        return {
          patient: normalizePatient(summary),
          lastSessionDate: summary.lastSessionDate ?? null,
        };
      }
    }),
  );
  return enriched.filter((item) => matchesSearch(item.patient, search));
}

export async function getPatients(search?: string): Promise<Patient[]> {
  const items = await getPatientsWithMeta(search);
  return items.map((item) => item.patient);
}

export async function getPatientById(id: string): Promise<Patient> {
  const response = await apiClient.get<Patient>(`/patients/${id}`);
  return normalizePatient(response.data);
}

export async function createPatient(data: CreatePatientRequest): Promise<Patient> {
  const response = await apiClient.post<Patient>('/patients', data);
  return normalizePatient(response.data);
}

export async function updatePatient(
  id: string,
  data: UpdatePatientRequest,
): Promise<Patient> {
  const response = await apiClient.put<Patient>(`/patients/${id}`, data);
  return normalizePatient(response.data);
}

export const patientsApi = {
  getPatients,
  getPatientsWithMeta,
  getPatientById,
  createPatient,
  updatePatient,
};
