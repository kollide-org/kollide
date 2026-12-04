import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { notificationKeys } from '@/features/notifications/queries'
import { memoryService, type EveningInput, type NewRollPhoto, type PreviewAudience } from '@/services'

export const memoryKeys = {
  all: ['memories'] as const,
  profile: (userId: string, previewAs?: PreviewAudience) => ['memories', 'profile', userId, previewAs ?? 'live'] as const,
  rolls: ['memories', 'rolls'] as const,
  roll: (eventId: string) => ['memories', 'roll', eventId] as const,
}

/** Someone's Evenings, chapters and trust strip, as much as the viewer may see. */
export function useProfileMemories(userId: string, previewAs?: PreviewAudience) {
  return useQuery({
    queryKey: memoryKeys.profile(userId, previewAs),
    queryFn: () => memoryService.getProfileMemories(userId, previewAs ? { previewAs } : undefined),
    enabled: Boolean(userId),
  })
}

export function useMyRolls() {
  return useQuery({ queryKey: memoryKeys.rolls, queryFn: () => memoryService.listMyRolls() })
}

export function useRoll(eventId: string) {
  return useQuery({ queryKey: memoryKeys.roll(eventId), queryFn: () => memoryService.getRoll(eventId), enabled: Boolean(eventId) })
}

/** Anything in a roll can change a profile, so every memory query is refreshed. */
function useRefreshMemories() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: memoryKeys.all })
    void queryClient.invalidateQueries({ queryKey: notificationKeys.all })
  }
}

export function useAddRollPhotos(eventId: string) {
  const refresh = useRefreshMemories()
  return useMutation({ mutationFn: (photos: NewRollPhoto[]) => memoryService.addRollPhotos(eventId, photos), onSuccess: refresh })
}

export function useAnswerTags(eventId: string) {
  const refresh = useRefreshMemories()
  return useMutation({
    mutationFn: (answers: { photoId: string; answer: 'yes' | 'no' }[]) => memoryService.answerTags(eventId, answers),
    onSuccess: refresh,
  })
}

export function useSaveEvening() {
  const refresh = useRefreshMemories()
  return useMutation({ mutationFn: (input: EveningInput) => memoryService.saveEvening(input), onSuccess: refresh })
}

export function useRemoveEvening() {
  const refresh = useRefreshMemories()
  return useMutation({ mutationFn: (eventId: string) => memoryService.removeEvening(eventId), onSuccess: refresh })
}
