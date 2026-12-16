import { useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { useMutation, useQueries, useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '@/api'
import type { InvoiceStatusView } from '@/api/types'
import { Field, TextInput } from '@/components/ui/Field'
import { errorDeCampo } from '@/features/cuenta/errores'

const STATUS_LABEL: Record<InvoiceStatusView['status'], string> = {
  pending: 'En revisión',
  approved: 'Aprobada',
  rejected: 'Rechazada',
}
const STATUS_CLASS: Record<InvoiceStatusView['status'], string> = {
  pending: 'bg-amber-100 text-amber-900',
  approved: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-rose-100 text-rose-800',
}

const money = (value: number) => `RD$${value.toLocaleString('es-DO', { maximumFractionDigits: 2 })}`
const day = (iso: string) =>
  new Date(iso).toLocaleDateString('es-DO', { day: 'numeric', month: 'long' })

// Los códigos quedan en el teléfono de quien envió: cada uno solo abre su propia factura.
const storageKey = (eventId: string) => `sorteo360.facturas.${eventId}`
const storedCodes = (eventId: string): string[] =>
  JSON.parse(localStorage.getItem(storageKey(eventId)) ?? '[]')

const EMPTY = { ncf: '', amount: '', fullName: '', cedula: '', phone: '', email: '' }

export function FacturasPublicaPage() {
  const { eventId = '' } = useParams()
  const info = useQuery({
    queryKey: ['invoice-promo-info', eventId],
    queryFn: () => api.getInvoicePromoInfo(eventId),
    retry: false,
  })
  const [codes, setCodes] = useState(() => storedCodes(eventId))
  const [showForm, setShowForm] = useState(() => storedCodes(eventId).length === 0)
  const [form, setForm] = useState(EMPTY)
  const [file, setFile] = useState<File | null>(null)
  const [consent, setConsent] = useState(false)

  const statuses = useQueries({
    queries: codes.map((code) => ({
      queryKey: ['invoice-status', eventId, code],
      queryFn: () => api.getInvoiceStatus(eventId, code),
    })),
  })

  const submit = useMutation({
    mutationFn: () =>
      api.submitInvoice(eventId, {
        ...form,
        file: file!,
        amount: Number(form.amount),
        consentAccepted: consent,
      }),
    onSuccess: ({ trackingCode }) => {
      const next = [trackingCode, ...codes]
      localStorage.setItem(storageKey(eventId), JSON.stringify(next))
      setCodes(next)
      setShowForm(false)
      // Los datos de la persona se quedan para la próxima factura.
      setForm((f) => ({ ...f, ncf: '', amount: '' }))
      setFile(null)
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : 'No se pudo enviar la factura.'),
  })

  if (info.isLoading) return <p className="p-8 text-center text-sm text-slate-600">Cargando…</p>
  if (!info.data)
    return (
      <div className="p-8 text-center">
        <h1 className="text-lg font-semibold text-slate-900">Promoción no disponible</h1>
        <p className="text-sm text-slate-600">
          No encontramos una promoción activa en este enlace.
        </p>
      </div>
    )

  const promo = info.data
  const perTicket = promo.amountPerTicket
  const tickets = perTicket ? Math.floor(Number(form.amount) / perTicket) : 0
  const bind = (key: keyof typeof EMPTY) => ({
    value: form[key],
    required: true,
    'aria-invalid': !!errorDeCampo(submit.error, key),
    onChange: (e: { target: { value: string } }) =>
      setForm((f) => ({ ...f, [key]: e.target.value })),
  })
  const send = (e: FormEvent) => {
    e.preventDefault()
    if (!file) return void toast.error('Adjunta la foto o el PDF de la factura.')
    if (!consent) return void toast.error('Debes aceptar las bases de la promoción.')
    submit.mutate()
  }

  return (
    <main className="mx-auto min-h-dvh max-w-md bg-slate-50">
      <header className="bg-brand-deep px-6 py-7 text-white">
        <p className="text-xs font-semibold uppercase tracking-wider text-brand-accent">
          Promoción
        </p>
        <h1 className="mt-2 text-2xl font-bold">{promo.eventName}</h1>
        <p className="mt-2 text-sm">
          {perTicket && `1 boleto por cada ${money(perTicket)} en facturas. `}
          Del {day(promo.startsAt)} al {day(promo.endsAt)}.
        </p>
      </header>

      <div className="space-y-4 px-6 py-5">
        {codes.length > 0 && (
          <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="font-semibold text-slate-900">Estado de tus facturas</h2>
            {statuses.map((query, i) =>
              query.data ? (
                <div key={codes[i]} className="flex items-start justify-between gap-3 text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">{query.data.ncf}</p>
                    <p className="text-xs text-slate-500">
                      {money(query.data.amount)} · código {codes[i]}
                    </p>
                    {query.data.ticketNumber && (
                      <p className="text-xs text-slate-700">
                        Tu número: {query.data.ticketNumber} · {query.data.tickets} boleto(s)
                      </p>
                    )}
                    {query.data.rejectReason && (
                      <p className="text-xs text-rose-700">{query.data.rejectReason}</p>
                    )}
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS_CLASS[query.data.status]}`}
                  >
                    {STATUS_LABEL[query.data.status]}
                  </span>
                </div>
              ) : (
                <p key={codes[i]} className="text-xs text-slate-500">
                  {codes[i]}: {query.isLoading ? 'consultando…' : 'no disponible'}
                </p>
              ),
            )}
          </section>
        )}

        {!promo.isOpen ? (
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            La promoción no está recibiendo facturas en este momento.
          </p>
        ) : !showForm ? (
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="w-full rounded-full bg-brand py-3 text-sm font-bold text-white"
          >
            Subir otra factura
          </button>
        ) : (
          <form onSubmit={send} className="space-y-4">
            <Field label="Foto de la factura" error={errorDeCampo(submit.error, 'file')}>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="w-full rounded-xl border-2 border-dashed border-brand bg-white p-5 text-sm"
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="NCF" error={errorDeCampo(submit.error, 'ncf')}>
                <TextInput {...bind('ncf')} placeholder="B0100000123" maxLength={13} />
              </Field>
              <Field label="Monto (RD$)" error={errorDeCampo(submit.error, 'amount')}>
                <TextInput {...bind('amount')} type="number" min="0.01" step="0.01" />
              </Field>
            </div>
            {tickets > 0 && (
              <p className="text-xs text-slate-600">
                Si se aprueba, suma <b>{tickets} boleto(s)</b>.
              </p>
            )}
            <Field label="Nombre completo" error={errorDeCampo(submit.error, 'fullName')}>
              <TextInput {...bind('fullName')} autoComplete="name" maxLength={200} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Cédula" error={errorDeCampo(submit.error, 'cedula')}>
                <TextInput {...bind('cedula')} inputMode="numeric" placeholder="000-0000000-0" />
              </Field>
              <Field label="Teléfono" error={errorDeCampo(submit.error, 'phone')}>
                <TextInput {...bind('phone')} type="tel" autoComplete="tel" />
              </Field>
            </div>
            <Field label="Correo" error={errorDeCampo(submit.error, 'email')}>
              <TextInput {...bind('email')} type="email" autoComplete="email" maxLength={200} />
            </Field>
            <details className="text-xs text-slate-600">
              <summary className="cursor-pointer font-semibold underline">
                Bases de la promoción
              </summary>
              <p className="mt-2 whitespace-pre-line">{promo.termsText}</p>
            </details>
            <label className="flex items-start gap-2.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-brand-deep"
              />
              Soy mayor de 18 años y acepto las bases de la promoción y el tratamiento de mis datos
              (Ley 172-13).
            </label>
            <button
              type="submit"
              disabled={submit.isPending}
              className="w-full rounded-full bg-brand py-3 text-sm font-bold text-white disabled:opacity-50"
            >
              {submit.isPending ? 'Enviando…' : 'Enviar factura'}
            </button>
            <p className="text-center text-xs text-slate-500">
              Una factura solo puede registrarse una vez.
            </p>
          </form>
        )}
      </div>
    </main>
  )
}
