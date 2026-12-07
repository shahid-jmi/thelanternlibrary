import { api } from '@/app/api/client';
import type {
  AdminGathering,
  AdminGatheringRegistration,
  GatheringPayload,
  GatheringRegistrationPayload,
  PublicGathering,
} from '@/app/api/types';

const listOrThrow = <T>(data: unknown, what: string): T[] => {
  if (!Array.isArray(data)) {
    throw new Error(
      `The ${what} API did not return a list. Check VITE_API_URL or start the backend server.`
    );
  }
  return data as T[];
};

export async function getLiveGathering(lang: string): Promise<PublicGathering | null> {
  const { data } = await api.get<PublicGathering | null>('/gatherings/live', { params: { lang } });
  return data ?? null;
}

export async function registerForGathering(
  id: string,
  payload: GatheringRegistrationPayload
): Promise<{ seats: number }> {
  const { data } = await api.post<{ seats: number }>(`/gatherings/${id}/registrations`, payload);
  return data;
}

export async function getAdminGatherings(): Promise<AdminGathering[]> {
  const { data } = await api.get<AdminGathering[]>('/admin/gatherings');
  return listOrThrow<AdminGathering>(data, 'admin gatherings');
}

export async function createGathering(payload: GatheringPayload): Promise<AdminGathering> {
  const { data } = await api.post<AdminGathering>('/admin/gatherings', payload);
  return data;
}

export async function updateGathering(
  id: string,
  payload: GatheringPayload
): Promise<AdminGathering> {
  const { data } = await api.put<AdminGathering>(`/admin/gatherings/${id}`, payload);
  return data;
}

export async function setGatheringLive(id: string, isLive: boolean): Promise<AdminGathering> {
  const { data } = await api.patch<AdminGathering>(`/admin/gatherings/${id}/live`, { isLive });
  return data;
}

export async function deleteGathering(id: string): Promise<{ message: string }> {
  const { data } = await api.delete<{ message: string }>(`/admin/gatherings/${id}`);
  return data;
}

export async function getGatheringRegistrations(id: string): Promise<AdminGatheringRegistration[]> {
  const { data } = await api.get<AdminGatheringRegistration[]>(
    `/admin/gatherings/${id}/registrations`
  );
  return listOrThrow<AdminGatheringRegistration>(data, 'registrations');
}

export async function deleteGatheringRegistration(
  id: string,
  registrationId: string
): Promise<{ message: string }> {
  const { data } = await api.delete<{ message: string }>(
    `/admin/gatherings/${id}/registrations/${registrationId}`
  );
  return data;
}
