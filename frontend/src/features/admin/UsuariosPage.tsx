import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { KeyRound, UserPlus, Users } from 'lucide-react'
import { toast } from 'sonner'
import { api, ApiError } from '@/api'
import type { AccountUser, AccountUserRole } from '@/api/types'
import { useAuth } from '@/auth/AuthProvider'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { ErrorNote, Spinner } from '@/components/ui/Feedback'
import { Field, TextInput } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { RowActionMenu } from '@/components/ui/RowActionMenu'
import { MenuItem } from '@/components/ui/MenuItem'
import { accountUserRoleLabel } from '@/lib/labels'
import { formatDate } from '@/lib/format'

const usersKey = ['account-users'] as const

const errorDeCampo = (error: unknown, campo: string) =>
  error instanceof ApiError ? error.fieldErrors?.[campo]?.[0] : undefined

/** `/admin/usuarios`: los usuarios de la cuenta, crear, activar o desactivar y contraseña temporal. */
export function UsuariosPage() {
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const { data, isLoading, error } = useQuery({
    queryKey: usersKey,
    queryFn: () => api.listAccountUsers(),
  })
  const [creando, setCreando] = useState(false)
  const [desactivar, setDesactivar] = useState<AccountUser | null>(null)
  const [contrasena, setContrasena] = useState<AccountUser | null>(null)

  const refrescar = () => queryClient.invalidateQueries({ queryKey: usersKey })
  const cambiarEstado = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      api.setAccountUserEnabled(id, enabled),
    onSuccess: (_, v) => {
      toast.success(v.enabled ? 'Usuario activado.' : 'Usuario desactivado.')
      setDesactivar(null)
    },
    onSettled: refrescar,
  })

  return (
    <div className="space-y-6">
      <Breadcrumbs items={[{ label: 'Administración', to: '/admin' }, { label: 'Usuarios' }]} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2.5 font-sans text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            <Users className="h-7 w-7 text-brand-deep dark:text-blue-400" />
            <span>Usuarios</span>
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
            Quién entra a la plataforma y con qué rol. Cada usuario nuevo entra con una contraseña
            temporal y la cambia al iniciar sesión.
          </p>
        </div>
        <Button type="button" onClick={() => setCreando(true)} disabled={!data}>
          <UserPlus className="mr-1.5 h-4 w-4" /> Nuevo usuario
        </Button>
      </div>

      {error != null && <ErrorNote error={error} />}
      {cambiarEstado.error != null && <ErrorNote error={cambiarEstado.error} />}

      <Card className="overflow-hidden border border-slate-200 dark:border-slate-800">
        {isLoading ? (
          <Spinner label="Cargando usuarios…" />
        ) : (
          <div className="overflow-x-auto">
            <table className="tabla-tarjetas w-full min-w-[640px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-bold text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300">
                  <th className="px-4 py-3">Nombre</th>
                  <th className="px-4 py-3">Correo</th>
                  <th className="px-4 py-3">Rol</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Creado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(data?.users ?? []).map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">
                      {`${u.firstName} ${u.lastName}`.trim() || u.username}
                    </td>
                    <td
                      data-label="Correo"
                      className="px-4 py-3 text-slate-600 dark:text-slate-400"
                    >
                      {u.email ?? u.username}
                    </td>
                    <td data-label="Rol" className="px-4 py-3">
                      {u.role ? accountUserRoleLabel[u.role] : '—'}
                    </td>
                    <td data-label="Estado" className="px-4 py-3">
                      <Badge variant={u.enabled ? 'emerald' : 'slate'}>
                        {u.enabled ? 'Activo' : 'Desactivado'}
                      </Badge>
                    </td>
                    <td data-label="Creado" className="px-4 py-3 text-slate-500">
                      {u.createdAt ? formatDate(u.createdAt) : '—'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <RowActionMenu label={`Acciones de ${u.firstName || u.username}`}>
                        <MenuItem onClick={() => setContrasena(u)}>
                          <KeyRound className="h-4 w-4" /> Contraseña temporal
                        </MenuItem>
                        {u.enabled ? (
                          <MenuItem
                            tone="danger"
                            disabled={u.id === user?.sub}
                            onClick={() => setDesactivar(u)}
                          >
                            Desactivar
                          </MenuItem>
                        ) : (
                          <MenuItem
                            onClick={() => cambiarEstado.mutate({ id: u.id, enabled: true })}
                          >
                            Activar
                          </MenuItem>
                        )}
                      </RowActionMenu>
                    </td>
                  </tr>
                ))}
                {data && data.users.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      Todavía no hay usuarios en la cuenta.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {creando && data && (
        <NuevoUsuarioModal
          roles={data.assignableRoles}
          onClose={() => setCreando(false)}
          onCreated={() => {
            setCreando(false)
            void refrescar()
          }}
        />
      )}
      {contrasena && <ContrasenaModal usuario={contrasena} onClose={() => setContrasena(null)} />}
      {desactivar && (
        <ConfirmDialog
          title="Desactivar usuario"
          confirmLabel="Desactivar"
          destructive
          pending={cambiarEstado.isPending}
          error={cambiarEstado.error}
          onConfirm={() => cambiarEstado.mutate({ id: desactivar.id, enabled: false })}
          onCancel={() => setDesactivar(null)}
        >
          <p>
            <strong>{`${desactivar.firstName} ${desactivar.lastName}`.trim()}</strong> no podrá
            iniciar sesión hasta que lo vuelva a activar.
          </p>
        </ConfirmDialog>
      )}
    </div>
  )
}

function NuevoUsuarioModal({
  roles,
  onClose,
  onCreated,
}: {
  roles: AccountUserRole[]
  onClose: () => void
  onCreated: () => void
}) {
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    role: (roles.includes('opt_coordinator') ? 'opt_coordinator' : roles[0]) as AccountUserRole,
    temporaryPassword: '',
  })
  const crear = useMutation({
    mutationFn: () =>
      api.createAccountUser({
        email: form.email.trim(),
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim() || null,
        role: form.role,
        temporaryPassword: form.temporaryPassword,
      }),
    onSuccess: () => {
      toast.success('Usuario creado. Compártale su contraseña temporal.')
      onCreated()
    },
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    crear.mutate()
  }
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  return (
    <Modal title="Nuevo usuario" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Nombre" required error={errorDeCampo(crear.error, 'FirstName')}>
            <TextInput value={form.firstName} onChange={set('firstName')} required />
          </Field>
          <Field label="Apellido" error={errorDeCampo(crear.error, 'LastName')}>
            <TextInput value={form.lastName} onChange={set('lastName')} />
          </Field>
        </div>
        <Field label="Correo (es su usuario)" required error={errorDeCampo(crear.error, 'Email')}>
          <TextInput type="email" value={form.email} onChange={set('email')} required />
        </Field>
        <Field label="Rol" required>
          <select
            aria-label="Rol"
            value={form.role}
            onChange={set('role')}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            {roles.map((r) => (
              <option key={r} value={r}>
                {accountUserRoleLabel[r]}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="Contraseña temporal"
          required
          hint="Al menos 10 caracteres. La cambiará al entrar por primera vez."
          error={errorDeCampo(crear.error, 'TemporaryPassword')}
        >
          <TextInput
            type="text"
            autoComplete="off"
            value={form.temporaryPassword}
            onChange={set('temporaryPassword')}
            required
          />
        </Field>
        {crear.error != null && <ErrorNote error={crear.error} />}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={crear.isPending}>
            {crear.isPending ? 'Creando…' : 'Crear usuario'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function ContrasenaModal({ usuario, onClose }: { usuario: AccountUser; onClose: () => void }) {
  const [valor, setValor] = useState('')
  const cambiar = useMutation({
    mutationFn: () => api.resetAccountUserPassword(usuario.id, valor),
    onSuccess: () => {
      toast.success('Contraseña temporal puesta. La cambiará al entrar.')
      onClose()
    },
  })
  return (
    <Modal title="Contraseña temporal" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          cambiar.mutate()
        }}
        className="space-y-4"
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {`${usuario.firstName} ${usuario.lastName}`.trim() || usuario.username} entrará con esta
          contraseña y tendrá que cambiarla.
        </p>
        <Field
          label="Contraseña temporal"
          required
          hint="Al menos 10 caracteres."
          error={errorDeCampo(cambiar.error, 'TemporaryPassword')}
        >
          <TextInput
            type="text"
            autoComplete="off"
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            required
          />
        </Field>
        {cambiar.error != null && <ErrorNote error={cambiar.error} />}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={cambiar.isPending || valor.length < 10}>
            Guardar
          </Button>
        </div>
      </form>
    </Modal>
  )
}
