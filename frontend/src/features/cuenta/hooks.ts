import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api'
import type {
  ApprovePlanRequestInput,
  CreatePlanRequestInput,
  PlanRequestStatus,
  RejectPlanRequestInput,
} from '@/api/types'

export const accountKeys = {
  summary: ['account', 'summary'] as const,
  planRequests: ['account', 'plan-requests'] as const,
  adminPlanRequests: (status?: PlanRequestStatus) =>
    ['admin', 'plan-requests', status ?? 'all'] as const,
}

/** Plan vigente, uso actual, topes y funciones habilitadas de la cuenta. */
export function useCurrentAccount(enabled = true) {
  return useQuery({
    queryKey: accountKeys.summary,
    queryFn: () => api.getCurrentAccount(),
    enabled,
    staleTime: 60_000,
  })
}

export function useAccountPlanRequests(enabled: boolean) {
  return useQuery({
    queryKey: accountKeys.planRequests,
    queryFn: () => api.listAccountPlanRequests(),
    enabled,
  })
}

export function useCreatePlanRequest() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: CreatePlanRequestInput) => api.createAccountPlanRequest(body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: accountKeys.planRequests })
      void qc.invalidateQueries({ queryKey: ['admin', 'plan-requests'] })
    },
  })
}

export function useCancelPlanRequest() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.cancelAccountPlanRequest(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: accountKeys.planRequests })
      void qc.invalidateQueries({ queryKey: ['admin', 'plan-requests'] })
    },
  })
}

export function useAdminPlanRequests(status?: PlanRequestStatus) {
  return useQuery({
    queryKey: accountKeys.adminPlanRequests(status),
    queryFn: () => api.listAdminPlanRequests(status),
  })
}

export function useApprovePlanRequest() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body?: ApprovePlanRequestInput }) =>
      api.approvePlanRequest(id, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'plan-requests'] })
      void qc.invalidateQueries({ queryKey: accountKeys.planRequests })
      void qc.invalidateQueries({ queryKey: accountKeys.summary })
    },
  })
}

export function useRejectPlanRequest() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: RejectPlanRequestInput }) =>
      api.rejectPlanRequest(id, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'plan-requests'] })
      void qc.invalidateQueries({ queryKey: accountKeys.planRequests })
    },
  })
}
