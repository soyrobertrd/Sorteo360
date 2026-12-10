import type { EventoModulo, EventoType, RaffleKind } from '@/api/types'

/**
 * Qué trae cada tipo de evento al crearlo. Son valores de partida: quien crea el evento los cambia
 * en el asistente, y después en la pestaña Resumen. Para agregar o quitar un tipo basta este
 * catálogo (y su clave en `EventType` de events-service).
 */
export interface TipoDeEvento {
  type: EventoType
  nombre: string
  descripcion: string
  modulos: EventoModulo[]
  /** Puertas de entrada que se crean de una vez (0: sin control de entrada). */
  puertas: number
  /** Si los proveedores entran por una puerta propia. */
  proveedoresAparte: boolean
  /** Los tipos de sorteo que se sugieren al crear uno en este evento, el primero por omisión. */
  sorteos: RaffleKind[]
  /** Sin lugar físico: se transmite en línea. */
  enLinea?: boolean
}

export const TIPOS_DE_EVENTO: readonly TipoDeEvento[] = [
  {
    type: 'Corporate',
    nombre: 'Fiesta de empresa',
    descripcion: 'Celebración del personal con entrada controlada, proveedores y rifas.',
    modulos: ['raffles', 'access', 'vendors'],
    puertas: 1,
    proveedoresAparte: true,
    sorteos: ['attendees', 'grand_prize', 'rounds'],
  },
  {
    type: 'Christmas',
    nombre: 'Fiesta de Navidad',
    descripcion: 'Como la fiesta de empresa, con muchos premios en rondas y un premio mayor.',
    modulos: ['raffles', 'access', 'vendors'],
    puertas: 1,
    proveedoresAparte: true,
    sorteos: ['rounds', 'grand_prize', 'attendees'],
  },
  {
    type: 'Anniversary',
    nombre: 'Aniversario',
    descripcion: 'Aniversario de la empresa o de una sucursal, con invitados y reconocimientos.',
    modulos: ['raffles', 'access', 'vendors'],
    puertas: 1,
    proveedoresAparte: false,
    sorteos: ['attendees', 'grand_prize'],
  },
  {
    type: 'Conference',
    nombre: 'Conferencia o congreso',
    descripcion: 'Varias charlas con inscripción, control por sala, expositores y proveedores.',
    modulos: ['sessions', 'access', 'vendors', 'raffles'],
    puertas: 2,
    proveedoresAparte: true,
    sorteos: ['session', 'attendees'],
  },
  {
    type: 'Seminar',
    nombre: 'Seminario',
    descripcion: 'Una jornada de formación con inscripción y registro de asistencia.',
    modulos: ['sessions', 'access'],
    puertas: 1,
    proveedoresAparte: false,
    sorteos: ['attendees'],
  },
  {
    type: 'Workshop',
    nombre: 'Taller',
    descripcion: 'Grupo pequeño con cupo por sesión y lista de asistencia.',
    modulos: ['sessions', 'access'],
    puertas: 1,
    proveedoresAparte: false,
    sorteos: ['attendees'],
  },
  {
    type: 'Webinar',
    nombre: 'Webinar',
    descripcion: 'En línea: inscripción a las sesiones y rifas entre los inscritos, sin puertas.',
    modulos: ['sessions', 'raffles'],
    puertas: 0,
    proveedoresAparte: false,
    sorteos: ['registered', 'quick'],
    enLinea: true,
  },
  {
    type: 'Expo',
    nombre: 'Feria o exposición',
    descripcion:
      'Stands de expositores con montaje, visitantes por la entrada principal y charlas.',
    modulos: ['access', 'vendors', 'sessions', 'raffles'],
    puertas: 2,
    proveedoresAparte: true,
    sorteos: ['attendees', 'quick'],
  },
  {
    type: 'Launch',
    nombre: 'Lanzamiento',
    descripcion: 'Presentación de un producto a invitados, prensa y clientes.',
    modulos: ['access', 'vendors', 'raffles'],
    puertas: 1,
    proveedoresAparte: true,
    sorteos: ['attendees', 'quick'],
  },
  {
    type: 'Gala',
    nombre: 'Gala o premiación',
    descripcion: 'Cena formal con invitados por lista, proveedores y un premio mayor.',
    modulos: ['access', 'vendors', 'raffles'],
    puertas: 1,
    proveedoresAparte: true,
    sorteos: ['grand_prize', 'attendees'],
  },
  {
    type: 'Graduation',
    nombre: 'Graduación',
    descripcion: 'Graduandos e invitados con entrada controlada.',
    modulos: ['access', 'vendors'],
    puertas: 1,
    proveedoresAparte: true,
    sorteos: ['attendees'],
  },
  {
    type: 'Sports',
    nombre: 'Torneo deportivo',
    descripcion: 'Equipos y público, con rifas entre los asistentes.',
    modulos: ['access', 'vendors', 'raffles'],
    puertas: 1,
    proveedoresAparte: false,
    sorteos: ['attendees', 'quick'],
  },
  {
    type: 'Concert',
    nombre: 'Concierto o espectáculo',
    descripcion: 'Público con entrada, producción y proveedores con su propio acceso.',
    modulos: ['access', 'vendors', 'raffles'],
    puertas: 2,
    proveedoresAparte: true,
    sorteos: ['attendees'],
  },
  {
    type: 'Other',
    nombre: 'Otro',
    descripcion: 'Empieza solo con la lista de participantes y activa lo que necesites.',
    modulos: ['access'],
    puertas: 1,
    proveedoresAparte: false,
    sorteos: ['attendees', 'registered'],
  },
]

export const tipoDeEvento = (type: string | null | undefined): TipoDeEvento =>
  TIPOS_DE_EVENTO.find((t) => t.type === type) ?? TIPOS_DE_EVENTO[TIPOS_DE_EVENTO.length - 1]

/** Lo que significa cada módulo, para el asistente y el resumen del evento. */
export const MODULOS: readonly { clave: EventoModulo; nombre: string; descripcion: string }[] = [
  {
    clave: 'access',
    nombre: 'Control de entrada',
    descripcion: 'Registrar en la puerta quién llegó, con QR, cédula o nombre.',
  },
  {
    clave: 'sessions',
    nombre: 'Sesiones con inscripción',
    descripcion: 'Charlas o actividades a las que la gente se inscribe en un formulario público.',
  },
  {
    clave: 'vendors',
    nombre: 'Proveedores',
    descripcion: 'Que cada proveedor registre a su personal y controlar a qué hora entra y sale.',
  },
  {
    clave: 'raffles',
    nombre: 'Sorteos',
    descripcion: 'Rifas en vivo en pantalla, con acta y entrega de premios.',
  },
  {
    clave: 'connectors',
    nombre: 'Conexión con el sistema del cliente',
    descripcion: 'Validar en la puerta contra el sistema del cliente o traer su lista por URL.',
  },
  {
    clave: 'walk_ins',
    nombre: 'Registro en la puerta',
    descripcion:
      'La puerta y el formulario público de sesiones pueden agregar a quien no está en la lista; sin esto, la lista es cerrada.',
  },
]

/** Un evento de antes no tiene lista de módulos: usa todo salvo `walk_ins` (lista cerrada). */
export const usaModulo = (
  modulos: readonly EventoModulo[] | null | undefined,
  modulo: EventoModulo,
): boolean => (modulos ? modulos.includes(modulo) : modulo !== 'walk_ins')

/**
 * Las puertas que crea el asistente: `n` puertas para participantes (o para todos si los
 * proveedores no tienen la suya) y, si la tienen, una de proveedores.
 */
export function puertasIniciales(
  n: number,
  proveedoresAparte: boolean,
): { name: string; audience: 'all' | 'participants' | 'vendors' }[] {
  const general = proveedoresAparte ? 'participants' : 'all'
  const principales = Array.from({ length: n }, (_, i) => ({
    name: n === 1 ? 'Entrada principal' : `Entrada ${i + 1}`,
    audience: general as 'all' | 'participants',
  }))
  return proveedoresAparte
    ? [...principales, { name: 'Entrada de proveedores', audience: 'vendors' as const }]
    : principales
}
