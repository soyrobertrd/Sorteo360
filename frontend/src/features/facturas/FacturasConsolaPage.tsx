import { useEffect, useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '@/api'
import { ApiError } from '@/api/client'
import type {
  EntryRule,
  InvoiceFlag,
  InvoicePromo,
  InvoiceQueueFilter,
  InvoiceQueueItem,
} from '@/api/types'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/CopyButton'
import { Field, TextArea, TextInput } from '@/components/ui/Field'
import { Tabs } from '@/components/ui/Tabs'
import { useEvento } from '@/features/eventos/hooks'
import { errorDeCampo } from '@/features/cuenta/errores'
import { csvCell } from '@/lib/csvCell'

const TABS: [InvoiceQueueFilter, string][] = [
  ['pending', 'Por revisar'],
  ['approved', 'Aprobadas'],
  ['rejected', 'Rechazadas'],
  ['suspicious', 'Sospechosas'],
]
const FLAGS: Record<InvoiceFlag, string> = {
  high_amount: 'Monto alto',
  many_today: 'Muchas hoy',
  repeated_ncf: 'NCF repetido',
  holder_mismatch: 'Los datos no coinciden',
}
const REASONS = ['Foto ilegible', 'Los datos no coinciden', 'Fuera de vigencia', 'No participa']
const buttonClass = 'rounded-md px-4 py-2 text-sm font-bold disabled:opacity-50'
const message = (error: unknown) =>
  error instanceof Error ? error.message : 'No se pudo completar la operación.'

export function FacturasConsolaPage() {
  const { eventId = '' } = useParams()
  const [filter, setFilter] = useState<InvoiceQueueFilter | 'rules'>('pending')
  const { data: evento } = useEvento(eventId)
  const publicUrl = `${window.location.origin}/facturas/${eventId}`

  return (
    <div className="space-y-4">
      <div>
        <Breadcrumbs
          items={[
            { label: 'Eventos', to: '/eventos' },
            { label: evento?.name ?? 'Evento', to: `/eventos/${eventId}` },
            { label: 'Facturas' },
          ]}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Facturas</h1>
          <div className="flex flex-wrap items-center gap-2">
            <a
              className="text-sm font-bold text-brand hover:underline"
              href={publicUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Ver formulario público
            </a>
            <CopyButton value={publicUrl} label="Copiar enlace público" />
          </div>
        </div>
      </div>
      {filter === 'rules' ? (
        <>
          <FilterTabs filter={filter} onFilter={setFilter} />
          <Rules eventId={eventId} />
        </>
      ) : (
        <Queue eventId={eventId} filter={filter} onFilter={setFilter} />
      )}
    </div>
  )
}

function FilterTabs({
  filter,
  onFilter,
  counts,
}: {
  filter: InvoiceQueueFilter | 'rules'
  onFilter: (next: InvoiceQueueFilter | 'rules') => void
  counts?: Partial<Record<InvoiceQueueFilter, number>>
}) {
  return (
    <Tabs<InvoiceQueueFilter | 'rules'>
      variant="underline"
      value={filter}
      onChange={onFilter}
      items={[
        ...TABS.map(([key, label]) => ({ key, label: `${label} ${counts?.[key] ?? ''}`.trim() })),
        { key: 'rules' as const, label: 'Reglas de la promoción' },
      ]}
    />
  )
}

function Queue({
  eventId,
  filter,
  onFilter,
}: {
  eventId: string
  filter: InvoiceQueueFilter
  onFilter: (next: InvoiceQueueFilter | 'rules') => void
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const queue = useQuery({
    queryKey: ['invoices', eventId, filter],
    queryFn: () => api.listInvoices(eventId, filter),
    refetchInterval: 30_000,
  })
  const needle = search.trim().toLowerCase()
  const items = (queue.data?.items ?? []).filter(
    (i) => !needle || [i.ncf, i.cedula, i.fullName].some((v) => v.toLowerCase().includes(needle)),
  )
  const selected = items.find((i) => i.id === selectedId) ?? items[0]

  const exportCsv = () => {
    const rows = items.map((i) =>
      [i.ncf, String(i.amount), i.fullName, i.cedula, i.phone, i.email, i.status, String(i.tickets)]
        .map(csvCell)
        .join(','),
    )
    const header = 'NCF,Monto,Nombre,Cedula,Telefono,Correo,Estado,Boletos'
    const url = URL.createObjectURL(
      new Blob(['﻿' + [header, ...rows].join('\r\n')], { type: 'text/csv;charset=utf-8' }),
    )
    const a = document.createElement('a')
    a.href = url
    a.download = 'facturas.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
      <FilterTabs filter={filter} onFilter={onFilter} counts={queue.data} />
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-56 flex-1">
          <TextInput
            aria-label="Buscar NCF, cédula o nombre"
            placeholder="Buscar NCF, cédula o nombre"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Button type="button" variant="outline" onClick={exportCsv}>
          Exportar CSV
        </Button>
      </div>
      {queue.isError && <p className="text-sm text-rose-700">{message(queue.error)}</p>}
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_24rem]">
        <div className="order-last overflow-x-auto rounded-2xl border border-slate-200 bg-white lg:order-first">
          <table className="w-full text-left text-sm text-slate-800">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                {['NCF', 'Participante', 'Monto', 'Boletos', 'Alerta'].map((h) => (
                  <th key={h} className={`p-3 ${h === 'Boletos' ? 'max-sm:hidden' : ''}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr
                  key={i.id}
                  className={`border-t border-slate-100 ${i.id === selected?.id ? 'bg-slate-100' : ''}`}
                >
                  <td className="p-3">
                    <button type="button" className="underline" onClick={() => setSelectedId(i.id)}>
                      {i.ncf}
                    </button>
                  </td>
                  <td className="p-3">{i.fullName}</td>
                  <td className="p-3">{i.amount.toLocaleString('es-DO')}</td>
                  <td className="p-3 max-sm:hidden">{i.status === 'approved' ? i.tickets : '—'}</td>
                  <td className="p-3 text-xs font-bold text-rose-700">
                    {i.flags.map((f) => FLAGS[f]).join(', ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!queue.isLoading && items.length === 0 && (
            <p className="p-6 text-center text-sm text-slate-500">No hay facturas aquí.</p>
          )}
        </div>
        {selected && <Review key={selected.id} eventId={eventId} invoice={selected} />}
      </div>
    </>
  )
}

function Review({ eventId, invoice }: { eventId: string; invoice: InvoiceQueueItem }) {
  const client = useQueryClient()
  const [ncf, setNcf] = useState(invoice.ncf)
  const [amount, setAmount] = useState(String(invoice.amount))
  const [reason, setReason] = useState('')
  const [url, setUrl] = useState<{ href: string; pdf: boolean } | null>(null)
  const file = useQuery({
    queryKey: ['invoice-file', eventId, invoice.id],
    queryFn: () => api.getInvoiceFile(eventId, invoice.id),
    // Al rechazar se borra la foto.
    enabled: invoice.status !== 'rejected',
  })
  useEffect(() => {
    if (!file.data) return
    const href = URL.createObjectURL(file.data)
    setUrl({ href, pdf: file.data.type === 'application/pdf' })
    return () => URL.revokeObjectURL(href)
  }, [file.data])

  const done = () => client.invalidateQueries({ queryKey: ['invoices', eventId] })
  const approve = useMutation({
    mutationFn: (confirmHolder: boolean) =>
      api.approveInvoice(eventId, invoice.id, { ncf, amount: Number(amount), confirmHolder }),
    onSuccess: ({ tickets }) => {
      toast.success(`Aprobada: ${tickets} boleto(s).`)
      done()
    },
    onError: (error) => toast.error(message(error)),
  })
  const reject = useMutation({
    mutationFn: () => api.rejectInvoice(eventId, invoice.id, reason),
    onSuccess: () => {
      toast.success('Factura rechazada.')
      done()
    },
    onError: (error) => toast.error(message(error)),
  })
  const busy = approve.isPending || reject.isPending
  const mismatch =
    approve.error instanceof ApiError && approve.error.code === 'INVOICE_HOLDER_MISMATCH'

  return (
    <aside className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 text-slate-800 lg:sticky lg:top-20">
      {url?.pdf ? (
        <a className="underline" href={url.href} target="_blank" rel="noopener noreferrer">
          Abrir el PDF
        </a>
      ) : url ? (
        <a href={url.href} target="_blank" rel="noopener noreferrer">
          <img
            src={url.href}
            alt={`Factura ${invoice.ncf}`}
            className="max-h-72 w-full object-contain"
          />
        </a>
      ) : (
        <p className="text-xs text-slate-500">
          {invoice.status === 'rejected'
            ? 'La foto se borró al rechazar.'
            : file.isError
              ? message(file.error)
              : 'Cargando foto…'}
        </p>
      )}
      <div>
        <p className="font-bold">{invoice.fullName}</p>
        <p className="text-xs text-slate-500">
          Cédula {invoice.cedula} · {invoice.phone} · {invoice.email}
        </p>
      </div>
      {invoice.status !== 'pending' ? (
        <p className="text-sm">
          {invoice.status === 'approved'
            ? `Aprobada: ${invoice.tickets} boleto(s).`
            : `Rechazada: ${invoice.rejectReason}`}
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2">
            <Field label="NCF">
              <TextInput value={ncf} onChange={(e) => setNcf(e.target.value)} />
            </Field>
            <Field label="Monto">
              <TextInput
                type="number"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </Field>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => approve.mutate(false)}
            className={`${buttonClass} w-full bg-brand text-white`}
          >
            Aprobar y asignar boletos
          </button>
          {mismatch && (
            <div role="alert" className="space-y-2 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">
              <p>{message(approve.error)}</p>
              <button
                type="button"
                disabled={busy}
                onClick={() => approve.mutate(true)}
                className="font-bold underline"
              >
                Aprobar de todos modos
              </button>
            </div>
          )}
          <Field label="Motivo del rechazo (lo ve quien la envió)">
            <TextInput maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Motivos frecuentes">
            {REASONS.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={reason === r}
                onClick={() => setReason(r)}
                className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${reason === r ? 'border-brand bg-brand text-white' : 'border-slate-200 bg-white text-slate-700'}`}
              >
                {r}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={busy || !reason.trim()}
            onClick={() => reject.mutate()}
            className={`${buttonClass} w-full bg-rose-100 text-rose-800`}
          >
            Rechazar
          </button>
        </>
      )}
    </aside>
  )
}

function Rules({ eventId }: { eventId: string }) {
  const rule = useQuery({
    queryKey: ['entry-rule', eventId],
    queryFn: () => api.getEntryRule(eventId),
  })
  const promo = useQuery({
    queryKey: ['invoice-promo', eventId],
    queryFn: () =>
      api.getInvoicePromo(eventId).catch((error) => {
        if (error instanceof ApiError && error.code === 'INVOICE_PROMO_NOT_FOUND') return null
        throw error
      }),
  })
  // El formulario se monta con los datos ya leídos: así guardar nunca los pisa con valores vacíos.
  if (rule.data && promo.data !== undefined)
    return <RulesForm eventId={eventId} rule={rule.data} promo={promo.data} />
  const failed = rule.error ?? promo.error
  return <p className="text-sm text-slate-600">{failed ? message(failed) : 'Cargando…'}</p>
}

// Fecha local (yyyy-mm-dd) de un instante, para el campo de fecha.
const localDate = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('sv') : '')
const optional = (value: string) => (value.trim() ? Number(value) : null)

function RulesForm({
  eventId,
  rule,
  promo,
}: {
  eventId: string
  rule: EntryRule
  promo: InvoicePromo | null
}) {
  const client = useQueryClient()
  const [form, setForm] = useState({
    amountPerTicket: String(rule.amountPerTicket ?? ''),
    maxTicketsPerPerson: String(rule.maxTicketsPerPerson ?? ''),
    startsAt: localDate(promo?.startsAt),
    endsAt: localDate(promo?.endsAt),
    dailyFlagThreshold: String(promo?.dailyFlagThreshold ?? 5),
    highAmountFlag: String(promo?.highAmountFlag ?? 10000),
    termsText: promo?.termsText ?? '',
  })
  const bind = (key: keyof typeof form) => ({
    value: form[key],
    onChange: (e: { target: { value: string } }) =>
      setForm((f) => ({ ...f, [key]: e.target.value })),
  })
  const save = useMutation({
    mutationFn: async () => {
      await api.saveEntryRule(eventId, {
        ...rule,
        amountPerTicket: optional(form.amountPerTicket),
        maxTicketsPerPerson: optional(form.maxTicketsPerPerson),
      })
      await api.saveInvoicePromo(eventId, {
        startsAt: new Date(`${form.startsAt}T00:00:00`).toISOString(),
        endsAt: new Date(`${form.endsAt}T23:59:59`).toISOString(),
        termsText: form.termsText,
        dailyFlagThreshold: optional(form.dailyFlagThreshold),
        highAmountFlag: optional(form.highAmountFlag),
      })
    },
    onSuccess: () => {
      toast.success('Promoción guardada.')
      client.invalidateQueries({ queryKey: ['invoice-promo', eventId] })
      client.invalidateQueries({ queryKey: ['entry-rule', eventId] })
    },
    onError: (error) => toast.error(message(error)),
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    save.mutate()
  }

  return (
    <form onSubmit={submit} className="grid max-w-3xl gap-3 md:grid-cols-2">
      <Field label="RD$ por boleto" error={errorDeCampo(save.error, 'amountPerTicket')}>
        <TextInput {...bind('amountPerTicket')} required type="number" min="0.01" step="0.01" />
      </Field>
      <Field label="Tope de boletos por persona">
        <TextInput {...bind('maxTicketsPerPerson')} type="number" min="1" max="10000" />
      </Field>
      <Field label="Vigencia desde">
        <TextInput {...bind('startsAt')} required type="date" />
      </Field>
      <Field label="Hasta" error={errorDeCampo(save.error, 'endsAt')}>
        <TextInput {...bind('endsAt')} required type="date" />
      </Field>
      <Field label="Alertar más de N facturas por persona al día">
        <TextInput {...bind('dailyFlagThreshold')} type="number" min="1" />
      </Field>
      <Field label="Alertar montos mayores a (RD$)">
        <TextInput {...bind('highAmountFlag')} type="number" min="1" />
      </Field>
      <div className="md:col-span-2">
        <Field label="Bases de la promoción" error={errorDeCampo(save.error, 'termsText')}>
          <TextArea {...bind('termsText')} required rows={8} maxLength={10000} />
        </Field>
      </div>
      <button
        type="submit"
        disabled={save.isPending}
        className={`${buttonClass} bg-brand text-white md:w-48`}
      >
        {save.isPending ? 'Guardando…' : 'Guardar'}
      </button>
    </form>
  )
}
