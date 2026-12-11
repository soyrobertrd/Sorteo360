import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Field, TextInput } from '@/components/ui/Field'
import { ErrorNote, Spinner } from '@/components/ui/Feedback'
import { formatDateTime } from '@/lib/format'
import type { EntryRule } from '@/api/types'
import { useEntryRule, useRaffleEntries, useSaveEntryRule } from '../hooks'

const CAMPOS = [
  ['amountPerTicket', 'RD$ por boleto', '0.01'],
  ['pointsPerTicket', 'Puntos por boleto', '1'],
  ['maxTicketsPerEntry', 'Tope por factura', '1'],
  ['maxTicketsPerPerson', 'Tope por persona', '1'],
] as const

type Borrador = Record<(typeof CAMPOS)[number][0], string>

function aBorrador(rule: EntryRule): Borrador {
  return Object.fromEntries(CAMPOS.map(([key]) => [key, rule[key]?.toString() ?? ''])) as Borrador
}

function ReglaForm({ eventId, rule }: { eventId: string; rule: EntryRule }) {
  const [borrador, setBorrador] = useState(() => aBorrador(rule))
  const guardar = useSaveEntryRule(eventId)

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    guardar.mutate(
      Object.fromEntries(
        CAMPOS.map(([key]) => [key, borrador[key] === '' ? null : Number(borrador[key])]),
      ) as unknown as EntryRule,
    )
  }

  return (
    <form onSubmit={enviar} className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {CAMPOS.map(([key, label, step]) => (
          <Field key={key} label={label}>
            <TextInput
              type="number"
              min={step}
              step={step}
              value={borrador[key]}
              onChange={(e) => setBorrador({ ...borrador, [key]: e.target.value })}
            />
          </Field>
        ))}
      </div>
      <p className="text-slate-500 dark:text-slate-400">
        Llene el monto, los puntos o ambos. Cada factura se calcula sola y redondea hacia abajo. Un
        tope vacío no limita (el máximo por persona es 10,000).
      </p>
      {guardar.error != null && <ErrorNote error={guardar.error} />}
      <div className="flex items-center justify-end gap-3">
        {guardar.isSuccess && <span className="font-semibold text-emerald-700">Guardada</span>}
        <Button type="submit" disabled={guardar.isPending}>
          Guardar regla
        </Button>
      </div>
    </form>
  )
}

export function ReglaEntradasPanel({ eventId, baseUrl }: { eventId: string; baseUrl: string }) {
  const rule = useEntryRule(eventId)
  const entries = useRaffleEntries(eventId)

  return (
    <div className="space-y-4">
      <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40">
        <p className="font-bold text-slate-800 dark:text-slate-200">
          Rutas para su sistema (<code>POST</code>)
        </p>
        <code className="block overflow-x-auto rounded-lg bg-slate-900 px-3 py-2 text-[11px] text-emerald-300">
          {baseUrl}/v1/events/{eventId}/entries
          <br />
          {baseUrl}/v1/events/{eventId}/entries/batch
          <br />
          {baseUrl}/v1/events/{eventId}/entries/void
        </code>
        <p className="text-slate-500 dark:text-slate-400">
          Cada envío lleva <code>X-Api-Key</code> y <code>X-Webhook-Signature</code> (
          <Link to="/configuracion?tab=api" className="font-bold underline">
            Claves de API
          </Link>
          ). Quien entra por aquí no tiene check-in: un sorteo que lo exige no lo incluye.
        </p>
      </div>

      {rule.isLoading && <Spinner />}
      {rule.error != null && <ErrorNote error={rule.error} />}
      {rule.data && <ReglaForm eventId={eventId} rule={rule.data} />}

      <div>
        <p className="mb-1.5 font-bold text-slate-800 dark:text-slate-200">Últimas facturas</p>
        {entries.error != null && <ErrorNote error={entries.error} />}
        {entries.data?.length === 0 && (
          <p className="text-slate-500 dark:text-slate-400">Todavía no ha llegado ninguna.</p>
        )}
        {!!entries.data?.length && (
          <div className="max-h-56 overflow-auto">
            <table className="w-full text-left">
              <thead className="text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-1 pr-3">Referencia</th>
                  <th className="py-1 pr-3">Persona</th>
                  <th className="py-1 pr-3">Boletos</th>
                  <th className="py-1 pr-3">Recibida</th>
                  <th className="py-1">Estado</th>
                </tr>
              </thead>
              <tbody>
                {entries.data.map((item) => (
                  <tr
                    key={item.reference}
                    className="border-t border-slate-100 dark:border-slate-800"
                  >
                    <td className="py-1 pr-3">{item.reference}</td>
                    <td className="py-1 pr-3">{item.fullName ?? 'Sin persona'}</td>
                    <td className="py-1 pr-3">
                      {item.tickets}
                      {item.capped ? ' (tope)' : ''}
                    </td>
                    <td className="py-1 pr-3">{formatDateTime(item.createdAt)}</td>
                    <td className="py-1">{item.voidedAt ? 'Anulada' : 'Vigente'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
