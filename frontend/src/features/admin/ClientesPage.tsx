import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Building2, Copy, LogIn, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/api'
import type { AccountPlanKey, CreatedPlatformAccount, PlatformAccount } from '@/api/types'
import { entrarEnCuenta, useCuentaActiva } from '@/auth/cuentaActiva'
import { Badge } from '@/components/ui/Badge'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { ErrorNote, Spinner } from '@/components/ui/Feedback'
import { Field, TextInput } from '@/components/ui/Field'
import { MenuItem } from '@/components/ui/MenuItem'
import { Modal } from '@/components/ui/Modal'
import { RowActionMenu } from '@/components/ui/RowActionMenu'
import { PLANES, planPorClave } from '@/features/cuenta/planes'
import { formatDate } from '@/lib/format'

const cuentasKey = ['platform-accounts'] as const

/**
 * `/admin/clientes` (`platform-admin`): las cuentas de los clientes. Se da de alta una con su
 * primer administrador y una contraseña temporal, y se entra en ella para crearle eventos,
 * sorteos y usuarios. El cliente solo ve sus propios datos.
 */
export function ClientesPage() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const activa = useCuentaActiva()
  const { data, isLoading, error } = useQuery({
    queryKey: cuentasKey,
    queryFn: () => api.listPlatformAccounts(),
  })
  const [creando, setCreando] = useState(false)
  const [creada, setCreada] = useState<CreatedPlatformAccount | null>(null)
  const [suspender, setSuspender] = useState<PlatformAccount | null>(null)

  const cambiarEstado = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      api.setPlatformAccountEnabled(id, enabled),
    onSuccess: (_, v) => {
      toast.success(v.enabled ? 'Cuenta reactivada.' : 'Cuenta suspendida.')
      setSuspender(null)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: cuentasKey }),
  })

  const entrar = (cuenta: PlatformAccount) => {
    entrarEnCuenta({ id: cuenta.id, name: cuenta.name })
    // Nada de lo cargado es de la cuenta nueva.
    queryClient.clear()
    toast.success(`Estás en la cuenta de ${cuenta.name}.`)
    navigate('/sorteo/sorteos')
  }

  return (
    <div className="space-y-6">
      <Breadcrumbs items={[{ label: 'Administración', to: '/admin' }, { label: 'Clientes' }]} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2.5 font-sans text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            <Building2 className="h-7 w-7 text-brand-deep dark:text-blue-400" />
            <span>Clientes</span>
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
            Cada cliente ve solo sus eventos y sorteos. Entra en su cuenta para prepararle un evento
            o crearle usuarios.
          </p>
        </div>
        <Button type="button" onClick={() => setCreando(true)}>
          <Plus className="mr-1.5 h-4 w-4" /> Nuevo cliente
        </Button>
      </div>

      {error != null && <ErrorNote error={error} />}
      {cambiarEstado.error != null && <ErrorNote error={cambiarEstado.error} />}

      <Card className="overflow-hidden border border-slate-200 dark:border-slate-800">
        {isLoading ? (
          <Spinner label="Cargando clientes…" />
        ) : (
          <div className="overflow-x-auto">
            <table className="tabla-tarjetas w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-bold text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300">
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Administrador</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Eventos</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Alta</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(data ?? []).map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">
                      {c.name}
                      {activa?.id === c.id && (
                        <Badge variant="blue" className="ml-2">
                          Trabajando aquí
                        </Badge>
                      )}
                    </td>
                    <td
                      data-label="Administrador"
                      className="px-4 py-3 text-slate-600 dark:text-slate-400"
                    >
                      {c.ownerEmail ?? '—'}
                    </td>
                    <td data-label="Plan" className="px-4 py-3">
                      {planPorClave(c.plan).nombre}
                    </td>
                    <td data-label="Eventos" className="px-4 py-3 tabular-nums">
                      {c.eventsCount ?? '—'}
                    </td>
                    <td data-label="Estado" className="px-4 py-3">
                      <Badge variant={c.status === 'Active' ? 'emerald' : 'slate'}>
                        {c.status === 'Active' ? 'Activa' : 'Suspendida'}
                      </Badge>
                    </td>
                    <td data-label="Alta" className="px-4 py-3 text-slate-500">
                      {formatDate(c.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <RowActionMenu label={`Acciones de ${c.name}`}>
                        <MenuItem disabled={c.status !== 'Active'} onClick={() => entrar(c)}>
                          <LogIn className="h-4 w-4" /> Entrar en esta cuenta
                        </MenuItem>
                        {c.status === 'Active' ? (
                          <MenuItem tone="danger" onClick={() => setSuspender(c)}>
                            Suspender
                          </MenuItem>
                        ) : (
                          <MenuItem
                            onClick={() => cambiarEstado.mutate({ id: c.id, enabled: true })}
                          >
                            Reactivar
                          </MenuItem>
                        )}
                      </RowActionMenu>
                    </td>
                  </tr>
                ))}
                {data && data.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                      Todavía no hay clientes. Crea el primero con «Nuevo cliente».
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {creando && (
        <NuevoClienteModal
          onClose={() => setCreando(false)}
          onCreated={(resultado) => {
            setCreando(false)
            setCreada(resultado)
            void queryClient.invalidateQueries({ queryKey: cuentasKey })
          }}
        />
      )}
      {creada && (
        <ContrasenaTemporalModal
          creada={creada}
          onClose={() => setCreada(null)}
          onEntrar={() => {
            setCreada(null)
            entrar(creada.account)
          }}
        />
      )}
      {suspender && (
        <ConfirmDialog
          title="Suspender cliente"
          confirmLabel="Suspender"
          destructive
          pending={cambiarEstado.isPending}
          error={cambiarEstado.error}
          onConfirm={() => cambiarEstado.mutate({ id: suspender.id, enabled: false })}
          onCancel={() => setSuspender(null)}
        >
          <p>
            Nadie de <strong>{suspender.name}</strong> podrá entrar hasta que la reactives. Sus
            datos se conservan.
          </p>
        </ConfirmDialog>
      )}
    </div>
  )
}

function NuevoClienteModal({
  onClose,
  onCreated,
}: {
  onClose: () => void
  onCreated: (creada: CreatedPlatformAccount) => void
}) {
  const [form, setForm] = useState({
    companyName: '',
    adminFullName: '',
    adminEmail: '',
    plan: 'pro' as AccountPlanKey,
  })
  const crear = useMutation({
    mutationFn: () =>
      api.createPlatformAccount({
        companyName: form.companyName.trim(),
        adminFullName: form.adminFullName.trim(),
        adminEmail: form.adminEmail.trim(),
        plan: form.plan,
      }),
    onSuccess: onCreated,
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    crear.mutate()
  }
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  return (
    <Modal title="Nuevo cliente" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Empresa" required>
          <TextInput value={form.companyName} onChange={set('companyName')} required />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Nombre del administrador" required>
            <TextInput value={form.adminFullName} onChange={set('adminFullName')} required />
          </Field>
          <Field label="Correo del administrador" required hint="Es su usuario para entrar.">
            <TextInput type="email" value={form.adminEmail} onChange={set('adminEmail')} required />
          </Field>
        </div>
        <Field label="Plan" required>
          <select
            aria-label="Plan"
            value={form.plan}
            onChange={set('plan')}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            {PLANES.map((p) => (
              <option key={p.key} value={p.key}>
                {p.nombre}
              </option>
            ))}
          </select>
        </Field>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Se genera una contraseña temporal que verás una sola vez. El administrador la cambia al
          entrar por primera vez.
        </p>
        {crear.error != null && <ErrorNote error={crear.error} />}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={crear.isPending}>
            {crear.isPending ? 'Creando…' : 'Crear cliente'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function ContrasenaTemporalModal({
  creada,
  onClose,
  onEntrar,
}: {
  creada: CreatedPlatformAccount
  onClose: () => void
  onEntrar: () => void
}) {
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(creada.temporaryPassword)
      toast.success('Contraseña copiada.')
    } catch {
      toast.error('No se pudo copiar. Selecciónala y cópiala a mano.')
    }
  }
  return (
    <Modal title={`${creada.account.name} ya tiene cuenta`} onClose={onClose} width="sm:max-w-md">
      <div className="space-y-4 text-sm">
        <p className="text-slate-600 dark:text-slate-300">
          Entrega estos datos al administrador. La contraseña{' '}
          <strong>no se vuelve a mostrar</strong>; si se pierde, ponle otra desde Usuarios dentro de
          su cuenta.
        </p>
        <dl className="space-y-3 rounded-lg border border-slate-200 p-4 dark:border-slate-700">
          <div>
            <dt className="text-xs text-slate-500">Usuario</dt>
            <dd className="font-semibold text-slate-900 dark:text-slate-100">
              {creada.adminEmail}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Contraseña temporal</dt>
            <dd className="flex items-center gap-2">
              <code className="select-all rounded bg-muted px-2 py-1 font-mono text-base font-bold tracking-wide text-slate-900 dark:text-slate-100">
                {creada.temporaryPassword}
              </code>
              <Button type="button" size="sm" variant="outline" onClick={() => void copiar()}>
                <Copy className="mr-1 h-3.5 w-3.5" /> Copiar
              </Button>
            </dd>
          </div>
        </dl>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Listo
          </Button>
          <Button type="button" onClick={onEntrar}>
            <LogIn className="mr-1.5 h-4 w-4" /> Entrar en su cuenta
          </Button>
        </div>
      </div>
    </Modal>
  )
}
