import type { RaffleKind, UpdateRaffleRequest } from '@/api/types'

/**
 * Los tipos de sorteo. Cada uno arranca con su configuración y decide qué secciones de la pestaña
 * Configuración se muestran. Las reglas de fondo son las mismas: se cambia cualquier ajuste
 * después. Para agregar o quitar un tipo basta este catálogo (y `RaffleKind` de events-service).
 */
export interface TipoDeSorteo {
  kind: RaffleKind
  nombre: string
  descripcion: string
  /** Quién entra al bombo, en una línea. */
  participan: string
  ajustes: Partial<UpdateRaffleRequest>
  /** Secciones de Configuración que este tipo no necesita. */
  oculta: readonly SeccionDeSorteo[]
}

export type SeccionDeSorteo = 'presencia' | 'suplentes' | 'rondas' | 'elegibilidad'

export const TIPOS_DE_SORTEO: readonly TipoDeSorteo[] = [
  {
    kind: 'attendees',
    nombre: 'Entre los asistentes',
    descripcion: 'Participa solo quien registró su entrada en la puerta.',
    participan: 'Quienes entraron al evento',
    ajustes: {
      requiresCheckIn: true,
      onePrizePerPerson: true,
      requiresPresenceConfirmation: false,
      segmentedRounds: false,
      eligibilityMode: 'event',
    },
    oculta: ['elegibilidad'],
  },
  {
    kind: 'registered',
    nombre: 'Entre toda la lista',
    descripcion: 'Participa toda la lista cargada, haya venido o no. Útil en línea o por correo.',
    participan: 'Toda la lista de participantes',
    ajustes: {
      requiresCheckIn: false,
      onePrizePerPerson: true,
      requiresPresenceConfirmation: false,
      segmentedRounds: false,
      eligibilityMode: 'event',
    },
    oculta: ['presencia', 'elegibilidad'],
  },
  {
    kind: 'grand_prize',
    nombre: 'Premio mayor',
    descripcion:
      'Uno o pocos premios grandes, con suspenso, confirmación de presencia y suplentes.',
    participan: 'Quienes entraron al evento',
    ajustes: {
      requiresCheckIn: true,
      onePrizePerPerson: true,
      requiresPresenceConfirmation: true,
      presenceSeconds: 60,
      alternatesPerPrize: 2,
      segmentedRounds: false,
      eligibilityMode: 'event',
    },
    oculta: ['rondas', 'elegibilidad'],
  },
  {
    kind: 'rounds',
    nombre: 'Rondas de premios',
    descripcion:
      'Muchos premios repartidos en rondas a lo largo de la noche, por grupos si hace falta.',
    participan: 'Quienes entraron al evento',
    ajustes: {
      requiresCheckIn: true,
      onePrizePerPerson: true,
      requiresPresenceConfirmation: false,
      segmentedRounds: true,
      eligibilityMode: 'event',
    },
    oculta: ['elegibilidad'],
  },
  {
    kind: 'session',
    nombre: 'Por sesión',
    descripcion: 'Entre los inscritos (o los que entraron) a una o varias sesiones del evento.',
    participan: 'Los de las sesiones elegidas',
    ajustes: {
      requiresCheckIn: false,
      onePrizePerPerson: true,
      requiresPresenceConfirmation: false,
      segmentedRounds: false,
      eligibilityMode: 'sessions_registered',
    },
    oculta: ['rondas'],
  },
  {
    kind: 'quick',
    nombre: 'Premio relámpago',
    descripcion: 'Premios rápidos durante el evento: quien gana tiene 30 segundos para confirmar.',
    participan: 'Quienes entraron al evento',
    ajustes: {
      requiresCheckIn: true,
      onePrizePerPerson: false,
      requiresPresenceConfirmation: true,
      presenceSeconds: 30,
      alternatesPerPrize: 0,
      segmentedRounds: false,
      eligibilityMode: 'event',
    },
    oculta: ['rondas', 'suplentes', 'elegibilidad'],
  },
]

export const tipoDeSorteo = (kind: string | null | undefined): TipoDeSorteo | undefined =>
  TIPOS_DE_SORTEO.find((t) => t.kind === kind)

/** Si la sección se muestra para el sorteo: los de antes (sin tipo) lo muestran todo. */
export const muestraSeccion = (kind: string | null | undefined, seccion: SeccionDeSorteo) =>
  !tipoDeSorteo(kind)?.oculta.includes(seccion)
