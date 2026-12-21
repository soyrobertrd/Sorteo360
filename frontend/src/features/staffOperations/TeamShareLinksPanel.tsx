import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Ban,
  Check,
  Copy,
  Link2,
  Plus,
  ShieldAlert,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { api } from '../../api'
import type {
  CreateTeamShareLinkRequest,
  CreateTeamShareLinkResponse,
  TeamShareLinkResponse,
} from '../../api/types'
import {
  buildAbsoluteShareUrl,
  buildDefaultExpiryLocal,
  formatDateTimeShort,
  getScopeMeta,
  getShareLinkStatusLabel,
  isShareLinkActive,
  TEAM_SHARE_SCOPES,
  validateShareLinkForm,
  type TeamShareLinkScope,
} from './helpers'

export interface TeamShareLinksPanelProps {
  eventId: string
  defaultDoorId?: string | null
  defaultShiftId?: string | null
  className?: string
}

export function TeamShareLinksPanel({
  eventId,
  defaultDoorId = null,
  defaultShiftId = null,
  className = '',
}: TeamShareLinksPanelProps) {
  const queryClient = useQueryClient()
  const queryKey = ['team-share-links', eventId] as const

  const [showCreateForm, setShowCreateForm] = useState(false)
  const [label, setLabel] = useState('')
  const [scope, setScope] = useState<TeamShareLinkScope>('door_checkin')
  const [expiresAt, setExpiresAt] = useState(() => buildDefaultExpiryLocal(24))
  const [doorId, setDoorId] = useState(defaultDoorId ?? '')
  const [shiftId, setShiftId] = useState(defaultShiftId ?? '')
  const [formError, setFormError] = useState<string | null>(null)
  const [confirmRevokeId, setConfirmRevokeId] = useState<string | null>(null)

  const [createdResult, setCreatedResult] = useState<CreateTeamShareLinkResponse | null>(
    null,
  )
  const [copiedField, setCopiedField] = useState<'token' | 'url' | null>(null)

  const linksQuery = useQuery({
    queryKey,
    queryFn: () => api.listTeamShareLinks(eventId),
    enabled: Boolean(eventId),
  })

  const createMutation = useMutation({
    mutationFn: (body: CreateTeamShareLinkRequest) =>
      api.createTeamShareLink(eventId, body),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey })
      setCreatedResult(result)
      setLabel('')
      setFormError(null)
      setShowCreateForm(false)
      toast.success('Enlace de equipo creado')
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'No se pudo crear el enlace.'
      toast.error(msg)
    },
  })

  const revokeMutation = useMutation({
    mutationFn: (linkId: string) => api.revokeTeamShareLink(eventId, linkId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey })
      setConfirmRevokeId(null)
      toast.success('Enlace revocado')
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'No se pudo revocar el enlace.'
      toast.error(msg)
    },
  })

  function handleCreate(e: FormEvent) {
    e.preventDefault()
    const error = validateShareLinkForm({ label, scope, expiresAt })
    if (error) {
      setFormError(error)
      return
    }
    setFormError(null)
    createMutation.mutate({
      label: label.trim(),
      scope,
      expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
      doorId: doorId.trim() || null,
      shiftId: shiftId.trim() || null,
    })
  }

  async function handleCopy(text: string, field: 'token' | 'url') {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedField(field)
      toast.success(field === 'token' ? 'Token copiado' : 'Enlace copiado')
      setTimeout(() => setCopiedField(null), 2000)
    } catch {
      toast.error('No se pudo copiar al portapapeles.')
    }
  }

  const links = linksQuery.data ?? []

  return (
    <section
      className={`rounded-xl border border-slate-200 bg-white p-5 shadow-sm ${className}`}
      aria-label="Enlaces de equipo con vencimiento"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Enlaces de equipo</h2>
          <p className="text-sm text-slate-500">
            Comparte accesos temporales con vencimiento para lectura, check-in o tareas.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
        >
          {showCreateForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showCreateForm ? 'Cancelar' : 'Crear enlace'}
        </button>
      </div>

      {createdResult && (
        <div
          role="alert"
          className="mb-5 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <div className="mb-2 flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold">
              <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700" />
              <span>Copia este token ahora. No volverá a mostrarse.</span>
            </div>
            <button
              type="button"
              onClick={() => setCreatedResult(null)}
              aria-label="Cerrar aviso de token"
              className="rounded p-0.5 text-amber-800 hover:bg-amber-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="space-y-2">
            <div>
              <span className="mb-1 block text-xs font-medium text-amber-900">Token</span>
              <div className="flex items-center gap-2">
                <code className="flex-1 overflow-x-auto rounded border border-amber-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900">
                  {createdResult.token}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopy(createdResult.token, 'token')}
                  className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
                >
                  {copiedField === 'token' ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedField === 'token' ? 'Copiado' : 'Copiar'}
                </button>
              </div>
            </div>
            <div>
              <span className="mb-1 block text-xs font-medium text-amber-900">
                URL para compartir
              </span>
              <div className="flex items-center gap-2">
                <code className="flex-1 overflow-x-auto rounded border border-amber-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900">
                  {buildAbsoluteShareUrl(createdResult.sharePath)}
                </code>
                <button
                  type="button"
                  onClick={() =>
                    void handleCopy(
                      buildAbsoluteShareUrl(createdResult.sharePath),
                      'url',
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
                >
                  {copiedField === 'url' ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedField === 'url' ? 'Copiado' : 'Copiar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showCreateForm && (
        <form
          onSubmit={handleCreate}
          className="mb-5 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2"
        >
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Etiqueta *
            </label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Ej. Voluntarios puerta norte"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Alcance *
            </label>
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value as TeamShareLinkScope)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
            >
              {TEAM_SHARE_SCOPES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label} ({item.value})
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-slate-500">
              {getScopeMeta(scope).description}
            </p>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Vencimiento
            </label>
            <input
              type="datetime-local"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              ID de puerta (opcional)
            </label>
            <input
              type="text"
              value={doorId}
              onChange={(e) => setDoorId(e.target.value)}
              placeholder="Restringir a puerta"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              ID de turno (opcional)
            </label>
            <input
              type="text"
              value={shiftId}
              onChange={(e) => setShiftId(e.target.value)}
              placeholder="Restringir a turno"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
            />
          </div>
          {formError && (
            <p className="text-sm font-medium text-rose-600 sm:col-span-2">{formError}</p>
          )}
          <div className="flex justify-end gap-2 sm:col-span-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {createMutation.isPending ? 'Creando…' : 'Generar enlace'}
            </button>
          </div>
        </form>
      )}

      {linksQuery.isLoading && (
        <p className="py-6 text-center text-sm text-slate-500">Cargando enlaces…</p>
      )}

      {linksQuery.isError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          No se pudieron cargar los enlaces de equipo.
        </div>
      )}

      {!linksQuery.isLoading && !linksQuery.isError && links.length === 0 && (
        <div className="rounded-lg border border-dashed border-slate-300 py-8 text-center text-sm text-slate-500">
          Aún no hay enlaces de equipo creados para este evento.
        </div>
      )}

      <div className="space-y-3">
        {links.map((link: TeamShareLinkResponse) => {
          const statusLabel = getShareLinkStatusLabel(link.status, link.expiresAt)
          const active = isShareLinkActive(link.status, link.expiresAt)
          const scopeMeta = getScopeMeta(link.scope)
          const confirming = confirmRevokeId === link.id

          return (
            <article
              key={link.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link2 className="h-4 w-4 text-slate-400" />
                  <h3 className="text-sm font-semibold text-slate-900">{link.label}</h3>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      active
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {statusLabel}
                  </span>
                  <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">
                    {scopeMeta.label}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span>Vence: {formatDateTimeShort(link.expiresAt)}</span>
                  <span>Usos: {link.useCount}</span>
                  {link.lastUsedAt && (
                    <span>Último uso: {formatDateTimeShort(link.lastUsedAt)}</span>
                  )}
                </div>
              </div>

              {active && (
                <div className="flex items-center gap-2">
                  {confirming ? (
                    <>
                      <button
                        type="button"
                        onClick={() => revokeMutation.mutate(link.id)}
                        disabled={revokeMutation.isPending}
                        className="rounded-md bg-rose-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-60"
                      >
                        Confirmar revocación
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRevokeId(null)}
                        className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                      >
                        No
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmRevokeId(link.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                    >
                      <Ban className="h-3.5 w-3.5" />
                      Revocar
                    </button>
                  )}
                </div>
              )}
            </article>
          )
        })}
      </div>
    </section>
  )
}
