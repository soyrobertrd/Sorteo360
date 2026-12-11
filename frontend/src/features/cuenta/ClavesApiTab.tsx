import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api'
import type { ApiKey } from '@/api/types'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { CopyButton } from '@/components/ui/CopyButton'
import { ErrorNote, Spinner } from '@/components/ui/Feedback'
import { Field, TextInput } from '@/components/ui/Field'

const claves = ['account', 'api-keys'] as const

const fecha = (iso: string) => new Date(iso).toLocaleString('es-DO')

export function ClavesApiTab() {
  const qc = useQueryClient()
  const refrescar = () => void qc.invalidateQueries({ queryKey: claves })
  const lista = useQuery({ queryKey: claves, queryFn: () => api.listApiKeys() })
  const [nombre, setNombre] = useState('')
  const [porRevocar, setPorRevocar] = useState<ApiKey | null>(null)

  // La clave recién creada vive solo en el estado de la mutación: no se vuelve a pedir.
  const crear = useMutation({
    mutationFn: (name: string) => api.createApiKey({ name }),
    onSuccess: () => {
      setNombre('')
      refrescar()
    },
  })
  const revocar = useMutation({
    mutationFn: (id: string) => api.revokeApiKey(id),
    onSuccess: () => {
      setPorRevocar(null)
      refrescar()
    },
  })

  return (
    <Card className="space-y-5 rounded-2xl p-6 text-xs">
      <div className="space-y-1">
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Claves de API</h2>
        <p className="text-slate-500">
          Con una clave, el sistema de tu empresa envía participantes y entradas sin iniciar sesión.
          Cada petición lleva <code>X-Api-Key</code> y la firma <code>X-Webhook-Signature</code>.
          Para cambiar una clave, crea otra, ponla en tu sistema y revoca la vieja.
        </p>
      </div>

      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          crear.mutate(nombre)
        }}
      >
        <div className="min-w-60 flex-1">
          <Field label="Nombre de la clave">
            <TextInput
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej: Punto de venta tienda centro"
              maxLength={100}
              required
            />
          </Field>
        </div>
        <Button type="submit" disabled={crear.isPending || !nombre.trim()}>
          Crear clave
        </Button>
      </form>
      {crear.error && <ErrorNote error={crear.error} />}

      {crear.data && (
        <div
          role="status"
          className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200"
        >
          <p className="font-bold">Copia estos dos valores ahora. No se vuelven a mostrar.</p>
          {[
            { titulo: 'Clave de API', valor: crear.data.key },
            { titulo: 'Secreto de firma', valor: crear.data.signingSecret },
          ].map((dato) => (
            <div key={dato.titulo} className="flex flex-wrap items-center gap-2">
              <span className="w-32 font-semibold">{dato.titulo}</span>
              <code className="min-w-0 flex-1 break-all">{dato.valor}</code>
              <CopyButton value={dato.valor} label="Copiar" />
            </div>
          ))}
        </div>
      )}

      {lista.isPending ? (
        <Spinner />
      ) : lista.error ? (
        <ErrorNote error={lista.error} />
      ) : lista.data.length === 0 ? (
        <p className="text-slate-500">Todavía no hay claves.</p>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {lista.data.map((clave) => (
            <li key={clave.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div>
                <p className="font-bold text-slate-800 dark:text-slate-200">{clave.name}</p>
                <p className="text-slate-500">
                  <code>s360_{clave.prefix}</code> · creada el {fecha(clave.createdAt)} ·{' '}
                  {clave.lastUsedAt ? `último uso ${fecha(clave.lastUsedAt)}` : 'sin usar'}
                </p>
              </div>
              {clave.revokedAt ? (
                <span className="font-semibold text-slate-500">Revocada</span>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPorRevocar(clave)}
                >
                  Revocar
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      {porRevocar && (
        <ConfirmDialog
          title="Revocar clave"
          confirmLabel="Revocar"
          destructive
          pending={revocar.isPending}
          error={revocar.error}
          onConfirm={() => revocar.mutate(porRevocar.id)}
          onCancel={() => setPorRevocar(null)}
        >
          <p>
            El sistema que use «{porRevocar.name}» dejará de poder enviar datos en el acto. No se
            puede deshacer.
          </p>
        </ConfirmDialog>
      )}
    </Card>
  )
}
