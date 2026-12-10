import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Search } from 'lucide-react'
import { Spinner, ErrorNote, EmptyState } from '@/components/ui/Feedback'
import { formatDateRange } from '@/lib/format'
import { EVENTO_TYPES, eventoTypeLabel } from '@/lib/labels'
import { coverImageFor } from './coverImages'
import { usePublicEventos } from './hooks'
import { PublicNav } from './PublicNav'
import { useSeo } from '@/lib/seo'
import { useBranding } from '@/lib/branding'

export function PublicEventosListPage() {
  const { organizationName } = useBranding()
  useSeo({
    title: ['Eventos', organizationName].filter(Boolean).join(' · '),
    description: 'Cartelera de eventos: fechas, sedes y registro abierto.',
    path: '/publico/eventos',
  })
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedType, setSelectedType] = useState('')

  // La cartelera de convocatorias ya viene recortada a lo público y vigente: un evento
  // privado, cancelado o cerrado no llega hasta acá.
  const { data, isLoading, error } = usePublicEventos()
  // El servicio filtra por estado, no por fecha: un evento ya pasado que nadie cerró va al final.
  const hoy = new Date().toLocaleDateString('en-CA')
  const yaPaso = (fin: string) => fin.slice(0, 10) < hoy
  const eventosVigentes = [...(data ?? [])].sort(
    (a, b) =>
      Number(yaPaso(a.endDate)) - Number(yaPaso(b.endDate)) ||
      a.startDate.localeCompare(b.startDate),
  )

  const filteredEventos = eventosVigentes.filter((evento) => {
    const term = searchTerm.toLowerCase()
    const matchesSearch =
      !searchTerm ||
      evento.name.toLowerCase().includes(term) ||
      evento.cities.some(
        (c) => c.name.toLowerCase().includes(term) || c.country.toLowerCase().includes(term),
      )
    const matchesType = !selectedType || evento.type === selectedType
    return matchesSearch && matchesType
  })

  if (isLoading) return <Spinner label="Cargando eventos públicos..." />
  if (error) return <ErrorNote error={error} />

  return (
    <div className="space-y-6 pb-8">
      <PublicNav />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
        <div>
          <h1 className="text-3xl font-black tracking-tight sm:text-5xl">Próximos eventos</h1>
          <p className="mt-3 text-lg text-muted-foreground">
            Consulta los eventos abiertos y regístrate en los que te interesen.
          </p>
        </div>

        {/* Barra de Búsqueda y Filtros */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2 relative">
            <Search
              size={18}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="text"
              placeholder="Buscar por nombre de evento o ciudad..."
              aria-label="Buscar por nombre de evento o ciudad"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded-full border border-border bg-card py-3 pr-4 pl-11 text-sm focus:border-brand focus:outline-none"
            />
          </div>

          <div>
            <select
              aria-label="Tipo de evento"
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="w-full rounded-full border border-border bg-card px-4 py-3 text-sm focus:border-brand focus:outline-none"
            >
              <option value="">Todos los tipos de eventos</option>
              {EVENTO_TYPES.map((t) => (
                <option key={t} value={t}>
                  {eventoTypeLabel[t]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Lista / Grid de Eventos */}
        {filteredEventos.length === 0 ? (
          <EmptyState>No hay eventos vigentes que coincidan con la búsqueda.</EmptyState>
        ) : (
          <ul className="space-y-4">
            {filteredEventos.map((evento) => {
              const pasado = yaPaso(evento.endDate)
              const registroAbierto = evento.registrationOpen && !pasado
              const inicio = new Date(`${evento.startDate.slice(0, 10)}T00:00`)

              return (
                <li key={evento.id}>
                  <Link
                    to={`/publico/eventos/${evento.id}`}
                    className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition hover:border-brand/40 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:flex-row"
                  >
                    <img
                      src={coverImageFor(evento.type)}
                      alt=""
                      loading="lazy"
                      className="h-32 w-full object-cover sm:h-auto sm:w-48"
                    />
                    <div className="flex-1 p-5">
                      <span className="inline-block rounded-full border border-brand px-3 py-0.5 text-xs font-bold text-brand dark:border-brand-accent dark:text-brand-accent">
                        {eventoTypeLabel[evento.type]}
                      </span>
                      <h2 className="mt-2 text-xl font-black tracking-tight">{evento.name}</h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {formatDateRange(evento.startDate, evento.endDate)}
                      </p>
                      <p className="mt-1 text-sm font-semibold">
                        {registroAbierto
                          ? 'Registro de invitados habilitado.'
                          : pasado
                            ? 'Este evento ya se realizó.'
                            : 'Publicación oficial. Las inscripciones están cerradas.'}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t-2 border-dashed border-border p-5 sm:w-44 sm:flex-col sm:justify-center sm:border-t-0 sm:border-l-2">
                      <span aria-hidden className="text-4xl font-black">
                        {inicio.getDate()}
                      </span>
                      <span aria-hidden className="text-sm text-muted-foreground">
                        {inicio.toLocaleDateString('es-DO', { month: 'short', year: 'numeric' })}
                      </span>
                      <span className="rounded-full bg-brand px-4 py-1.5 text-xs font-bold text-(--brand-primary-contrast)">
                        Ver detalle
                      </span>
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
