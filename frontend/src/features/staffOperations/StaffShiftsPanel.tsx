import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CheckSquare,
  Clock,
  MapPin,
  Plus,
  Square,
  Trash2,
  User,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { api } from '../../api'
import type {
  CreateStaffShiftRequest,
  StaffShiftResponse,
  StaffShiftTaskResponse,
} from '../../api/types'
import {
  formatDateTimeShort,
  getShiftStatusLabel,
  toDatetimeLocalValue,
  validateShiftForm,
} from './helpers'

export interface StaffShiftsPanelProps {
  eventId: string
  defaultDoorId?: string | null
  className?: string
}

export function StaffShiftsPanel({
  eventId,
  defaultDoorId = null,
  className = '',
}: StaffShiftsPanelProps) {
  const queryClient = useQueryClient()
  const queryKey = ['staff-shifts', eventId] as const

  const [showCreateForm, setShowCreateForm] = useState(false)
  const [roleTitle, setRoleTitle] = useState('')
  const [locationLabel, setLocationLabel] = useState('')
  const [assigneeName, setAssigneeName] = useState('')
  const [assigneeContact, setAssigneeContact] = useState('')
  const [doorId, setDoorId] = useState(defaultDoorId ?? '')
  const [startsAt, setStartsAt] = useState(() => toDatetimeLocalValue(new Date()))
  const [endsAt, setEndsAt] = useState(() =>
    toDatetimeLocalValue(new Date(Date.now() + 4 * 60 * 60 * 1000)),
  )
  const [notes, setNotes] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [newTaskText, setNewTaskText] = useState<Record<string, string>>({})

  const shiftsQuery = useQuery({
    queryKey,
    queryFn: () => api.listStaffShifts(eventId),
    enabled: Boolean(eventId),
  })

  const createShiftMutation = useMutation({
    mutationFn: (body: CreateStaffShiftRequest) => api.createStaffShift(eventId, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey })
      setRoleTitle('')
      setLocationLabel('')
      setAssigneeName('')
      setAssigneeContact('')
      setNotes('')
      setFormError(null)
      setShowCreateForm(false)
      toast.success('Turno creado')
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'No se pudo crear el turno.'
      toast.error(msg)
    },
  })

  const deleteShiftMutation = useMutation({
    mutationFn: (shiftId: string) => api.deleteStaffShift(eventId, shiftId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey })
      setConfirmDeleteId(null)
      toast.success('Turno eliminado')
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'No se pudo eliminar el turno.'
      toast.error(msg)
    },
  })

  const addTaskMutation = useMutation({
    mutationFn: ({ shiftId, title }: { shiftId: string; title: string }) =>
      api.addStaffShiftTask(eventId, shiftId, { title }),
    onSuccess: (_task, vars) => {
      queryClient.invalidateQueries({ queryKey })
      setNewTaskText((prev) => ({ ...prev, [vars.shiftId]: '' }))
      toast.success('Tarea agregada')
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'No se pudo agregar la tarea.'
      toast.error(msg)
    },
  })

  const toggleTaskMutation = useMutation({
    mutationFn: ({
      shiftId,
      task,
    }: {
      shiftId: string
      task: StaffShiftTaskResponse
    }) =>
      api.updateStaffShiftTask(eventId, shiftId, task.id, {
        isCompleted: !task.isCompleted,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey })
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'No se pudo actualizar la tarea.'
      toast.error(msg)
    },
  })

  const deleteTaskMutation = useMutation({
    mutationFn: ({ shiftId, taskId }: { shiftId: string; taskId: string }) =>
      api.deleteStaffShiftTask(eventId, shiftId, taskId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey })
      toast.success('Tarea eliminada')
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'No se pudo eliminar la tarea.'
      toast.error(msg)
    },
  })

  function handleCreateShift(e: FormEvent) {
    e.preventDefault()
    const error = validateShiftForm({
      roleTitle,
      locationLabel,
      assigneeName,
      startsAt,
      endsAt,
    })
    if (error) {
      setFormError(error)
      return
    }
    setFormError(null)
    createShiftMutation.mutate({
      roleTitle: roleTitle.trim(),
      locationLabel: locationLabel.trim(),
      assigneeName: assigneeName.trim(),
      assigneeContact: assigneeContact.trim() || null,
      doorId: doorId.trim() || null,
      startsAt: new Date(startsAt).toISOString(),
      endsAt: new Date(endsAt).toISOString(),
      notes: notes.trim() || null,
    })
  }

  function handleAddTask(e: FormEvent, shiftId: string) {
    e.preventDefault()
    const title = (newTaskText[shiftId] ?? '').trim()
    if (!title) return
    addTaskMutation.mutate({ shiftId, title })
  }

  const shifts = shiftsQuery.data ?? []

  return (
    <section
      className={`rounded-xl border border-slate-200 bg-white p-5 shadow-sm ${className}`}
      aria-label="Turnos de personal"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Turnos de personal</h2>
          <p className="text-sm text-slate-500">
            Asigna puestos, puertas, horarios y listas de tareas operativas.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
        >
          {showCreateForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showCreateForm ? 'Cancelar' : 'Nuevo turno'}
        </button>
      </div>

      {showCreateForm && (
        <form
          onSubmit={handleCreateShift}
          className="mb-5 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2"
        >
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Puesto *
            </label>
            <input
              type="text"
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              placeholder="Ej. Escáner acceso VIP"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Lugar / Puerta *
            </label>
            <input
              type="text"
              value={locationLabel}
              onChange={(e) => setLocationLabel(e.target.value)}
              placeholder="Ej. Puerta Principal A"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Operador *
            </label>
            <input
              type="text"
              value={assigneeName}
              onChange={(e) => setAssigneeName(e.target.value)}
              placeholder="Nombre completo"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Contacto (opcional)
            </label>
            <input
              type="text"
              value={assigneeContact}
              onChange={(e) => setAssigneeContact(e.target.value)}
              placeholder="Teléfono o correo"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Inicio *
            </label>
            <input
              type="datetime-local"
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Fin *
            </label>
            <input
              type="datetime-local"
              value={endsAt}
              onChange={(e) => setEndsAt(e.target.value)}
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
              placeholder="Vincular a puerta específica"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Notas (opcional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Instrucciones breves"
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
              disabled={createShiftMutation.isPending}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {createShiftMutation.isPending ? 'Guardando…' : 'Crear turno'}
            </button>
          </div>
        </form>
      )}

      {shiftsQuery.isLoading && (
        <p className="py-6 text-center text-sm text-slate-500">Cargando turnos…</p>
      )}

      {shiftsQuery.isError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          No se pudieron cargar los turnos. Intenta de nuevo.
        </div>
      )}

      {!shiftsQuery.isLoading && !shiftsQuery.isError && shifts.length === 0 && (
        <div className="rounded-lg border border-dashed border-slate-300 py-8 text-center text-sm text-slate-500">
          Aún no hay turnos registrados para este evento.
        </div>
      )}

      <div className="space-y-4">
        {shifts.map((shift: StaffShiftResponse) => {
          const completedCount = shift.tasks.filter((t) => t.isCompleted).length
          const isConfirmingDelete = confirmDeleteId === shift.id

          return (
            <article
              key={shift.id}
              className="rounded-lg border border-slate-200 bg-white p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">
                      {shift.roleTitle}
                    </h3>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                      {getShiftStatusLabel(shift.status)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {shift.locationLabel}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <User className="h-3.5 w-3.5" />
                      {shift.assigneeName}
                      {shift.assigneeContact ? ` · ${shift.assigneeContact}` : ''}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {formatDateTimeShort(shift.startsAt)} —{' '}
                      {formatDateTimeShort(shift.endsAt)}
                    </span>
                  </div>
                  {shift.notes && (
                    <p className="text-xs text-slate-500">{shift.notes}</p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {isConfirmingDelete ? (
                    <>
                      <button
                        type="button"
                        onClick={() => deleteShiftMutation.mutate(shift.id)}
                        disabled={deleteShiftMutation.isPending}
                        className="rounded-md bg-rose-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-60"
                      >
                        Confirmar
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                      >
                        No
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(shift.id)}
                      aria-label={`Eliminar turno ${shift.roleTitle}`}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Eliminar
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3">
                <div className="mb-2 flex items-center justify-between text-xs font-medium text-slate-600">
                  <span>
                    Tareas ({completedCount}/{shift.tasks.length})
                  </span>
                </div>

                {shift.tasks.length > 0 && (
                  <ul className="mb-3 space-y-1.5">
                    {shift.tasks.map((task) => (
                      <li
                        key={task.id}
                        className="flex items-center justify-between gap-2 rounded-md bg-slate-50 px-2.5 py-1.5 text-sm"
                      >
                        <button
                          type="button"
                          onClick={() => toggleTaskMutation.mutate({ shiftId: shift.id, task })}
                          disabled={toggleTaskMutation.isPending}
                          className="flex flex-1 items-center gap-2 text-left"
                        >
                          {task.isCompleted ? (
                            <CheckSquare className="h-4 w-4 shrink-0 text-emerald-600" />
                          ) : (
                            <Square className="h-4 w-4 shrink-0 text-slate-400" />
                          )}
                          <span
                            className={
                              task.isCompleted
                                ? 'text-slate-400 line-through'
                                : 'text-slate-800'
                            }
                          >
                            {task.title}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            deleteTaskMutation.mutate({ shiftId: shift.id, taskId: task.id })
                          }
                          aria-label={`Eliminar tarea ${task.title}`}
                          className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                <form
                  onSubmit={(e) => handleAddTask(e, shift.id)}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={newTaskText[shift.id] ?? ''}
                    onChange={(e) =>
                      setNewTaskText((prev) => ({
                        ...prev,
                        [shift.id]: e.target.value,
                      }))
                    }
                    placeholder="Agregar tarea al turno…"
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={
                      addTaskMutation.isPending || !(newTaskText[shift.id] ?? '').trim()
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Agregar
                  </button>
                </form>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
