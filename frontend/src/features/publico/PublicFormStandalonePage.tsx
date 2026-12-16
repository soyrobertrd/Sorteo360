import { YaInscritoAviso } from './portal/PortalParts'
import { useState, useId, FormEvent } from 'react'
import { CargoSelect } from '@/components/ui/CargoSelect'
import { useParams, Link } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { Calendar, MapPin, CheckCircle2, ShieldCheck, Download, QrCode, Lock } from 'lucide-react'
import { usePublicEvento } from './hooks'
import { formatDateRange } from '@/lib/format'
import { fieldError, portalErrorMessage } from './portal/portal'
import { api, ApiError } from '@/api'
import { Button } from '@/components/ui/Button'
import { PantallaPartida } from '@/components/ui/PantallaPartida'
import { Spinner } from '@/components/ui/Feedback'

export function PublicFormStandalonePage() {
  const { id } = useParams<{ id: string }>()
  const eventId = id || '1'
  // Un visitante anónimo lee la cartelera de convocatorias, no el evento de events-service.
  const { data: evento, isLoading } = usePublicEvento(eventId)

  const [nombre, setNombre] = useState('')
  const [apellido, setApellido] = useState('')
  const [email, setEmail] = useState('')
  const [empresa, setEmpresa] = useState('')
  const [cargo, setCargo] = useState('')
  const [telefono, setTelefono] = useState('')
  const [pais, setPais] = useState('República Dominicana')
  // La clasificación del negocio no existe en el servicio: se queda en pantalla y no viaja.
  const [tipoEmpresa, setTipoEmpresa] = useState('Comercio')

  // Sin token: convocatorias-service solo acepta la inscripción en un evento público y abierto.
  const mutation = useMutation({
    mutationFn: () =>
      api.register({
        eventId,
        firstName: nombre.trim(),
        lastName: apellido.trim(),
        email: email.trim(),
        phone: telefono.trim() || null,
        company: empresa.trim() || null,
        jobTitle: cargo.trim() || null,
        country: pais.trim() || null,
      }),
  })
  const yaInscrito = Boolean(mutation.data?.alreadyRegistered)
  const submitted = mutation.isSuccess && !yaInscrito
  const ticketId = mutation.data?.reference ?? ''
  const nombreCompleto = `${nombre.trim()} ${apellido.trim()}`.trim()
  const err = mutation.error
  // Un 400 de campo se muestra bajo cada input; el aviso de abajo solo dice que algo falta.
  const esDeCampo = err instanceof ApiError && Object.keys(err.fieldErrors ?? {}).length > 0

  const nameInputId = useId()
  const lastNameInputId = useId()
  const emailInputId = useId()
  const companyInputId = useId()
  const jobInputId = useId()
  const phoneInputId = useId()
  const typeInputId = useId()
  const countryInputId = useId()

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!nombre.trim() || !apellido.trim() || !email.trim()) return

    mutation.mutate()
  }

  const handleDownloadPDF = async () => {
    const { default: jsPDF } = await import('jspdf')
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' })
    const primary: [number, number, number] = [4, 17, 77]
    const gold: [number, number, number] = [202, 138, 4]

    doc.setDrawColor(primary[0], primary[1], primary[2])
    doc.setLineWidth(1)
    doc.rect(8, 8, 132, 194)

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    doc.setTextColor(primary[0], primary[1], primary[2])
    doc.text('SORTEO360', 74, 24, { align: 'center' })

    doc.setFontSize(8)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(gold[0], gold[1], gold[2])
    doc.text('PASE DE ACCESO', 74, 29, { align: 'center' })

    doc.setDrawColor(gold[0], gold[1], gold[2])
    doc.setLineWidth(0.5)
    doc.line(18, 33, 130, 33)

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(13)
    doc.setTextColor(primary[0], primary[1], primary[2])
    doc.text(nombreCompleto.toUpperCase(), 74, 46, { align: 'center' })

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(30, 41, 59)
    doc.text(`${cargo || 'Invitado'} • ${empresa || 'Entidad'}`, 74, 52, { align: 'center' })

    doc.setFillColor(248, 250, 252)
    doc.roundedRect(18, 58, 112, 22, 2, 2, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(primary[0], primary[1], primary[2])
    doc.text(evento?.name || 'Evento', 22, 65)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(100, 116, 139)
    const sedeTexto =
      evento?.cities && evento.cities.length > 0
        ? `${evento.cities[0].name}, ${evento.cities[0].country}`
        : 'República Dominicana'
    doc.text(`Sede: ${sedeTexto}`, 22, 70)
    doc.text(
      `Fecha: ${evento ? formatDateRange(evento.startDate, evento.endDate) : 'Próximamente'}`,
      22,
      75,
    )

    doc.setFont('courier', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(primary[0], primary[1], primary[2])
    doc.text(ticketId, 74, 150, { align: 'center' })

    doc.save(`Pase_Acceso_${ticketId}.pdf`)
  }

  if (isLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <Spinner />
      </div>
    )
  }

  return (
    <PantallaPartida
      contexto={
        <>
          <p className="inline-block rounded-full border border-brand-accent px-3 py-1 text-xs font-bold text-brand-accent">
            Formulario de registro
          </p>
          <h1 className="mt-4 text-3xl font-black tracking-tight text-balance lg:text-4xl">
            {evento?.name || 'Actualización de Datos & Registro'}
          </h1>
          <p className="mt-4 leading-relaxed text-white/80">
            {evento?.description || 'Complete o verifique sus datos para confirmar su registro.'}
          </p>
          {evento && (
            <div className="mt-5 space-y-2 text-sm text-white/80">
              <p className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-brand-accent" />
                {formatDateRange(evento.startDate, evento.endDate)}
              </p>
              <p className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-brand-accent" />
                {evento.cities && evento.cities.length > 0
                  ? `${evento.cities[0].name}, ${evento.cities[0].country}`
                  : 'República Dominicana'}
              </p>
            </div>
          )}
        </>
      }
    >
      <div className="w-full max-w-3xl">
        {yaInscrito ? (
          <YaInscritoAviso />
        ) : !submitted ? (
          <div className="space-y-6 animate-in fade-in duration-300">
            {/* Formulario */}
            <form
              onSubmit={handleSubmit}
              className="bg-card border border-border p-6 sm:p-8 rounded-2xl shadow-xl space-y-5"
            >
              <h2 className="text-base font-bold border-b border-border pb-3 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-brand" />
                Datos de contacto
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Nombre y apellido comparten la celda: la fila de dos columnas no se mueve. */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor={nameInputId}
                      className="text-xs font-bold text-muted-foreground"
                    >
                      Nombre <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id={nameInputId}
                      type="text"
                      required
                      value={nombre}
                      onChange={(e) => setNombre(e.target.value)}
                      placeholder="Ej: Carlos"
                      className="w-full bg-card border border-border rounded-xl px-3.5 py-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand"
                    />
                    <ErrorDeCampo error={err} field="FirstName" />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor={lastNameInputId}
                      className="text-xs font-bold text-muted-foreground"
                    >
                      Apellido <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id={lastNameInputId}
                      type="text"
                      required
                      value={apellido}
                      onChange={(e) => setApellido(e.target.value)}
                      placeholder="Ej: Mendoza"
                      className="w-full bg-card border border-border rounded-xl px-3.5 py-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand"
                    />
                    <ErrorDeCampo error={err} field="LastName" />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor={emailInputId} className="text-xs font-bold text-muted-foreground">
                    Correo Electrónico Corporativo <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id={emailInputId}
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="carlos@agencia.com"
                    className="w-full bg-card border border-border rounded-xl px-3.5 py-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand"
                  />
                  <ErrorDeCampo error={err} field="Email" />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor={companyInputId}
                    className="text-xs font-bold text-muted-foreground"
                  >
                    Empresa u organización <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id={companyInputId}
                    type="text"
                    required
                    value={empresa}
                    onChange={(e) => setEmpresa(e.target.value)}
                    placeholder="Ej: Grupo Quisqueya, SRL"
                    className="w-full bg-card border border-border rounded-xl px-3.5 py-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand"
                  />
                  <ErrorDeCampo error={err} field="Company" />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor={jobInputId} className="text-xs font-bold text-muted-foreground">
                    Cargo / Posición
                  </label>
                  <CargoSelect
                    id={jobInputId}
                    value={cargo}
                    onChange={setCargo}
                    placeholder="Ej: Director Comercial"
                    aria-label="Cargo / Posición"
                    className="w-full bg-card border border-border rounded-xl px-3.5 py-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand"
                  />
                  <ErrorDeCampo error={err} field="JobTitle" />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor={phoneInputId} className="text-xs font-bold text-muted-foreground">
                    Teléfono / WhatsApp Directo
                  </label>
                  <input
                    id={phoneInputId}
                    type="tel"
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                    placeholder="+1 (809) 555-0199"
                    className="w-full bg-card border border-border rounded-xl px-3.5 py-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand"
                  />
                  <ErrorDeCampo error={err} field="Phone" />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor={typeInputId} className="text-xs font-bold text-muted-foreground">
                    Sector
                  </label>
                  <select
                    id={typeInputId}
                    value={tipoEmpresa}
                    onChange={(e) => setTipoEmpresa(e.target.value)}
                    className="w-full bg-card border border-border rounded-xl px-3.5 py-2.5 text-xs text-foreground focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand"
                  >
                    <option value="Comercio">Comercio</option>
                    <option value="Banca y finanzas">Banca y finanzas</option>
                    <option value="Seguros">Seguros</option>
                    <option value="Industria">Industria</option>
                    <option value="Construcción">Construcción</option>
                    <option value="Tecnología">Tecnología</option>
                    <option value="Telecomunicaciones">Telecomunicaciones</option>
                    <option value="Salud">Salud</option>
                    <option value="Educación">Educación</option>
                    <option value="Turismo y hotelería">Turismo y hotelería</option>
                    <option value="Gobierno">Gobierno</option>
                    <option value="Medios de comunicación">Medios de comunicación</option>
                    <option value="Otro">Otro</option>
                  </select>
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label
                    htmlFor={countryInputId}
                    className="text-xs font-bold text-muted-foreground"
                  >
                    País / Región Principal de Operación
                  </label>
                  <input
                    id={countryInputId}
                    type="text"
                    value={pais}
                    onChange={(e) => setPais(e.target.value)}
                    placeholder="República Dominicana"
                    className="w-full bg-card border border-border rounded-xl px-3.5 py-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand"
                  />
                  <ErrorDeCampo error={err} field="Country" />
                </div>
              </div>

              {err && (
                <p role="alert" className="text-xs font-bold text-rose-600">
                  {esDeCampo ? 'Revisa los datos marcados.' : portalErrorMessage(err)}
                </p>
              )}

              <div className="pt-4 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-3">
                <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Lock className="size-3.5 shrink-0" aria-hidden />
                  Sus datos se usan solo para gestionar su registro al evento.
                </p>
                <button
                  type="submit"
                  disabled={mutation.isPending}
                  className="w-full sm:w-auto px-6 py-3 rounded-xl bg-brand hover:bg-brand-deep text-(--brand-primary-contrast) font-bold text-xs shadow-lg active:scale-95 transition cursor-pointer"
                >
                  Confirmar registro
                </button>
              </div>
            </form>
          </div>
        ) : (
          /* Confirmación y Pase Generado */
          <div className="bg-card border border-border p-8 rounded-2xl shadow-md space-y-6 text-center animate-in zoom-in-95 duration-200">
            <div className="w-16 h-16 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-2xl flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div className="space-y-1">
              <h2 className="text-2xl font-black">Registro confirmado</h2>
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                Su registro quedó guardado. Ya puede descargar su pase de acceso.
              </p>
            </div>

            {/* Credencial Digital */}
            <div className="max-w-md mx-auto bg-white text-slate-900 p-6 rounded-2xl shadow-xl border-4 border-brand-deep text-left space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <span className="text-xs font-black text-brand-deep">SORTEO360</span>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
                  PASE DE ACCESO
                </span>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 font-bold block">Acreditado(a)</span>
                <p className="text-lg font-black text-brand-deep">{nombreCompleto}</p>
                <p className="text-xs font-semibold text-slate-600">
                  {cargo || 'Representante'} • {empresa}
                </p>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="text-[9px] font-bold text-slate-400 block">
                    Código de Acceso
                  </span>
                  <span className="font-mono text-xs font-bold text-blue-700">{ticketId}</span>
                </div>
                <QrCode className="w-10 h-10 text-slate-800" />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Button
                onClick={handleDownloadPDF}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer"
              >
                <Download className="w-4 h-4 mr-1.5" />
                Descargar Pase en PDF
              </Button>
              <Link to="/publico/eventos">
                <Button variant="outline" className="text-xs cursor-pointer">
                  Explorar otros eventos
                </Button>
              </Link>
            </div>
          </div>
        )}
      </div>
    </PantallaPartida>
  )
}

/** El error que el validator del servicio devolvió para un campo, bajo su input. */
function ErrorDeCampo({ error, field }: { error: unknown; field: string }) {
  const mensaje = fieldError(error, field)
  return mensaje ? <p className="text-[11px] text-rose-600">{mensaje}</p> : null
}

export default PublicFormStandalonePage
