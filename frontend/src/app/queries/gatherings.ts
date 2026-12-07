import type { ToastMeta } from '@/app/lib/toast';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createGathering,
  deleteGathering,
  deleteGatheringRegistration,
  getAdminGatherings,
  getGatheringRegistrations,
  getLiveGathering,
  registerForGathering,
  setGatheringLive,
  updateGathering,
} from '@/app/api/gatherings';
import type { GatheringPayload, GatheringRegistrationPayload } from '@/app/api/types';

export const gatheringKeys = {
  all: ['gatherings'] as const,
  live: (lang: string) => ['gatherings', 'live', lang] as const,
  admin: ['gatherings', 'admin'] as const,
  registrations: (id: string) => ['gatherings', 'registrations', id] as const,
};

export function useLiveGathering(lang: string) {
  return useQuery({ queryKey: gatheringKeys.live(lang), queryFn: () => getLiveGathering(lang) });
}

export function useRegisterForGathering() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: GatheringRegistrationPayload }) =>
      registerForGathering(id, payload),
    // Seats left changes after every registration.
    onSettled: () => queryClient.invalidateQueries({ queryKey: gatheringKeys.all }),
  });
}

export function useAdminGatherings() {
  return useQuery({ queryKey: gatheringKeys.admin, queryFn: getAdminGatherings });
}

export function useGatheringRegistrations(id: string | undefined) {
  return useQuery({
    queryKey: gatheringKeys.registrations(id ?? ''),
    queryFn: () => getGatheringRegistrations(id as string),
    enabled: Boolean(id),
  });
}

function useGatheringMutation<TVariables>(
  mutationFn: (variables: TVariables) => Promise<unknown>,
  toast?: ToastMeta
) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { toast },
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: gatheringKeys.all }),
  });
}

export function useSaveGathering() {
  return useGatheringMutation(
    ({ id, payload }: { id?: string; payload: GatheringPayload }) =>
      id ? updateGathering(id, payload) : createGathering(payload),
    (v: { id?: string }) => (v.id ? 'toast.gatheringUpdated' : 'toast.gatheringAdded')
  );
}

export function useSetGatheringLive() {
  return useGatheringMutation(
    ({ id, isLive }: { id: string; isLive: boolean }) => setGatheringLive(id, isLive),
    (v: { isLive: boolean }) => (v.isLive ? 'toast.gatheringLive' : 'toast.gatheringHidden')
  );
}

export function useDeleteGathering() {
  return useGatheringMutation((id: string) => deleteGathering(id), 'toast.gatheringDeleted');
}

export function useDeleteGatheringRegistration() {
  return useGatheringMutation(
    ({ id, registrationId }: { id: string; registrationId: string }) =>
      deleteGatheringRegistration(id, registrationId),
    'toast.registrationDeleted'
  );
}
