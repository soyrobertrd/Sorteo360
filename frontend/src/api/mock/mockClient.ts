import { ApiError, type ApiClient } from '../client'
import type {
  ActivateAccountRequest,
  ActivateAccountResponse,
  SignupRequest,
  SignupResponse,
  ImportPrizesRequest,
  ImportPrizesResponse,
} from '../types'
import {
  type FeatureSwitchResponse,
  type SetFeatureSwitchRequest,
  type ApiErrorCode,
  type CampaignResponse,
  type CancellationNoticeResponse,
  CiudadRequest,
  CiudadResponse,
  CompanyResponse,
  ContactClassificationResponse,
  ContactRequest,
  ContactImportResult,
  ContactInput,
  ContactResponse,
  type CreateCampaignRequest,
  CreateEventoRequest,
  CrmPagedResponse,
  EventTrackingResponse,
  RegistrationWindowResponse,
  EventoDetail,
  MONTAJES_EVENTO,
  MontajeEvento,
  EventoListItem,
  EventoImage,
  type LaunchCampaignRequest,
  type ListCampaignsParams,
  ListContactsParams,
  ListEventosParams,
  type ListNotificationsParams,
  NOTIFICATION_DELIVERY_STATUSES,
  type NotificationBatch,
  type NotificationHistoryItem,
  type CreatePrizesRequest,
  type EligibleResponse,
  type PagedResponse as RafflePage,
  type PoolExhaustedCounts,
  type PagingParams,
  type HandOverPrizeRequest,
  type PrizeDrawLookupResponse,
  type PrizeDrawSummary,
  type RaffleGroupField,
  type PrizeDrawVoidCode,
  type PrizeResponse,
  type PrizeState,
  type RaffleAttendeeResponse,
  type RaffleAttendeesResponse,
  type RaffleListItem,
  type RaffleResponse,
  type RaffleRoundRequest,
  type RaffleTotals,
  type ReissueRaffleRequest,
  type ReversePrizeHandoverRequest,
  type SetAttendeeOverrideRequest,
  type SetCertificateSignersRequest,
  RaffleDisplayFields,
  type UpdatePrizeRequest,
  type UpdateRaffleRequest,
  type VoidPrizeDrawRequest,
  type SetPrizeDrawPresenceRequest,
  type ImportRaffleParticipantsRequest,
  type ImportRaffleParticipantsResponse,
  type ImportYouTubeCommentsRequest,
  type ImportYouTubeCommentsResponse,
  type RaffleTicketChange,
  type BulkExcludeAttendeesRequest,
  type BulkExcludeAttendeesResponse,
  type RaffleParticipantImportRejection,
  type RaffleParticipantItem,
  PagedResponse,
  PublicEvento,
  PublicEventoDetail,
  type PublicRegisterRequest,
  type PublicRegistrationResponse,
  type DecideRegistrationApprovalRequest,
  type RegistrationApprovalDecisionResponse,
  type RegistrationFormSchemaResponse,
  type RegistrationTicketResponse,
  type ResolvedInvitationResponse,
  type SaveRegistrationFormSchemaRequest,
  type SubmitPublicRsvpRequest,
  type SubmitPublicRsvpResponse,
  type UnsubscribeResponse,
  EventoVisibility,
  type RecipientSelectionResponse,
  type ListParticipantsParams,
  type ParticipantResponse,
  type ContactCheckInResponse,
  type ContactCampaignResponse,
  type ParticipantsCsvFile,
  type RecipientUploadResponse,
  type RecipientUploadRow,
  type SelectRecipientsRequest,
  type TemplateListItem,
  type UpdateCampaignRequest,
  UpdateEventoRequest,
  type UploadRowBucket,
  type PrizeWheel,
  type SavePrizeWheelRequest,
  type PrizeWheelIdentifiedPerson,
  type PrizeWheelSpin,
  type PrizeWheelPublicInfo,
  type RegisterPrizeWheelPlayerRequest,
  type RegisterPrizeWheelPlayerResponse,
  type StaffShiftResponse,
  type StaffShiftTaskResponse,
  type ListStaffShiftsParams,
  type CreateStaffShiftRequest,
  type CreateStaffShiftTaskRequest,
  type UpdateStaffShiftRequest,
  type UpdateStaffShiftTaskRequest,
  type TeamShareLinkResponse,
  type CreateTeamShareLinkRequest,
  type CreateTeamShareLinkResponse,
  type ResolveTeamShareLinkRequest,
  type ResolveTeamShareLinkResponse,
} from '../types'
import { PrizeWheelMockStore } from './prizeWheelMock'
import { InvoiceMockStore, samePerson } from './invoiceMock'
import type { CampaignExclusionRow, ContactListDetailResponse, ContactListResponse } from '../types'
import type { BrandingResponse } from '../types'
import type {
  AccountUser,
  AccountUserRole,
  AccountUsersResponse,
  ApiKey,
  EntryHistoryItem,
  EntryRule,
  InvoicePromo,
  InvoicePromoInfo,
  InvoiceQueue,
  InvoiceQueueFilter,
  InvoiceStatusView,
  SubmitInvoiceRequest,
  CreateApiKeyRequest,
  CreatedApiKey,
  CreateAccountUserRequest,
  CreatePlatformAccountRequest,
  CreatedPlatformAccount,
  PlatformAccount,
  AccountAsset,
  ScreenTemplateResponse,
  DoorCheckInRequest,
  DoorCheckInResponse,
  DoorConfigInput,
  DoorPeopleResponse,
  DoorPerson,
  DoorSummary,
  DoorArrivalsResponse,
  DoorAssignment,
  CreateDoorAssignmentRequest,
  BatchCheckInRequest,
  BatchCheckInResponse,
  EventDoor,
  DoorWalkInRequest,
  AccountSummary,
  AccountPlanRequestsResponse,
  PlanRequest,
  PlanRequestStatus,
  CreatePlanRequestInput,
  ApprovePlanRequestInput,
  RejectPlanRequestInput,
  PlanKey,
  BankTransferInfo,
  DoorAudience,
  ConnectorInput,
  ConnectorKind,
  ConnectorSyncResult,
  ConnectorTestResult,
  EventConnector,
  EventVendor,
  VendorAccessEntry,
  VendorAccessRequest,
  VendorAccessResponse,
  VendorInput,
  VendorInsideRow,
  VendorPortal,
  DemoRequest,
  DemoRequestInput,
  QuickRaffleInput,
  QuickSplitInput,
  QuickSplitView,
  QuickRaffleResult,
  QuickRaffleStatus,
  DemoRequestStatus,
  VendorDocument,
  VendorStaffInput,
  VendorStaffMember,
  VendorWindow,
  EventSession,
  SessionRegistrationRequest,
  SessionRequest,
} from '../types'
import { MOCK_IDENTITIES } from '@/auth/mockIdentity'
import { currentMockIdentity } from '@/auth/mockIdentity'
import { leerReparto, sortearReparto } from './quickSplit'
import { leerCuentaActiva } from '@/auth/cuentaActiva'
import { getPlanDefinition, isPaidPlan, planPorClave } from '@/features/cuenta/planes'
import { ROLES, type FunctionRole } from '@/auth/roles'
import type {
  CheckInResponse,
  DoorEventResponse,
  DoorListItem,
  DoorListResponse,
  ListDoorRegistrationsParams,
} from '../types'
import { apiErrorCodeLabel, apiErrorCodeLabelFor, FORBIDDEN_MESSAGE } from '@/lib/labels'
import { esTelefonoValido } from '@/lib/validation/phone'
import { isWellFormedSwitchKey } from '@/lib/validation/switchKey'
import {
  seedCompanies,
  seedContactClassifications,
  seedAffiliations,
  seedFeatureSwitches,
  seedContactLists,
  type MockContactList,
  seedCampaigns,
  seedContactCheckIns,
  type MockAffiliation,
  seedContacts,
  seedEventos,
  seedNotificationBatches,
  seedFrozenRaffleAttendees,
  seedRaffleAttendeeOverrides,
  seedRaffleDoorList,
  seedRaffleQualifiedCounts,
  seedRaffles,
  type MockAttendeeOverride,
  type MockDoorEntry,
  type MockRaffle,
} from './seed'
import { nuevoBoleto } from '@/features/sorteo/boleto'
import { claveDePersona, correoDeClave } from '@/lib/personIdentity'

const LATENCY_MS = 250
// v2: semilla de fiestas navideñas; la v1 guardada (eventos del sistema anterior) se descarta.
// v3: la demo trae 50 presentes y 39 premios; una versión nueva descarta los datos guardados.
const SORT_MOCK_PERSIST_KEY = 'sorteo360.mock.state.v4'
const isBrowserPersist = (() => {
  try {
    return (
      typeof window !== 'undefined' &&
      typeof window.localStorage !== 'undefined' &&
      !import.meta.env?.VITEST
    )
  } catch {
    return false
  }
})()

/**
 * Las cuatro filas que siembra `TemplateSeed.cs`. Fase 1 no tiene create/update/delete, así
 * que el mock no las gestiona — solo las lista, igual que el servicio real.
 */
const MOCK_TEMPLATES: TemplateListItem[] = [
  {
    templateKey: 'save_the_date',
    language: 'es',
    purpose: 'campaign',
    isCampaignSelectable: true,
    subject: 'Reserva la fecha: {{evento_nombre}}',
  },
  {
    templateKey: 'registration_invite',
    language: 'es',
    purpose: 'campaign',
    isCampaignSelectable: true,
    subject: 'Está invitado a {{evento_nombre}} — registro abierto',
  },
  {
    templateKey: 'direct_message',
    language: 'es',
    purpose: 'campaign',
    isCampaignSelectable: false,
    subject: '{{asunto}}',
  },
  {
    templateKey: 'registration_confirmation',
    language: 'es',
    purpose: 'transactional',
    isCampaignSelectable: false,
    subject: 'Confirmación de registro: {{evento_nombre}}',
  },
  {
    templateKey: 'event_cancelled',
    language: 'es',
    purpose: 'transactional',
    isCampaignSelectable: false,
    subject: 'Cancelado: {{evento_nombre}}',
  },
]

/**
 * Como el servicio (spec 03 §4.1): una campaña cuyo par plantilla-idioma no existe no se puede
 * renderizar, así que el alta, la edición y el lanzamiento la rechazan con 400.
 */
function assertCampaignTemplate(templateKey: string, language: string): void {
  if (!MOCK_TEMPLATES.some((t) => t.templateKey === templateKey && t.language === language))
    throw rechazo('CAMPAIGN_TEMPLATE_NOT_FOUND', 400)
}

/** Una página de participantes, con el tope de 100 del servicio. */
function participantsPage(
  rows: ParticipantResponse[],
  params: { page?: number; pageSize?: number },
): PagedResponse<ParticipantResponse> {
  const page = Math.max(params.page ?? 1, 1)
  const pageSize = Math.min(Math.max(params.pageSize ?? 20, 1), 100)
  return {
    items: structuredClone(rows.slice((page - 1) * pageSize, page * pageSize)),
    total: rows.length,
    page,
    pageSize,
  }
}

/**
 * La regla de `CampaignDirectMessage.Check`, con los valores ya resueltos: sin evento si y solo si
 * la plantilla es `direct_message`, y entonces con asunto y texto; una de evento no lleva ninguno.
 */
function assertDirectMessageRule(campaign: {
  eventId: string | null
  templateKey: string
  subject?: string | null
  message?: string | null
}): void {
  const direct = campaign.templateKey === 'direct_message'
  const conTexto = campaign.subject != null || campaign.message != null
  const completo = Boolean(campaign.subject?.trim()) && Boolean(campaign.message?.trim())
  if ((campaign.eventId == null) !== direct || (direct ? !completo : conTexto))
    throw rechazo('CAMPAIGN_DIRECT_MESSAGE_MISMATCH', 400)
}

/**
 * Un rechazo con el mismo código y estado que emite el servicio, y con el texto que la
 * UI le pone a ese código: así el modo mock enseña exactamente lo que se ve en http.
 */
function rechazo(code: ApiErrorCode, status = 409): ApiError {
  return new ApiError(apiErrorCodeLabel[code], status, undefined, code)
}

/**
 * events-service acepta solo un id IANA que resuelva; un id de Windows o inventado es
 * 400 `TIME_ZONE_UNKNOWN`. Intl conoce los mismos ids y rechaza los demás.
 */
function assertTimeZone(timeZone: string): void {
  if (timeZone) {
    try {
      new Intl.DateTimeFormat('en', { timeZone })
      return
    } catch {
      // Intl no la conoce: el mismo rechazo que el servicio.
    }
  }
  throw rechazo('TIME_ZONE_UNKNOWN', 400)
}

const VISIBILIDADES: readonly EventoVisibility[] = ['public', 'private']

/**
 * El validator de events-service rechaza una visibilidad fuera del conjunto con un 400 de campo,
 * sin código: el mensaje va sobre el control, no en el banner.
 */
function assertVisibility(value: string | null | undefined): void {
  if (value == null || VISIBILIDADES.includes(value as EventoVisibility)) return
  const mensaje = `La visibilidad debe ser una de: ${VISIBILIDADES.join(', ')}.`
  throw new ApiError(mensaje, 400, { Visibility: [mensaje] })
}

/**
 * El montaje del salón como lo guarda el servicio: lo reconoce sin importar mayúsculas y lo
 * devuelve en su forma canónica. Un valor fuera de los seis, vacío incluido, es un 400 de campo.
 */
function montajeDelSalon(value: string | null | undefined): MontajeEvento | null {
  if (value == null) return null
  const montaje = MONTAJES_EVENTO.find((m) => m.toLowerCase() === value.toLowerCase())
  if (montaje) return montaje
  const mensaje = `El montaje del salón debe ser uno de: ${MONTAJES_EVENTO.join(', ')}.`
  throw new ApiError(mensaje, 400, { SeatingLayout: [mensaje] })
}

/** Un 400 de campo sin código, con el texto del validator de crm-service. */

/** Como el servicio: el patrocinador en texto, recortado; en blanco es sin patrocinador. */
function sponsorDeTexto(nombre: string | null | undefined): PrizeResponse['sponsor'] {
  const n = nombre?.trim().slice(0, 200)
  return n ? { companyName: n } : null
}

function rechazoDeCampo(campo: string, mensaje: string): ApiError {
  return new ApiError(mensaje, 400, { [campo]: [mensaje] })
}

/** El teléfono de empresas y contactos, con la regla de `PhoneRules` de crm-service. */
function assertTelefono(phone: string | null | undefined): void {
  if (!esTelefonoValido(phone))
    throw rechazoDeCampo(
      'Phone',
      'El campo [Phone] debe tener entre 7 y 20 caracteres, solo dígitos, espacios y + - ( ).',
    )
}

/**
 * El id con que el mock nombra a un asistente congelado. La fila del mock no trae id, y el correo es
 * único en la lista.
 */
function mockAttendeeId(attendee: RaffleAttendeeResponse): string {
  return `att-${attendee.identityKey}`
}

/** Las seis autoridades de la reemisión, con el nombre y el tope del validator del servicio. */
const REISSUE_FIELDS: [keyof ReissueRaffleRequest, string, number][] = [
  ['notaryName', 'El nombre del notario', 200],
  ['notaryIdentityDocument', 'El documento del notario', 100],
  ['witnessOneName', 'El nombre del primer testigo', 200],
  ['witnessOneIdentityDocument', 'El documento del primer testigo', 100],
  ['witnessTwoName', 'El nombre del segundo testigo', 200],
  ['witnessTwoIdentityDocument', 'El documento del segundo testigo', 100],
]

/** El tope del nombre y del cargo de un firmante del certificado, el del validator del servicio. */
const CERTIFICATE_SIGNER_MAX_LENGTH = 100

/** La empresa para la regla por empresa: recortada y en minúsculas, sin la normalización del servicio. */
function companyKey(company: string | null | undefined): string | null {
  const key = company?.trim().toLowerCase()
  return key ? key : null
}

/** Como el servicio, el sorteo guarda los suplentes por id; la respuesta solo lleva sus nombres. */
type MockDraw = PrizeDrawSummary & { alternateAttendeeIds?: string[] }

/** Un boleto al azar de todos; gana su dueño, como PickByTickets del servicio. */
function porBoletos<T extends { tickets?: number }>(from: T[]): T {
  let boleto = Math.floor(Math.random() * from.reduce((n, a) => n + (a.tickets ?? 1), 0))
  return from.find((a) => (boleto -= a.tickets ?? 1) < 0)!
}

/** Toma `count` al azar sin repetir, como PickAlternates del servicio. */
function tomarAlAzar<T extends { tickets?: number }>(from: T[], count: number): T[] {
  const restantes = [...from]
  const elegidos: T[] = []
  while (elegidos.length < count && restantes.length > 0) {
    const elegido = porBoletos(restantes)
    restantes.splice(restantes.indexOf(elegido), 1)
    elegidos.push(elegido)
  }
  return elegidos
}

/** Base 32 de Crockford: sin I, L, O ni U, como el código del servicio (spec raffles/03 §2). */
const REDEMPTION_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

function mockRedemptionCode(): string {
  const block = () =>
    Array.from(
      { length: 4 },
      () => REDEMPTION_ALPHABET[Math.floor(Math.random() * REDEMPTION_ALPHABET.length)],
    ).join('')
  return `RD-${block()}-${block()}`
}

/**
 * El código como lo compara el servicio: sin mayúsculas, guiones ni espacios, con O leída como 0 e
 * I o L como 1, y el prefijo `RD` opcional. Lo que no queda en ocho caracteres del alfabeto no
 * existe (spec raffles/03 §2.4).
 */
function normalizeRedemptionCode(code: string): string | null {
  let key = code.toUpperCase().replace(/[-\s]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1')
  if (key.length === 10 && key.startsWith('RD')) key = key.slice(2)
  return key.length === 8 && [...key].every((c) => REDEMPTION_ALPHABET.includes(c)) ? key : null
}

/** Los dos campos de texto de la entrega, con el nombre y el tope del validator del servicio. */
const HANDOVER_FIELDS: [keyof HandOverPrizeRequest & string, string, string, number][] = [
  [
    'receiverName',
    'El nombre de quien retira el premio es obligatorio.',
    'El nombre de quien retira no puede superar 200 caracteres.',
    200,
  ],
  [
    'receiverIdentityDocument',
    'El documento de identidad de quien retira el premio es obligatorio.',
    'El documento de identidad no puede superar 100 caracteres.',
    100,
  ],
]

const VOID_CODES: readonly PrizeDrawVoidCode[] = ['absent', 'declined', 'ineligible', 'other']

/** El ajuste a mano sobre la puerta: como el servicio, solo la exclusión manual saca. */
function classifyDoorEntry(
  entry: MockDoorEntry,
  manual: MockAttendeeOverride | undefined,
): RaffleAttendeeResponse {
  const exclusionReason = manual?.decision === 'excluded' ? ('manually_excluded' as const) : null
  return {
    email: correoDeClave(entry.identityKey),
    identityKey: entry.identityKey,
    tickets: entry.tickets ?? 1,
    firstName: entry.firstName,
    lastName: entry.lastName,
    company: entry.company,
    qualified: exclusionReason === null,
    exclusionReason,
    manualDecision: manual?.decision ?? null,
    overruledReason: null,
    manualNote: manual?.note ?? null,
    manualDecidedById: manual?.decidedById ?? null,
    manualDecidedAt: manual?.decidedAt ?? null,
  }
}

/** PRNG determinista (mulberry32), para generar filas de carga que no cambian entre corridas. */
function mockMulberry32(seed: number) {
  let state = seed
  return function next(): number {
    state |= 0
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function mockHashString(str: string): number {
  let hash = 2166136261
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

/** Una entrada de demostración que existe sin haberse inscrito: `/publico/entrada/<este>`. */
const MOCK_DEMO_QR = 'demo-entrada-0000000000000000000000000000000'

/** Una inscripción vista desde la puerta, con lo que el servicio usa para buscarla y no devuelve. */
type MockDoorRegistration = Omit<DoorListItem, 'checkedInAt'> & {
  email: string
  qrCode: string | null
}

/** 32 bytes al azar en base64url, 43 caracteres, como el `qr_code` del servicio. */
function mockQrCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

/**
 * Una imagen con forma de QR, determinista por código. No es un QR legible: en modo mock no hay
 * servicio que genere el de verdad, y el código no sale del navegador.
 */
function mockQrImage(qrCode: string): string {
  const n = 25
  const next = mockMulberry32(mockHashString(qrCode))
  const esGuia = (x: number, y: number) =>
    [
      [0, 0],
      [n - 7, 0],
      [0, n - 7],
    ].some(([gx, gy]) => {
      const dx = x - gx
      const dy = y - gy
      if (dx < 0 || dy < 0 || dx > 6 || dy > 6) return false
      return (
        dx === 0 || dy === 0 || dx === 6 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4)
      )
    })
  const enGuia = (x: number, y: number) =>
    (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9)
  let celdas = ''
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const negra = enGuia(x, y) ? esGuia(x, y) : next() < 0.5
      if (negra) celdas += `<rect x="${x}" y="${y}" width="1" height="1"/>`
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 ${n + 4} ${n + 4}" shape-rendering="crispEdges"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff"/>${celdas}</svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

/**
 * Implementación de demostración: estado en memoria (se reinicia al recargar)
 * que replica las reglas de negocio de eventos-service para que el mockup
 * se comporte igual que el servicio real.
 */
export class MockApiClient implements ApiClient {
  private companies: CompanyResponse[] = structuredClone(seedCompanies)
  private contactClassifications: ContactClassificationResponse[] = structuredClone(
    seedContactClassifications,
  )
  private contacts: ContactResponse[] = structuredClone(seedContacts)
  /** Quien se dio de baja: como en el servicio, editar el contacto no lo deshace. */
  private optedOutIds = new Set<string>()
  private eventos: EventoDetail[] = structuredClone(seedEventos)
  /** Las afiliaciones empresa↔contacto, con las terminadas como historial. */
  private affiliations: MockAffiliation[] = structuredClone(seedAffiliations)
  /** Una fila por clave que alguien cambió; la que no tiene fila está encendida. */
  private ticketChanges: Record<string, RaffleTicketChange[]> = {}
  private featureSwitches: FeatureSwitchResponse[] = structuredClone(seedFeatureSwitches)
  /** Registros sin activar, por token, y los correos ya activados (§9.3). */
  private pendingSignups: Record<string, SignupRequest & { expiresAt: number }> = {}
  private activatedEmails: string[] = []
  private contactLists: MockContactList[] = structuredClone(seedContactLists)
  private campaigns: CampaignResponse[] = structuredClone(seedCampaigns)
  /** Solo lectura, como el historial real: nada en la pantalla envía ni reenvía. */
  private notificationBatches: NotificationBatch[] = structuredClone(seedNotificationBatches)
  private raffles: MockRaffle[] = structuredClone(seedRaffles)
  /** Lo suman los totales. Lo escriben `startRaffle` y `reopenRaffle`. */
  private raffleQualifiedCounts: Record<string, number> = { ...seedRaffleQualifiedCounts }
  /** Los ajustes a mano de cada borrador, por evento. Sobreviven a `reopen`, como en el servicio. */
  private raffleOverrides: Record<string, MockAttendeeOverride[]> = structuredClone(
    seedRaffleAttendeeOverrides,
  )
  /** La lista que congeló cada sorteo al arrancar, por sorteo. */
  private frozenAttendees: Record<string, RaffleAttendeeResponse[]> = Object.fromEntries(
    Object.entries(seedFrozenRaffleAttendees).map(([id, door]) => [
      id,
      door.map((entry) => classifyDoorEntry(entry, undefined)),
    ]),
  )
  /** Cuándo se leyó la puerta por última vez: el servicio guarda la copia 30 segundos. */
  private doorListFetchedAt = new Date().toISOString()
  /** Eventos cuyo aviso de cancelación ya salió: la segunda pasada no le escribe a nadie. */
  private cancellationNoticeSent = new Set<string>()
  /** Solo los eventos que alguna vez se cerraron: sin fila, la ventana está abierta. */
  private registrationWindows = new Map<string, RegistrationWindowResponse>()
  /** campaignId → ids de contacto que son destinatarios. */
  private campaignRecipients = new Map<string, Set<string>>(
    seedCampaigns.map((c) => [
      c.id,
      new Set(seedContacts.filter((x) => x.canBeEmailed).map((x) => x.id)),
    ]),
  )
  /** campaignId → id de contacto excluido → código de razón y cuándo. */
  private campaignExclusions = new Map<string, Map<string, { reason: string; excludedAt: string }>>(
    seedCampaigns.map((c) => [
      c.id,
      new Map(
        seedContacts
          .filter((x) => !x.canBeEmailed)
          .map((x) => [
            x.id,
            {
              reason: x.suppressionReason ?? 'contact_unavailable',
              excludedAt: c.launchedAt ?? c.createdAt,
            },
          ]),
      ),
    ]),
  )
  /** campaignId → la carga sin confirmar de esa campaña, si hay una. */
  private pendingUploads = new Map<
    string,
    RecipientUploadResponse & { rows: RecipientUploadRow[] }
  >()
  /** Participantes por evento (cargados vía Excel/CSV/TXT, API/Webhook, manuales o demo). */
  /**
   * El evento dueño del padrón, como `RosterOfAsync` del servicio: los sorteos de un evento leen y
   * escriben el padrón (y el check-in) del evento padre.
   */
  private padronDe(eventId: string): string {
    return this.eventos.find((e) => e.id === eventId)?.parentEventId ?? eventId
  }

  private raffleParticipants: Record<string, RaffleParticipantItem[]> = {
    'ev-0001': seedRaffleDoorList.map((entry, idx) => ({
      id: `part-ev0001-${idx + 1}`,
      fullName: `${entry.firstName} ${entry.lastName}`.trim(),
      email: correoDeClave(entry.identityKey),
      identityKey: entry.identityKey,
      company: entry.company,
      department: entry.company,
      employeeCode: String(19000 + idx * 311),
      phone: null,
      qrCode: `QR-NAV-2026-${String(idx + 1).padStart(4, '0')}`,
      checkedIn: true,
      checkedInAt: '2026-12-18T18:30:00Z',
      source: 'excel',
      qualified: true,
      override: null,
    })),
  }
  private sequence = 1000

  constructor() {
    this.hydrateState()
  }

  private hydrateState(): void {
    // Sincroniza checkIns con los participantes pre-marcados del evento demo.
    for (const [eventId, list] of Object.entries(this.raffleParticipants)) {
      for (const p of list) {
        if (p.checkedIn) {
          this.checkIns.set(`reg-${eventId}-${p.id}`, {
            checkedInAt: p.checkedInAt ?? this.now(),
            checkedInById: 'seed',
          })
        }
      }
    }
    if (!isBrowserPersist) return
    try {
      const raw = window.localStorage.getItem(SORT_MOCK_PERSIST_KEY)
      if (!raw) return
      const saved = JSON.parse(raw) as Partial<{
        eventos: EventoDetail[]
        raffles: MockRaffle[]
        raffleQualifiedCounts: Record<string, number>
        raffleOverrides: Record<string, MockAttendeeOverride[]>
        frozenAttendees: Record<string, RaffleAttendeeResponse[]>
        featureSwitches: FeatureSwitchResponse[]
        accountFeatureOverrides: Array<[string, Array<[string, boolean]>]>
        pendingSignups: Record<string, SignupRequest & { expiresAt: number }>
        activatedEmails: string[]
        raffleParticipants: Record<string, RaffleParticipantItem[]>
        ticketChanges: Record<string, RaffleTicketChange[]>
        puertas: Record<string, EventDoor[]>
        conexiones: Record<string, EventConnector[]>
        proveedores: MockApiClient['proveedores']
        solicitudesDemo: MockApiClient['solicitudesDemo']
        franjas: Record<string, VendorWindow[]>
        accesosProveedor: MockApiClient['accesosProveedor']
        sesiones: Record<string, (EventSession & { eventId: string })[]>
        inscripciones: { sessionId: string; participantId: string }[]
        entradasDeSesion: { id: string; sessionId: string; participantId: string }[]
        checkIns: Array<[string, { checkedInAt: string; checkedInById: string }]>
        sequence: number
      }>
      if (Array.isArray(saved.eventos)) this.eventos = saved.eventos
      if (Array.isArray(saved.raffles)) this.raffles = saved.raffles
      if (saved.raffleQualifiedCounts) this.raffleQualifiedCounts = saved.raffleQualifiedCounts
      if (saved.raffleOverrides) this.raffleOverrides = saved.raffleOverrides
      if (saved.frozenAttendees) this.frozenAttendees = saved.frozenAttendees
      // Las filas sin autor son la siembra vieja que apagaba Eventos y Convocatorias: el
      // administrador los ve (2026-11-19); lo que apagó una persona se respeta.
      if (Array.isArray(saved.featureSwitches))
        this.featureSwitches = saved.featureSwitches.filter((r) => r.changedAt !== null)
      if (Array.isArray(saved.accountFeatureOverrides)) {
        this.accountFeatureOverrides.clear()
        for (const [accId, entries] of saved.accountFeatureOverrides) {
          this.accountFeatureOverrides.set(accId, new Map(entries))
        }
      }
      if (saved.pendingSignups) this.pendingSignups = saved.pendingSignups
      if (Array.isArray(saved.activatedEmails)) this.activatedEmails = saved.activatedEmails
      if (saved.raffleParticipants) this.raffleParticipants = saved.raffleParticipants
      if (saved.ticketChanges) this.ticketChanges = saved.ticketChanges
      if (saved.puertas) this.puertas = saved.puertas
      if (saved.conexiones) this.conexiones = saved.conexiones
      if (saved.proveedores) this.proveedores = saved.proveedores
      if (saved.solicitudesDemo) this.solicitudesDemo = saved.solicitudesDemo
      if (saved.franjas) this.franjas = saved.franjas
      if (saved.accesosProveedor) this.accesosProveedor = saved.accesosProveedor
      if (saved.sesiones) this.sesiones = saved.sesiones
      if (saved.inscripciones) this.inscripciones = saved.inscripciones
      if (saved.entradasDeSesion) this.entradasDeSesion = saved.entradasDeSesion
      if (Array.isArray(saved.checkIns)) this.checkIns = new Map(saved.checkIns)
      if (typeof saved.sequence === 'number') this.sequence = saved.sequence
    } catch {
      // Ignora JSON inválido guardado en localStorage.
    }
  }

  private persistState(): void {
    if (!isBrowserPersist) return
    try {
      window.localStorage.setItem(
        SORT_MOCK_PERSIST_KEY,
        JSON.stringify({
          eventos: this.eventos,
          raffles: this.raffles,
          raffleQualifiedCounts: this.raffleQualifiedCounts,
          raffleOverrides: this.raffleOverrides,
          frozenAttendees: this.frozenAttendees,
          featureSwitches: this.featureSwitches,
          accountFeatureOverrides: [...this.accountFeatureOverrides.entries()].map(([accId, m]) => [
            accId,
            [...m.entries()],
          ]),
          pendingSignups: this.pendingSignups,
          activatedEmails: this.activatedEmails,
          raffleParticipants: this.raffleParticipants,
          ticketChanges: this.ticketChanges,
          puertas: this.puertas,
          conexiones: this.conexiones,
          proveedores: this.proveedores,
          solicitudesDemo: this.solicitudesDemo,
          franjas: this.franjas,
          accesosProveedor: this.accesosProveedor,
          sesiones: this.sesiones,
          inscripciones: this.inscripciones,
          entradasDeSesion: this.entradasDeSesion,
          checkIns: [...this.checkIns.entries()],
          sequence: this.sequence,
        }),
      )
    } catch {
      // Ignora cuota excedida en almacenamiento local.
    }
  }

  // ---------- Empresas (crm-service) ----------

  // ---------- Contactos (crm-service) ----------

  /** Paginado y búsqueda del lado del servidor, tal como los hace `ContactReader`. */
  async listContacts(params: ListContactsParams): Promise<CrmPagedResponse<ContactResponse>> {
    await this.delay()
    const page = Math.max(params.page ?? 1, 1)
    const pageSize = Math.min(Math.max(params.pageSize ?? 20, 1), 100)
    const term = params.search?.trim().toLowerCase() ?? ''
    // Como `ContactReader`: códigos exactos, varios combinados con OR.
    if ((params.id?.length ?? 0) > 100)
      throw rechazoDeCampo('Id', 'El campo [Id] admite hasta 100 elementos.')
    const codes = [params.classification ?? []]
      .flat()
      .map((code) => code.trim())
      .filter(Boolean)
    // Como el servicio: sin `status` vienen todos, suspendidos incluidos.
    const statuses = [params.status ?? []].flat()
    if (statuses.some((status) => status !== 'Active' && status !== 'Suspended'))
      throw rechazo('contact.unknown_status', 400)

    const matches = this.contacts
      .filter(
        (contact) =>
          term === '' ||
          contact.name.toLowerCase().includes(term) ||
          (contact.email ?? '').toLowerCase().includes(term),
      )
      .filter(
        (contact) =>
          codes.length === 0 ||
          contact.classifications.some((candidate) => codes.includes(candidate.code)),
      )
      .filter((contact) => !params.id?.length || params.id.includes(contact.id))
      .filter((contact) => statuses.length === 0 || statuses.includes(contact.status ?? 'Active'))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))

    return {
      items: matches
        .slice((page - 1) * pageSize, page * pageSize)
        .map((contact) => this.withCompanies(contact)),
      totalCount: matches.length,
      page,
      pageSize,
    }
  }

  async importContacts(contacts: ContactInput[]): Promise<ContactImportResult> {
    await this.delay()
    const total = { created: 0, updated: 0, skipped: 0 }
    for (const input of contacts) {
      const email = input.email?.trim().toLowerCase() ?? ''
      const firstName = input.firstName?.trim() ?? ''
      if (!firstName || !/^[^\s@]+@[^\s@]+$/.test(email)) {
        total.skipped++
        continue
      }
      const lastName = input.lastName?.trim() ?? ''
      const name = `${firstName} ${lastName}`.trim()
      const company = input.company?.trim()
      const now = this.now()
      const found = this.contacts.find((c) => c.email?.toLowerCase() === email)
      const contact =
        found ??
        ({
          id: this.newId('cnt'),
          email,
          createdAt: now,
          canBeEmailed: true,
          suppressionReason: null,
        } as ContactResponse)
      Object.assign(contact, { firstName, lastName, name, updatedAt: now })
      if (input.phone?.trim()) contact.phone = input.phone.trim()
      if (company) contact.companies = [{ id: contact.id, name: company }]
      if (found) total.updated++
      else {
        this.contacts.push(contact)
        total.created++
      }
    }
    this.persistState()
    return total
  }

  async setContactDoNotInvite(id: string, doNotInvite: boolean): Promise<void> {
    await this.delay()
    const contact = this.contacts.find((c) => c.id === id)
    if (!contact) throw rechazo('CONTACT_NOT_FOUND', 404)
    contact.doNotInvite = doNotInvite
    if (contact.suppressionReason !== 'opted_out') {
      contact.suppressionReason = doNotInvite ? 'do_not_invite' : null
      contact.canBeEmailed = !doNotInvite
    }
    this.persistState()
  }

  async deleteContact(id: string): Promise<void> {
    await this.delay()
    this.contacts = this.contacts.filter((c) => c.id !== id)
    this.persistState()
  }

  async listContactClassifications(): Promise<ContactClassificationResponse[]> {
    await this.delay()
    return structuredClone(
      this.contactClassifications.toSorted((a, b) => a.name.localeCompare(b.name)),
    )
  }

  /**
   * Lo editable de un contacto, normalizado como lo devuelve el servicio. El
   * consentimiento no aparece porque el servicio tampoco lo devuelve: solo su efecto.
   */
  private contactFields(
    body: ContactRequest,
    doNotInvite: boolean,
    optedOut = false,
    suspended = false,
  ): Omit<ContactResponse, 'id' | 'createdAt' | 'updatedAt' | 'classifications'> {
    return {
      name: `${body.firstName} ${body.lastName}`.trim(),
      firstName: body.firstName,
      lastName: body.lastName,
      email: body.email ?? null,
      phone: body.phone ?? null,
      country: body.country?.trim() || null,
      city: body.city?.trim() || null,
      whatsApp: body.whatsApp?.trim() || null,
      preferredLanguage: body.preferredLanguage ?? null,
      decisionLevel: body.decisionLevel ?? null,
      ...this.mailability(body.email, doNotInvite, optedOut, suspended),
    }
  }

  /** La misma precedencia que `ContactMailability.Evaluate`: la suspensión va antes que no invitar. */
  private mailability(
    email: string | null | undefined,
    doNotInvite: boolean,
    optedOut: boolean,
    suspended: boolean,
  ): Pick<ContactResponse, 'canBeEmailed' | 'suppressionReason'> {
    const suppressionReason = !email
      ? 'no_email'
      : optedOut
        ? 'opted_out'
        : suspended
          ? 'suspended'
          : doNotInvite
            ? 'do_not_invite'
            : null
    return { canBeEmailed: suppressionReason === null, suppressionReason }
  }

  // ---------- Afiliaciones empresa↔contacto (crm-service) ----------

  /**
   * Como `ContactReader`: las empresas vigentes del contacto, ordenadas por nombre. Vigente
   * es sin fin o con un fin que todavía no llegó. La OPT es la de la empresa actual, como
   * `ContactOptOffice`: el empleo que empezó más tarde y, el mismo día, el registrado después
   * (acá, el que está más adelante en la lista). Sin empresa vigente no tiene OPT.
   */
  private withCompanies(contact: ContactResponse): ContactResponse {
    const hoy = this.today()
    const vigentes = this.affiliations.flatMap((a) => {
      const company = this.companies.find((c) => c.id === a.companyId)
      return a.contactId === contact.id && (a.endDate === null || a.endDate >= hoy) && company
        ? [{ affiliation: a, company }]
        : []
    })
    const companies = vigentes
      .map(({ company }) => ({ id: company.id, name: company.name }))
      .sort((a, b) => a.name.localeCompare(b.name))
    const actual = vigentes.reduce<(typeof vigentes)[number] | null>(
      (elegida, candidata) =>
        !elegida || candidata.affiliation.startDate >= elegida.affiliation.startDate
          ? candidata
          : elegida,
      null,
    )
    return {
      ...structuredClone(contact),
      companies,
      optOfficeId: actual?.company.optOfficeId ?? null,
    }
  }

  private async findContactList(id: string): Promise<MockContactList> {
    const list = this.contactLists.find((candidate) => candidate.id === id && !candidate.deletedAt)
    if (!list) throw new ApiError('La lista de contactos no fue encontrada.', 404)
    return list
  }

  private liveMembers(list: MockContactList): string[] {
    return list.contactIds.filter((contactId) => this.contacts.some((c) => c.id === contactId))
  }

  private contactListResponse(list: MockContactList): ContactListResponse {
    const { id, name, createdAt, createdById, updatedAt, updatedById } = list
    const memberCount = this.liveMembers(list).length
    return { id, name, memberCount, createdAt, createdById, updatedAt, updatedById }
  }

  async listContactLists(): Promise<ContactListResponse[]> {
    await this.delay()
    return this.contactLists
      .filter((list) => !list.deletedAt)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((list) => this.contactListResponse(list))
  }

  async getContactList(id: string): Promise<ContactListDetailResponse> {
    await this.delay()
    const list = await this.findContactList(id)
    return {
      ...this.contactListResponse(list),
      optOfficeId: list.optOfficeId,
      contactIds: this.liveMembers(list),
    }
  }

  // ---------- Interruptores de funciones (crm-service) ----------

  /** La lectura anónima del portal público: las mismas filas, sin pedir rol. */
  async listPublicFeatureSwitches(): Promise<FeatureSwitchResponse[]> {
    await this.delay()
    return this.featureSwitches.map((row) => ({ ...row }))
  }

  // ---------- Cuentas (§9.3) ----------

  /**
   * Como el servicio: responde igual exista o no el correo. El enlace del correo vuelve en
   * `demoActivationPath` porque el modo demo no manda correos.
   */
  async signup(body: SignupRequest): Promise<SignupResponse> {
    await this.delay()
    const errors: Record<string, string[]> = {}
    if (!body.companyName.trim()) errors.companyName = ['Escribe el nombre de la empresa.']
    if (!body.fullName.trim()) errors.fullName = ['Escribe tu nombre.']
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(body.email.trim()))
      errors.email = ['Escribe un correo válido.']
    if (!body.acceptTerms) errors.acceptTerms = ['Tienes que aceptar los términos.']
    if (Object.keys(errors).length > 0)
      throw new ApiError('Revisa los campos marcados.', 400, errors)
    const email = body.email.trim().toLowerCase()
    if (this.activatedEmails.includes(email)) return {}
    for (const [t, p] of Object.entries(this.pendingSignups))
      if (p.email === email) delete this.pendingSignups[t]
    const token = crypto.randomUUID().replaceAll('-', '')
    this.pendingSignups[token] = { ...body, email, expiresAt: Date.now() + 24 * 3_600_000 }
    this.persistState()
    return { demoActivationPath: `/activar/${token}` }
  }

  async resendActivation(email: string): Promise<SignupResponse> {
    await this.delay()
    const entry = Object.entries(this.pendingSignups).find(
      ([, p]) => p.email === email.trim().toLowerCase(),
    )
    if (!entry) return {}
    const [, pending] = entry
    return this.signup(pending)
  }

  async activateAccount({
    token,
    password,
  }: ActivateAccountRequest): Promise<ActivateAccountResponse> {
    await this.delay()
    const pending = this.pendingSignups[token]
    if (!pending || pending.expiresAt < Date.now()) {
      throw new ApiError(
        apiErrorCodeLabel.ACTIVATION_TOKEN_INVALID,
        410,
        undefined,
        'ACTIVATION_TOKEN_INVALID',
      )
    }
    // La política del realm; el servicio la delega en Keycloak.
    if (password.length < 10 || !/\d/.test(password) || !/[A-Za-z]/.test(password)) {
      throw new ApiError('Revisa los campos marcados.', 400, {
        password: ['Mínimo 10 caracteres, con letras y números.'],
      })
    }
    if (this.activatedEmails.includes(pending.email)) {
      throw new ApiError(
        apiErrorCodeLabel.ACCOUNT_EMAIL_TAKEN,
        409,
        undefined,
        'ACCOUNT_EMAIL_TAKEN',
      )
    }
    delete this.pendingSignups[token]
    this.activatedEmails.push(pending.email)
    this.persistState()
    return {
      email: pending.email,
      companyName: pending.companyName,
      requestedPlan: pending.plan === 'free' ? null : pending.plan,
    }
  }

  // shortcut: los usuarios del mock viven en memoria y se pierden al recargar; persistirlos si la
  // demo necesita que sobrevivan.
  private accountUsers: AccountUser[] = MOCK_IDENTITIES.map((i) => ({
    id: i.sub,
    username: i.username,
    email: i.email,
    firstName: i.nombre.split(' ')[0] ?? i.nombre,
    lastName: i.nombre.split(' ').slice(1).join(' '),
    enabled: true,
    role: i.composite as AccountUserRole,
    createdAt: null,
  }))

  // shortcut: las claves del mock viven en memoria; el mock no recibe webhooks de verdad.
  private apiKeys: ApiKey[] = []

  async listApiKeys(): Promise<ApiKey[]> {
    await this.delay()
    this.assertUsersManage()
    return structuredClone(this.apiKeys)
  }

  async createApiKey(body: CreateApiKeyRequest): Promise<CreatedApiKey> {
    await this.delay()
    this.assertUsersManage()
    const name = body.name.trim()
    if (!name || name.length > 100)
      throw rechazoDeCampo('name', 'El nombre es obligatorio (hasta 100 caracteres).')
    if (!getPlanDefinition(this.currentAccountRecord().plan).features.api)
      throw rechazo('PLAN_FEATURE_NOT_INCLUDED', 403)
    const hex = () => crypto.randomUUID().replaceAll('-', '')
    const apiKey: ApiKey = {
      id: crypto.randomUUID(),
      name,
      prefix: hex().slice(0, 16),
      createdAt: new Date().toISOString(),
      lastUsedAt: null,
      revokedAt: null,
    }
    this.apiKeys.unshift(apiKey)
    return {
      apiKey: structuredClone(apiKey),
      key: `s360_${apiKey.prefix}_${hex()}${hex()}`,
      signingSecret: `s360sig_${hex()}${hex()}`,
    }
  }

  async revokeApiKey(id: string): Promise<void> {
    await this.delay()
    this.assertUsersManage()
    const apiKey = this.apiKeys.find((k) => k.id === id)
    if (!apiKey) throw rechazo('API_KEY_NOT_FOUND', 404)
    apiKey.revokedAt ??= new Date().toISOString()
  }

  private assertUsersManage(): void {
    if (!currentMockIdentity().roles.includes(ROLES.usersManage)) {
      throw new ApiError(FORBIDDEN_MESSAGE, 403)
    }
  }

  /** Como `AccountUserRoles.AssignableBy` del servicio. */
  private assignableRoles(): AccountUserRole[] {
    const roles = currentMockIdentity().roles
    const out: AccountUserRole[] = ['opt_director', 'opt_coordinator', 'proyector', 'event_staff']
    if (roles.includes('account_admin') || roles.includes('central_admin'))
      out.unshift('account_admin')
    if (roles.includes('central_admin')) out.unshift('central_admin')
    return out
  }

  async listAccountUsers(): Promise<AccountUsersResponse> {
    await this.delay()
    this.assertUsersManage()
    return structuredClone({ users: this.accountUsers, assignableRoles: this.assignableRoles() })
  }

  async createAccountUser(body: CreateAccountUserRequest): Promise<void> {
    await this.delay()
    this.assertUsersManage()
    const email = body.email.trim().toLowerCase()
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
      throw rechazoDeCampo('Email', 'Escriba un correo válido.')
    if (body.temporaryPassword.length < 10) {
      throw rechazoDeCampo(
        'TemporaryPassword',
        'La contraseña temporal necesita al menos 10 caracteres.',
      )
    }
    if (!this.assignableRoles().includes(body.role)) throw rechazo('USER_ROLE_NOT_ALLOWED', 403)
    if (this.accountUsers.some((u) => u.email === email)) throw rechazo('USER_EMAIL_TAKEN', 409)
    this.accountUsers.push({
      id: `u-${crypto.randomUUID()}`,
      username: email,
      email,
      firstName: body.firstName.trim(),
      lastName: body.lastName?.trim() ?? '',
      enabled: true,
      role: body.role,
      createdAt: new Date().toISOString(),
    })
  }

  private findAccountUser(userId: string): AccountUser {
    const user = this.accountUsers.find((u) => u.id === userId)
    if (!user) throw rechazo('USER_NOT_FOUND', 404)
    return user
  }

  async setAccountUserEnabled(userId: string, enabled: boolean): Promise<void> {
    await this.delay()
    this.assertUsersManage()
    const user = this.findAccountUser(userId)
    if (!enabled && userId === currentMockIdentity().sub) throw rechazo('USER_CANNOT_DISABLE_SELF')
    user.enabled = enabled
  }

  async resetAccountUserPassword(userId: string, temporaryPassword: string): Promise<void> {
    await this.delay()
    this.assertUsersManage()
    this.findAccountUser(userId)
    if (temporaryPassword.length < 10) {
      throw rechazoDeCampo(
        'TemporaryPassword',
        'La contraseña temporal necesita al menos 10 caracteres.',
      )
    }
  }

  // shortcut: las cuentas del mock viven en memoria y entrar en una no cambia los datos (el mock
  // tiene una sola cuenta); separar los datos por cuenta si la demo lo necesita.
  private platformAccounts: PlatformAccount[] = [
    {
      id: '00000000-0000-0000-0000-000000000001',
      name: 'Banreservas',
      plan: 'advanced',
      status: 'Active',
      ownerEmail: null,
      createdAt: '2026-11-01T12:00:00.000Z',
      eventsCount: 1,
    },
  ]

  private planRequests: PlanRequest[] = []
  private planPeriods: Record<string, { startedAt: string | null; expiresAt: string | null }> = {}

  private readonly mockBankTransfer: BankTransferInfo = {
    bankName: 'Banco de Reservas (Banreservas)',
    accountHolder: 'Sorteo360 SRL',
    accountNumber: '960-000123-4',
    accountType: 'Cuenta corriente en pesos (DOP)',
    taxId: '1-32-00000-1',
    instructions:
      'Incluye el nombre de tu empresa en la referencia y guarda el comprobante. Activamos el plan al confirmar la transferencia.',
  }

  private currentAccountRecord(): PlatformAccount {
    const active = leerCuentaActiva()
    if (active) {
      const found = this.platformAccounts.find((a) => a.id === active.id)
      if (found) return found
    }
    return this.platformAccounts[0]
  }

  private assertPlatformAdmin(): void {
    if (!currentMockIdentity().roles.includes(ROLES.platformAdmin)) {
      throw new ApiError(FORBIDDEN_MESSAGE, 403)
    }
  }

  /** El cupo del sorteo rápido en memoria: recargar la página lo libera, y en el servicio es por IP. */
  private ultimoSorteoRapido: number | null = null

  async quickRaffleStatus(): Promise<QuickRaffleStatus> {
    await this.delay()
    const next = (this.ultimoSorteoRapido ?? 0) + 24 * 3_600_000
    return this.ultimoSorteoRapido !== null && next > Date.now()
      ? { available: false, nextAvailableAt: new Date(next).toISOString() }
      : { available: true, nextAvailableAt: null }
  }

  /** Como `QuickRaffleService`: mismos topes, la trampa no gasta cupo, y el cupo se gasta al sortear. */
  async drawQuickRaffle(body: QuickRaffleInput): Promise<QuickRaffleResult> {
    await this.delay()
    const limpio = (l: string[]) => l.map((s) => s.trim()).filter(Boolean)
    const personas = limpio(body.participants)
    const premios = limpio(body.prizes)
    if (
      personas.length < 1 ||
      personas.length > 30 ||
      premios.length < 1 ||
      premios.length > 20 ||
      premios.length > personas.length ||
      new Set(personas.map((p) => p.toLowerCase())).size !== personas.length ||
      [...personas, ...premios].some((t) => t.length > 80)
    )
      throw rechazo('QUICK_RAFFLE_INVALID', 400)
    const trampa = body.website.trim() !== ''
    if (!trampa) {
      if (!(await this.quickRaffleStatus()).available) throw rechazo('QUICK_RAFFLE_LOCKED', 409)
      this.ultimoSorteoRapido = Date.now()
    }
    for (let i = personas.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[personas[i], personas[j]] = [personas[j], personas[i]]
    }
    return {
      winners: premios.map((prize, i) => ({ prize, winner: personas[i] })),
      nextAvailableAt: new Date(Date.now() + 24 * 3_600_000).toISOString(),
    }
  }

  async drawQuickSplit(body: QuickSplitInput): Promise<QuickSplitView> {
    await this.delay()
    const r = sortearReparto(body)
    if ('error' in r) throw rechazo(r.error, r.error === 'QUICK_RAFFLE_LOCKED' ? 409 : 400)
    return r
  }

  async getQuickSplit(id: string): Promise<QuickSplitView> {
    await this.delay()
    const r = leerReparto(id)
    if (!r) throw rechazo('QUICK_SPLIT_NOT_FOUND', 404)
    return r
  }

  /** Como `DemoRequestService`: la trampa llena contesta bien y no guarda; nombre, empresa y correo. */
  async createDemoRequest(body: DemoRequestInput): Promise<void> {
    await this.delay()
    if (body.website.trim()) return
    const fullName = body.fullName.trim()
    const company = body.company.trim()
    const email = body.email.trim()
    if (!fullName || !company || !/^[^@\s]+@[^@\s]+$/.test(email))
      throw rechazo('DEMO_REQUEST_INVALID', 400)
    this.solicitudesDemo.unshift({
      fullName,
      company,
      email,
      phone: body.phone,
      eventType: body.eventType,
      eventDate: body.eventDate,
      attendees: body.attendees,
      message: body.message,
      id: crypto.randomUUID(),
      status: 'new',
      createdAt: new Date().toISOString(),
    })
    this.persistState()
  }

  async listDemoRequests(): Promise<DemoRequest[]> {
    await this.delay()
    this.assertPlatformAdmin()
    return structuredClone(this.solicitudesDemo)
  }

  async setDemoRequestStatus(id: string, status: DemoRequestStatus): Promise<DemoRequest> {
    await this.delay()
    this.assertPlatformAdmin()
    const d = this.solicitudesDemo.find((x) => x.id === id)
    if (!d) throw rechazo('DEMO_REQUEST_NOT_FOUND', 404)
    d.status = status
    this.persistState()
    return structuredClone(d)
  }

  async listPlatformAccounts(): Promise<PlatformAccount[]> {
    await this.delay()
    this.assertPlatformAdmin()
    return structuredClone(this.platformAccounts.toSorted((a, b) => a.name.localeCompare(b.name)))
  }

  /** Como `PlatformAccountService.CreateAsync`: valida, rechaza el correo repetido y da una temporal. */
  async createPlatformAccount(body: CreatePlatformAccountRequest): Promise<CreatedPlatformAccount> {
    await this.delay()
    this.assertPlatformAdmin()
    const companyName = body.companyName.trim()
    const adminFullName = body.adminFullName.trim()
    const adminEmail = body.adminEmail.trim().toLowerCase()
    const invalido = (mensaje: string) => new ApiError(mensaje, 400)
    if (!companyName) throw invalido('El nombre de la empresa es obligatorio.')
    if (!adminFullName) throw invalido('El nombre del administrador es obligatorio.')
    if (!adminEmail.includes('@')) throw invalido('Debe indicar un correo electrónico válido.')
    if (this.platformAccounts.some((a) => a.status === 'Active' && a.ownerEmail === adminEmail))
      throw rechazo('ACCOUNT_EMAIL_TAKEN')
    const account: PlatformAccount = {
      id: crypto.randomUUID(),
      name: companyName,
      plan: body.plan,
      status: 'Active',
      ownerEmail: adminEmail,
      createdAt: new Date().toISOString(),
      eventsCount: 0,
    }
    this.platformAccounts.push(account)
    return structuredClone({ account, adminEmail, temporaryPassword: 'Kfqm-x7Rp-4tw9' })
  }

  // shortcut: el canal en vivo del mock es un BroadcastChannel: une pestañas de este navegador, no
  // teléfonos (en modo http lo hace el servicio).
  private canalRemoto(eventId: string): BroadcastChannel | null {
    return typeof BroadcastChannel === 'undefined'
      ? null
      : new BroadcastChannel(`sorteo360.remoto.${eventId}`)
  }

  async publishScreenState(eventId: string, state: Record<string, unknown>): Promise<void> {
    this.assertRaffleRole(ROLES.rafflesDraw)
    // El último estado queda en el navegador: una pestaña que se abre después lo lee de ahí.
    try {
      localStorage.setItem(`sorteo360.remoto.estado.${eventId}`, JSON.stringify(state))
    } catch {
      // Sin almacenamiento, la pestaña nueva espera al próximo cambio.
    }
    const canal = this.canalRemoto(eventId)
    canal?.postMessage({ type: 'state', data: state })
    canal?.close()
  }

  async sendScreenCommand(eventId: string, command: Record<string, unknown>): Promise<void> {
    this.assertRaffleRole(ROLES.rafflesDraw)
    const canal = this.canalRemoto(eventId)
    canal?.postMessage({ type: 'command', data: command })
    canal?.close()
  }

  openScreenStream(
    eventId: string,
    onEvent: (type: 'state' | 'command', data: Record<string, unknown>) => void,
  ): () => void {
    const canal = this.canalRemoto(eventId)
    if (!canal) return () => {}
    canal.onmessage = (
      e: MessageEvent<{ type: 'state' | 'command'; data: Record<string, unknown> }>,
    ) => onEvent(e.data.type, e.data.data)
    let ultimo: Record<string, unknown> | null = null
    try {
      const raw = localStorage.getItem(`sorteo360.remoto.estado.${eventId}`)
      ultimo = raw ? (JSON.parse(raw) as Record<string, unknown>) : null
    } catch {
      ultimo = null
    }
    if (ultimo) {
      const estado = ultimo
      queueMicrotask(() => onEvent('state', estado))
    }
    return () => canal.close()
  }

  // shortcut: el historial de entradas del mock vive en memoria (deshacer solo en la misma pestaña);
  // las puertas y las entradas sí quedan guardadas.
  private puertas: Record<string, EventDoor[]> = {}
  private sesiones: Record<string, (EventSession & { eventId: string })[]> = {}
  private inscripciones: { sessionId: string; participantId: string }[] = []
  private entradasDeSesion: { id: string; sessionId: string; participantId: string }[] = []

  private sesionesDe(eventId: string) {
    this.findEvento(eventId)
    return (this.sesiones[this.padronDe(eventId)] ??= [])
  }

  private conCuentas(s: EventSession & { eventId: string }): EventSession {
    const registered = this.inscripciones.filter((i) => i.sessionId === s.id).length
    const { eventId: _ignorado, ...sesion } = s
    void _ignorado
    return {
      ...sesion,
      registered,
      checkedIn: this.entradasDeSesion.filter((e) => e.sessionId === s.id).length,
      seatsLeft: s.capacity == null ? null : Math.max(0, s.capacity - registered),
    }
  }

  private validarSesion(body: SessionRequest) {
    if (!body.name.trim() || body.name.trim().length > 120 || body.endsAt <= body.startsAt)
      throw rechazo('SESSION_INVALID', 400)
    if (body.capacity != null && body.capacity < 1) throw rechazo('SESSION_INVALID', 400)
  }

  async listSessions(eventId: string): Promise<EventSession[]> {
    await this.delay()
    return this.sesionesDe(eventId)
      .map((x) => this.conCuentas(x))
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
  }

  async createSession(eventId: string, body: SessionRequest): Promise<EventSession> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    this.validarSesion(body)
    const sesion = {
      id: crypto.randomUUID(),
      eventId: this.padronDe(eventId),
      name: body.name.trim(),
      startsAt: body.startsAt,
      endsAt: body.endsAt,
      location: body.location?.trim() || null,
      capacity: body.capacity ?? null,
      requiresRegistration: body.requiresRegistration,
      allowsOverlap: body.allowsOverlap,
      publicRegistration: body.publicRegistration,
      cancelled: false,
      registered: 0,
      checkedIn: 0,
      seatsLeft: body.capacity ?? null,
    }
    this.sesionesDe(eventId).push(sesion)
    this.persistState()
    return this.conCuentas(sesion)
  }

  async updateSession(
    eventId: string,
    sessionId: string,
    body: SessionRequest,
  ): Promise<EventSession> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    this.validarSesion(body)
    const sesion = this.sesionesDe(eventId).find((x) => x.id === sessionId)
    if (!sesion) throw rechazo('SESSION_NOT_FOUND', 404)
    Object.assign(sesion, {
      ...body,
      name: body.name.trim(),
      location: body.location?.trim() || null,
    })
    this.persistState()
    return this.conCuentas(sesion)
  }

  async cancelSession(eventId: string, sessionId: string): Promise<void> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const sesion = this.sesionesDe(eventId).find((x) => x.id === sessionId)
    if (!sesion) throw rechazo('SESSION_NOT_FOUND', 404)
    sesion.cancelled = true
    this.persistState()
  }

  /** Como `SessionService.RegisterAsync`: cupo y choque de horario, todo o nada. */
  private inscribir(
    eventId: string,
    body: SessionRegistrationRequest,
    publico: boolean,
  ): EventSession[] {
    const clave = body.idOrEmail.trim()
    // Sin sesiones solo el formulario público (registro por QR), con nombre y con `walk_ins`.
    const soloPadron = publico && body.sessionIds.length === 0
    if (!clave || (body.sessionIds.length === 0 && (!soloPadron || !body.fullName?.trim())))
      throw rechazo('SESSION_INVALID', 400)
    const sesiones = this.sesionesDe(eventId)
    const pedidas = [...new Set(body.sessionIds)].map((id) => {
      const s = sesiones.find((x) => x.id === id)
      if (!s || s.cancelled || (publico && !s.publicRegistration))
        throw rechazo('SESSION_NOT_FOUND', 404)
      return s
    })
    const roster = this.padronDe(eventId)
    const abierto = this.findEvento(roster).modules?.includes('walk_ins')
    if (soloPadron && !abierto) throw rechazo('SESSION_REGISTRATION_CLOSED', 400)
    const padron = (this.raffleParticipants[roster] ??= [])
    const id = MockApiClient.idNormalizado(clave)
    const coinciden = padron.filter(
      (p) =>
        p.id === clave ||
        p.email === clave.toLowerCase() ||
        (id !== null && MockApiClient.idNormalizado(p.employeeCode) === id),
    )
    let persona = coinciden.length === 1 ? coinciden[0] : undefined
    const nueva = !persona
    if (!persona) {
      // Lista cerrada, como en la puerta: un desconocido solo entra si el evento tiene `walk_ins`.
      if (!publico || !abierto || !body.fullName?.trim())
        throw rechazo('SESSION_PERSON_NOT_FOUND', 404)
      persona = {
        id: `part-${crypto.randomUUID()}`,
        fullName: body.fullName.trim(),
        email: clave.includes('@') ? clave.toLowerCase() : null,
        identityKey: clave.includes('@') ? clave.toLowerCase() : `id:${clave}`,
        company: null,
        employeeCode: clave.includes('@') ? null : clave,
        phone: null,
        qrCode: `QR-${crypto.randomUUID().slice(0, 8)}`,
        checkedIn: false,
        checkedInAt: null,
        source: 'manual',
        qualified: true,
        override: null,
      }
    }
    const pid = persona.id
    const tomadas = sesiones.filter(
      (x) =>
        !x.cancelled &&
        this.inscripciones.some((i) => i.sessionId === x.id && i.participantId === pid),
    )
    for (const s of pedidas) {
      if (tomadas.some((t) => t.id === s.id)) continue
      const choca = tomadas.find(
        (t) =>
          !t.allowsOverlap && !s.allowsOverlap && t.startsAt < s.endsAt && s.startsAt < t.endsAt,
      )
      if (choca)
        throw new ApiError(
          `«${s.name}» es a la misma hora que «${choca.name}», en la que ya está inscrita la persona.`,
          409,
        )
      if (
        s.capacity != null &&
        this.inscripciones.filter((i) => i.sessionId === s.id).length >= s.capacity
      )
        throw new ApiError(`La sesión «${s.name}» no tiene cupo.`, 409)
      tomadas.push(s)
    }
    // Entra al padrón recién cuando todo pasó, como en el servicio.
    if (nueva) padron.push(persona)
    for (const s of pedidas)
      if (!this.inscripciones.some((i) => i.sessionId === s.id && i.participantId === pid))
        this.inscripciones.push({ sessionId: s.id, participantId: pid })
    this.persistState()
    return pedidas.map((x) => this.conCuentas(x))
  }

  async registerInSessions(
    eventId: string,
    body: SessionRegistrationRequest,
  ): Promise<EventSession[]> {
    await this.delay()
    return this.inscribir(eventId, body, false)
  }

  async listPublicSessions(eventId: string): Promise<EventSession[]> {
    await this.delay()
    return this.sesionesDe(eventId)
      .filter((x) => x.publicRegistration && !x.cancelled)
      .map((x) => this.conCuentas(x))
  }

  async publicRegisterInSessions(
    eventId: string,
    body: SessionRegistrationRequest,
  ): Promise<EventSession[]> {
    await this.delay()
    return this.inscribir(eventId, body, true)
  }
  private entradas: { id: string; roster: string; participantId: string; deshecha: boolean }[] = []
  private conexiones: Record<string, EventConnector[]> = {}

  // ---- Proveedores (events-service /vendors): las mismas reglas que VendorService. ----
  private proveedores: Record<
    string,
    (EventVendor & {
      token: string
      personal: VendorStaffMember[]
      documentos?: VendorDocument[]
    })[]
  > = {}
  private franjas: Record<string, VendorWindow[]> = {}
  private solicitudesDemo: DemoRequest[] = []
  private accesosProveedor: Record<string, (VendorAccessEntry & { staffId: string })[]> = {}

  private proveedoresDe(eventId: string) {
    this.findEvento(eventId)
    return (this.proveedores[this.padronDe(eventId)] ??= [])
  }

  private proveedorDe(eventId: string, vendorId: string) {
    const v = this.proveedoresDe(eventId).find((x) => x.id === vendorId)
    if (!v) throw rechazo('VENDOR_NOT_FOUND', 404)
    return v
  }

  private franjasDe(eventId: string): VendorWindow[] {
    return (this.franjas[this.padronDe(eventId)] ??= [])
  }

  private static ultimoValido(
    accesos: { staffId: string; result: string; direction: string }[],
    staffId: string,
  ) {
    return [...accesos]
      .reverse()
      .find((a) => a.staffId === staffId && (a.result === 'allowed' || a.result === 'override'))
  }

  private conCuentasProveedor(
    eventId: string,
    v: EventVendor & { personal: VendorStaffMember[] },
  ): EventVendor {
    const accesos = this.accesosProveedor[this.padronDe(eventId)] ?? []
    const inside = v.personal.filter(
      (s) => MockApiClient.ultimoValido(accesos, s.id)?.direction === 'in',
    ).length
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { personal, token, ...resto } = v as typeof v & { token?: string }
    return {
      ...structuredClone(resto),
      staff: v.personal.length,
      approved: v.personal.filter((s) => s.status === 'approved').length,
      inside,
    }
  }

  private static validarProveedor(body: VendorInput): void {
    if (!body.name.trim() || body.name.trim().length > 120) throw rechazo('VENDOR_INVALID', 400)
    if (body.maxStaff < 1 || body.maxStaff > 500) throw rechazo('VENDOR_INVALID', 400)
    if (body.contactEmail && !body.contactEmail.includes('@')) throw rechazo('VENDOR_INVALID', 400)
  }

  async listVendors(eventId: string): Promise<EventVendor[]> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    return this.proveedoresDe(eventId)
      .map((v) => this.conCuentasProveedor(eventId, v))
      .sort((a, b) => a.name.localeCompare(b.name))
  }

  async createVendor(eventId: string, body: VendorInput, sendEmail = false) {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    MockApiClient.validarProveedor(body)
    const token = crypto.randomUUID().replaceAll('-', '')
    const v = {
      ...body,
      name: body.name.trim(),
      id: crypto.randomUUID(),
      status: 'invited' as const,
      portalLinkExpiresAt: null,
      staff: 0,
      approved: 0,
      inside: 0,
      token,
      personal: [] as VendorStaffMember[],
    }
    this.proveedoresDe(eventId).push(v)
    this.persistState()
    // Como el servicio: solo se envía si se pidió y hay correo (la demo no manda nada de verdad).
    const emailed = sendEmail && !!body.contactEmail?.trim()
    return { vendor: this.conCuentasProveedor(eventId, v), portalToken: token, emailed }
  }

  async updateVendor(eventId: string, vendorId: string, body: VendorInput): Promise<EventVendor> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    MockApiClient.validarProveedor(body)
    const v = this.proveedorDe(eventId, vendorId)
    Object.assign(v, body, { name: body.name.trim() })
    this.persistState()
    return this.conCuentasProveedor(eventId, v)
  }

  async deleteVendor(eventId: string, vendorId: string): Promise<void> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    this.proveedorDe(eventId, vendorId)
    const roster = this.padronDe(eventId)
    this.proveedores[roster] = this.proveedoresDe(eventId).filter((x) => x.id !== vendorId)
    this.accesosProveedor[roster] = (this.accesosProveedor[roster] ?? []).filter(
      (a) => a.vendorId !== vendorId,
    )
    this.persistState()
  }

  async regenerateVendorLink(eventId: string, vendorId: string, sendEmail = false) {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const v = this.proveedorDe(eventId, vendorId)
    v.token = crypto.randomUUID().replaceAll('-', '')
    this.persistState()
    return { portalToken: v.token, emailed: sendEmail && !!v.contactEmail?.trim() }
  }

  async decideVendor(eventId: string, vendorId: string, status: 'approved' | 'rejected') {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const v = this.proveedorDe(eventId, vendorId)
    v.status = status
    if (status === 'approved')
      for (const s of v.personal) if (s.status === 'pending') s.status = 'approved'
    this.persistState()
    return this.conCuentasProveedor(eventId, v)
  }

  async listVendorStaff(eventId: string, vendorId: string): Promise<VendorStaffMember[]> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    return structuredClone(this.proveedorDe(eventId, vendorId).personal).sort((a, b) =>
      a.fullName.localeCompare(b.fullName),
    )
  }

  async decideVendorStaff(
    eventId: string,
    vendorId: string,
    staffId: string,
    status: VendorStaffMember['status'],
    note?: string | null,
  ): Promise<VendorStaffMember> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const s = this.proveedorDe(eventId, vendorId).personal.find((x) => x.id === staffId)
    if (!s) throw rechazo('VENDOR_STAFF_NOT_FOUND', 404)
    Object.assign(s, { status, note: note?.trim() || null })
    this.persistState()
    return structuredClone(s)
  }

  async setVendorStaffWindows(
    eventId: string,
    vendorId: string,
    staffId: string,
    windowIds: string[],
  ): Promise<VendorStaffMember> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const s = this.proveedorDe(eventId, vendorId).personal.find((x) => x.id === staffId)
    if (!s) throw rechazo('VENDOR_STAFF_NOT_FOUND', 404)
    const franjas = this.franjasDe(eventId)
    if (windowIds.some((id) => !franjas.some((w) => w.id === id)))
      throw rechazo('VENDOR_WINDOW_NOT_FOUND', 404)
    s.windowIds = windowIds.length === 0 ? null : [...new Set(windowIds)]
    this.persistState()
    return structuredClone(s)
  }

  /** Como `VendorAccess.WindowsOf`: las franjas propias de la persona, o las de su proveedor. */
  private franjasDePersona(
    eventId: string,
    s: VendorStaffMember,
    v: { windowIds: string[] },
  ): VendorWindow[] {
    const ids = s.windowIds?.length ? s.windowIds : v.windowIds
    return this.franjasDe(eventId)
      .filter((w) => ids.includes(w.id))
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
  }

  async listVendorWindows(eventId: string): Promise<VendorWindow[]> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    return structuredClone(this.franjasDe(eventId)).sort((a, b) =>
      a.startsAt.localeCompare(b.startsAt),
    )
  }

  async createVendorWindow(eventId: string, body: Omit<VendorWindow, 'id'>): Promise<VendorWindow> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    if (!body.name.trim() || body.name.trim().length > 60 || body.endsAt <= body.startsAt)
      throw rechazo('VENDOR_INVALID', 400)
    const w = { ...body, name: body.name.trim(), id: crypto.randomUUID() }
    this.franjasDe(eventId).push(w)
    this.persistState()
    return structuredClone(w)
  }

  async deleteVendorWindow(eventId: string, windowId: string): Promise<void> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const roster = this.padronDe(eventId)
    if (!this.franjasDe(eventId).some((w) => w.id === windowId))
      throw rechazo('VENDOR_WINDOW_NOT_FOUND', 404)
    this.franjas[roster] = this.franjasDe(eventId).filter((w) => w.id !== windowId)
    this.persistState()
  }

  async vendorAccessLog(eventId: string): Promise<VendorAccessEntry[]> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    return structuredClone(this.accesosProveedor[this.padronDe(eventId)] ?? []).reverse()
  }

  async vendorsInside(eventId: string): Promise<VendorInsideRow[]> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const accesos = this.accesosProveedor[this.padronDe(eventId)] ?? []
    const ahora = new Date().toISOString()
    return this.proveedoresDe(eventId)
      .map((v) => {
        const adentro = v.personal.filter(
          (s) => MockApiClient.ultimoValido(accesos, s.id)?.direction === 'in',
        )
        return {
          vendorId: v.id,
          vendorName: v.name,
          people: adentro.map((s) => s.fullName).sort(),
          outsideWindow: adentro
            .filter(
              (s) =>
                !this.franjasDePersona(eventId, s, v).some(
                  (w) => w.startsAt <= ahora && ahora < w.endsAt,
                ),
            )
            .map((s) => s.fullName)
            .sort(),
        }
      })
      .filter((r) => r.people.length > 0)
  }

  async vendorAccess(eventId: string, body: VendorAccessRequest): Promise<VendorAccessResponse> {
    await this.delay()
    const roles = currentMockIdentity().roles
    if (!roles.includes(ROLES.checkInWrite) && !roles.includes(ROLES.rafflesWrite))
      throw new ApiError(FORBIDDEN_MESSAGE, 403)
    const codigo = body.code.trim()
    if (!codigo) throw rechazo('VENDOR_INVALID', 400)
    if (body.force && !body.note?.trim()) throw rechazo('VENDOR_INVALID', 400)
    const roster = this.padronDe(eventId)
    const puertas = this.puertasDe(eventId)
    const door = body.doorId ? puertas.find((d) => d.id === body.doorId) : null
    if (body.doorId && !door) throw rechazo('DOOR_NOT_FOUND', 404)
    const id = MockApiClient.idNormalizado(codigo)
    const hallados = this.proveedoresDe(eventId).flatMap((v) =>
      v.personal
        .filter(
          (s) =>
            s.credentialCode === codigo.toUpperCase() ||
            (id !== null && MockApiClient.idNormalizado(s.idNumber) === id),
        )
        .map((s) => ({ s, v })),
    )
    if (hallados.length !== 1)
      return {
        result: 'not_found',
        direction: null,
        staff: null,
        vendorName: null,
        windowName: null,
        message: 'No es personal de ningún proveedor del evento.',
        entryId: null,
        windows: [],
      }
    const { s, v } = hallados[0]
    const accesos = (this.accesosProveedor[roster] ??= [])
    const direction =
      body.direction ??
      (MockApiClient.ultimoValido(accesos, s.id)?.direction === 'in' ? 'out' : 'in')
    const mias = this.franjasDePersona(eventId, s, v)
    const ahora = new Date().toISOString()
    const actual = mias.find((w) => w.startsAt <= ahora && ahora < w.endsAt) ?? null
    let result: VendorAccessResponse['result'] = 'allowed'
    let message = `${v.name} · ${actual?.name ?? ''} · entrada`
    if (direction === 'out') message = 'Salida registrada.'
    else if (v.status !== 'approved' || s.status !== 'approved') {
      result = 'denied_status'
      message =
        s.status === 'revoked'
          ? 'Credencial revocada.'
          : v.status !== 'approved'
            ? 'El proveedor no está aprobado.'
            : 'La persona no está aprobada.'
    } else if (!actual) {
      result = 'denied_window'
      message =
        mias.length === 0 ? 'Fuera de horario: no tiene franjas asignadas.' : 'Fuera de horario.'
    } else if (door && actual.doorIds.length > 0 && !actual.doorIds.includes(door.id)) {
      result = 'denied_door'
      message = `Puerta no permitida. Puede entrar por: ${actual.doorIds
        .map((d) => puertas.find((p) => p.id === d)?.name ?? '?')
        .join(', ')}.`
    }
    // Como el servicio: una puerta solo de participantes no deja entrar a un proveedor.
    if (result === 'allowed' && direction === 'in' && door?.audience === 'participants') {
      result = 'denied_door'
      message = 'Esta puerta es solo para participantes: los proveedores entran por la suya.'
    }
    if (result !== 'allowed' && body.force) {
      result = 'override'
      message = `Pasó de todos modos: ${body.note!.trim()}`
    }
    const entrada = {
      id: crypto.randomUUID(),
      staffId: s.id,
      staffName: s.fullName,
      vendorId: v.id,
      vendorName: v.name,
      doorName: door?.name ?? null,
      direction,
      at: ahora,
      byName: currentMockIdentity().nombre ?? null,
      result,
      note: body.note?.trim() || null,
    } as VendorAccessEntry & { staffId: string }
    accesos.push(entrada)
    this.persistState()
    return {
      result,
      direction,
      staff: structuredClone(s),
      vendorName: v.name,
      windowName: actual?.name ?? null,
      message,
      entryId: entrada.id,
      windows: structuredClone(mias),
    }
  }

  private porToken(token: string) {
    for (const [roster, lista] of Object.entries(this.proveedores)) {
      const v = lista.find((x) => x.token === token)
      if (v) return { v, roster }
    }
    throw rechazo('VENDOR_PORTAL_CLOSED', 404)
  }

  private vistaPortal(token: string): VendorPortal {
    const { v, roster } = this.porToken(token)
    const evento = this.eventos.find((e) => e.id === roster)
    const editable =
      v.status !== 'approved' &&
      v.status !== 'rejected' &&
      (!v.registrationDeadline || new Date().toISOString() <= v.registrationDeadline)
    return {
      eventName: evento?.name ?? 'Evento',
      vendorName: v.name,
      status: v.status,
      maxStaff: v.maxStaff,
      registrationDeadline: v.registrationDeadline,
      editable,
      staff: structuredClone(v.personal),
      windows: structuredClone(
        (this.franjas[roster] ?? []).filter(
          (w) => v.windowIds.includes(w.id) || v.personal.some((s) => s.windowIds?.includes(w.id)),
        ),
      ),
      vendorWindowIds: [...v.windowIds],
      documents: structuredClone(v.documentos ?? []),
    }
  }

  // Fotos y documentos: las mismas reglas que el servicio. La foto se guarda achicada en el estado;
  // el documento vive solo mientras dure la pestaña (un PDF no cabe en localStorage).
  private static async fotoDe(file: File): Promise<string> {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
      throw rechazoDeCampo('File', 'La foto tiene que ser JPG, PNG o WebP.')
    if (file.size > 25 * 1024 * 1024) throw rechazo('FILE_TOO_LARGE', 400)
    return reducirImagen(file, 400)
  }

  private static documentoDe(
    v: { documentos?: VendorDocument[] },
    body: { name: string; expiresOn: string | null; file: File },
  ): VendorDocument {
    if ((v.documentos ?? []).length >= 10) throw rechazo('VENDOR_DOCUMENT_LIMIT', 400)
    if (body.file.size > 25 * 1024 * 1024) throw rechazo('FILE_TOO_LARGE', 400)
    if (!/^(application\/pdf|image\/(jpeg|png|webp))$/.test(body.file.type))
      throw rechazo('FILE_TYPE_NOT_ALLOWED', 400)
    const name = body.name.trim() || body.file.name.replace(/\.[^.]+$/, '')
    const d: VendorDocument = {
      id: crypto.randomUUID(),
      name: name.slice(0, 120),
      expiresOn: body.expiresOn,
      fileName: body.file.name,
      contentType: body.file.type,
      url: URL.createObjectURL(body.file),
      createdAt: new Date().toISOString(),
    }
    ;(v.documentos ??= []).push(d)
    return d
  }

  private static personaDe(v: { personal: VendorStaffMember[] }, staffId: string) {
    const s = v.personal.find((x) => x.id === staffId)
    if (!s) throw rechazo('VENDOR_STAFF_NOT_FOUND', 404)
    return s
  }

  async setVendorStaffPhoto(eventId: string, vendorId: string, staffId: string, file: File) {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const s = MockApiClient.personaDe(this.proveedorDe(eventId, vendorId), staffId)
    s.photoUrl = await MockApiClient.fotoDe(file)
    this.persistState()
    return structuredClone(s)
  }

  async removeVendorStaffPhoto(eventId: string, vendorId: string, staffId: string) {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const s = MockApiClient.personaDe(this.proveedorDe(eventId, vendorId), staffId)
    s.photoUrl = null
    this.persistState()
    return structuredClone(s)
  }

  async listVendorDocuments(eventId: string, vendorId: string): Promise<VendorDocument[]> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    return structuredClone(this.proveedorDe(eventId, vendorId).documentos ?? [])
  }

  async addVendorDocument(
    eventId: string,
    vendorId: string,
    body: { name: string; expiresOn: string | null; file: File },
  ) {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const d = MockApiClient.documentoDe(this.proveedorDe(eventId, vendorId), body)
    this.persistState()
    return structuredClone(d)
  }

  async deleteVendorDocument(eventId: string, vendorId: string, documentId: string) {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const v = this.proveedorDe(eventId, vendorId)
    if (!(v.documentos ?? []).some((d) => d.id === documentId))
      throw rechazo('VENDOR_DOCUMENT_NOT_FOUND', 404)
    v.documentos = (v.documentos ?? []).filter((d) => d.id !== documentId)
    this.persistState()
  }

  async setVendorPortalPhoto(token: string, staffId: string, file: File) {
    await this.delay()
    const { v } = this.porToken(token)
    const s = MockApiClient.personaDe(v, staffId)
    if (s.status === 'revoked' || s.status === 'rejected')
      throw rechazo('VENDOR_STAFF_NOT_FOUND', 404)
    s.photoUrl = await MockApiClient.fotoDe(file)
    this.persistState()
    return structuredClone(s)
  }

  async addVendorPortalDocument(
    token: string,
    body: { name: string; expiresOn: string | null; file: File },
  ) {
    await this.delay()
    const d = MockApiClient.documentoDe(this.porToken(token).v, body)
    this.persistState()
    return structuredClone(d)
  }

  async deleteVendorPortalDocument(token: string, documentId: string) {
    await this.delay()
    const { v } = this.porToken(token)
    if (!(v.documentos ?? []).some((d) => d.id === documentId))
      throw rechazo('VENDOR_DOCUMENT_NOT_FOUND', 404)
    v.documentos = (v.documentos ?? []).filter((d) => d.id !== documentId)
    this.persistState()
  }

  async getVendorPortal(token: string): Promise<VendorPortal> {
    await this.delay()
    return this.vistaPortal(token)
  }

  async saveVendorPortal(
    token: string,
    staff: VendorStaffInput[],
    submit: boolean,
  ): Promise<VendorPortal> {
    await this.delay()
    const { v, roster } = this.porToken(token)
    if (!this.vistaPortal(token).editable) throw rechazo('VENDOR_PORTAL_CLOSED', 404)
    if (staff.length > v.maxStaff) throw rechazo('VENDOR_STAFF_LIMIT', 400)
    const vistos = new Set<string>()
    for (const fila of staff) {
      const id = MockApiClient.idNormalizado(fila.idNumber)
      if (!fila.fullName.trim() || !id) throw rechazo('VENDOR_INVALID', 400)
      if (vistos.has(id)) throw rechazo('VENDOR_STAFF_DUPLICATE_ID')
      vistos.add(id)
    }
    const otros = (this.proveedores[roster] ?? []).filter((x) => x !== v)
    if (
      otros.some((o) =>
        o.personal.some((p) => vistos.has(MockApiClient.idNormalizado(p.idNumber) ?? '')),
      )
    )
      throw rechazo('VENDOR_STAFF_DUPLICATE_ID')
    const previos = v.personal
    const nuevos = staff.map((fila): VendorStaffMember => {
      const id = MockApiClient.idNormalizado(fila.idNumber)
      const ya = previos.find((p) => MockApiClient.idNormalizado(p.idNumber) === id)
      const datos = {
        fullName: fila.fullName.trim(),
        idNumber: fila.idNumber.trim(),
        position: fila.position?.trim() || null,
        phone: fila.phone?.trim() || null,
        plate: fila.plate?.trim() || null,
      }
      if (ya) return Object.assign(ya, datos)
      const alfabeto = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
      const codigo =
        'V-' +
        Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => alfabeto[b % 32]).join('')
      return {
        ...datos,
        id: crypto.randomUUID(),
        status: 'pending' as const,
        credentialCode: codigo,
        note: null,
        windowIds: null,
        photoUrl: null,
      }
    })
    // A un aprobado no lo quita el portal: lo revoca el organizador.
    v.personal = [
      ...nuevos,
      ...previos.filter((p) => !nuevos.includes(p) && p.status !== 'pending'),
    ]
    if (submit) {
      if (nuevos.length === 0) throw rechazo('VENDOR_INVALID', 400)
      v.status = 'submitted'
    }
    this.persistState()
    return this.vistaPortal(token)
  }

  private conexionesDe(eventId: string): EventConnector[] {
    this.findEvento(eventId)
    return (this.conexiones[this.padronDe(eventId)] ??= [])
  }

  async listConnectors(eventId: string): Promise<EventConnector[]> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    return structuredClone(this.conexionesDe(eventId))
  }

  async saveConnector(
    eventId: string,
    kind: ConnectorKind,
    body: ConnectorInput,
  ): Promise<EventConnector> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    // Las mismas reglas que ConnectorService.Validate.
    const url = body.urlTemplate.trim()
    let https = false
    try {
      https = new URL(url.replace('{id}', '123')).protocol === 'https:'
    } catch {
      https = false
    }
    if (
      !https ||
      url.length > 500 ||
      (kind === 'lookup' && !url.includes('{id}')) ||
      !body.mapping.name.trim() ||
      (body.authType === 'api_key' && !body.authHeaderName?.trim()) ||
      (kind === 'roster_url' &&
        body.intervalMinutes != null &&
        (body.intervalMinutes < 15 || body.intervalMinutes > 1440))
    )
      throw rechazo('CONNECTOR_INVALID', 400)
    const lista = this.conexionesDe(eventId)
    const previa = lista.find((c) => c.kind === kind)
    const conexion: EventConnector = {
      id: previa?.id ?? crypto.randomUUID(),
      kind,
      urlTemplate: url,
      authType: body.authType,
      authHeaderName: body.authHeaderName?.trim() || null,
      hasSecret: body.secret == null ? (previa?.hasSecret ?? false) : body.secret.length > 0,
      mapping: body.mapping,
      intervalMinutes: kind === 'roster_url' ? body.intervalMinutes : null,
      lastSyncAt: previa?.lastSyncAt ?? null,
      lastStatus: previa?.lastStatus ?? null,
    }
    this.conexiones[this.padronDe(eventId)] = [...lista.filter((c) => c.kind !== kind), conexion]
    this.persistState()
    return structuredClone(conexion)
  }

  async deleteConnector(eventId: string, kind: ConnectorKind): Promise<void> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const lista = this.conexionesDe(eventId)
    if (!lista.some((c) => c.kind === kind)) throw rechazo('CONNECTOR_NOT_FOUND', 404)
    this.conexiones[this.padronDe(eventId)] = lista.filter((c) => c.kind !== kind)
    this.persistState()
  }

  async testConnector(eventId: string, kind: ConnectorKind): Promise<ConnectorTestResult> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    if (!this.conexionesDe(eventId).some((c) => c.kind === kind))
      throw rechazo('CONNECTOR_NOT_FOUND', 404)
    // shortcut: la demo no sale a internet; con el servicio real se ve la respuesta del cliente.
    return {
      httpStatus: null,
      rawPreview: '',
      people: [],
      error: 'En la demo no se llama a sistemas externos.',
    }
  }

  async syncConnectorRoster(eventId: string): Promise<ConnectorSyncResult> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    if (!this.conexionesDe(eventId).some((c) => c.kind === 'roster_url'))
      throw rechazo('CONNECTOR_NOT_FOUND', 404)
    throw rechazo('CONNECTOR_UNAVAILABLE', 503)
  }

  private puertasDe(eventId: string): EventDoor[] {
    this.findEvento(eventId)
    return (this.puertas[this.padronDe(eventId)] ??= [])
  }

  async listDoors(eventId: string): Promise<EventDoor[]> {
    await this.delay()
    return structuredClone(this.puertasDe(eventId)).sort((a, b) => a.name.localeCompare(b.name))
  }

  async createDoor(
    eventId: string,
    name: string,
    sessionId?: string | null,
    audience: DoorAudience = 'all',
    config?: DoorConfigInput,
  ): Promise<EventDoor> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const nombre = name.trim()
    if (!nombre || nombre.length > 60) throw rechazo('DOOR_INVALID', 400)
    const puertas = this.puertasDe(eventId)
    if (puertas.some((d) => d.name === nombre)) throw rechazo('DOOR_NAME_TAKEN')
    const door: EventDoor = {
      id: crypto.randomUUID(),
      name: nombre,
      active: true,
      sessionId: sessionId ?? null,
      audience,
      capacity: config?.capacity ?? null,
      opensAt: config?.opensAt ?? null,
      closesAt: config?.closesAt ?? null,
      allowedTypes: config?.allowedTypes ?? null,
    }
    puertas.push(door)
    this.persistState()
    return structuredClone(door)
  }

  async updateDoor(
    eventId: string,
    doorId: string,
    name: string,
    active: boolean,
    audience?: DoorAudience,
    config?: DoorConfigInput,
  ): Promise<EventDoor> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const nombre = name.trim()
    if (!nombre || nombre.length > 60) throw rechazo('DOOR_INVALID', 400)
    const puertas = this.puertasDe(eventId)
    const door = puertas.find((d) => d.id === doorId)
    if (!door) throw rechazo('DOOR_NOT_FOUND', 404)
    if (nombre !== door.name && puertas.some((d) => d.name === nombre))
      throw rechazo('DOOR_NAME_TAKEN')
    Object.assign(door, {
      name: nombre,
      active,
      audience: audience ?? door.audience ?? 'all',
      ...(config !== undefined
        ? {
            capacity: config.capacity ?? null,
            opensAt: config.opensAt ?? null,
            closesAt: config.closesAt ?? null,
            allowedTypes: config.allowedTypes ?? null,
          }
        : {}),
    })
    this.persistState()
    return structuredClone(door)
  }

  async deleteDoor(eventId: string, doorId: string): Promise<void> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const puertas = this.puertasDe(eventId)
    const door = puertas.find((d) => d.id === doorId)
    if (!door) throw rechazo('DOOR_NOT_FOUND', 404)
    const usada = (this.raffleParticipants[this.padronDe(eventId)] ?? []).some(
      (p) => p.checkedInDoorName === door.name,
    )
    if (usada) door.active = false
    else this.puertas[this.padronDe(eventId)] = puertas.filter((d) => d !== door)
    this.persistState()
  }

  private personaDePuerta(p: RaffleParticipantItem): DoorPerson {
    return {
      id: p.id,
      name: p.fullName,
      employeeCode: p.employeeCode ?? null,
      detail: p.location ?? p.department ?? p.company ?? null,
      checkedIn: p.checkedIn,
      checkedInAt: p.checkedInAt,
      doorName: p.checkedInDoorName ?? null,
      checkedInByName: p.checkedInByName ?? null,
    }
  }

  /** Como `PersonText.NormalizeId`: solo letras y cifras, en mayúsculas y sin ceros a la izquierda. */
  private static idNormalizado(id: string | null | undefined): string | null {
    const solo = (id ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase()
    if (!solo) return null
    return solo.replace(/^0+/, '') || '0'
  }

  /** Como `DoorService.CheckInAsync`: varias coincidencias no registran a nadie. */
  async doorCheckIn(eventId: string, body: DoorCheckInRequest): Promise<DoorCheckInResponse> {
    await this.delay()
    if (!currentMockIdentity().roles.includes(ROLES.checkInWrite))
      throw new ApiError(FORBIDDEN_MESSAGE, 403)
    const roster = this.padronDe(eventId)
    let door: EventDoor | null = null
    if (body.doorId) {
      door = this.puertasDe(eventId).find((d) => d.id === body.doorId) ?? null
      if (!door) throw rechazo('DOOR_NOT_FOUND', 404)
      if (!door.active) throw rechazo('DOOR_INACTIVE')
      if (door.audience === 'vendors') throw rechazo('DOOR_VENDORS_ONLY')
    }
    const codigo = (body.participantId ?? body.code ?? '').trim()
    if (!codigo) throw rechazo('DOOR_INVALID', 400)
    const id = MockApiClient.idNormalizado(codigo)
    const padron = this.raffleParticipants[roster] ?? []
    const coinciden = padron.filter(
      (p) =>
        p.id === codigo ||
        p.qrCode === codigo ||
        p.ticketNumber === codigo ||
        p.email === codigo.toLowerCase() ||
        (id !== null && MockApiClient.idNormalizado(p.employeeCode) === id),
    )
    if (coinciden.length === 0) {
      // Una inscripción del portal (su entrada con QR) también entra por la puerta
      const registro = this.portalRegistration(codigo)
      const fila =
        registro?.eventId === eventId
          ? (await this.doorRegistrations(eventId)).find((r) => r.qrCode === codigo)
          : undefined
      if (!fila) return { status: 'not_found', person: null, checkInId: null, candidates: [] }
      const hecho = this.stampCheckIn(fila)
      return {
        status: hecho.alreadyCheckedIn ? 'already' : 'entered',
        person: {
          id: fila.registrationId,
          name: `${fila.firstName} ${fila.lastName}`.trim(),
          employeeCode: fila.reference,
          detail: fila.company,
          checkedIn: true,
          checkedInAt: hecho.checkedInAt,
          doorName: null,
          checkedInByName: null,
        },
        checkInId: fila.registrationId,
        candidates: [],
      }
    }
    if (coinciden.length > 1)
      return {
        status: 'ambiguous',
        person: null,
        checkInId: null,
        candidates: coinciden.map((p) => this.personaDePuerta(p)),
      }
    const p = coinciden[0]
    if (door?.sessionId) {
      const sesion = this.sesionesDe(eventId).find((x) => x.id === door.sessionId)
      const inscrita = this.inscripciones.some(
        (i) => i.sessionId === door.sessionId && i.participantId === p.id,
      )
      if (sesion?.requiresRegistration && !inscrita)
        return {
          status: 'not_registered',
          person: this.personaDePuerta(p),
          checkInId: null,
          candidates: [],
          detail: `No está inscrita en «${sesion.name}».`,
        }
      if (
        this.entradasDeSesion.some(
          (e) => e.sessionId === door.sessionId && e.participantId === p.id,
        )
      )
        return {
          status: 'already',
          person: this.personaDePuerta(p),
          checkInId: null,
          candidates: [],
        }
      const entrada = { id: crypto.randomUUID(), sessionId: door.sessionId, participantId: p.id }
      this.entradasDeSesion.push(entrada)
      if (!p.checkedIn)
        Object.assign(p, {
          checkedIn: true,
          checkedInAt: this.now(),
          checkedInDoorName: door.name,
          checkedInByName: currentMockIdentity().nombre,
        })
      this.persistState()
      return {
        status: 'entered',
        person: this.personaDePuerta(p),
        checkInId: entrada.id,
        candidates: [],
      }
    }
    if (p.checkedIn)
      return { status: 'already', person: this.personaDePuerta(p), checkInId: null, candidates: [] }
    Object.assign(p, {
      checkedIn: true,
      checkedInAt: this.now(),
      checkedInDoorName: door?.name ?? null,
      checkedInByName: currentMockIdentity().nombre,
    })
    const entrada = { id: crypto.randomUUID(), roster, participantId: p.id, deshecha: false }
    this.entradas.push(entrada)
    // La lista y el pie de la puerta cuentan por `checkIns`: la entrada tiene que constar ahí
    this.checkIns.set(`reg-${eventId}-${p.id}`, {
      checkedInAt: p.checkedInAt ?? this.now(),
      checkedInById: currentMockIdentity().sub,
    })
    this.persistState()
    return {
      status: 'entered',
      person: this.personaDePuerta(p),
      checkInId: entrada.id,
      candidates: [],
    }
  }

  async undoDoorCheckIn(eventId: string, checkInId: string): Promise<void> {
    await this.delay()
    if (!currentMockIdentity().roles.includes(ROLES.checkInWrite))
      throw new ApiError(FORBIDDEN_MESSAGE, 403)
    const roster = this.padronDe(eventId)
    const entrada = this.entradas.find(
      (e) => e.id === checkInId && e.roster === roster && !e.deshecha,
    )
    if (!entrada) throw rechazo('CHECK_IN_NOT_FOUND', 404)
    entrada.deshecha = true
    const p = (this.raffleParticipants[roster] ?? []).find((x) => x.id === entrada.participantId)
    if (p)
      Object.assign(p, {
        checkedIn: false,
        checkedInAt: null,
        checkedInDoorName: null,
        checkedInByName: null,
      })
    this.persistState()
  }

  async searchDoorPeople(
    eventId: string,
    params: { q?: string; checkedIn?: boolean; page?: number; pageSize?: number },
  ): Promise<DoorPeopleResponse> {
    await this.delay()
    this.findEvento(eventId)
    const sinTildes = (t: string) =>
      t
        .normalize('NFD')
        .replace(/\p{Mn}/gu, '')
        .toLowerCase()
    const terminos = sinTildes(params.q ?? '')
      .split(/\s+/)
      .filter(Boolean)
    const todos = (this.raffleParticipants[this.padronDe(eventId)] ?? [])
      .filter((p) => params.checkedIn === undefined || p.checkedIn === params.checkedIn)
      .filter((p) => {
        const texto = sinTildes(
          [p.fullName, MockApiClient.idNormalizado(p.employeeCode), p.department, p.location].join(
            ' ',
          ),
        )
        return terminos.every((t) => texto.includes(t))
      })
      .sort((a, b) => a.fullName.localeCompare(b.fullName))
    const size = Math.min(100, Math.max(1, params.pageSize ?? 25))
    const page = Math.max(1, params.page ?? 1)
    return {
      items: todos.slice((page - 1) * size, page * size).map((p) => this.personaDePuerta(p)),
      total: todos.length,
    }
  }

  /** Como `DoorService.WalkInAsync`: solo con `walk_ins` en el evento; agrega y registra la entrada. */
  async doorWalkIn(eventId: string, body: DoorWalkInRequest): Promise<DoorCheckInResponse> {
    await this.delay()
    if (!currentMockIdentity().roles.includes(ROLES.checkInWrite))
      throw new ApiError(FORBIDDEN_MESSAGE, 403)
    const fullName = body.fullName.trim()
    const idNumber = body.idNumber.trim()
    if (!fullName || !idNumber || fullName.length > 120 || idNumber.length > 30)
      throw rechazo('DOOR_INVALID', 400)
    const dueno = this.findEvento(this.padronDe(eventId))
    if (!dueno.modules?.includes('walk_ins')) throw rechazo('DOOR_WALK_INS_CLOSED')
    const id = MockApiClient.idNormalizado(idNumber)
    const padron = this.raffleParticipants[this.padronDe(eventId)] ?? []
    let persona = padron.find(
      (p) => id !== null && MockApiClient.idNormalizado(p.employeeCode) === id,
    )
    if (!persona) {
      if (body.authorizeOverLimit) {
        if (!currentMockIdentity().roles.includes(ROLES.rafflesWrite))
          throw new ApiError(FORBIDDEN_MESSAGE, 403)
      } else {
        const tope = getPlanDefinition(this.currentAccountRecord().plan).limits
          .maxParticipantsPerRaffle
        if (tope !== null && padron.length >= tope) throw rechazo('DOOR_CAPACITY_REACHED')
      }
      await this.importarPadron(eventId, {
        participants: [{ fullName, employeeCode: idNumber, email: body.email?.trim() || null }],
        markCheckedIn: false,
        source: 'door',
      })
      persona = (this.raffleParticipants[this.padronDe(eventId)] ?? []).find(
        (p) => MockApiClient.idNormalizado(p.employeeCode) === id,
      )
    }
    if (!persona) throw rechazo('DOOR_INVALID', 400)
    return this.doorCheckIn(eventId, {
      participantId: persona.id,
      doorId: body.doorId ?? null,
      method: 'manual',
    })
  }

  async doorSummary(eventId: string): Promise<DoorSummary> {
    await this.delay()
    const padron = this.raffleParticipants[this.padronDe(eventId)] ?? []
    const entraron = padron.filter((p) => p.checkedIn)
    const contar = (clave: (p: RaffleParticipantItem) => string) =>
      Object.entries(
        entraron.reduce<Record<string, number>>((acc, p) => {
          acc[clave(p)] = (acc[clave(p)] ?? 0) + 1
          return acc
        }, {}),
      )
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count)
    return {
      registered: padron.length,
      checkedIn: entraron.length,
      checkedInUnique: entraron.length,
      currentlyInside: entraron.length,
      checkedOutTotal: 0,
      byDoor: contar((p) => p.checkedInDoorName ?? 'Sin puerta'),
      byOperator: contar((p) => p.checkedInByName ?? 'Sin registrar'),
      byHour: [],
      byHost: [],
      byMethod: [],
    }
  }

  async doorArrivals(eventId: string): Promise<DoorArrivalsResponse> {
    return this.doorSummary(eventId)
  }

  async doorCheckOut(eventId: string, body: DoorCheckInRequest): Promise<DoorCheckInResponse> {
    await this.delay()
    if (!currentMockIdentity().roles.includes(ROLES.checkInWrite))
      throw new ApiError(FORBIDDEN_MESSAGE, 403)
    const codigo = (body.participantId ?? body.code ?? '').trim()
    if (!codigo) throw rechazo('DOOR_INVALID', 400)
    const padron = this.raffleParticipants[this.padronDe(eventId)] ?? []
    const id = MockApiClient.idNormalizado(codigo)
    const coinciden = padron.filter(
      (p) =>
        p.id === codigo ||
        p.qrCode === codigo ||
        p.ticketNumber === codigo ||
        (id !== null && MockApiClient.idNormalizado(p.employeeCode) === id),
    )
    if (coinciden.length === 0) {
      return { status: 'not_found', person: null, checkInId: null, candidates: [] }
    }
    if (coinciden.length > 1) {
      return {
        status: 'ambiguous',
        person: null,
        checkInId: null,
        candidates: coinciden.map((p) => this.personaDePuerta(p)),
      }
    }
    const p = coinciden[0]
    if (!p.checkedIn) {
      return {
        status: 'not_inside',
        person: this.personaDePuerta(p),
        checkInId: null,
        candidates: [],
      }
    }
    return {
      status: 'exited',
      person: { ...this.personaDePuerta(p), insideEvent: false },
      checkInId: crypto.randomUUID(),
      candidates: [],
      insideEvent: false,
      checkedOutAt: new Date().toISOString(),
    }
  }

  private batchIdempotency = new Map<string, Map<string, BatchCheckInResponse['results'][number]>>()

  async batchCheckIn(eventId: string, body: BatchCheckInRequest): Promise<BatchCheckInResponse> {
    let seen = this.batchIdempotency.get(eventId)
    if (!seen) {
      seen = new Map()
      this.batchIdempotency.set(eventId, seen)
    }
    const results: BatchCheckInResponse['results'] = []
    for (const item of body.items) {
      if (item.idempotencyKey && seen.has(item.idempotencyKey)) {
        const prev = seen.get(item.idempotencyKey)!
        results.push({
          ...prev,
          status: 'duplicate',
        })
        continue
      }
      const req: DoorCheckInRequest = {
        code: item.code ?? null,
        participantId: item.attendeeId ?? null,
        doorId: item.doorId ?? null,
        method: item.method,
      }
      const res =
        item.action === 'out'
          ? await this.doorCheckOut(eventId, req)
          : await this.doorCheckIn(eventId, req)
      const mappedStatus: BatchCheckInResponse['results'][number]['status'] =
        res.status === 'not_inside' || res.status === 'ambiguous' || res.status === 'not_registered'
          ? 'invalid'
          : res.status
      const entry: BatchCheckInResponse['results'][number] = {
        idempotencyKey: item.idempotencyKey,
        status: mappedStatus,
        checkInId: res.checkInId,
        effectiveAt: item.actionAt,
        errorCode: null,
        detail: res.detail ?? null,
      }
      if (item.idempotencyKey) {
        seen.set(item.idempotencyKey, entry)
      }
      results.push(entry)
    }
    return { results }
  }

  private doorAssignments: Record<string, DoorAssignment[]> = {}

  async listDoorAssignments(eventId: string): Promise<DoorAssignment[]> {
    await this.delay()
    return structuredClone(this.doorAssignments[eventId] ?? [])
  }

  async createDoorAssignment(
    eventId: string,
    body: CreateDoorAssignmentRequest,
  ): Promise<DoorAssignment> {
    await this.delay()
    const item: DoorAssignment = {
      id: crypto.randomUUID(),
      eventId,
      userId: body.userId,
      doorId: body.doorId ?? null,
      role: body.role,
      expiresAt: body.expiresAt ?? new Date(Date.now() + 4 * 3600_000).toISOString(),
      revokedAt: null,
      createdAt: new Date().toISOString(),
    }
    ;(this.doorAssignments[eventId] ??= []).push(item)
    return structuredClone(item)
  }

  async revokeDoorAssignment(eventId: string, assignmentId: string): Promise<void> {
    await this.delay()
    const lista = this.doorAssignments[eventId] ?? []
    const item = lista.find((a) => a.id === assignmentId)
    if (item) item.revokedAt = new Date().toISOString()
  }

  // shortcut: la biblioteca del mock vive en memoria y sus archivos como blob del navegador.
  private accountAssets: AccountAsset[] = []
  /** Plantilla de pantallas por cuenta (en el mock hay una sola cuenta de trabajo y las demás por id). */
  private screenTemplates = new Map<
    string,
    { template: Record<string, unknown>; updatedAt: string }
  >()

  private screenTemplateOf(accountId: string): ScreenTemplateResponse {
    const found = this.screenTemplates.get(accountId)
    if (!found) return { template: null, updatedAt: null, customScreen: null }
    const key = found.template.pantallaPropia
    return {
      template: structuredClone(found.template),
      updatedAt: found.updatedAt,
      customScreen: typeof key === 'string' ? key : null,
    }
  }

  /** Como `ScreenTemplateRules.Normalize`: objeto de hasta 16 KB y clave de pantalla a la medida válida. */
  private normalizeScreenTemplate(
    template: Record<string, unknown>,
    customScreen: string | null,
  ): Record<string, unknown> {
    if (customScreen !== null && !/^[a-z0-9][a-z0-9-]{0,39}$/.test(customScreen))
      throw new ApiError(
        'La pantalla a la medida lleva solo minúsculas, números y guiones (hasta 40).',
        400,
      )
    const { pantallaPropia: _quitada, ...resto } = template
    void _quitada
    const limpia = customScreen === null ? resto : { ...resto, pantallaPropia: customScreen }
    if (JSON.stringify(limpia).length > 16 * 1024)
      throw new ApiError('La plantilla admite hasta 16 KB.', 400)
    return structuredClone(limpia)
  }

  async getScreenTemplate(): Promise<ScreenTemplateResponse> {
    await this.delay()
    return this.screenTemplateOf(this.currentAccountRecord().id)
  }

  async saveScreenTemplate(template: Record<string, unknown>): Promise<ScreenTemplateResponse> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const id = this.currentAccountRecord().id
    // La empresa no cambia su pantalla a la medida: se queda la asignada.
    const asignada = this.screenTemplateOf(id).customScreen
    this.screenTemplates.set(id, {
      template: this.normalizeScreenTemplate(template, asignada),
      updatedAt: new Date().toISOString(),
    })
    return this.screenTemplateOf(id)
  }

  async getAccountScreenTemplate(accountId: string): Promise<ScreenTemplateResponse> {
    await this.delay()
    this.assertPlatformAdmin()
    return this.screenTemplateOf(accountId)
  }

  async saveAccountScreenTemplate(
    accountId: string,
    template: Record<string, unknown>,
  ): Promise<ScreenTemplateResponse> {
    await this.delay()
    this.assertPlatformAdmin()
    if (!this.platformAccounts.some((a) => a.id === accountId))
      throw new ApiError('La cuenta no existe.', 404)
    const clave = template.pantallaPropia
    this.screenTemplates.set(accountId, {
      template: this.normalizeScreenTemplate(template, typeof clave === 'string' ? clave : null),
      updatedAt: new Date().toISOString(),
    })
    return this.screenTemplateOf(accountId)
  }

  private readonly accountFeatureOverrides = new Map<string, Map<string, boolean>>()

  async listAccountFeatureSwitches(
    accountId: string,
  ): Promise<{ key: string; enabled: boolean; scope: 'global' | 'account' }[]> {
    await this.delay()
    this.assertPlatformAdmin()
    const map = new Map<string, { key: string; enabled: boolean; scope: 'global' | 'account' }>()
    for (const s of this.featureSwitches) {
      map.set(s.key, { key: s.key, enabled: s.enabled, scope: 'global' })
    }
    const overrides = this.accountFeatureOverrides.get(accountId)
    if (overrides) {
      for (const [k, v] of overrides.entries()) {
        map.set(k, { key: k, enabled: v, scope: 'account' })
      }
    }
    return [...map.values()].sort((a, b) => a.key.localeCompare(b.key))
  }

  async setAccountFeatureSwitch(
    accountId: string,
    key: string,
    enabled: boolean,
  ): Promise<{ key: string; enabled: boolean; scope: 'global' | 'account' }> {
    await this.delay()
    this.assertPlatformAdmin()
    const clean = key.trim().toLowerCase()
    if (!isWellFormedSwitchKey(clean))
      throw new ApiError('La clave del interruptor no es válida.', 400)
    const overrides = this.accountFeatureOverrides.get(accountId) ?? new Map<string, boolean>()
    overrides.set(clean, enabled)
    this.accountFeatureOverrides.set(accountId, overrides)
    this.persistState()
    return { key: clean, enabled, scope: 'account' }
  }

  async clearAccountFeatureSwitch(accountId: string, key: string): Promise<void> {
    await this.delay()
    this.assertPlatformAdmin()
    this.accountFeatureOverrides.get(accountId)?.delete(key.trim().toLowerCase())
    this.persistState()
  }

  async listAccountAssets(): Promise<AccountAsset[]> {
    await this.delay()
    return structuredClone(this.accountAssets)
  }

  /** Como `AccountAssetService.UploadAsync`: tipografía o imagen según la clase, y nombre corto. */
  async uploadAccountAsset(
    kind: AccountAsset['kind'],
    name: string,
    file: File,
  ): Promise<AccountAsset> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const esFuente = /\.(woff2?|otf|ttf)$/i.test(file.name)
    const esImagen = /^image\/(png|jpeg|webp)$/.test(file.type)
    if (kind === 'font' ? !esFuente : !esImagen) throw rechazo('FILE_TYPE_NOT_ALLOWED', 400)
    if (kind === 'font' && file.size > 2 * 1024 * 1024)
      throw new ApiError('El archivo supera el tamaño máximo permitido de 2 MB.', 400)
    const nombre = name.trim() || file.name.replace(/\.[^.]+$/, '')
    if (nombre.length > 80) throw new ApiError('El nombre debe tener entre 1 y 80 caracteres.', 400)
    const asset: AccountAsset = {
      id: crypto.randomUUID(),
      kind,
      name: nombre,
      contentType: file.type || 'application/octet-stream',
      url: URL.createObjectURL(file),
      createdAt: new Date().toISOString(),
    }
    this.accountAssets.push(asset)
    return structuredClone(asset)
  }

  async deleteAccountAsset(id: string): Promise<void> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    if (!this.accountAssets.some((a) => a.id === id))
      throw new ApiError('El archivo no está en la biblioteca.', 404)
    this.accountAssets = this.accountAssets.filter((a) => a.id !== id)
  }

  async setPlatformAccountEnabled(accountId: string, enabled: boolean): Promise<PlatformAccount> {
    await this.delay()
    this.assertPlatformAdmin()
    const account = this.platformAccounts.find((a) => a.id === accountId)
    if (!account) throw new ApiError('La cuenta no existe.', 404)
    if (!enabled && accountId === '00000000-0000-0000-0000-000000000001') {
      throw new ApiError('La cuenta principal de la plataforma no se puede suspender.', 409)
    }
    account.status = enabled ? 'Active' : 'Suspended'
    return structuredClone({ ...account, eventsCount: null })
  }

  /** Como el servicio: soft-delete del evento; con él se va su sorteo, en cualquier estado. */
  async deleteEvento(eventId: string): Promise<void> {
    await this.delay()
    if (!currentMockIdentity().roles.includes(ROLES.eventsDelete)) {
      throw new ApiError(FORBIDDEN_MESSAGE, 403)
    }
    this.findEvento(eventId)
    if (this.eventos.some((e) => e.parentEventId === eventId)) throw rechazo('EVENT_HAS_RAFFLES')
    this.eventos = this.eventos.filter((e) => e.id !== eventId)
    this.raffles = this.raffles.filter((r) => r.eventId !== eventId)
    this.prizeWheels().deleteByEvent(eventId)
    this.persistState()
  }

  /** Como `FeatureSwitchService.ListAsync`: las filas guardadas, solo para `platform:staff`. */
  async listFeatureSwitches(): Promise<FeatureSwitchResponse[]> {
    await this.delay()
    if (!currentMockIdentity().roles.includes(ROLES.platformStaff)) {
      throw new ApiError(FORBIDDEN_MESSAGE, 403)
    }
    return structuredClone(this.featureSwitches)
  }

  /**
   * Como `FeatureSwitchService.SetAsync`: `feature-switches:write`, la forma de la clave y nunca si
   * existe; la fila queda a nombre de quien llama.
   */
  // ---------- Marca ----------
  // En modo demo la marca vive solo en el navegador (src/lib/branding.ts no sincroniza).

  async getBranding(): Promise<BrandingResponse> {
    throw new ApiError('La marca del servidor no existe en modo demo.', 404)
  }

  async updateBranding(): Promise<void> {}

  async updateEventBranding(): Promise<void> {}

  async setFeatureSwitch(key: string, body: SetFeatureSwitchRequest): Promise<void> {
    await this.delay()
    const identity = currentMockIdentity()
    if (!identity.roles.includes(ROLES.featureSwitchesWrite)) {
      throw new ApiError(FORBIDDEN_MESSAGE, 403)
    }
    if (!isWellFormedSwitchKey(key)) {
      throw rechazo('feature_switch.invalid_key', 400)
    }
    const row: FeatureSwitchResponse = {
      key,
      enabled: body.enabled,
      changedById: identity.sub,
      changedByName: identity.nombre,
      changedAt: new Date().toISOString(),
    }
    this.featureSwitches = [...this.featureSwitches.filter((r) => r.key !== key), row]
    this.persistState()
  }

  /** La fecha de hoy como la compara el servicio: `YYYY-MM-DD`, en UTC. */
  private today(): string {
    return this.now().slice(0, 10)
  }

  private async delay(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, LATENCY_MS))
  }

  private newId(prefix: string): string {
    this.sequence += 1
    return `${prefix}-${this.sequence}`
  }

  private now(): string {
    return new Date().toISOString()
  }

  private findEvento(id: string): EventoDetail {
    const evento = this.eventos.find((e) => e.id === id)
    if (!evento) throw new ApiError('Evento no encontrado.', 404)
    return evento
  }

  private assertEditable(evento: EventoDetail): void {
    if (evento.status === 'closed' || evento.status === 'cancelled') {
      throw new ApiError('El evento está cerrado o cancelado y no admite cambios.', 409)
    }
  }

  // ---------- Eventos ----------

  /**
   * Como el servicio (spec convocatorias/10 §4): de un día antes de empezar a un día después de
   * terminar, por fecha UTC, sin los cancelados, y solo los campos del selector.
   */
  async listDoorEvents(): Promise<DoorEventResponse[]> {
    await this.delay()
    const shift = (date: string, days: number) => {
      const d = new Date(`${date.slice(0, 10)}T00:00:00Z`)
      d.setUTCDate(d.getUTCDate() + days)
      return d.toISOString().slice(0, 10)
    }
    const today = this.now().slice(0, 10)
    return this.eventos
      .filter(
        (e) =>
          e.status !== 'cancelled' &&
          (e.status === 'in_progress' ||
            (shift(e.startDate, -1) <= today && today <= shift(e.endDate, 1))),
      )
      .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.name.localeCompare(b.name))
      .map((e) => ({
        id: e.id,
        name: e.name,
        startDate: e.startDate,
        endDate: e.endDate,
        cities: structuredClone(e.cities),
      }))
  }

  async listEventos(params: ListEventosParams): Promise<PagedResponse<EventoListItem>> {
    await this.delay()
    if (params.active !== undefined && params.status) {
      throw new ApiError('Los filtros "status" y "active" son mutuamente excluyentes.', 400)
    }
    let items = [...this.eventos]
    if (params.type) items = items.filter((e) => e.type === params.type)
    if (params.status) items = items.filter((e) => e.status === params.status)
    assertVisibility(params.visibility)
    if (params.visibility) items = items.filter((e) => e.visibility === params.visibility)
    if (params.active !== undefined) {
      const activos = new Set(['planning', 'in_progress'])
      items = items.filter((e) => activos.has(e.status) === params.active)
    }
    if (params.startDateFrom) items = items.filter((e) => e.startDate >= params.startDateFrom!)
    if (params.startDateTo) items = items.filter((e) => e.startDate <= params.startDateTo!)

    if (params.searchTerm) {
      const term = params.searchTerm.toLowerCase()
      items = items.filter((e) => e.name.toLowerCase().includes(term))
    }

    const field = params.sortField || 'startDate'
    const order = params.sortOrder || (params.sortField ? 'asc' : 'desc')

    const STATUS_ORDER: Record<string, number> = {
      planning: 1,
      in_progress: 2,
      closed: 3,
      cancelled: 4,
    }

    items.sort((a, b) => {
      let cmp = 0
      if (field === 'totalCost') {
        const costA = a.totalCost
        const costB = b.totalCost
        if (!costA && !costB) cmp = 0
        else if (!costA) cmp = 1
        else if (!costB) cmp = -1
        else if (costA.currency !== costB.currency) {
          cmp = costA.currency === 'USD' ? -1 : 1
        } else {
          cmp = order === 'asc' ? costA.amount - costB.amount : costB.amount - costA.amount
        }
      } else {
        let valA: unknown
        let valB: unknown
        if (field === 'status') {
          valA = STATUS_ORDER[a.status] || 99
          valB = STATUS_ORDER[b.status] || 99
        } else {
          valA = a[field as keyof typeof a] ?? ''
          valB = b[field as keyof typeof b] ?? ''
        }

        if (typeof valA === 'string' && typeof valB === 'string') {
          cmp = valA.localeCompare(valB)
        } else if (typeof valA === 'number' && typeof valB === 'number') {
          cmp = valA - valB
        }
        if (order === 'desc') cmp = -cmp
      }

      if (cmp !== 0) return cmp
      const dateCmp = b.createdAt.localeCompare(a.createdAt)
      if (dateCmp !== 0) return dateCmp
      return a.id.localeCompare(b.id)
    })

    const page = params.page ?? 1
    const pageSize = params.pageSize ?? 20
    const slice = items.slice((page - 1) * pageSize, page * pageSize)
    return {
      total: items.length,
      page,
      pageSize,
      items: slice.map((e) => ({
        id: e.id,
        type: e.type,
        name: e.name,
        status: e.status,
        visibility: e.visibility,
        startDate: e.startDate,
        endDate: e.endDate,
        startTime: e.startTime ?? null,
        modules: e.modules ?? null,
        endTime: e.endTime ?? null,
        language: e.language,
        invitedCount: e.invitedCount,
        estimatedBudget: e.estimatedBudget,
        externalUrl: e.externalUrl,
        cover: e.images?.find((img) => img.kind === 'Cover') ?? null,
        totalCost: e.totalCost,
        seatingLayout: e.seatingLayout ?? null,
        cities: e.cities,
        createdAt: e.createdAt,
        updatedAt: e.updatedAt,
      })),
    }
  }

  async getEvento(id: string): Promise<EventoDetail> {
    await this.delay()
    return structuredClone(this.findEvento(id))
  }

  async createEvento(body: CreateEventoRequest): Promise<string> {
    await this.delay()
    assertVisibility(body.visibility)
    assertTimeZone(body.timeZone)
    const seatingLayout = montajeDelSalon(body.seatingLayout)
    // Como `EventService.CreateAsync`: el padre es un evento de la cuenta y no un sorteo de otro.
    if (body.parentEventId) {
      const padre = this.eventos.find((e) => e.id === body.parentEventId)
      if (!padre || padre.parentEventId) throw rechazo('EVENT_PARENT_INVALID', 400)
    }
    const id = this.newId('ev')

    this.eventos.unshift({
      id,
      type: body.type,
      name: body.name,
      startDate: body.startDate,
      endDate: body.endDate,
      startTime: body.startTime ?? null,
      endTime: body.endTime ?? null,
      modules: body.modules ?? null,
      status: 'planning',
      // Sin visibilidad nace privado, como en el servicio.
      visibility: body.visibility ?? 'private',
      // Sin idioma se crea en español: es opcional en el cuerpo y obligatorio en la columna.
      language: body.language ?? 'es',
      externalUrl: body.externalUrl ?? null,
      invitedCount: body.invitedCount ?? null,
      estimatedBudget: body.estimatedBudget ?? null,
      description: body.description ?? null,
      totalCost: null,
      cancellationReason: null,
      seatingLayout,
      parentEventId: body.parentEventId ?? null,
      cities: [
        {
          id: this.newId('ciu'),
          name: body.city,
          country: body.country,
          date: body.startDate,
          displayOrder: 1,
          timeZone: body.timeZone,
        },
      ],
      createdAt: this.now(),
      updatedAt: this.now(),
    })
    this.persistState()
    return id
  }

  async updateEvento(id: string, body: UpdateEventoRequest): Promise<EventoDetail> {
    await this.delay()
    const evento = this.findEvento(id)
    this.assertEditable(evento)
    // El PATCH reemplaza la representación editable completa, así que un idioma nulo borraría
    // el guardado. Se rechaza con el mismo código y estado que el servicio.
    if (!body.language) throw rechazo('EVENT_LANGUAGE_REQUIRED', 400)
    assertVisibility(body.visibility)
    Object.assign(evento, {
      name: body.name,
      startDate: body.startDate,
      endDate: body.endDate,
      startTime: body.startTime ?? null,
      endTime: body.endTime ?? null,
      // Como el servicio: sin lista, queda la que tenía.
      modules: body.modules ?? evento.modules ?? null,
      language: body.language,
      // El único campo que omitir no borra: sin valor, queda la visibilidad que tenía.
      visibility: body.visibility ?? evento.visibility,
      // Como en el servicio (ADR-0009), omitir cualquiera de estos lo borra.
      externalUrl: body.externalUrl ?? null,
      invitedCount: body.invitedCount ?? null,
      estimatedBudget: body.estimatedBudget ?? null,
      description: body.description ?? null,
      seatingLayout: montajeDelSalon(body.seatingLayout),
      updatedAt: this.now(),
    })
    this.persistState()
    return structuredClone(evento)
  }

  async iniciarEvento(id: string): Promise<EventoDetail> {
    await this.delay()
    const evento = this.findEvento(id)
    if (evento.status !== 'planning') {
      throw new ApiError('Solo un evento en planificación puede iniciarse.', 409)
    }
    evento.status = 'in_progress'
    evento.updatedAt = this.now()
    this.persistState()
    return structuredClone(evento)
  }

  async cerrarEvento(id: string): Promise<EventoDetail> {
    await this.delay()
    const evento = this.findEvento(id)
    if (evento.status !== 'in_progress') {
      throw new ApiError('Solo un evento en progreso puede cerrarse.', 409)
    }
    evento.totalCost = null
    evento.status = 'closed'
    evento.updatedAt = this.now()
    this.persistState()
    return structuredClone(evento)
  }

  async cancelarEvento(id: string, razon: string): Promise<EventoDetail> {
    await this.delay()
    const evento = this.findEvento(id)
    this.assertEditable(evento)
    evento.status = 'cancelled'
    evento.cancellationReason = razon
    evento.updatedAt = this.now()
    this.persistState()
    return structuredClone(evento)
  }

  async uploadEventoImage(
    eventId: string,
    file: File,
    kind: 'Cover' | 'Gallery',
  ): Promise<EventoImage> {
    await this.delay()
    const evento = this.findEvento(eventId)

    // Validar tipo de archivo
    const isAllowed =
      ['image/jpeg', 'image/png', 'image/webp'].includes(file.type || '') ||
      file.name.toLowerCase().endsWith('.jpg') ||
      file.name.toLowerCase().endsWith('.jpeg') ||
      file.name.toLowerCase().endsWith('.png') ||
      file.name.toLowerCase().endsWith('.webp')

    if (!isAllowed) {
      throw rechazo('FILE_TYPE_NOT_ALLOWED', 400)
    }

    if (!evento.images) evento.images = []

    if (kind === 'Gallery') {
      const galleryCount = evento.images.filter((img) => img.kind === 'Gallery').length
      if (galleryCount >= 20) {
        throw rechazo('EVENT_GALLERY_IMAGE_LIMIT_REACHED', 400)
      }
    }

    // Si es Cover, reemplazamos la anterior
    if (kind === 'Cover') {
      evento.images = evento.images.filter((img) => img.kind !== 'Cover')
    }

    const image: EventoImage = {
      id: this.newId('img'),
      storedFileId: this.newId('file'),
      fileName: file.name,
      contentType: file.type || 'image/jpeg',
      sizeBytes: file.size,
      createdAt: this.now(),
      kind,
      missing: false,
    }

    evento.images.push(image)
    evento.updatedAt = this.now()
    return image
  }

  async listEventoImages(eventId: string, kind?: 'Cover' | 'Gallery'): Promise<EventoImage[]> {
    await this.delay()
    const evento = this.findEvento(eventId)
    let list = evento.images ?? []
    if (kind) {
      list = list.filter((img) => img.kind === kind)
    }
    return structuredClone(list)
  }

  async deleteEventoImage(eventId: string, imageId: string): Promise<void> {
    await this.delay()
    const evento = this.findEvento(eventId)
    if (!evento.images) evento.images = []
    const origLen = evento.images.length
    evento.images = evento.images.filter((img) => img.id !== imageId)
    if (evento.images.length === origLen) {
      throw new ApiError('Imagen no encontrada.', 404)
    }
    evento.updatedAt = this.now()
  }

  // ---------- Cartelera pública (convocatorias-service) ----------

  /**
   * La vista recortada que republica convocatorias: el listado solo trae eventos públicos y
   * activos; el detalle también sirve los cerrados. Un privado, un cancelado y uno desconocido
   * son el mismo 404. El mock no modela la ventana de inscripción, así que siempre está abierta,
   * que es lo que el servicio responde cuando no hay fila.
   */
  async listPublicEventos(): Promise<PublicEvento[]> {
    await this.delay()
    return this.eventos
      .filter(
        (e) => e.visibility === 'public' && (e.status === 'planning' || e.status === 'in_progress'),
      )
      .map((e) => this.toPublicEvento(e))
  }

  async getPublicEvento(id: string): Promise<PublicEventoDetail> {
    await this.delay()
    const evento = this.eventos.find((e) => e.id === id)
    if (!evento || evento.visibility !== 'public' || evento.status === 'cancelled') {
      throw new ApiError('Evento no encontrado.', 404, undefined, 'PUBLIC_EVENT_NOT_FOUND')
    }
    return {
      ...this.toPublicEvento(evento),
      description: evento.description ?? null,
      organizer: null,
      registrationType: evento.registrationType ?? null,
    }
  }

  private toPublicEvento(e: EventoDetail): PublicEvento {
    return {
      id: e.id,
      name: e.name,
      type: e.type,
      language: e.language ?? 'es',
      startDate: e.startDate,
      endDate: e.endDate,
      externalUrl: e.externalUrl ?? null,
      // Sin reordenar, como el servicio: el orden es el que tiene el evento.
      cities: e.cities.map((c) => ({
        name: c.name,
        country: c.country,
        date: c.date ?? null,
        displayOrder: c.displayOrder ?? null,
      })),
      registrationOpen: this.registrationWindows.get(e.id)?.open ?? true,
    }
  }

  // ---------- Portal de registro (convocatorias-service) ----------
  // El mock no manda correos, así que no hay tokens reales. Estos enlaces abren cada estado:
  //   /publico/registro#t=demo-publico  evento público, sin datos precargados
  //   /publico/registro#t=demo-privado  evento privado, con los datos del invitado
  //   /publico/registro#t=demo-cerrado  409 REGISTRATIONS_CLOSED
  //   /publico/baja#u=demo-baja         da de baja al primer contacto con correo
  //   /publico/entrada/<MOCK_DEMO_QR>   una entrada ya emitida
  //   un token que termine en -limite   429 RATE_LIMITED
  // Cualquier otro token es el 404 del servicio, que no dice por qué.

  /** qrCode → la inscripción. Un reenvío del mismo correo al mismo evento devuelve la misma. */
  private portalRegistrations = new Map<
    string,
    {
      reference: string
      qrCode: string
      eventId: string
      email: string
      name: string
      company: string | null
    }
  >()

  async resolveRegistration(token: string): Promise<ResolvedInvitationResponse> {
    await this.delay()
    const { evento, privado } = this.portalTokenEvent(token)
    const invitado = privado ? this.contacts.find((c) => c.email) : undefined
    return {
      event: this.portalEventDetail(evento),
      // Solo en un evento privado: un token público está hecho para reenviarse.
      prefill: invitado
        ? { firstName: invitado.firstName, lastName: invitado.lastName, email: invitado.email! }
        : null,
    }
  }

  async register(body: PublicRegisterRequest): Promise<PublicRegistrationResponse> {
    await this.delay()
    for (const [campo, valor] of [
      ['FirstName', body.firstName],
      ['LastName', body.lastName],
      ['Email', body.email],
    ] as const) {
      if (!valor?.trim()) throw rechazoDeCampo(campo, `El campo [${campo}] es obligatorio.`)
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())) {
      throw rechazoDeCampo('Email', 'El correo no tiene un formato válido.')
    }
    // Como convocatorias: el teléfono tiene que ser uno que el CRM acepte.
    assertTelefono(body.phone)

    // Sin token solo se entra a un evento público, abierto y sin terminar.
    const evento = body.token
      ? this.portalTokenEvent(body.token).evento
      : this.eventos.find(
          (e) => e.id === body.eventId && e.visibility === 'public' && this.portalEventLive(e),
        )
    if (!evento || evento.id !== body.eventId) throw rechazo('PUBLIC_REGISTRATION_NOT_FOUND', 404)

    const email = body.email.trim().toLowerCase()
    if (evento.visibility === 'private') {
      const invitados = (await this.eventParticipants(evento.id, {}))
        .filter((p) => p.origin === 'invited')
        .map((p) => p.email)
      const { correoEnListaBlanca } = await import('@/features/convocatorias/listaBlanca')
      if (!correoEnListaBlanca(evento.id, email, invitados)) {
        throw rechazo('REGISTRATION_NOT_INVITED', 403)
      }
    }
    const existente = [...this.portalRegistrations.values()].find(
      (r) => r.eventId === evento.id && r.email === email,
    )
    const registro = existente ?? {
      reference: `SORTEO360-${new Date().getFullYear()}-${String(++this.sequence).padStart(5, '0')}`,
      qrCode: mockQrCode(),
      eventId: evento.id,
      email,
      name: `${body.firstName.trim()} ${body.lastName.trim()}`,
      company: body.company?.trim() || null,
    }
    this.portalRegistrations.set(registro.qrCode, registro)
    if (!existente) await this.portalRegistrationSideEffects(evento, body, registro.reference)
    // Como el servicio: un reenvío no devuelve los códigos de la entrada.
    if (existente) {
      return {
        alreadyRegistered: true,
        reference: null,
        qrCode: null,
        event: this.portalEventDetail(evento),
      }
    }
    return {
      reference: registro.reference,
      qrCode: registro.qrCode,
      event: this.portalEventDetail(evento),
    }
  }

  /**
   * Lo que el servicio hace tras una inscripción nueva: el contacto se busca por correo en el CRM
   * y se crea si no está (spec convocatorias/06 §4.2). Además la deja en el store local de
   * registros públicos, que es de donde leen Invitados, Check-in y el escáner de la demo.
   */
  private async portalRegistrationSideEffects(
    evento: EventoDetail,
    body: PublicRegisterRequest,
    reference: string,
  ): Promise<void> {
    const email = body.email.trim().toLowerCase()
    if (!this.contacts.some((c) => c.email?.toLowerCase() === email)) {
      const now = this.now()
      this.contacts.push({
        ...this.contactFields(
          {
            firstName: body.firstName.trim(),
            lastName: body.lastName.trim(),
            email,
            phone: body.phone?.trim() || null,
          },
          false,
        ),
        id: this.newId('cnt'),
        classifications: [],
        createdAt: now,
        updatedAt: now,
      })
    }

    const { addRegistro, registrosPublicosGuardados } =
      await import('@/features/convocatorias/store')
    const yaGuardado = registrosPublicosGuardados().some(
      (r) => r.eventoId === evento.id && r.email.trim().toLowerCase() === email,
    )
    if (yaGuardado) return
    addRegistro({
      id: `reg-${evento.id}-${reference}`,
      eventoId: evento.id,
      eventoNombre: evento.name,
      nombre: `${body.firstName.trim()} ${body.lastName.trim()}`,
      empresa: body.company?.trim() || '',
      email,
      tipo: 'Invitado General',
      status: 'REGISTERED',
      score: 60,
    })
    // Un evento con asignación automática le da su silla al inscribirse.
    const { sentarSiEsAutomatico } = await import('@/features/convocatorias/mesas')
    sentarSiEsAutomatico(evento.id, {
      email,
      empresa: body.company?.trim() || '',
      categoria: 'Invitado General',
      fechaRegistro: this.now(),
    })
  }

  async getTicket(qrCode: string): Promise<RegistrationTicketResponse> {
    await this.delay()
    const registro = this.portalRegistration(qrCode)
    const evento = registro && this.eventos.find((e) => e.id === registro.eventId)
    if (!registro || !evento) throw rechazo('PUBLIC_REGISTRATION_NOT_FOUND', 404)
    return {
      reference: registro.reference,
      name: registro.name,
      company: registro.company,
      event: this.portalEventDetail(evento),
    }
  }

  ticketQrUrl(qrCode: string): string {
    return mockQrImage(qrCode)
  }

  /**
   * La inscripción del portal con ese QrCode. La entrada de demo se emite la primera vez que se
   * pide, en el primer evento público abierto, y desde ahí es una inscripción más.
   */
  private portalRegistration(qrCode: string) {
    let registro = this.portalRegistrations.get(qrCode)
    if (!registro && qrCode === MOCK_DEMO_QR) {
      const evento = this.eventos.find((e) => e.visibility === 'public' && this.portalEventLive(e))
      if (evento) {
        registro = {
          reference: `SORTEO360-${new Date().getFullYear()}-00001`,
          qrCode,
          eventId: evento.id,
          email: 'invitado.demo@example.com',
          name: 'Invitado Demo',
          company: 'Agencia Demo',
        }
        this.portalRegistrations.set(qrCode, registro)
      }
    }
    return registro
  }

  async unsubscribe(token: string): Promise<UnsubscribeResponse> {
    await this.delay()
    if (token.endsWith('-limite')) throw rechazo('RATE_LIMITED', 429)
    const contacto = token === 'demo-baja' ? this.contacts.find((c) => c.email) : undefined
    if (!contacto) throw rechazo('PUBLIC_UNSUBSCRIBE_NOT_FOUND', 404)
    // La baja llega al CRM como un opt-out; repetirla no cambia nada.
    this.optedOutIds.add(contacto.id)
    contacto.canBeEmailed = false
    contacto.suppressionReason = 'opted_out'
    const email = contacto.email!
    return { maskedEmail: `${email[0]}***${email.slice(email.indexOf('@'))}` }
  }

  private readonly formSchemas = new Map<string, RegistrationFormSchemaResponse>()
  private readonly registrationApprovals = new Map<string, RegistrationApprovalDecisionResponse>()
  private readonly publicRsvps = new Map<string, SubmitPublicRsvpResponse>()

  private formSchemaKey(eventId: string, participantType = 'general'): string {
    return `${eventId}::${participantType.trim().toLowerCase() || 'general'}`
  }

  async getRegistrationFormSchema(
    eventId: string,
    participantType = 'general',
  ): Promise<RegistrationFormSchemaResponse> {
    await this.delay()
    const key = this.formSchemaKey(eventId, participantType)
    const existing = this.formSchemas.get(key)
    if (existing) return structuredClone(existing)
    const now = new Date().toISOString()
    return {
      id: `schema-${key}`,
      eventId,
      participantType: participantType.trim() || 'general',
      version: 1,
      isActive: true,
      fields: [],
      createdAt: now,
      updatedAt: now,
    }
  }

  async saveRegistrationFormSchema(
    eventId: string,
    body: SaveRegistrationFormSchemaRequest,
  ): Promise<RegistrationFormSchemaResponse> {
    await this.delay()
    const participantType = body.participantType.trim() || 'general'
    const key = this.formSchemaKey(eventId, participantType)
    const prev = this.formSchemas.get(key)
    const now = new Date().toISOString()
    const next: RegistrationFormSchemaResponse = {
      id: prev?.id ?? `schema-${key}`,
      eventId,
      participantType,
      version: (prev?.version ?? 0) + 1,
      isActive: body.isActive ?? true,
      fields: structuredClone(body.fields),
      createdAt: prev?.createdAt ?? now,
      updatedAt: now,
    }
    this.formSchemas.set(key, next)
    return structuredClone(next)
  }

  async getPublicFormSchema(
    eventId: string,
    participantType = 'general',
  ): Promise<RegistrationFormSchemaResponse> {
    return this.getRegistrationFormSchema(eventId, participantType)
  }

  async decideRegistrationApproval(
    eventId: string,
    registrationId: string,
    body: DecideRegistrationApprovalRequest,
  ): Promise<RegistrationApprovalDecisionResponse> {
    await this.delay()
    const decision: RegistrationApprovalDecisionResponse = {
      registrationId,
      approvalStatus: body.status,
      approvalDecidedAt: new Date().toISOString(),
      approvalDecidedBy: 'mock-operator',
      approvalNote: body.note ?? null,
    }
    this.registrationApprovals.set(`${eventId}::${registrationId}`, decision)
    return { ...decision }
  }

  async submitPublicRsvp(body: SubmitPublicRsvpRequest): Promise<SubmitPublicRsvpResponse> {
    await this.delay()
    if (!body.token?.trim()) throw rechazo('PUBLIC_REGISTRATION_NOT_FOUND', 404)
    if (body.token.endsWith('-limite')) throw rechazo('RATE_LIMITED', 429)
    const result: SubmitPublicRsvpResponse = {
      rsvpStatus: body.status,
      rsvpRespondedAt: new Date().toISOString(),
    }
    this.publicRsvps.set(body.token, result)
    return { ...result }
  }

  /** El evento de un token de demostración, con los mismos rechazos que el servicio. */
  private portalTokenEvent(token: string): { evento: EventoDetail; privado: boolean } {
    if (token.endsWith('-limite')) throw rechazo('RATE_LIMITED', 429)
    const privado = token === 'demo-privado'
    const evento =
      token === 'demo-publico' || token === 'demo-cerrado' || privado
        ? this.eventos.find(
            (e) => e.visibility === (privado ? 'private' : 'public') && this.portalEventLive(e),
          )
        : undefined
    if (!evento) throw rechazo('PUBLIC_REGISTRATION_NOT_FOUND', 404)
    if (token === 'demo-cerrado') throw rechazo('REGISTRATIONS_CLOSED', 409)
    return { evento, privado }
  }

  /** Ni cancelado ni cerrado: un token solo vale mientras el evento sigue en pie. */
  private portalEventLive(e: EventoDetail): boolean {
    return e.status === 'planning' || e.status === 'in_progress'
  }

  private portalEventDetail(e: EventoDetail): PublicEventoDetail {
    return {
      ...this.toPublicEvento(e),
      description: e.description ?? null,
      organizer: null,
    }
  }

  // ---------- Ciudades ----------

  async updateCiudad(
    eventoId: string,
    ciudadId: string,
    body: CiudadRequest,
  ): Promise<CiudadResponse> {
    await this.delay()
    const evento = this.findEvento(eventoId)
    this.assertEditable(evento)
    const ciudad = evento.cities.find((c) => c.id === ciudadId)
    if (!ciudad) throw new ApiError('Ciudad no encontrada.', 404)
    assertTimeZone(body.timeZone)
    Object.assign(ciudad, {
      name: body.name,
      country: body.country,
      date: body.date ?? null,
      displayOrder: body.displayOrder ?? ciudad.displayOrder,
      timeZone: body.timeZone,
    })
    evento.updatedAt = this.now()
    return structuredClone(ciudad)
  }

  // ---------- Convocatorias (convocatorias-service) ----------

  async listTemplates(selectable?: boolean): Promise<TemplateListItem[]> {
    await this.delay()
    return structuredClone(
      selectable ? MOCK_TEMPLATES.filter((t) => t.isCampaignSelectable) : MOCK_TEMPLATES,
    )
  }

  async listCampaigns(params: ListCampaignsParams): Promise<PagedResponse<CampaignResponse>> {
    await this.delay()
    const page = Math.max(params.page ?? 1, 1)
    const pageSize = Math.min(Math.max(params.pageSize ?? 20, 1), 100)

    const matches = this.campaigns
      .filter((c) => !params.eventId || c.eventId === params.eventId)
      .filter((c) => !params.state || c.state === params.state)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))

    return {
      items: structuredClone(matches.slice((page - 1) * pageSize, page * pageSize)),
      total: matches.length,
      page,
      pageSize,
    }
  }

  async getCampaign(id: string): Promise<CampaignResponse> {
    await this.delay()
    return structuredClone(this.findCampaign(id))
  }

  async createCampaign(body: CreateCampaignRequest): Promise<CampaignResponse> {
    await this.delay()
    assertCampaignTemplate(body.templateKey, body.language)
    assertDirectMessageRule(body)
    const now = this.now()
    const campaign: CampaignResponse = {
      id: this.newId('camp'),
      eventId: body.eventId,
      subject: body.subject ?? null,
      message: body.message ?? null,
      templateKey: body.templateKey,
      language: body.language,
      state: 'draft',
      recipientCount: 0,
      exclusionCount: 0,
      launchedById: null,
      launchedAt: null,
      sentAt: null,
      createdAt: now,
      updatedAt: now,
    }
    this.campaigns.push(campaign)
    this.campaignRecipients.set(campaign.id, new Set())
    this.campaignExclusions.set(campaign.id, new Map())
    return structuredClone(campaign)
  }

  async updateCampaign(id: string, body: UpdateCampaignRequest): Promise<CampaignResponse> {
    await this.delay()
    const campaign = this.findCampaign(id)
    this.requireDraft(campaign)
    assertCampaignTemplate(
      body.templateKey ?? campaign.templateKey,
      body.language ?? campaign.language,
    )
    assertDirectMessageRule({
      eventId: campaign.eventId,
      templateKey: body.templateKey ?? campaign.templateKey,
      subject: body.subject ?? campaign.subject,
      message: body.message ?? campaign.message,
    })
    if (body.templateKey !== undefined) campaign.templateKey = body.templateKey
    if (body.language !== undefined) campaign.language = body.language
    if (body.subject !== undefined) campaign.subject = body.subject
    if (body.message !== undefined) campaign.message = body.message
    campaign.updatedAt = this.now()
    return structuredClone(campaign)
  }

  /**
   * Igual que `CampaignRepository.SelectRecipientsAsync`: lee el "CRM" (los contactos del
   * propio mock), aditivo e idempotente — un contacto ya destinatario cuenta como
   * `skipped` — y una exclusión se borra sola si el contacto ya es mailable ahora.
   * Las clasificaciones/categorías del filtro no se aplican: el mock de contactos todavía
   * no las modela, así que el filtro siempre trae el directorio entero (comportamiento por
   * omisión válido según la spec 03 §6). `contactIds` sí se aplica: trae solo esos, y un id
   * que no existe no cuenta en `matched`. `contactListId` trae los miembros vivos de una lista
   * de la OPT de quien llama, con el mismo 403 y 404 que las rutas de listas.
   */
  async selectCampaignRecipients(
    id: string,
    body: SelectRecipientsRequest,
  ): Promise<RecipientSelectionResponse> {
    await this.delay()
    const campaign = this.findCampaign(id)
    this.requireDraft(campaign)

    const recipients = this.campaignRecipients.get(id)!
    const exclusions = this.campaignExclusions.get(id)!

    let added = 0
    let excluded = 0
    let skipped = 0
    const excludedByReason: Record<string, number> = {}

    // Las mismas reglas que el validador del servicio: una lista vacía no es "sin filtro".
    if (body.contactIds) {
      if (body.contactIds.length === 0 || body.contactIds.length > 1000) {
        throw rechazoDeCampo('contactIds', 'Elige entre 1 y 1.000 contactos.')
      }
      if (body.classifications?.length || body.companyCategories?.length) {
        throw rechazoDeCampo('contactIds', 'Los contactos elegidos no van junto con un filtro.')
      }
    }
    if (
      body.contactListId &&
      (body.contactIds || body.classifications?.length || body.companyCategories?.length)
    ) {
      throw rechazoDeCampo('contactListId', 'La lista no va junto con contactos ni con un filtro.')
    }
    const deLaLista = body.contactListId
      ? this.liveMembers(await this.findContactList(body.contactListId))
      : null
    const elegidos = body.contactIds ?? deLaLista
    const chosen = elegidos ? new Set(elegidos) : null
    const pool = chosen ? this.contacts.filter((c) => chosen.has(c.id)) : this.contacts

    for (const contact of pool) {
      if (recipients.has(contact.id)) {
        skipped += 1
        continue
      }
      if (contact.canBeEmailed) {
        if (exclusions.delete(contact.id)) {
          // Ya no está excluido: pasa a materializarse como destinatario.
        }
        recipients.add(contact.id)
        added += 1
      } else {
        const reason = contact.suppressionReason ?? 'contact_unavailable'
        if (!exclusions.has(contact.id)) {
          exclusions.set(contact.id, { reason, excludedAt: this.now() })
          excluded += 1
          excludedByReason[reason] = (excludedByReason[reason] ?? 0) + 1
        } else {
          skipped += 1
        }
      }
    }

    campaign.recipientCount = recipients.size
    campaign.exclusionCount = exclusions.size
    campaign.updatedAt = this.now()

    return {
      matched: pool.length,
      added,
      excluded,
      skipped,
      excludedByReason,
      campaign: structuredClone(campaign),
    }
  }

  async launchCampaign(id: string, body: LaunchCampaignRequest): Promise<CampaignResponse> {
    await this.delay()
    const campaign = this.findCampaign(id)
    this.requireDraft(campaign)
    assertCampaignTemplate(campaign.templateKey, campaign.language)

    const recipients = this.campaignRecipients.get(id)!
    if (recipients.size === 0) throw rechazo('CAMPAIGN_HAS_NO_RECIPIENTS', 400)

    const mailable = [...recipients].filter(
      (contactId) => this.contacts.find((c) => c.id === contactId)?.canBeEmailed,
    )
    if (mailable.length === 0) throw rechazo('CAMPAIGN_HAS_NO_MAILABLE_RECIPIENTS', 400)

    if (body.expectedRecipientCount !== recipients.size) {
      throw rechazo('CAMPAIGN_RECIPIENTS_CHANGED', 409)
    }

    campaign.state = 'sending'
    campaign.launchedById = currentMockIdentity().sub
    campaign.launchedAt = this.now()
    campaign.updatedAt = campaign.launchedAt
    // El 202 del servicio: la entrega la termina un worker después, y recién ahí la campaña
    // pasa a `sent` con su `sentAt`. Unos segundos bastan para que la pantalla lo vea cambiar.
    setTimeout(() => {
      if (campaign.state !== 'sending') return
      campaign.state = 'sent'
      campaign.sentAt = this.now()
      campaign.updatedAt = campaign.sentAt
    }, 4000)
    return structuredClone(campaign)
  }

  async cancelCampaign(id: string): Promise<CampaignResponse> {
    await this.delay()
    const campaign = this.findCampaign(id)
    if (campaign.state !== 'draft' && campaign.state !== 'sending') {
      throw rechazo('CAMPAIGN_TRANSITION_NOT_ALLOWED', 409)
    }
    campaign.state = 'cancelled'
    campaign.updatedAt = this.now()
    return structuredClone(campaign)
  }

  /**
   * Como el servicio: solo sobre `sending` o `sent`. El mock no guarda destinatarios
   * rechazados, así que es el caso "sin ninguna fila rechazada": no hace nada y contesta igual.
   */
  async retryCampaignFailed(id: string): Promise<CampaignResponse> {
    await this.delay()
    const campaign = this.findCampaign(id)
    if (campaign.state !== 'sending' && campaign.state !== 'sent') {
      throw rechazo('CAMPAIGN_NOT_SENDING', 409)
    }
    return structuredClone(campaign)
  }

  /**
   * No lee el archivo de verdad — sería reimplementar un parser de xlsx/csv en el
   * navegador para una demostración. Genera filas deterministas por nombre de archivo,
   * en las mismas seis categorías que describe la spec 05 §4, para que la pantalla de
   * revisión tenga algo real que mostrar antes de confirmar.
   */
  async stageCampaignRecipientUpload(id: string, file: File): Promise<RecipientUploadResponse> {
    await this.delay()
    const campaign = this.findCampaign(id)
    this.requireDraft(campaign)

    const rng = mockMulberry32(mockHashString(`${id}:${file.name}:${file.size}`))
    const rowCount = 6 + Math.floor(rng() * 10)
    const rows: RecipientUploadRow[] = []
    const buckets: UploadRowBucket[] = [
      'matched',
      'matched',
      'matched',
      'unmatched',
      'unmatched',
      'suppressed',
      'already_a_recipient',
      'malformed',
    ]

    for (let i = 0; i < rowCount; i++) {
      const bucket = buckets[Math.floor(rng() * buckets.length)]
      const firstName = bucket === 'malformed' ? null : `Invitado${i + 1}`
      const lastName = bucket === 'malformed' ? null : 'Demo'
      rows.push({
        sourceRowNumber: i + 2,
        firstName,
        lastName,
        email:
          bucket === 'malformed' ? null : `invitado${i + 1}.${file.name.length}@demo.example.com`,
        phone: null,
        company: 'Empresa Demo',
        bucket,
        reasonCode:
          bucket === 'suppressed' ? 'opted_out' : bucket === 'malformed' ? 'missing_name' : null,
        contactId:
          bucket === 'matched' || bucket === 'already_a_recipient' ? this.newId('cnt') : null,
        duplicateRowNumbers: null,
        collapsedDuplicates: null,
      })
    }

    const counts = {
      matched: rows.filter((r) => r.bucket === 'matched').length,
      unmatched: rows.filter((r) => r.bucket === 'unmatched').length,
      suppressed: rows.filter((r) => r.bucket === 'suppressed').length,
      alreadyARecipient: rows.filter((r) => r.bucket === 'already_a_recipient').length,
      duplicateInFile: rows.filter((r) => r.bucket === 'duplicate_in_file').length,
      malformed: rows.filter((r) => r.bucket === 'malformed').length,
      collapsedExactDuplicates: 0,
    }

    const pending: RecipientUploadResponse & { rows: RecipientUploadRow[] } = {
      id: this.newId('upl'),
      campaignId: id,
      originalFileName: file.name,
      detectedEncoding: 'utf-8',
      rowCount: rows.length,
      counts,
      confirmableCount: counts.matched + counts.unmatched,
      uploadedAt: this.now(),
      uploadedById: currentMockIdentity().sub,
      confirmedAt: null,
      confirmedById: null,
      rows,
    }
    this.pendingUploads.set(id, pending)
    return structuredClone(pending)
  }

  async confirmCampaignRecipientUpload(id: string): Promise<RecipientUploadResponse> {
    await this.delay()
    this.findCampaign(id)
    const pending = this.pendingUploads.get(id)
    if (!pending) throw rechazo('UPLOAD_NOT_FOUND', 404)

    const recipients = this.campaignRecipients.get(id)!
    for (const row of pending.rows) {
      if (row.bucket === 'unmatched' && row.email) {
        const now = this.now()
        const contact: ContactResponse = {
          id: row.contactId ?? this.newId('cnt'),
          name: `${row.firstName ?? ''} ${row.lastName ?? ''}`.trim(),
          firstName: row.firstName ?? '',
          lastName: row.lastName ?? '',
          email: row.email,
          phone: row.phone,
          createdAt: now,
          updatedAt: now,
          canBeEmailed: true,
          suppressionReason: null,
          classifications: [],
        }
        this.contacts.push(contact)
        recipients.add(contact.id)
      } else if (row.bucket === 'matched' && row.contactId) {
        recipients.add(row.contactId)
      }
    }

    const campaign = this.findCampaign(id)
    campaign.recipientCount = recipients.size
    campaign.updatedAt = this.now()

    // Igual que el `Confirm` real: la respuesta es el lote sin las filas, que solo
    // viajan en la de `stage`.
    const response: RecipientUploadResponse = {
      id: pending.id,
      campaignId: pending.campaignId,
      originalFileName: pending.originalFileName,
      detectedEncoding: pending.detectedEncoding,
      rowCount: pending.rowCount,
      counts: pending.counts,
      confirmableCount: pending.confirmableCount,
      uploadedAt: pending.uploadedAt,
      uploadedById: pending.uploadedById,
      confirmedAt: this.now(),
      confirmedById: currentMockIdentity().sub,
    }
    this.pendingUploads.delete(id)
    return structuredClone(response)
  }

  /**
   * El mock no guarda inscripciones: cuenta como inscritos a los destinatarios de las campañas
   * lanzadas del evento. Como el servicio, exige el evento cancelado y avisa una sola vez.
   */
  async sendCancellationNotice(eventId: string): Promise<CancellationNoticeResponse> {
    await this.delay()
    if (this.findEvento(eventId).status !== 'cancelled') throw rechazo('EVENT_NOT_CANCELLED', 409)
    const notified = this.cancellationNoticeSent.has(eventId)
      ? 0
      : this.campaigns
          .filter((c) => c.eventId === eventId && (c.state === 'sending' || c.state === 'sent'))
          .reduce((total, c) => total + c.recipientCount, 0)
    this.cancellationNoticeSent.add(eventId)
    return { eventId, notified, failed: 0 }
  }

  /**
   * Como `TrackingService`: solo cuentan las campañas lanzadas, y cada persona una vez. Un
   * destinatario que se puede escribir cuenta como entregado; el resto, como suprimido. El
   * mock no guarda inscripciones, así que las de invitación salen de una proporción fija por
   * evento; referidos y entradas libres quedan en cero. La ventana siempre está abierta.
   */
  async getEventTracking(eventId: string): Promise<EventTrackingResponse> {
    await this.delay()
    const launched = this.campaigns.filter((c) => c.eventId === eventId && c.launchedAt)
    const people = new Set(launched.flatMap((c) => [...(this.campaignRecipients.get(c.id) ?? [])]))
    const reachable = [...people].filter(
      (id) => this.contacts.find((c) => c.id === id)?.canBeEmailed,
    ).length
    // Los registrados salen de la misma lista de participantes que muestran las pantallas.
    const participantes = await this.eventParticipants(eventId, {})
    const fromInvitation = participantes.filter(
      (p) => p.registered && p.origin === 'invited',
    ).length
    const referred = participantes.filter((p) => p.registered && p.origin === 'referred').length
    const walkIn = participantes.filter((p) => p.registered && p.origin === 'walk_in').length
    const invited = participantes.filter((p) => p.origin === 'invited').length
    const window = this.registrationWindows.get(eventId)

    return {
      campaigns: launched.map((c) => ({
        id: c.id,
        templateKey: c.templateKey,
        state: c.state,
        sentAt: c.sentAt ?? null,
        recipientCount: c.recipientCount,
        exclusionCount: c.exclusionCount,
      })),
      people: { invited, pendingSend: 0, failed: 0, suppressed: people.size - reachable },
      registrations: {
        total: fromInvitation + referred + walkIn,
        fromInvitation,
        referred,
        walkIn,
      },
      notRegistered: Math.max(0, invited - fromInvitation),
      needsAttention: 0,
      registrationWindow: {
        open: window?.open ?? true,
        closedAt: window?.closedAt ?? null,
        closedById: window?.closedById ?? null,
      },
    }
  }

  /** Como el servicio: cerrar lo ya cerrado conserva la hora y la persona del primer cierre. */
  async closeEventRegistrations(eventId: string): Promise<RegistrationWindowResponse> {
    await this.delay()
    const current = this.registrationWindows.get(eventId)
    if (current && !current.open) return current
    const closed: RegistrationWindowResponse = {
      eventId,
      open: false,
      closedAt: new Date().toISOString(),
      closedById: currentMockIdentity().sub,
      reopenedAt: current?.reopenedAt ?? null,
      reopenedById: current?.reopenedById ?? null,
    }
    this.registrationWindows.set(eventId, closed)
    return closed
  }

  async reopenEventRegistrations(eventId: string): Promise<RegistrationWindowResponse> {
    await this.delay()
    const current = this.registrationWindows.get(eventId)
    if (!current) return { eventId, open: true }
    if (current.open) return current
    const reopened: RegistrationWindowResponse = {
      ...current,
      open: true,
      reopenedAt: new Date().toISOString(),
      reopenedById: currentMockIdentity().sub,
    }
    this.registrationWindows.set(eventId, reopened)
    return reopened
  }

  async listEventParticipants(
    eventId: string,
    params: ListParticipantsParams,
  ): Promise<PagedResponse<ParticipantResponse>> {
    await this.delay()
    return participantsPage(await this.eventParticipants(eventId, params), params)
  }

  /** Por campaña, tenga evento o no: la misma unión que `listEventParticipants` con su id. */
  async listCampaignRecipients(
    id: string,
    params: { page?: number; pageSize?: number },
  ): Promise<PagedResponse<ParticipantResponse>> {
    await this.delay()
    const campaign = this.findCampaign(id)
    return participantsPage(
      await this.eventParticipants(campaign.eventId, { campaignId: id }),
      params,
    )
  }

  async listCampaignExclusions(
    id: string,
    params: { page?: number; pageSize?: number },
  ): Promise<PagedResponse<CampaignExclusionRow>> {
    await this.delay()
    this.findCampaign(id)
    const page = Math.max(params.page ?? 1, 1)
    const pageSize = Math.min(Math.max(params.pageSize ?? 20, 1), 100)
    const rows: CampaignExclusionRow[] = [...(this.campaignExclusions.get(id) ?? [])].map(
      ([contactId, { reason, excludedAt }]) => {
        const contact = this.contacts.find((c) => c.id === contactId)
        return {
          id: `exc-${id}-${contactId}`,
          contactId,
          firstName: contact?.firstName ?? '',
          lastName: contact?.lastName ?? '',
          email: contact?.email ?? null,
          reason,
          excludedAt,
        }
      },
    )
    return {
      items: structuredClone(rows.slice((page - 1) * pageSize, page * pageSize)),
      total: rows.length,
      page,
      pageSize,
    }
  }

  // ---------- Check-in en la puerta (spec convocatorias/09 §3-§5) ----------

  /** registrationId → su check-in, las dos columnas del servicio. Deshacer las borra. */
  private checkIns = new Map<string, { checkedInAt: string; checkedInById: string }>()

  /**
   * Las inscripciones de un evento, una por correo: los invitados inscritos de la demo, que solo
   * se encuentran en la lista porque no tienen entrada, y las del portal, que traen su QrCode.
   */
  private async doorRegistrations(eventId: string): Promise<MockDoorRegistration[]> {
    const byEmail = new Map<string, MockDoorRegistration>()
    for (const p of await this.eventParticipants(eventId, { registered: true })) {
      if (!p.reference) continue
      const email = p.email.trim().toLowerCase()
      byEmail.set(email, {
        registrationId: `reg-${eventId}-${p.reference}`,
        firstName: p.firstName,
        lastName: p.lastName,
        company: p.company ?? null,
        reference: p.reference,
        email,
        qrCode: null,
      })
    }
    for (const r of this.portalRegistrations.values()) {
      if (r.eventId !== eventId) continue
      const [firstName, ...rest] = r.name.split(' ')
      byEmail.set(r.email, {
        registrationId: `reg-${eventId}-${r.reference}`,
        firstName,
        lastName: rest.join(' '),
        company: r.company,
        reference: r.reference,
        email: r.email,
        qrCode: r.qrCode,
      })
    }
    for (const p of this.raffleParticipants[this.padronDe(eventId)] ?? []) {
      const [firstName, ...rest] = p.fullName.trim().split(/\s+/)
      byEmail.set(p.identityKey, {
        registrationId: `reg-${eventId}-${p.id}`,
        firstName: firstName || p.fullName,
        lastName: rest.join(' '),
        company: p.company,
        reference: p.employeeCode || p.qrCode,
        email: p.email ?? '',
        qrCode: p.qrCode,
      })
    }
    return [...byEmail.values()]
  }

  /** Como el `UPDATE … WHERE checked_in_at IS NULL` del servicio: el primero gana y se repite. */
  private stampCheckIn(row: MockDoorRegistration): CheckInResponse {
    const existing = this.checkIns.get(row.registrationId)
    const stamp = existing ?? { checkedInAt: this.now(), checkedInById: currentMockIdentity().sub }
    if (!existing) {
      this.checkIns.set(row.registrationId, stamp)
      this.persistState()
    }
    return {
      registrationId: row.registrationId,
      firstName: row.firstName,
      lastName: row.lastName,
      company: row.company,
      reference: row.reference,
      ...stamp,
      alreadyCheckedIn: Boolean(existing),
    }
  }

  async checkIn(eventId: string, qrCode: string): Promise<CheckInResponse> {
    await this.delay()
    const raw = qrCode?.trim()
    if (!raw) throw rechazoDeCampo('QrCode', 'El campo [QrCode] es obligatorio.')
    if (raw.length > 256) {
      throw rechazoDeCampo('QrCode', 'El campo [QrCode] no debe superar los 256 caracteres.')
    }
    const norm = raw.toLowerCase()
    const matchIn = (evId: string) =>
      (this.raffleParticipants[this.padronDe(evId)] ?? []).find(
        (p) =>
          p.qrCode.toLowerCase() === norm ||
          p.email?.toLowerCase() === norm ||
          (p.employeeCode && p.employeeCode.toLowerCase() === norm),
      )

    const participant = matchIn(eventId)
    if (participant) {
      const alreadyCheckedIn = participant.checkedIn
      const now = participant.checkedInAt ?? this.now()
      participant.checkedIn = true
      participant.checkedInAt = now
      const regId = `reg-${eventId}-${participant.id}`
      if (!this.checkIns.has(regId)) {
        this.checkIns.set(regId, { checkedInAt: now, checkedInById: currentMockIdentity().sub })
      }
      this.persistState()
      const [firstName, ...rest] = participant.fullName.trim().split(/\s+/)
      return {
        registrationId: regId,
        firstName: firstName || participant.fullName,
        lastName: rest.join(' '),
        company: participant.company,
        reference: participant.employeeCode || participant.qrCode,
        checkedInAt: now,
        checkedInById: this.checkIns.get(regId)?.checkedInById ?? currentMockIdentity().sub,
        alreadyCheckedIn,
      }
    }

    for (const [otherEvId] of Object.entries(this.raffleParticipants)) {
      if (otherEvId !== eventId && matchIn(otherEvId)) {
        throw rechazo('CHECK_IN_WRONG_EVENT')
      }
    }

    const registro = this.portalRegistration(raw)
    if (!registro) throw rechazo('CHECK_IN_CODE_NOT_FOUND', 404)
    if (registro.eventId !== eventId) throw rechazo('CHECK_IN_WRONG_EVENT')
    const row = (await this.doorRegistrations(eventId)).find((r) => r.qrCode === raw)!
    return this.stampCheckIn(row)
  }

  async checkInByRegistration(eventId: string, registrationId: string): Promise<CheckInResponse> {
    await this.delay()
    const row = (await this.doorRegistrations(eventId)).find(
      (r) => r.registrationId === registrationId,
    )
    if (row) {
      const p = (this.raffleParticipants[this.padronDe(eventId)] ?? []).find(
        (x) => `reg-${eventId}-${x.id}` === registrationId,
      )
      if (p) {
        p.checkedIn = true
        p.checkedInAt = p.checkedInAt ?? this.now()
      }
      return this.stampCheckIn(row)
    }
    const otro = this.eventos.find(
      (e) => e.id !== eventId && registrationId.startsWith(`reg-${e.id}-`),
    )
    const deOtroEvento =
      otro !== undefined &&
      (await this.doorRegistrations(otro.id)).some((r) => r.registrationId === registrationId)
    throw deOtroEvento ? rechazo('CHECK_IN_WRONG_EVENT') : rechazo('REGISTRATION_NOT_FOUND', 404)
  }

  /** 204 haya o no check-in que borrar; 404 si la inscripción no es de este evento. */
  async undoCheckIn(eventId: string, registrationId: string): Promise<void> {
    await this.delay()
    const rows = await this.doorRegistrations(eventId)
    if (!rows.some((r) => r.registrationId === registrationId)) {
      throw rechazo('REGISTRATION_NOT_FOUND', 404)
    }
    this.checkIns.delete(registrationId)
    const p = (this.raffleParticipants[this.padronDe(eventId)] ?? []).find(
      (x) => `reg-${eventId}-${x.id}` === registrationId,
    )
    if (p) {
      p.checkedIn = false
      p.checkedInAt = null
    }
    this.persistState()
  }

  /**
   * Como el servicio: cada palabra en el nombre, el apellido o la Reference, sin tildes ni
   * mayúsculas, o el correo exacto; los totales sin filtros, y nunca un correo en la respuesta.
   */
  async listDoorRegistrations(
    eventId: string,
    params: ListDoorRegistrationsParams,
  ): Promise<DoorListResponse> {
    await this.delay()
    const rows = await this.doorRegistrations(eventId)
    const fold = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    const search = params.search?.trim() ?? ''
    const words = fold(search).split(/\s+/).filter(Boolean)
    const checkedIn = (id: string) => this.checkIns.has(id)
    const matching = rows
      .filter(
        (r) =>
          !search ||
          r.email === search.toLowerCase() ||
          words.every((w) =>
            [r.firstName, r.lastName, r.reference].some((field) => fold(field).includes(w)),
          ),
      )
      .filter(
        (r) => params.checkedIn === undefined || checkedIn(r.registrationId) === params.checkedIn,
      )
      .sort(
        (a, b) =>
          a.lastName.localeCompare(b.lastName) ||
          a.firstName.localeCompare(b.firstName) ||
          a.reference.localeCompare(b.reference),
      )
    const page = Math.max(params.page ?? 1, 1)
    const pageSize = Math.min(Math.max(params.pageSize ?? 50, 1), 100)
    return {
      totals: {
        registered: rows.length,
        checkedIn: rows.filter((r) => checkedIn(r.registrationId)).length,
      },
      items: matching.slice((page - 1) * pageSize, page * pageSize).map((r) => ({
        registrationId: r.registrationId,
        firstName: r.firstName,
        lastName: r.lastName,
        company: r.company,
        reference: r.reference,
        checkedInAt: this.checkIns.get(r.registrationId)?.checkedInAt ?? null,
      })),
      total: matching.length,
      page,
      pageSize,
    }
  }

  /** Como el servicio: solo los contactos pedidos, lo más reciente primero. */
  async listContactCheckIns(contactIds: string[]): Promise<ContactCheckInResponse[]> {
    await this.delay()
    const pedidos = new Set(contactIds)
    return structuredClone(
      seedContactCheckIns
        .filter((c) => pedidos.has(c.contactId))
        .sort((a, b) => b.checkedInAt.localeCompare(a.checkedInAt)),
    )
  }

  /**
   * Como el servicio: solo campañas lanzadas y los contactos pedidos, lo más reciente primero.
   * Inscrito es una inscripción del portal en el evento con la dirección del contacto.
   */
  async listContactCampaigns(contactIds: string[]): Promise<ContactCampaignResponse[]> {
    await this.delay()
    const { registrosPublicosGuardados } = await import('@/features/convocatorias/store')
    const portal = registrosPublicosGuardados()
    const filas: ContactCampaignResponse[] = []
    for (const campaign of this.campaigns) {
      if (!campaign.launchedAt) continue
      for (const contactId of contactIds) {
        if (!this.campaignRecipients.get(campaign.id)?.has(contactId)) continue
        const email = this.contacts
          .find((c) => c.id === contactId)
          ?.email?.trim()
          .toLowerCase()
        filas.push({
          contactId,
          campaignId: campaign.id,
          eventId: campaign.eventId,
          subject: campaign.subject ?? null,
          launchedAt: campaign.launchedAt,
          sendStatus: campaign.state === 'sending' ? 'pending' : 'handed_off',
          // Como si el proveedor ya hubiera confirmado: en local, sin eventos, sería `sent`.
          deliveryStatus: campaign.state === 'sending' ? null : 'delivered',
          registered: campaign.eventId
            ? portal.some(
                (r) => r.eventoId === campaign.eventId && r.email.trim().toLowerCase() === email,
              )
            : null,
        })
      }
    }
    return filas.sort((a, b) => b.launchedAt.localeCompare(a.launchedAt))
  }

  /** Mismas columnas, BOM, CRLF y comillas que `ParticipantCsv.cs`. */
  async exportEventParticipantsCsv(
    eventId: string,
    params: ListParticipantsParams,
  ): Promise<ParticipantsCsvFile> {
    await this.delay()
    const rows = await this.eventParticipants(eventId, params)
    const escape = (value: string | null | undefined): string => {
      if (!value) return ''
      const cell = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
      return /[",\r\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell
    }
    const columns: [string, (p: ParticipantResponse) => string | null | undefined][] = [
      ['Correo', (p) => p.email],
      ['Nombre', (p) => p.firstName],
      ['Apellido', (p) => p.lastName],
      ['Empresa', (p) => p.company],
      ['Origen', (p) => p.origin],
      ['Estado de envío', (p) => p.sendStatus],
      ['Inscrito', (p) => String(p.registered)],
      ['Fecha de inscripción', (p) => p.registeredAt?.replace(/\.\d+Z$/, 'Z')],
      ['Referencia', (p) => p.reference],
      ['Referido por', (p) => p.referredBy?.name],
      ['Campañas', (p) => p.campaignIds.join(' ')],
      ['Sincronización CRM pendiente', (p) => String(p.crmSyncPending)],
      ['Datos distintos', (p) => String(p.detailsDiffer)],
    ]
    const lines = [
      columns.map(([header]) => escape(header)),
      ...rows.map((row) => columns.map(([, value]) => escape(value(row)))),
    ].map((cells) => cells.join(',') + '\r\n')
    // República Dominicana es siempre UTC-4.
    const today = new Date(Date.now() - 4 * 3_600_000).toISOString().slice(0, 10)
    return {
      blob: new Blob(['﻿', ...lines], { type: 'text/csv;charset=utf-8' }),
      fileName: `convocatoria-${eventId}-${today}.csv`,
    }
  }

  /**
   * Igual que `ParticipantService`: una fila por correo (recortado y en minúsculas) que une los
   * destinatarios de las campañas del evento con las inscripciones, filtrada y ordenada por
   * apellido, nombre y correo. Un borrador solo entra con su `campaignId`. Además de las
   * campañas del mock, siembra los invitados simulados del evento y los registros del portal
   * público, para que la demo no arranque vacía; algunos inscritos traen `detailsDiffer`.
   */
  private async eventParticipants(
    eventId: string | null,
    params: ListParticipantsParams,
  ): Promise<ParticipantResponse[]> {
    const byEmail = new Map<string, ParticipantResponse>()
    const upsert = (row: ParticipantResponse) => {
      const key = row.email.trim().toLowerCase()
      const current = byEmail.get(key)
      if (!current) byEmail.set(key, row)
      else current.campaignIds = [...new Set([...current.campaignIds, ...row.campaignIds])]
    }

    for (const campaign of this.campaigns) {
      if (campaign.eventId !== eventId) continue
      if (campaign.state === 'draft' && params.campaignId !== campaign.id) continue
      if (params.campaignId && params.campaignId !== campaign.id) continue
      for (const contactId of this.campaignRecipients.get(campaign.id) ?? []) {
        const contact = this.contacts.find((c) => c.id === contactId)
        if (!contact?.email) continue
        upsert({
          email: contact.email,
          firstName: contact.firstName,
          lastName: contact.lastName,
          company: contact.companies?.[0]?.name ?? null,
          origin: 'invited',
          sendStatus: campaign.state === 'sent' ? 'handed_off' : 'pending',
          registered: false,
          campaignIds: [campaign.id],
          crmSyncPending: false,
          detailsDiffer: false,
        })
      }
    }

    // Un mensaje directo no tiene evento: ni invitados simulados ni inscritos del portal.
    const evento = eventId ? this.eventos.find((e) => e.id === eventId) : undefined
    if (evento) {
      const [{ invitadosFor, ESTADOS_INSCRITOS }, { registrosPublicosGuardados }] =
        await Promise.all([
          import('@/features/convocatorias/mockParticipants'),
          import('@/features/convocatorias/store'),
        ])
      const portal = registrosPublicosGuardados().filter((r) => r.eventoId === eventId)
      invitadosFor(evento).forEach((invitado, index) => {
        const [firstName, ...rest] = invitado.nombre.split(' ')
        const registered = ESTADOS_INSCRITOS.includes(invitado.status)
        upsert({
          email: invitado.email,
          firstName,
          lastName: rest.join(' '),
          company: invitado.empresa,
          origin: 'invited',
          sendStatus: 'handed_off',
          registered,
          registeredAt: registered ? evento.updatedAt : null,
          reference: registered ? `SORTEO360-2026-${String(index + 1).padStart(5, '0')}` : null,
          campaignIds: [],
          crmSyncPending: false,
          detailsDiffer: registered && index % 7 === 3,
        })
      })
      for (const registro of portal) {
        const [firstName, ...rest] = registro.nombre.split(' ')
        const key = registro.email.trim().toLowerCase()
        const invited = byEmail.get(key)
        if (invited) {
          invited.registered = true
          continue
        }
        upsert({
          email: registro.email,
          firstName,
          lastName: rest.join(' '),
          company: registro.empresa,
          origin: 'walk_in',
          sendStatus: 'none',
          registered: true,
          registeredAt: this.now(),
          campaignIds: [],
          crmSyncPending: false,
          detailsDiffer: false,
        })
      }
    }

    const fold = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    const search = params.search?.trim() ? fold(params.search.trim()) : null
    return [...byEmail.values()]
      .filter((p) => !params.origin || p.origin === params.origin)
      .filter((p) => !params.sendStatus || p.sendStatus === params.sendStatus)
      .filter((p) => params.registered === undefined || p.registered === params.registered)
      .filter((p) => !params.campaignId || p.campaignIds.includes(params.campaignId))
      .filter(
        (p) =>
          !search ||
          fold(p.email).includes(search) ||
          fold(`${p.firstName} ${p.lastName}`).includes(search),
      )
      .sort(
        (a, b) =>
          a.lastName.localeCompare(b.lastName) ||
          a.firstName.localeCompare(b.firstName) ||
          a.email.localeCompare(b.email),
      )
  }

  private findCampaign(id: string): CampaignResponse {
    const campaign = this.campaigns.find((c) => c.id === id)
    if (!campaign) throw new ApiError('La campaña no fue encontrada.', 404)
    return campaign
  }

  private requireDraft(campaign: CampaignResponse): void {
    if (campaign.state !== 'draft') throw rechazo('CAMPAIGN_NOT_DRAFT', 409)
  }

  async getFileContentUrl(storedFileId: string): Promise<string> {
    await this.delay()
    return `https://placehold.co/600x400?text=File+${storedFileId}`
  }

  // ---------- Historial de envíos (notification-service) ----------

  /**
   * Mismas reglas que el validator y el lector del servicio: estados del conjunto cerrado, página
   * de 25 con tope 100 (más es un 400, no un recorte), `entityType` y `entityId` juntos, correo
   * exacto, fechas sobre `queuedAt`, y lo más reciente primero.
   */
  async listNotifications(
    params: ListNotificationsParams,
  ): Promise<PagedResponse<NotificationHistoryItem>> {
    await this.delay()
    const page = params.page ?? 1
    const pageSize = params.pageSize ?? 25
    if (page < 1) throw rechazoDeCampo('Page', "'Page' debe ser mayor o igual a 1.")
    if (pageSize < 1 || pageSize > 100)
      throw rechazoDeCampo('PageSize', "'PageSize' debe estar entre 1 y 100.")
    if (
      params.deliveryStatus &&
      !(NOTIFICATION_DELIVERY_STATUSES as readonly string[]).includes(params.deliveryStatus)
    )
      throw rechazoDeCampo(
        'DeliveryStatus',
        `El deliveryStatus debe ser uno de: ${[...NOTIFICATION_DELIVERY_STATUSES].sort().join(', ')}.`,
      )
    if (
      params.recipientAction &&
      !['none', 'unsubscribed', 'complained'].includes(params.recipientAction)
    )
      throw rechazoDeCampo(
        'RecipientAction',
        'El recipientAction debe ser uno de: complained, none, unsubscribed.',
      )
    const email = params.email?.trim()
    if (email && email.length > 320)
      throw rechazoDeCampo('Email', 'El email no puede pasar de 320 caracteres.')
    if (!params.entityType !== !params.entityId)
      throw rechazoDeCampo(
        '',
        "Los parámetros 'entityType' y 'entityId' van juntos: o los dos o ninguno.",
      )
    const desde = params.sentFrom ? Date.parse(params.sentFrom) : undefined
    const hasta = params.sentTo ? Date.parse(params.sentTo) : undefined
    if (desde !== undefined && hasta !== undefined && hasta < desde)
      throw rechazoDeCampo('SentTo', 'sentTo debe ser mayor o igual que sentFrom.')

    const matches = this.notificationBatches
      .flatMap((batch) => batch.recipients)
      .filter((r) => !params.type || r.type === params.type)
      .filter((r) => !params.deliveryStatus || r.deliveryStatus === params.deliveryStatus)
      .filter((r) => !params.recipientAction || r.recipientAction === params.recipientAction)
      .filter((r) => !email || r.email === email)
      .filter(
        (r) =>
          !params.entityType ||
          r.about.some((a) => a.entityType === params.entityType && a.entityId === params.entityId),
      )
      .filter(
        (r) =>
          !params.sourceService || r.about.some((a) => a.sourceService === params.sourceService),
      )
      .filter((r) => desde === undefined || Date.parse(r.queuedAt) >= desde)
      .filter((r) => hasta === undefined || Date.parse(r.queuedAt) <= hasta)
      .sort((a, b) => b.queuedAt.localeCompare(a.queuedAt) || a.id.localeCompare(b.id))

    return {
      items: structuredClone(matches.slice((page - 1) * pageSize, page * pageSize)),
      total: matches.length,
      page,
      pageSize,
    }
  }

  /** El servicio contesta 404 sin cuerpo cuando el envío no existe. */
  async getNotificationBatch(batchId: string): Promise<NotificationBatch> {
    await this.delay()
    const batch = this.notificationBatches.find((b) => b.id === batchId)
    if (!batch) throw new ApiError('Recurso no encontrado.', 404)
    return structuredClone(batch)
  }

  // ---------- Sorteos ----------
  // De forma, a propósito (Decisión 3): semillas, las transiciones del camino feliz y los
  // códigos sobre los que la pantalla ramifica. No hay calificación de asistentes: un borrador
  // siempre está listo para arrancar, porque una segunda copia de esa tubería divergiría de la del
  // servicio.

  private assertRaffleRole(role: FunctionRole): void {
    if (!currentMockIdentity().roles.includes(role)) throw new ApiError(FORBIDDEN_MESSAGE, 403)
  }

  /**
   * El sorteo del evento si lo tiene. La lista de participantes es del evento: uno sin sorteo propio
   * (un seminario) también la carga, como en el servicio.
   */
  private sorteoSiHay(eventId: string): MockRaffle | undefined {
    this.findEvento(eventId)
    return this.raffles.find((r) => r.eventId === eventId)
  }

  private findRaffle(eventId: string): MockRaffle {
    const raffle = this.raffles.find((r) => r.eventId === eventId)
    if (!raffle) throw rechazo('RAFFLE_NOT_FOUND', 404)
    return raffle
  }

  /** Armar un sorteo: no uno completado, ni el de un evento cerrado o cancelado. */
  private findRaffleForSetup(eventId: string): MockRaffle {
    this.assertRaffleRole(ROLES.rafflesWrite)
    const raffle = this.findRaffle(eventId)
    if (raffle.state === 'completed') throw rechazo('RAFFLE_COMPLETED')
    this.assertRaffleEventEditable(eventId)
    return raffle
  }

  private assertRaffleEventEditable(eventId: string): void {
    const evento = this.findEvento(eventId)
    if (evento.status === 'closed' || evento.status === 'cancelled') {
      throw rechazo('EVENT_NOT_EDITABLE')
    }
  }

  private findPrize(raffle: MockRaffle, prizeId: string): PrizeResponse {
    const prize = raffle.rounds.flatMap((r) => r.prizes).find((p) => p.id === prizeId)
    if (!prize) throw rechazo('PRIZE_NOT_FOUND', 404)
    return prize
  }

  private findRound(raffle: MockRaffle, roundId: string) {
    const round = raffle.rounds.find((r) => r.id === roundId)
    if (!round) throw rechazo('ROUND_NOT_FOUND', 404)
    return round
  }

  private prizeStateOf(draws: PrizeDrawSummary[]): PrizeState {
    const live = draws.find((d) => d.void === null)
    if (!live) return 'undrawn'
    return live.handovers.some((h) => h.reversedAt === null) ? 'redeemed' : 'drawn'
  }

  private page<T>(items: T[], params: PagingParams): RafflePage<T> {
    const page = params.page ?? 1
    const pageSize = params.pageSize ?? 20
    return {
      items: structuredClone(items.slice((page - 1) * pageSize, page * pageSize)),
      total: items.length,
      page,
      pageSize,
    }
  }

  async getRaffle(eventId: string): Promise<RaffleResponse> {
    await this.delay()
    const raffle = structuredClone(this.findRaffle(eventId))
    for (const prize of raffle.rounds.flatMap((r) => r.prizes)) {
      prize.state = this.prizeStateOf(prize.draws)
    }
    const hasPrizes = raffle.rounds.some((r) => r.prizes.length > 0)
    const draft = raffle.state === 'draft'
    const blockingReasons = this.doorListOf(eventId).some((a) => a.qualified)
      ? []
      : ['no_qualified_attendees' as const]
    return {
      ...raffle,
      isReadyToStart: draft ? blockingReasons.length === 0 : null,
      blockingReasons: draft ? blockingReasons : null,
      warnings: hasPrizes ? [] : ['no_prizes' as const],
    }
  }

  async createRaffle(eventId: string): Promise<string> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const evento = this.findEvento(eventId)
    if (this.raffles.some((r) => r.eventId === eventId)) throw rechazo('RAFFLE_ALREADY_EXISTS')
    // Un evento que agrupa sorteos no tiene sorteo propio.
    if (this.eventos.some((e) => e.parentEventId === eventId)) throw rechazo('EVENT_HAS_RAFFLES')
    if (evento.status === 'closed' || evento.status === 'cancelled') {
      throw rechazo('EVENT_NOT_EDITABLE')
    }
    const id = this.newId('raffle')
    this.raffles.unshift({
      id,
      eventId,
      state: 'draft',
      // Los valores con los que nace en el servicio (`Raffle.CreateDraft`).
      visualStyle: 'roulette',
      showPrizeOnScreen: true,
      animationSeconds: 6,
      requiresPresenceConfirmation: false,
      onePrizePerPerson: true,
      onePrizePerCompany: false,
      segmentedRounds: false,
      alternatesPerPrize: 0,
      presenceSeconds: 60,
      groupPrizes: false,
      notaryName: null,
      notaryIdentityDocument: null,
      witnessOneName: null,
      witnessOneIdentityDocument: null,
      witnessTwoName: null,
      witnessTwoIdentityDocument: null,
      startedAt: null,
      startedById: null,
      pickupInstructions: null,
      certificateSigners: [],
      completedAt: null,
      completedById: null,
      notarialRecords: [],
      rounds: [],
      // El sorteo de un evento nace vinculado a sus hermanos: un premio por persona en el evento.
      linkedEventId: evento.parentEventId ?? null,
    })
    this.persistState()
    return id
  }

  async updateRaffle(eventId: string, body: UpdateRaffleRequest): Promise<void> {
    await this.delay()
    const raffle = this.findRaffleForSetup(eventId)
    if (body.animationSeconds < 5 || body.animationSeconds > 30) {
      throw rechazoDeCampo(
        'AnimationSeconds',
        'La duración de la animación debe estar entre 5 y 30 segundos.',
      )
    }
    if (
      body.alternatesPerPrize !== undefined &&
      (body.alternatesPerPrize < 0 || body.alternatesPerPrize > 3)
    ) {
      throw rechazoDeCampo(
        'AlternatesPerPrize',
        'Los suplentes por premio deben estar entre 0 y 3.',
      )
    }
    if (
      body.presenceSeconds !== undefined &&
      (body.presenceSeconds < 15 || body.presenceSeconds > 300)
    ) {
      throw rechazoDeCampo(
        'PresenceSeconds',
        'El tiempo para presentarse debe estar entre 15 segundos y 5 minutos.',
      )
    }
    if (body.displaySettings !== undefined && JSON.stringify(body.displaySettings).length > 16384) {
      throw rechazoDeCampo(
        'DisplaySettings',
        'El diseño de la pantalla debe ser un objeto JSON de hasta 16 KB.',
      )
    }
    const linkedEventId = this.resolveLink(raffle, body.linkedEventId ?? null)
    // Puntualidad, como Raffle.Update: `off` la quita, solo en borrador y con su interruptor.
    const { earlyBirdMode, earlyBirdUntil, ...resto } = body
    const modo =
      earlyBirdMode === undefined
        ? (raffle.earlyBirdMode ?? null)
        : earlyBirdMode === 'off'
          ? null
          : earlyBirdMode
    const hasta = !modo
      ? null
      : earlyBirdMode === undefined
        ? (raffle.earlyBirdUntil ?? null)
        : (earlyBirdUntil ?? null)
    if (modo !== (raffle.earlyBirdMode ?? null) || hasta !== (raffle.earlyBirdUntil ?? null)) {
      if (raffle.state !== 'draft') throw rechazo('RAFFLE_NOT_DRAFT', 409)
      if (modo) {
        if (!hasta) throw rechazoDeCampo('EarlyBirdUntil', 'Indica la hora de corte.')
        if (!this.featureSwitches.some((r) => r.key === 'sorteo.early-bird' && r.enabled))
          throw new ApiError(
            'La regla de puntualidad todavía no está activada.',
            403,
            undefined,
            'FEATURE_DISABLED',
          )
      }
    }
    // Como el servicio: un premio por persona no se apaga.
    Object.assign(raffle, resto, {
      onePrizePerPerson: true,
      linkedEventId,
      earlyBirdMode: modo,
      earlyBirdUntil: hasta,
    })
    this.persistState()
  }

  /** Como ResolveLinkAsync del servicio: sin cadenas, ni el propio evento, ni un ancla que se vincula. */
  private resolveLink(raffle: MockRaffle, target: string | null): string | null {
    if (target === null || target === (raffle.linkedEventId ?? null)) return target
    // El sorteo de un evento solo se vincula con los otros sorteos de ese evento.
    const padre = this.findEvento(raffle.eventId).parentEventId
    if (padre) {
      if (target !== padre) throw rechazo('RAFFLE_LINK_INVALID')
      return padre
    }
    if (target === raffle.eventId) throw rechazo('RAFFLE_LINK_INVALID')
    if (!this.eventos.some((e) => e.id === target)) throw rechazo('RAFFLE_LINK_INVALID')
    const grupo = this.raffles.find((r) => r.eventId === target)?.linkedEventId ?? target
    if (grupo === raffle.eventId) return null
    if (this.raffles.some((r) => r.linkedEventId === raffle.eventId))
      throw rechazo('RAFFLE_LINK_INVALID')
    return grupo
  }

  /** Las claves de persona con un premio vivo en los sorteos vinculados a `raffle`. */
  private linkedWinnerKeys(raffle: MockRaffle): Set<string> {
    const grupo = raffle.linkedEventId ?? raffle.eventId
    const keys = new Set<string>()
    const codigos = new Set<string>()
    for (const otro of this.raffles) {
      if (otro === raffle || (otro.linkedEventId ?? otro.eventId) !== grupo) continue
      const porId = new Map(
        (this.frozenAttendees[otro.id] ?? []).map((a) => [mockAttendeeId(a), a.identityKey]),
      )
      const codigoDe = new Map(
        (this.raffleParticipants[this.padronDe(otro.eventId)] ?? []).map((p) => [
          p.identityKey,
          p.employeeCode,
        ]),
      )
      for (const d of otro.rounds.flatMap((r) => r.prizes).flatMap((p) => p.draws)) {
        const key = d.void === null ? porId.get(d.winnerAttendeeId) : undefined
        if (!key) continue
        keys.add(key)
        const codigo = (codigoDe.get(key) ?? '').trim().toLowerCase()
        if (codigo) codigos.add(codigo)
      }
    }
    // Como el servicio: también por ID de empleado, para quien viene con correo en un padrón y
    // solo con su ID en el otro.
    for (const p of this.raffleParticipants[this.padronDe(raffle.eventId)] ?? []) {
      const codigo = (p.employeeCode ?? '').trim().toLowerCase()
      if (codigo && codigos.has(codigo)) keys.add(p.identityKey)
    }
    return keys
  }

  async deleteRaffle(eventId: string): Promise<void> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const raffle = this.findRaffle(eventId)
    if (raffle.state === 'in_progress') throw rechazo('RAFFLE_NOT_DRAFT')
    if (raffle.state === 'completed') throw rechazo('RAFFLE_COMPLETED')
    this.assertRaffleEventEditable(eventId)
    this.raffles = this.raffles.filter((r) => r !== raffle)
    this.persistState()
  }

  private allDoorEntriesOf(eventId: string): MockDoorEntry[] {
    const byEmail = new Map<string, MockDoorEntry>()
    const overrides = this.raffleOverrides[eventId] ?? []
    // Sin la regla de presencia, todo el padrón entra a la tómbola (A35).
    const sorteo = this.raffles.find((r) => r.eventId === eventId)
    const exigeLlegada = sorteo?.requiresCheckIn !== false
    // Con sesiones o puertas, como `ListEligibleAsync` del servicio.
    const modo = sorteo?.eligibilityMode ?? null
    const ids = new Set(sorteo?.eligibilityIds ?? [])
    const cumple = (p: RaffleParticipantItem) =>
      modo === 'sessions_registered'
        ? this.inscripciones.some((i) => i.participantId === p.id && ids.has(i.sessionId))
        : modo === 'sessions_checked_in'
          ? this.entradasDeSesion.some((e) => e.participantId === p.id && ids.has(e.sessionId))
          : modo === 'doors'
            ? !!p.checkedInDoorName &&
              this.puertasDe(eventId).some((d) => ids.has(d.id) && d.name === p.checkedInDoorName)
            : !exigeLlegada || p.checkedIn
    // Puntual: entró por la puerta hasta la hora de corte.
    const corte = Date.parse(sorteo?.earlyBirdUntil ?? '')
    const puntual = (p: RaffleParticipantItem) =>
      p.checkedIn && !!p.checkedInAt && Date.parse(p.checkedInAt) <= corte
    for (const p of this.raffleParticipants[this.padronDe(eventId)] ?? []) {
      const manual = overrides.find((o) => o.identityKey === p.identityKey)
      const dentro = cumple(p) && (sorteo?.earlyBirdMode !== 'only' || puntual(p))
      if (!dentro && manual?.decision !== 'included') continue
      const [firstName, ...rest] = p.fullName.trim().split(/\s+/)
      byEmail.set(p.identityKey, {
        identityKey: p.identityKey,
        tickets: (p.tickets ?? 1) * (sorteo?.earlyBirdMode === 'double' && puntual(p) ? 2 : 1),
        firstName: firstName || p.fullName,
        lastName: rest.join(' '),
        // Como RuleGroup del servicio: la regla de un premio por grupo agrupa por departamento.
        company: p.department?.trim() || p.company?.trim() || null,
      })
    }
    for (const r of this.portalRegistrations.values()) {
      if (r.eventId !== eventId) continue
      const regId = `reg-${eventId}-${r.reference}`
      const email = r.email.trim().toLowerCase()
      if (!this.checkIns.has(regId) || byEmail.has(email)) continue
      const [firstName, ...rest] = r.name.trim().split(/\s+/)
      byEmail.set(email, {
        identityKey: email,
        firstName: firstName || r.name,
        lastName: rest.join(' '),
        company: r.company,
      })
    }
    return [...byEmail.values()]
  }

  /** La puerta del evento con sus ajustes a mano aplicados. */
  private doorListOf(eventId: string): RaffleAttendeeResponse[] {
    const overrides = this.raffleOverrides[eventId] ?? []
    return this.allDoorEntriesOf(eventId).map((entry) =>
      classifyDoorEntry(
        entry,
        overrides.find((o) => o.identityKey === entry.identityKey),
      ),
    )
  }

  /** Iniciar, reabrir y los ajustes a mano: el evento tiene que admitir cambios. */
  private findRaffleForLifecycle(eventId: string, role: FunctionRole): MockRaffle {
    this.assertRaffleRole(role)
    const raffle = this.findRaffle(eventId)
    this.assertRaffleEventEditable(eventId)
    return raffle
  }

  async startRaffle(eventId: string): Promise<RaffleResponse> {
    await this.delay()
    const raffle = this.findRaffleForLifecycle(eventId, ROLES.rafflesDraw)
    if (raffle.state !== 'draft') throw rechazo('RAFFLE_NOT_DRAFT')
    const frozen = this.doorListOf(eventId)
    if (!frozen.some((a) => a.qualified)) throw rechazo('RAFFLE_NO_PARTICIPANTS')
    Object.assign(raffle, {
      state: 'in_progress',
      startedAt: this.now(),
      startedById: currentMockIdentity().sub,
    })
    this.frozenAttendees[raffle.id] = frozen
    this.raffleQualifiedCounts[raffle.id] = frozen.filter((a) => a.qualified).length
    this.persistState()
    return this.getRaffle(eventId)
  }

  async reinstateRaffleAttendee(eventId: string, attendeeId: string): Promise<RaffleResponse> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const raffle = this.findRaffle(eventId)
    if (raffle.state !== 'in_progress') throw rechazo('RAFFLE_NOT_IN_PROGRESS')
    const draws = raffle.rounds.flatMap((r) => r.prizes).flatMap((p) => p.draws)
    if (!draws.some((d) => d.void !== null && d.winnerAttendeeId === attendeeId)) {
      throw rechazo('RAFFLE_ATTENDEE_NOT_VOIDED')
    }
    raffle.reinstatedAttendeeIds = [
      ...new Set([...(raffle.reinstatedAttendeeIds ?? []), attendeeId]),
    ]
    this.persistState()
    return this.getRaffle(eventId)
  }

  async reopenRaffle(eventId: string): Promise<RaffleResponse> {
    await this.delay()
    const raffle = this.findRaffleForLifecycle(eventId, ROLES.rafflesDraw)
    if (raffle.state !== 'in_progress') throw rechazo('RAFFLE_NOT_IN_PROGRESS')
    if (raffle.rounds.some((r) => r.prizes.some((p) => p.draws.length > 0))) {
      throw rechazo('RAFFLE_HAS_DRAWS')
    }
    Object.assign(raffle, {
      state: 'draft',
      startedAt: null,
      startedById: null,
    })
    delete this.frozenAttendees[raffle.id]
    delete this.raffleQualifiedCounts[raffle.id]
    this.persistState()
    return this.getRaffle(eventId)
  }

  async resetRaffle(eventId: string, keepExclusions = false): Promise<RaffleResponse> {
    await this.delay()
    const raffle = this.findRaffleForLifecycle(eventId, ROLES.rafflesDraw)
    if (raffle.state === 'completed') throw rechazo('RAFFLE_COMPLETED')
    if (raffle.state !== 'in_progress') throw rechazo('RAFFLE_NOT_IN_PROGRESS')
    const prizes = raffle.rounds.flatMap((r) => r.prizes)
    const drawsCleared = prizes.reduce((acc, p) => acc + p.draws.length, 0)
    for (const prize of prizes) prize.draws = []
    if (!keepExclusions)
      this.raffleOverrides[eventId] = (this.raffleOverrides[eventId] ?? []).filter(
        (o) => o.decision !== 'excluded',
      )
    const actor = currentMockIdentity()
    const resets = [
      {
        id: this.newId('rst'),
        resetAt: this.now(),
        resetById: actor.sub,
        resetByName: actor.nombre,
        drawsCleared,
        keptExclusions: keepExclusions,
      },
      ...(raffle.resets ?? []),
    ]
    Object.assign(raffle, {
      state: 'draft',
      startedAt: null,
      startedById: null,
      reinstatedAttendeeIds: [],
      resets,
    })
    delete this.frozenAttendees[raffle.id]
    delete this.raffleQualifiedCounts[raffle.id]
    this.persistState()
    return this.getRaffle(eventId)
  }

  /** Como el servicio, ignora el estado del evento: un sorteo que arrancó siempre puede cerrarse. */
  async completeRaffle(eventId: string): Promise<RaffleResponse> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesDraw)
    const raffle = this.findRaffle(eventId)
    if (raffle.state === 'completed') throw rechazo('RAFFLE_COMPLETED')
    if (raffle.state !== 'in_progress') throw rechazo('RAFFLE_NOT_IN_PROGRESS')
    const authorities = [
      raffle.notaryName,
      raffle.notaryIdentityDocument,
      raffle.witnessOneName,
      raffle.witnessOneIdentityDocument,
      raffle.witnessTwoName,
      raffle.witnessTwoIdentityDocument,
    ]
    if (authorities.some((a) => !a?.trim())) throw rechazo('RAFFLE_AUTHORITIES_REQUIRED')
    if (!raffle.pickupInstructions?.trim()) throw rechazo('RAFFLE_PICKUP_INSTRUCTIONS_REQUIRED')
    // Con ganadores sin confirmar, solo si cada premio tiene un ganador vivo.
    const todos = raffle.rounds.flatMap((r) => r.prizes)
    const vivo = (p: (typeof todos)[number]) => p.draws.find((d) => d.void === null)
    if (todos.some((p) => vivo(p)?.presenceStatus === 'unconfirmed') && todos.some((p) => !vivo(p)))
      throw rechazo('RAFFLE_UNCONFIRMED_WITH_PRIZES_LEFT')
    const now = this.now()
    const sub = currentMockIdentity().sub
    Object.assign(raffle, { state: 'completed', completedAt: now, completedById: sub })
    this.writeNotarialRecord(raffle, now, sub)
    for (const draw of raffle.rounds.flatMap((r) => r.prizes).flatMap((p) => p.draws)) {
      if (draw.void !== null) continue
      draw.winnerNotificationStatus = 'sent'
      draw.winnerNotificationId = this.newId('notification')
    }
    this.persistState()
    return this.getRaffle(eventId)
  }

  /** Las seis autoridades, recortadas, y una versión más; nunca reenvía un correo. */
  async reissueRaffle(eventId: string, body: ReissueRaffleRequest): Promise<RaffleResponse> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesDraw)
    const errors: Record<string, string[]> = {}
    for (const [campo, nombre, tope] of REISSUE_FIELDS) {
      const valor = body[campo]?.trim() ?? ''
      const clave = campo.charAt(0).toUpperCase() + campo.slice(1)
      if (!valor) errors[clave] = [`${nombre} es obligatorio.`]
      else if (valor.length > tope)
        errors[clave] = [`${nombre} no puede superar ${tope} caracteres.`]
    }
    const primero = Object.values(errors)[0]?.[0]
    if (primero) throw new ApiError(primero, 400, errors)
    const raffle = this.findRaffle(eventId)
    if (raffle.state !== 'completed') throw rechazo('RAFFLE_NOT_COMPLETED')
    for (const [campo] of REISSUE_FIELDS) raffle[campo] = body[campo].trim()
    this.writeNotarialRecord(raffle, this.now(), currentMockIdentity().sub)
    this.persistState()
    return this.getRaffle(eventId)
  }

  /**
   * Los firmantes del certificado, recortados y en orden. Vale en cualquier estado del sorteo, pero
   * no con el evento cerrado o cancelado; los rechazos de campo llevan las claves del servicio.
   */
  /** Como el servicio: solo en borrador y con valores conocidos; devuelve el sorteo. */
  async setRaffleDisplayFields(
    eventId: string,
    body: RaffleDisplayFields,
  ): Promise<RaffleResponse> {
    await this.delay()
    const raffle = this.findRaffleForSetup(eventId)
    if (raffle.state !== 'draft') throw rechazo('RAFFLE_NOT_DRAFT')
    const validos =
      ['full_name', 'first_and_last', 'first_name'].includes(body.name) &&
      ['ticket_number', 'employee_code', 'employee_code_last4', 'none'].includes(body.identifier) &&
      ['department', 'location', 'company', 'none'].includes(body.detail)
    if (!validos) throw rechazo('RAFFLE_DISPLAY_FIELDS_INVALID')
    raffle.displayFields = { name: body.name, identifier: body.identifier, detail: body.detail }
    this.persistState()
    return this.getRaffle(eventId)
  }

  async setCertificateSigners(eventId: string, body: SetCertificateSignersRequest): Promise<void> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const errors: Record<string, string[]> = {}
    if (body.signers.length > 2) {
      errors.Signers = ['El certificado tiene 2 líneas de firma: a lo sumo 2 firmantes.']
    }
    body.signers.forEach((signer, i) => {
      for (const [campo, nombre, valor] of [
        ['Name', 'El nombre del firmante', signer.name],
        ['Title', 'El cargo del firmante', signer.title],
      ] as const) {
        const recortado = valor?.trim() ?? ''
        if (!recortado) errors[`Signers[${i}].${campo}`] = [`${nombre} es obligatorio.`]
        else if (recortado.length > CERTIFICATE_SIGNER_MAX_LENGTH)
          errors[`Signers[${i}].${campo}`] = [
            `${nombre} no puede superar ${CERTIFICATE_SIGNER_MAX_LENGTH} caracteres.`,
          ]
      }
    })
    const primero = Object.values(errors)[0]?.[0]
    if (primero) throw new ApiError(primero, 400, errors)
    const raffle = this.findRaffle(eventId)
    this.assertRaffleEventEditable(eventId)
    raffle.certificateSigners = body.signers.map((s) => ({
      name: s.name.trim(),
      title: s.title.trim(),
    }))
    this.persistState()
  }

  /** Una versión más del acta; las anteriores quedan. */
  private writeNotarialRecord(raffle: MockRaffle, now: string, sub: string): void {
    raffle.notarialRecords.unshift({
      version: (raffle.notarialRecords[0]?.version ?? 0) + 1,
      storedFileId: this.newId('file'),
      generatedAt: now,
      generatedById: sub,
    })
  }

  async getRaffleAttendees(eventId: string): Promise<RaffleAttendeesResponse> {
    await this.delay()
    const raffle = this.findRaffle(eventId)
    let attendees: RaffleAttendeeResponse[]
    let attendanceFetchedAt: string | null
    if (raffle.state === 'draft') {
      if (Date.now() - Date.parse(this.doorListFetchedAt) > 30_000) {
        this.doorListFetchedAt = this.now()
      }
      attendees = this.doorListOf(eventId)
      attendanceFetchedAt = this.doorListFetchedAt
    } else {
      attendees = this.frozenAttendees[raffle.id] ?? []
      attendanceFetchedAt = raffle.startedAt
    }
    return structuredClone({
      checkedIn: attendees.length,
      qualified: attendees.filter((a) => a.qualified).length,
      attendanceFetchedAt,
      attendanceStatus: 'ok',
      attendees,
    })
  }

  async setAttendeeOverride(eventId: string, body: SetAttendeeOverrideRequest): Promise<void> {
    await this.delay()
    const clave = body.identityKey.trim().toLowerCase()
    if ((body.note?.length ?? 0) > 1000) {
      throw rechazoDeCampo('Note', 'La nota no puede superar los 1000 caracteres.')
    }
    const raffle = this.findRaffleForLifecycle(eventId, ROLES.rafflesWrite)
    if (raffle.state !== 'draft') throw rechazo('RAFFLE_NOT_DRAFT')
    const inParticipants = (this.raffleParticipants[this.padronDe(eventId)] ?? []).find(
      (p) => p.identityKey === clave,
    )
    const inDoor = this.allDoorEntriesOf(eventId).find((e) => e.identityKey === clave)
    if (!inParticipants && !inDoor) throw rechazo('PARTICIPANT_NOT_CHECKED_IN')
    const overrides = (this.raffleOverrides[eventId] ?? []).filter((o) => o.identityKey !== clave)
    overrides.push({
      identityKey: clave,
      decision: body.decision,
      note: body.note?.trim() || null,
      decidedById: currentMockIdentity().sub,
      decidedAt: this.now(),
    })
    this.raffleOverrides[eventId] = overrides
    if (inParticipants) {
      inParticipants.override = body.decision
      inParticipants.qualified =
        body.decision === 'included'
          ? true
          : body.decision === 'excluded'
            ? false
            : inParticipants.checkedIn
    }
    this.persistState()
  }

  /**
   * Como `BulkExcludeAsync` del servicio: una sola fuente, solo en borrador, y a cada persona se la
   * reconoce por su correo o, si no, por su ID. Quien no está en el padrón o en la puerta se
   * informa; nada se escribe a medias.
   */
  async bulkExcludeAttendees(
    eventId: string,
    body: BulkExcludeAttendeesRequest,
  ): Promise<BulkExcludeAttendeesResponse> {
    await this.delay()
    if ((body.sourceEventId == null) === (body.identifiers == null))
      throw rechazo('RAFFLE_BULK_EXCLUDE_SOURCE_REQUIRED', 400)
    if (body.identifiers && body.identifiers.length > 5000)
      throw rechazo('RAFFLE_BULK_EXCLUDE_TOO_MANY', 400)
    if (body.sourceEventId === eventId) throw rechazo('RAFFLE_BULK_EXCLUDE_SAME_EVENT', 400)
    const raffle = this.findRaffleForLifecycle(eventId, ROLES.rafflesWrite)
    if (raffle.state !== 'draft') throw rechazo('RAFFLE_NOT_DRAFT')

    type Candidato = { label: string; email: string | null; id: string | null; deArchivo: boolean }
    const candidatos: Candidato[] = []
    const invalid: string[] = []
    const unidentifiable: string[] = []
    let notaPorOmision = 'Importado en lote'
    if (body.sourceEventId) {
      const fuente = this.findRaffle(body.sourceEventId)
      notaPorOmision = `Ganador de «${this.eventos.find((e) => e.id === body.sourceEventId)?.name ?? 'otro sorteo'}»`
      const padronFuente = this.raffleParticipants[this.padronDe(body.sourceEventId)] ?? []
      const vistos = new Set<string>()
      for (const draw of fuente.rounds.flatMap((r) => r.prizes).flatMap((p) => p.draws)) {
        if (draw.void !== null) continue
        const clave = draw.winnerAttendeeId.replace(/^att-/, '')
        if (vistos.has(clave)) continue
        vistos.add(clave)
        const ficha = padronFuente.find((p) => p.identityKey === clave)
        const email = ficha?.email ?? correoDeClave(clave)
        const id =
          ficha?.employeeCode?.trim().toLowerCase() ||
          (clave.startsWith('id:') ? clave.slice(3) : null)
        if (!email && !id) unidentifiable.push(draw.winnerName)
        else
          candidatos.push({
            label: email ?? ficha?.employeeCode ?? id!,
            email,
            id,
            deArchivo: false,
          })
      }
    } else {
      const vistos = new Set<string>()
      for (const raw of body.identifiers ?? []) {
        const valor = raw.trim()
        if (!valor || vistos.has(valor.toLowerCase())) continue
        vistos.add(valor.toLowerCase())
        if (!valor.includes('@'))
          candidatos.push({ label: valor, email: null, id: valor.toLowerCase(), deArchivo: true })
        else if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor))
          candidatos.push({ label: valor, email: valor.toLowerCase(), id: null, deArchivo: true })
        else invalid.push(valor)
      }
    }

    const padron = this.raffleParticipants[this.padronDe(eventId)] ?? []
    const puerta = new Set(this.allDoorEntriesOf(eventId).map((e) => e.identityKey))
    const overrides = this.raffleOverrides[eventId] ?? []
    const notInRoster: string[] = []
    const tratados = new Set<string>()
    const porExcluir: string[] = []
    let alreadyExcluded = 0
    for (const c of candidatos) {
      const persona =
        (c.email ? padron.find((p) => p.email === c.email) : undefined) ??
        (c.id ? padron.find((p) => p.employeeCode?.trim().toLowerCase() === c.id) : undefined)
      if (!persona) {
        if (c.deArchivo && !c.email) invalid.push(c.label)
        else notInRoster.push(c.label)
        continue
      }
      if (tratados.has(persona.identityKey)) continue
      tratados.add(persona.identityKey)
      if (!puerta.has(persona.identityKey)) {
        notInRoster.push(c.label)
        continue
      }
      if (overrides.find((o) => o.identityKey === persona.identityKey)?.decision === 'excluded')
        alreadyExcluded++
      else porExcluir.push(persona.identityKey)
    }

    const nota = body.note?.trim() || notaPorOmision
    const ahora = this.now()
    const sub = currentMockIdentity().sub
    this.raffleOverrides[eventId] = [
      ...overrides.filter((o) => !porExcluir.includes(o.identityKey)),
      ...porExcluir.map((identityKey) => ({
        identityKey,
        decision: 'excluded' as const,
        note: nota,
        decidedById: sub,
        decidedAt: ahora,
      })),
    ]
    for (const p of padron) {
      if (!porExcluir.includes(p.identityKey)) continue
      p.override = 'excluded'
      p.qualified = false
    }
    this.persistState()
    return {
      excluded: porExcluir.length,
      alreadyExcluded,
      notInRoster,
      invalid,
      unidentifiable,
    }
  }

  async removeAttendeeOverride(eventId: string, identityKey: string): Promise<void> {
    await this.delay()
    const raffle = this.findRaffleForLifecycle(eventId, ROLES.rafflesWrite)
    if (raffle.state !== 'draft') throw rechazo('RAFFLE_NOT_DRAFT')
    const normalized = identityKey.trim().toLowerCase()
    this.raffleOverrides[eventId] = (this.raffleOverrides[eventId] ?? []).filter(
      (o) => o.identityKey !== normalized,
    )
    const inParticipants = (this.raffleParticipants[this.padronDe(eventId)] ?? []).find(
      (p) => p.identityKey === normalized,
    )
    if (inParticipants) {
      inParticipants.override = null
      inParticipants.qualified = inParticipants.checkedIn
    }
    this.persistState()
  }

  async createRaffleRound(eventId: string, body: RaffleRoundRequest): Promise<string> {
    await this.delay()
    const raffle = this.findRaffleForSetup(eventId)
    if (!body.name.trim()) throw rechazoDeCampo('Name', 'El nombre de la ronda es obligatorio.')
    const id = this.newId('round')
    raffle.rounds.push({
      id,
      number: Math.max(0, ...raffle.rounds.map((r) => r.number)) + 1,
      name: body.name.trim(),
      description: body.description,
      segmentField: body.segmentField ?? null,
      segmentValue: body.segmentField ? body.segmentValue?.trim() || null : null,
      prizes: [],
    })
    this.persistState()
    return id
  }

  async updateRaffleRound(
    eventId: string,
    roundId: string,
    body: RaffleRoundRequest,
  ): Promise<void> {
    await this.delay()
    const raffle = this.findRaffleForSetup(eventId)
    const round = this.findRound(raffle, roundId)
    if (round.prizes.some((p) => p.draws.length > 0)) throw rechazo('PRIZE_HAS_DRAWS')
    if (!body.name.trim()) throw rechazoDeCampo('Name', 'El nombre de la ronda es obligatorio.')
    round.name = body.name.trim()
    round.description = body.description
    if (body.segmentField && !body.segmentValue?.trim()) {
      throw rechazoDeCampo(
        'SegmentValue',
        'El valor del segmento es obligatorio cuando la ronda tiene segmento.',
      )
    }
    round.segmentField = body.segmentField ?? null
    round.segmentValue = body.segmentField ? body.segmentValue!.trim() : null
    this.persistState()
  }

  async deleteRaffleRound(eventId: string, roundId: string): Promise<void> {
    await this.delay()
    const raffle = this.findRaffleForSetup(eventId)
    const round = this.findRound(raffle, roundId)
    if (round.prizes.length > 0) throw rechazo('ROUND_NOT_EMPTY')
    raffle.rounds = raffle.rounds
      .filter((r) => r !== round)
      .map((r, i) => ({ ...r, number: i + 1 }))
    this.persistState()
  }

  async createPrizes(eventId: string, body: CreatePrizesRequest): Promise<PrizeResponse[]> {
    await this.delay()
    const raffle = this.findRaffleForSetup(eventId)
    const round = this.findRound(raffle, body.roundId)
    if (!body.name.trim()) throw rechazoDeCampo('Name', 'El nombre del premio es obligatorio.')
    if (body.quantity < 1 || body.quantity > 50) {
      throw rechazoDeCampo('Quantity', 'La cantidad de premios debe estar entre 1 y 50.')
    }
    const createdAt = this.now()
    const prizes: PrizeResponse[] = Array.from({ length: body.quantity }, () => ({
      id: this.newId('prize'),
      roundId: round.id,
      name: body.name.trim(),
      description: body.description,
      value: body.value,
      sponsor: sponsorDeTexto(body.sponsorName),
      groupField: body.groupField ?? null,
      createdAt,
      state: 'undrawn',
      draws: [],
    }))
    round.prizes.push(...prizes)
    this.persistState()
    return structuredClone(prizes)
  }

  /**
   * El mock guarda la foto reducida a 640 px como data URL, para que quepa en `localStorage`.
   * El servicio la guarda como archivo, con los mismos tipos y tope (A34).
   */
  async setPrizeImage(
    eventId: string,
    prizeIds: string[],
    file: File,
  ): Promise<{ imageUrl: string }> {
    await this.delay()
    const raffle = this.findRaffle(eventId)
    this.assertRaffleRole(ROLES.rafflesWrite)
    if (raffle.state === 'completed') throw rechazo('RAFFLE_COMPLETED')
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      throw rechazoDeCampo('File', 'La imagen tiene que ser JPG, PNG o WebP.')
    }
    if (file.size > 5 * 1024 * 1024) throw rechazoDeCampo('File', 'La imagen pasa de 5 MB.')
    const imageUrl = await reducirImagen(file, 640)
    for (const id of prizeIds) this.findPrize(raffle, id).imageUrl = imageUrl
    this.persistState()
    return { imageUrl }
  }

  async removePrizeImage(eventId: string, prizeIds: string[]): Promise<void> {
    await this.delay()
    const raffle = this.findRaffle(eventId)
    this.assertRaffleRole(ROLES.rafflesWrite)
    if (raffle.state === 'completed') throw rechazo('RAFFLE_COMPLETED')
    for (const id of prizeIds) this.findPrize(raffle, id).imageUrl = null
    this.persistState()
  }

  /** Como el servicio: todo o nada, y crea las rondas que falten por número. */
  async importPrizes(eventId: string, body: ImportPrizesRequest): Promise<ImportPrizesResponse> {
    await this.delay()
    const raffle = this.findRaffleForSetup(eventId)
    const total = body.prizes.reduce((n, p) => n + p.quantity, 0)
    if (total < 1 || total > 10_000) {
      throw rechazoDeCampo('Prizes', 'Se importan entre 1 y 10.000 premios por vez.')
    }
    if (body.prizes.some((p) => !p.name.trim() || p.quantity < 1 || p.roundNumber < 1)) {
      throw rechazoDeCampo('Prizes', 'Cada premio necesita nombre, cantidad y ronda.')
    }
    const createdAt = this.now()
    let roundsCreated = 0
    for (const p of body.prizes) {
      for (
        let n = Math.max(0, ...raffle.rounds.map((r) => r.number)) + 1;
        n <= p.roundNumber;
        n++
      ) {
        raffle.rounds.push({
          id: this.newId('round'),
          number: n,
          name: `Ronda ${n}`,
          description: null,
          prizes: [],
        })
        roundsCreated++
      }
      // Un número menor que ya no existe (se borró la ronda) va a la primera.
      const round = raffle.rounds.find((r) => r.number === p.roundNumber) ?? raffle.rounds[0]
      for (let i = 0; i < p.quantity; i++) {
        round.prizes.push({
          id: this.newId('prize'),
          roundId: round.id,
          name: p.name.trim(),
          description: null,
          value: p.value,
          sponsor: sponsorDeTexto(p.sponsorName),
          createdAt,
          state: 'undrawn',
          draws: [],
        })
      }
    }
    this.persistState()
    return { created: total, roundsCreated }
  }

  async updatePrize(eventId: string, prizeId: string, body: UpdatePrizeRequest): Promise<void> {
    await this.delay()
    const raffle = this.findRaffleForSetup(eventId)
    const prize = this.findPrize(raffle, prizeId)
    if (prize.draws.length > 0) throw rechazo('PRIZE_HAS_DRAWS')
    const target = this.findRound(raffle, body.roundId)
    if (!body.name.trim()) throw rechazoDeCampo('Name', 'El nombre del premio es obligatorio.')
    Object.assign(prize, {
      name: body.name.trim(),
      description: body.description,
      value: body.value,
      sponsor: sponsorDeTexto(body.sponsorName),
    })
    if (prize.roundId !== target.id) {
      const source = this.findRound(raffle, prize.roundId)
      source.prizes = source.prizes.filter((p) => p !== prize)
      prize.roundId = target.id
      target.prizes.push(prize)
    }
    this.persistState()
  }

  async deletePrize(eventId: string, prizeId: string): Promise<void> {
    await this.delay()
    const raffle = this.findRaffleForSetup(eventId)
    const prize = this.findPrize(raffle, prizeId)
    if (prize.draws.length > 0) throw rechazo('PRIZE_HAS_DRAWS')
    const round = this.findRound(raffle, prize.roundId)
    round.prizes = round.prizes.filter((p) => p !== prize)
    this.persistState()
  }

  /**
   * El bombo del premio con las cuatro reglas de spec raffles/02 §1, en orden, contando cada
   * exclusión en la primera que aplica: un anulado en cualquier premio, con cualquier motivo, un
   * ganador vivo con la regla por persona, la empresa de un ganador vivo con la regla por empresa.
   */
  /** El dato del padrón del asistente: la empresa viene en la fila, el resto en la ficha. */
  private campoDe(
    raffle: MockRaffle,
    field: RaffleGroupField,
  ): (a: RaffleAttendeeResponse) => string | null {
    if (field === 'company') return (a) => a.company
    const fichas = new Map(
      (this.raffleParticipants[this.padronDe(raffle.eventId)] ?? []).map(
        (p) => [p.identityKey, p] as const,
      ),
    )
    return (a) => fichas.get(a.identityKey)?.[field] ?? null
  }

  private eligiblePool(
    raffle: MockRaffle,
    prize?: PrizeResponse,
  ): {
    members: RaffleAttendeeResponse[]
    counts: PoolExhaustedCounts
  } {
    const ronda = prize ? raffle.rounds.find((r) => r.id === prize.roundId) : undefined
    const segmento =
      raffle.segmentedRounds && ronda?.segmentField && ronda.segmentValue
        ? { valor: this.campoDe(raffle, ronda.segmentField), clave: companyKey(ronda.segmentValue) }
        : null
    const qualified = (this.frozenAttendees[raffle.id] ?? []).filter((a) => a.qualified)
    const draws = raffle.rounds.flatMap((r) => r.prizes).flatMap((p) => p.draws)
    const live = draws.filter((d) => d.void === null)
    // Un anulado queda fuera de los premios siguientes, salvo que un administrador lo reactive.
    const reinstated = new Set(raffle.reinstatedAttendeeIds ?? [])
    const voided = new Set(
      draws
        .filter((d) => d.void !== null && !reinstated.has(d.winnerAttendeeId))
        .map((d) => d.winnerAttendeeId),
    )
    const winners = new Set(live.map((d) => d.winnerAttendeeId))
    const winningCompanies = new Set(live.map((d) => companyKey(d.winnerCompany)))
    const linkedWinners = this.linkedWinnerKeys(raffle)
    const counts: PoolExhaustedCounts = {
      participants: qualified.length,
      excludedByVoid: 0,
      excludedByPerson: 0,
      excludedByCompany: 0,
      excludedByLinkedRaffle: 0,
      excludedBySegment: 0,
    }
    const members = qualified.filter((attendee) => {
      const id = mockAttendeeId(attendee)
      const company = companyKey(attendee.company)
      if (segmento && companyKey(segmento.valor(attendee)) !== segmento.clave)
        counts.excludedBySegment! += 1
      else if (voided.has(id)) counts.excludedByVoid++
      // Quien ganó nunca vuelve al bombo, como EligiblePool en el servicio.
      else if (winners.has(id)) counts.excludedByPerson++
      else if (linkedWinners.has(attendee.identityKey)) counts.excludedByLinkedRaffle! += 1
      else if (raffle.onePrizePerCompany && company !== null && winningCompanies.has(company)) {
        counts.excludedByCompany++
      } else return true
      return false
    })
    members.sort((a, b) => mockAttendeeId(a).localeCompare(mockAttendeeId(b)))
    return { members, counts }
  }

  /** Sortear y anular: solo en curso, y un premio con ganador vivo no se vuelve a sortear. */
  private findPrizeForDrawing(raffle: MockRaffle, prizeId: string): PrizeResponse {
    if (raffle.state === 'draft') throw rechazo('RAFFLE_NOT_IN_PROGRESS')
    if (raffle.state === 'completed') throw rechazo('RAFFLE_COMPLETED')
    return this.findPrize(raffle, prizeId)
  }

  /** Lleva el sorteo vivo, como el servicio: un reintento recupera al ganador sin otra llamada. */
  private assertPrizeUndrawn(prize: PrizeResponse): void {
    const live = prize.draws.find((d) => d.void === null)
    if (!live) return
    throw new ApiError(
      apiErrorCodeLabel.PRIZE_ALREADY_DRAWN,
      409,
      undefined,
      'PRIZE_ALREADY_DRAWN',
      {
        draw: structuredClone(live),
      },
    )
  }

  private prizeResponse(prize: PrizeResponse): PrizeResponse {
    return { ...structuredClone(prize), state: this.prizeStateOf(prize.draws) }
  }

  async getPrizeEligible(
    eventId: string,
    prizeId: string,
    limit?: number,
  ): Promise<EligibleResponse> {
    await this.delay()
    const raffle = this.findRaffle(eventId)
    // Un completado también es `RAFFLE_NOT_IN_PROGRESS`: ya no hay sorteo que alimentar
    if (raffle.state !== 'in_progress') throw rechazo('RAFFLE_NOT_IN_PROGRESS')
    const prize = this.findPrize(raffle, prizeId)
    this.assertPrizeUndrawn(prize)
    const { members } = this.eligiblePool(raffle, prize)
    // Como el servicio (R14): con `limit`, una muestra al azar de a lo sumo 100; el total no cambia.
    const tope = limit && limit > 0 ? Math.min(limit, 100) : null
    let muestra = members
    if (tope !== null && members.length > tope) {
      const pool = [...members]
      for (let i = 0; i < tope; i++) {
        const j = i + Math.floor(Math.random() * (pool.length - i))
        ;[pool[i], pool[j]] = [pool[j], pool[i]]
      }
      muestra = pool.slice(0, tope)
    }
    return {
      count: members.length,
      tickets: members.reduce((n, a) => n + (a.tickets ?? 1), 0),
      participants: muestra.map((a) => ({
        attendeeId: mockAttendeeId(a),
        displayName: `${a.firstName} ${a.lastName}`,
        company: a.company,
        firstName: a.firstName,
        lastName: a.lastName,
      })),
    }
  }

  /** Como el servicio: uno tras otro; si el bombo se agota, el 409 trae los ya sorteados. */
  async drawPrizeBatch(eventId: string, prizeIds: string[]): Promise<PrizeResponse[]> {
    if (prizeIds.length < 1 || prizeIds.length > 10 || new Set(prizeIds).size !== prizeIds.length) {
      throw rechazoDeCampo('PrizeIds', 'Se sortean entre 1 y 10 premios distintos por lote.')
    }
    const drawn: PrizeResponse[] = []
    for (const id of prizeIds) {
      try {
        drawn.push(await this.drawPrize(eventId, id))
      } catch (err) {
        if (err instanceof ApiError && err.code === 'RAFFLE_POOL_EXHAUSTED' && drawn.length > 0) {
          throw new ApiError(err.message, 409, undefined, 'RAFFLE_POOL_EXHAUSTED', {
            ...err.extensions,
            drawn,
          })
        }
        throw err
      }
    }
    return drawn
  }

  async drawPrize(eventId: string, prizeId: string): Promise<PrizeResponse> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesDraw)
    const raffle = this.findRaffle(eventId)
    const prize = this.findPrizeForDrawing(raffle, prizeId)
    this.assertPrizeUndrawn(prize)
    const { members, counts } = this.eligiblePool(raffle, prize)
    const agotado = () =>
      new ApiError(
        apiErrorCodeLabel.RAFFLE_POOL_EXHAUSTED,
        409,
        undefined,
        'RAFFLE_POOL_EXHAUSTED',
        {
          ...counts,
        },
      )
    if (members.length === 0) throw agotado()

    // Premio grupal: los integrantes de los grupos que aún no ganaron uno por el mismo campo.
    const groupField = raffle.groupPrizes ? (prize.groupField ?? null) : null
    const valorGrupo = groupField ? this.campoDe(raffle, groupField) : null
    const claveDe = (a: RaffleAttendeeResponse) => (valorGrupo ? companyKey(valorGrupo(a)) : null)
    let candidates = members
    if (groupField) {
      const ganados = new Set(
        raffle.rounds
          .flatMap((r) => r.prizes)
          .flatMap((p) => p.draws)
          .filter((d) => d.void === null && d.winnerGroupField === groupField)
          .map((d) => companyKey(d.winnerGroup)),
      )
      candidates = members.filter((m) => {
        const clave = claveDe(m)
        return clave !== null && !ganados.has(clave)
      })
    }
    if (candidates.length === 0) throw agotado()

    // Suplentes: si el ganador anterior se anuló, el premio pasa a su primer suplente elegible.
    const suplentesPrevios =
      (raffle.alternatesPerPrize ?? 0) > 0
        ? ((prize.draws as MockDraw[])
            .filter((d) => d.void !== null)
            .sort((a, b) => b.void!.voidedAt.localeCompare(a.void!.voidedAt))[0]
            ?.alternateAttendeeIds ?? [])
        : []
    const promovidos = suplentesPrevios
      .map((id) => candidates.find((c) => mockAttendeeId(c) === id))
      .filter((c): c is RaffleAttendeeResponse => c !== undefined)

    let winner: RaffleAttendeeResponse
    let mismoGrupo = candidates
    if (promovidos.length > 0) {
      winner = promovidos[0]
    } else if (groupField) {
      // Cada grupo con la misma probabilidad, y después un integrante al azar.
      const grupos = [...new Set(candidates.map(claveDe))]
      const clave = grupos[Math.floor(Math.random() * grupos.length)]
      mismoGrupo = candidates.filter((c) => claveDe(c) === clave)
      winner = porBoletos(mismoGrupo)
    } else {
      winner = porBoletos(candidates)
    }
    if (groupField && promovidos.length > 0) {
      mismoGrupo = candidates.filter((c) => claveDe(c) === claveDe(winner))
    }
    const suplentes =
      promovidos.length > 0
        ? promovidos.slice(1)
        : tomarAlAzar(
            mismoGrupo.filter((c) => c !== winner),
            raffle.alternatesPerPrize ?? 0,
          )
    const ficha = (this.raffleParticipants[this.padronDe(eventId)] ?? []).find(
      (p) => p.identityKey === winner.identityKey,
    )
    prize.draws.unshift({
      id: this.newId('draw'),
      winnerAttendeeId: mockAttendeeId(winner),
      winnerName: `${winner.firstName} ${winner.lastName}`,
      winnerCompany: winner.company,
      winnerTicketNumber: ficha?.ticketNumber ?? null,
      winnerEmployeeCode: ficha?.employeeCode ?? null,
      winnerDepartment: ficha?.department ?? null,
      winnerLocation: ficha?.location ?? null,
      winnerFirstName: ficha?.firstName ?? null,
      winnerLastName: ficha?.lastName ?? null,
      drawnAt: this.now(),
      drawnByName: currentMockIdentity().nombre,
      eligiblePoolSize: members.length,
      winnerTickets: winner.tickets ?? 1,
      poolTickets: members.reduce((n, a) => n + (a.tickets ?? 1), 0),
      onePrizePerPerson: true,
      onePrizePerCompany: raffle.onePrizePerCompany,
      redemptionCode: mockRedemptionCode(),
      status: 'drawn',
      void: null,
      handovers: [],
      // El correo sale al completar, no al sortear (spec raffles/03 §5.1)
      winnerNotificationStatus: null,
      winnerNotificationId: null,
      winnerGroupField: groupField,
      winnerGroup: groupField && valorGrupo ? (valorGrupo(winner)?.trim() ?? null) : null,
      alternateNames: suplentes.map((s) => `${s.firstName} ${s.lastName}`),
      alternateAttendeeIds: suplentes.map(mockAttendeeId),
      fromAlternate: promovidos.length > 0,
    } as MockDraw)
    this.persistState()
    return this.prizeResponse(prize)
  }

  /** Como `RaffleService.SetPresenceAsync`: en curso, sobre el ganador vivo, sin anularlo. */
  async setPrizeDrawPresence(
    eventId: string,
    prizeId: string,
    body: SetPrizeDrawPresenceRequest,
  ): Promise<PrizeResponse> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesDraw)
    const note = body.note?.trim() || null
    if (!['confirmed', 'unconfirmed'].includes(body.status) || (note?.length ?? 0) > 500)
      throw rechazo('PRESENCE_INVALID', 400)
    const raffle = this.findRaffle(eventId)
    if (raffle.state !== 'in_progress') throw rechazo('RAFFLE_NOT_IN_PROGRESS')
    const prize = this.findPrize(raffle, prizeId)
    const live = prize.draws.find((d) => d.void === null)
    if (!live) throw rechazo('PRESENCE_NO_LIVE_DRAW')
    live.presenceStatus = body.status
    live.presenceNote = note
    live.presenceResolvedAt = this.now()
    this.persistState()
    return this.prizeResponse(prize)
  }

  async voidPrizeDraw(
    eventId: string,
    prizeId: string,
    body: VoidPrizeDrawRequest,
  ): Promise<PrizeResponse> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesDraw)
    const note = body.note?.trim() || null
    if (!VOID_CODES.includes(body.code)) {
      throw rechazoDeCampo('Code', 'El motivo debe ser absent, declined, ineligible u other.')
    }
    if (body.code === 'other' && note === null) {
      throw rechazoDeCampo('Note', 'La nota es obligatoria con el motivo other.')
    }
    if (note !== null && note.length > 500) {
      throw rechazoDeCampo('Note', 'La nota no puede superar los 500 caracteres.')
    }
    const raffle = this.findRaffle(eventId)
    const prize = this.findPrizeForDrawing(raffle, prizeId)
    const live = prize.draws.find((d) => d.void === null)
    if (!live) throw rechazo('PRIZE_NOT_DRAWN')
    if (live.handovers.some((h) => h.reversedAt === null)) throw rechazo('PRIZE_ALREADY_REDEEMED')
    live.void = {
      code: body.code,
      note,
      voidedAt: this.now(),
      voidedByName: currentMockIdentity().nombre,
    }
    live.status = 'voided'
    // Anularlo otra vez lo saca del bombo aunque lo hubieran reactivado.
    raffle.reinstatedAttendeeIds = (raffle.reinstatedAttendeeIds ?? []).filter(
      (id) => id !== live.winnerAttendeeId,
    )
    this.persistState()
    return this.prizeResponse(prize)
  }

  /**
   * Como el servicio: en curso o completado, sin mirar el evento. El mock no inspecciona la firma
   * (tipo, tamaño): el lienzo siempre da un PNG chico.
   */
  async handOverPrize(
    eventId: string,
    prizeId: string,
    body: HandOverPrizeRequest,
  ): Promise<PrizeResponse> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesDraw)
    const errors: Record<string, string[]> = {}
    for (const [campo, falta, largo, tope] of HANDOVER_FIELDS) {
      const valor = String(body[campo]).trim()
      const clave = campo.charAt(0).toUpperCase() + campo.slice(1)
      if (!valor) errors[clave] = [falta]
      else if (valor.length > tope) errors[clave] = [largo]
    }
    if (body.signature.size === 0) {
      errors.Signature = ['La firma es obligatoria y no puede estar vacía.']
    }
    const primero = Object.values(errors)[0]?.[0]
    if (primero) throw new ApiError(primero, 400, errors)
    const raffle = this.findRaffle(eventId)
    const prize = this.findPrize(raffle, prizeId)
    if (raffle.state === 'draft') throw rechazo('RAFFLE_NOT_IN_PROGRESS')
    const live = prize.draws.find((d) => d.void === null)
    if (!live) throw rechazo('PRIZE_NOT_DRAWN')
    if (live.handovers.some((h) => h.reversedAt === null)) throw rechazo('PRIZE_ALREADY_REDEEMED')
    live.handovers.unshift({
      id: this.newId('handover'),
      receiverName: body.receiverName.trim(),
      receiverIdentityDocument: body.receiverIdentityDocument.trim(),
      receiverIsWinner: body.receiverIsWinner,
      signatureStoredFileId: this.newId('file'),
      redeemedAt: this.now(),
      redeemedById: currentMockIdentity().sub,
      redeemedByName: currentMockIdentity().nombre,
      reversedAt: null,
      reversedById: null,
      reversalReason: null,
    })
    live.status = 'redeemed'
    this.persistState()
    return this.prizeResponse(prize)
  }

  /** La entrega queda, con quién, cuándo y por qué se revirtió; el premio vuelve a `drawn`. */
  async reversePrizeHandover(
    eventId: string,
    prizeId: string,
    body: ReversePrizeHandoverRequest,
  ): Promise<PrizeResponse> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesDraw)
    const reason = body.reason?.trim() ?? ''
    if (!reason) throw rechazoDeCampo('Reason', 'El motivo de la reversión es obligatorio.')
    if (reason.length > 500) {
      throw rechazoDeCampo('Reason', 'El motivo de la reversión no puede superar 500 caracteres.')
    }
    const raffle = this.findRaffle(eventId)
    const prize = this.findPrize(raffle, prizeId)
    if (raffle.state === 'draft') throw rechazo('RAFFLE_NOT_IN_PROGRESS')
    const live = prize.draws.find((d) => d.void === null)
    const handover = live?.handovers.find((h) => h.reversedAt === null)
    if (!live || !handover) throw rechazo('PRIZE_NOT_REDEEMED')
    Object.assign(handover, {
      reversedAt: this.now(),
      reversedById: currentMockIdentity().sub,
      reversalReason: reason,
    })
    live.status = 'drawn'
    this.persistState()
    return this.prizeResponse(prize)
  }

  async findPrizeDrawByCode(code: string): Promise<PrizeDrawLookupResponse> {
    await this.delay()
    const key = normalizeRedemptionCode(code)
    for (const raffle of this.raffles) {
      for (const prize of raffle.rounds.flatMap((r) => r.prizes)) {
        const draw = prize.draws.find(
          (d) => key !== null && normalizeRedemptionCode(d.redemptionCode) === key,
        )
        if (!draw) continue
        const handover = draw.void ? undefined : draw.handovers.find((h) => h.reversedAt === null)
        return {
          drawId: draw.id,
          eventId: raffle.eventId,
          raffleId: raffle.id,
          prizeId: prize.id,
          prizeName: prize.name,
          winnerName: draw.winnerName,
          winnerCompany: draw.winnerCompany,
          status: draw.status,
          void: draw.void ? { code: draw.void.code, voidedAt: draw.void.voidedAt } : null,
          handover: handover
            ? { receiverName: handover.receiverName, redeemedAt: handover.redeemedAt }
            : null,
        }
      }
    }
    throw rechazo('REDEMPTION_CODE_NOT_FOUND', 404)
  }

  async listRaffles(params: PagingParams): Promise<RafflePage<RaffleListItem>> {
    await this.delay()
    const items = this.raffles
      .map((raffle): RaffleListItem => {
        const evento = this.findEvento(raffle.eventId)
        const states = raffle.rounds.flatMap((r) => r.prizes).map((p) => this.prizeStateOf(p.draws))
        return {
          raffleId: raffle.id,
          eventId: raffle.eventId,
          eventName: evento.name,
          eventStartDate: evento.startDate,
          state: raffle.state,
          prizeCount: states.length,
          drawnCount: states.filter((s) => s !== 'undrawn').length,
          redeemedCount: states.filter((s) => s === 'redeemed').length,
          startedAt: raffle.startedAt,
          completedAt: raffle.completedAt,
          linkedEventId: raffle.linkedEventId ?? null,
          parentEventId: evento.parentEventId ?? null,
        }
      })
      .sort((a, b) => b.eventStartDate.localeCompare(a.eventStartDate))
    return this.page(items, params)
  }

  async getRaffleTotals(): Promise<RaffleTotals> {
    await this.delay()
    const states = this.raffles.flatMap((raffle) =>
      raffle.rounds.flatMap((r) => r.prizes).map((p) => this.prizeStateOf(p.draws)),
    )
    return {
      raffles: this.raffles.length,
      active: this.raffles.filter((r) => r.state === 'in_progress').length,
      prizes: states.length,
      winners: states.filter((s) => s !== 'undrawn').length,
      redeemed: states.filter((s) => s === 'redeemed').length,
      qualifiedParticipants: this.raffles.reduce(
        (sum, r) => sum + (this.raffleQualifiedCounts[r.id] ?? 0),
        0,
      ),
    }
  }

  async listRaffleParticipants(eventId: string): Promise<RaffleParticipantItem[]> {
    await this.delay()
    this.sorteoSiHay(eventId)
    const overrides = this.raffleOverrides[eventId] ?? []
    // Los participantes de antes del número de boleto reciben uno la primera vez que se listan.
    const padron = this.raffleParticipants[this.padronDe(eventId)] ?? []
    if (padron.some((x) => !x.ticketNumber)) {
      const usados = new Set(padron.map((x) => x.ticketNumber ?? ''))
      for (const x of padron) {
        if (x.ticketNumber) continue
        x.ticketNumber = nuevoBoleto(usados)
        usados.add(x.ticketNumber)
      }
      this.persistState()
    }
    const base = [...padron]
    const seenEmails = new Set(base.map((p) => p.identityKey))

    // Incorpora asistentes con check-in del portal de convocatorias que no estén ya en el padrón.
    for (const r of this.portalRegistrations.values()) {
      if (r.eventId !== eventId) continue
      const email = r.email.trim().toLowerCase()
      if (seenEmails.has(email)) continue
      const regId = `reg-${eventId}-${r.reference}`
      const checkInInfo = this.checkIns.get(regId)
      const override = overrides.find((o) => o.identityKey === email)?.decision ?? null
      const checkedIn = Boolean(checkInInfo)
      seenEmails.add(email)
      base.push({
        id: regId,
        fullName: r.name,
        email,
        identityKey: email,
        company: r.company,
        department: r.company,
        employeeCode: r.reference,
        phone: null,
        qrCode: r.qrCode,
        checkedIn,
        checkedInAt: checkInInfo?.checkedInAt ?? null,
        source: 'convocatoria',
        qualified: override === 'included' ? true : override === 'excluded' ? false : checkedIn,
        override,
      })
    }

    const decisionDe = new Map(overrides.map((o) => [o.identityKey, o.decision]))
    const raffle = this.sorteoSiHay(eventId)
    const exigeLlegada = raffle?.requiresCheckIn !== false
    const ganaronEnVinculados = raffle ? this.linkedWinnerKeys(raffle) : new Set<string>()
    return structuredClone(
      base.map((p) => {
        const override = decisionDe.get(p.identityKey) ?? null
        // Como el servicio: el excluido a mano manda; después, quien ganó en un sorteo vinculado.
        const vinculado = override !== 'excluded' && ganaronEnVinculados.has(p.identityKey)
        return {
          ...p,
          override,
          exclusionReason: vinculado ? 'won_in_linked_raffle' : null,
          qualified: vinculado
            ? false
            : override === 'included'
              ? true
              : override === 'excluded'
                ? false
                : p.checkedIn || !exigeLlegada,
        }
      }),
    )
  }

  async importYouTubeComments(
    eventId: string,
    body: ImportYouTubeCommentsRequest,
  ): Promise<ImportYouTubeCommentsResponse> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const videoId = body.videoUrl.trim().slice(-11) || 'demo1234567'
    const sample = [
      { fullName: 'Ana Pérez (@anaperez)', employeeCode: `yt:${videoId}:1`, department: 'YouTube' },
      {
        fullName: 'Luis Gómez (@luisgomez)',
        employeeCode: `yt:${videoId}:2`,
        department: 'YouTube',
      },
      {
        fullName: 'María Cruz (@mariacruz)',
        employeeCode: `yt:${videoId}:3`,
        department: 'YouTube',
      },
    ]
    const imported = await this.importRaffleParticipants(eventId, {
      participants: sample,
      replaceExisting: body.replaceExisting,
      markCheckedIn: true,
      source: 'youtube',
    })
    return {
      videoId,
      totalCommentsRead: sample.length,
      qualifiedParticipants: sample.length,
      importedCount: imported.imported,
      updatedCount: imported.updated,
    }
  }

  async importRaffleParticipants(
    eventId: string,
    body: ImportRaffleParticipantsRequest,
  ): Promise<ImportRaffleParticipantsResponse> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const account = this.currentAccountRecord()
    const plan = getPlanDefinition(account.plan)
    if (plan.limits.maxParticipantsPerRaffle !== null) {
      const existingCount = body.replaceExisting
        ? 0
        : (this.raffleParticipants[this.padronDe(eventId)] ?? []).length
      const incoming = body.participants.filter((p) => p.fullName?.trim()).length
      const remaining = Math.max(0, plan.limits.maxParticipantsPerRaffle - existingCount)
      if (existingCount + incoming > plan.limits.maxParticipantsPerRaffle) {
        const extensions = { limit: plan.limits.maxParticipantsPerRaffle, remaining }
        throw new ApiError(
          apiErrorCodeLabelFor('PLAN_PARTICIPANT_LIMIT', extensions) ??
            'El padrón supera el tope de tu plan.',
          409,
          undefined,
          'PLAN_PARTICIPANT_LIMIT',
          extensions,
        )
      }
    }
    if (body.participants.some((x) => (x.tickets ?? 1) > 1)) {
      if (!this.featureSwitches.some((r) => r.key === 'sorteo.weighted-tickets' && r.enabled)) {
        throw new ApiError(
          'El sorteo ponderado por boletos todavía no está activado.',
          403,
          undefined,
          'FEATURE_DISABLED',
        )
      }
      if (!planPorClave(account.plan).sorteoPonderado) {
        throw new ApiError(
          "Tu plan actual no incluye la función 'sorteo ponderado'.",
          403,
          undefined,
          'PLAN_FEATURE_NOT_INCLUDED',
        )
      }
    }
    return this.importarPadron(eventId, body)
  }

  private invoiceStore?: InvoiceMockStore
  private invoices(): InvoiceMockStore {
    return (this.invoiceStore ??= new InvoiceMockStore())
  }

  private ensureInvoicePortal(): void {
    const on = (key: string) => this.featureSwitches.some((r) => r.key === key && r.enabled)
    if (!on('sorteo.invoices') || !on('sorteo.weighted-tickets'))
      throw new ApiError(
        'El sorteo por facturas todavía no está activado.',
        403,
        undefined,
        'FEATURE_DISABLED',
      )
  }

  async getInvoicePromoInfo(eventId: string): Promise<InvoicePromoInfo> {
    await this.delay()
    this.ensureInvoicePortal()
    const promo = this.invoices().promo(eventId)
    const now = new Date()
    return {
      eventName: this.eventos.find((e) => e.id === eventId)?.name ?? 'Evento',
      amountPerTicket: this.invoices().rule(eventId)?.amountPerTicket ?? null,
      startsAt: promo.startsAt,
      endsAt: promo.endsAt,
      termsText: promo.termsText,
      isOpen: now >= new Date(promo.startsAt) && now <= new Date(promo.endsAt),
    }
  }

  async submitInvoice(
    eventId: string,
    body: SubmitInvoiceRequest,
  ): Promise<{ trackingCode: string }> {
    await this.delay()
    this.ensureInvoicePortal()
    return { trackingCode: await this.invoices().submit(eventId, body) }
  }

  async getInvoiceStatus(eventId: string, trackingCode: string): Promise<InvoiceStatusView> {
    await this.delay()
    this.ensureInvoicePortal()
    return this.invoices().status(eventId, trackingCode)
  }

  async getInvoicePromo(eventId: string): Promise<InvoicePromo> {
    await this.delay()
    return this.invoices().promo(eventId)
  }

  async saveInvoicePromo(eventId: string, promo: InvoicePromo): Promise<InvoicePromo> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    this.ensureInvoicePortal()
    return this.invoices().savePromo(eventId, promo)
  }

  async listInvoices(eventId: string, filter: InvoiceQueueFilter): Promise<InvoiceQueue> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    return this.invoices().list(eventId, filter, (i) =>
      (this.raffleParticipants[this.padronDe(eventId)] ?? []).find(
        (p) => p.employeeCode === i.cedula || p.email === i.email,
      ),
    )
  }

  async getInvoiceFile(eventId: string, invoiceId: string): Promise<Blob> {
    await this.delay()
    return (await fetch(this.invoices().file(eventId, invoiceId))).blob()
  }

  async approveInvoice(
    eventId: string,
    invoiceId: string,
    body: { ncf: string; amount: number; confirmHolder?: boolean },
  ): Promise<{ tickets: number }> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    this.ensureInvoicePortal()
    const invoice = this.invoices().pendingInvoice(eventId, invoiceId)
    const rule = this.invoices().rule(eventId)
    if (!rule?.amountPerTicket)
      throw new ApiError(
        'Falta la regla de boletos por monto en este evento.',
        409,
        undefined,
        'ENTRY_RULE_MISSING',
      )
    const roster = () => this.raffleParticipants[this.padronDe(eventId)] ?? []
    const mine = () =>
      roster().find((p) => p.employeeCode === invoice.cedula || p.email === invoice.email)
    const holder = mine()
    if (!body.confirmHolder && holder && !samePerson(holder, invoice))
      throw new ApiError(
        `Los boletos irían a ${holder.fullName} (${holder.email}), que ya está en el sorteo con esa cédula o correo y no coincide con quien envió la factura.`,
        409,
        undefined,
        'INVOICE_HOLDER_MISMATCH',
      )
    const current = holder?.tickets ?? 0
    const tickets = Math.max(
      0,
      Math.min(
        Math.floor(body.amount / rule.amountPerTicket),
        rule.maxTicketsPerEntry ?? 10_000,
        (rule.maxTicketsPerPerson ?? 10_000) - current,
      ),
    )
    if (tickets > 0)
      this.importarPadron(eventId, {
        participants: [
          {
            fullName: invoice.fullName,
            email: invoice.email,
            employeeCode: invoice.cedula,
            phone: invoice.phone,
            tickets: current + tickets,
          },
        ],
        replaceExisting: false,
      })
    this.invoices().approve(invoice, body.ncf, body.amount, tickets, mine()?.ticketNumber ?? '')
    return { tickets }
  }

  async rejectInvoice(eventId: string, invoiceId: string, reason: string): Promise<void> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    this.invoices().reject(eventId, invoiceId, reason)
  }

  async getEntryRule(eventId: string): Promise<EntryRule> {
    await this.delay()
    return structuredClone(
      this.invoices().rule(eventId) ?? {
        amountPerTicket: null,
        pointsPerTicket: null,
        maxTicketsPerEntry: null,
        maxTicketsPerPerson: null,
      },
    )
  }

  async saveEntryRule(eventId: string, rule: EntryRule): Promise<EntryRule> {
    await this.delay()
    if (rule.amountPerTicket == null && rule.pointsPerTicket == null)
      throw rechazoDeCampo('amountPerTicket', 'Indique el monto o los puntos que valen un boleto.')
    const on = (key: string) => this.featureSwitches.some((r) => r.key === key && r.enabled)
    if (!(on('api.entries') || on('sorteo.invoices')) || !on('sorteo.weighted-tickets'))
      throw new ApiError(
        'La API de facturas y puntos todavía no está activada.',
        403,
        undefined,
        'FEATURE_DISABLED',
      )
    const plan = this.currentAccountRecord().plan
    if (
      !(on('sorteo.invoices') || getPlanDefinition(plan).features.api) ||
      !planPorClave(plan).sorteoPonderado
    )
      throw rechazo('PLAN_FEATURE_NOT_INCLUDED', 403)
    this.invoices().saveRule(eventId, rule)
    return structuredClone(rule)
  }

  async listRaffleEntries(): Promise<EntryHistoryItem[]> {
    await this.delay()
    return []
  }

  async listRaffleTicketHistory(eventId: string): Promise<RaffleTicketChange[]> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    return structuredClone(this.ticketChanges[this.padronDe(eventId)] ?? [])
  }

  /** La importación sin el control de rol: la usa también el registro en la puerta. */
  private async importarPadron(
    eventId: string,
    body: ImportRaffleParticipantsRequest,
  ): Promise<ImportRaffleParticipantsResponse> {
    const raffle = this.sorteoSiHay(eventId)
    if (raffle?.state === 'completed') throw rechazo('RAFFLE_COMPLETED')

    const source = body.source ?? 'excel'
    const current = body.replaceExisting
      ? []
      : [...(this.raffleParticipants[this.padronDe(eventId)] ?? [])]
    const overrides = this.raffleOverrides[eventId] ?? []
    let imported = 0
    let updated = 0
    // Índices en vez de buscar en la lista por cada fila: con 25.000 filas eso son 600 millones
    // de comparaciones.
    const porEmail = new Map(current.filter((p) => p.email).map((p) => [p.email!.toLowerCase(), p]))
    const porCodigo = new Map(
      current.filter((p) => p.employeeCode).map((p) => [p.employeeCode!.toLowerCase(), p]),
    )
    const porQr = new Map(current.map((p) => [p.qrCode.toLowerCase(), p]))
    const boletos = new Set(current.map((x) => x.ticketNumber ?? ''))
    const decisionDe = new Map(overrides.map((o) => [o.identityKey, o.decision]))
    const rejected: RaffleParticipantImportRejection[] = []
    let fila = 0
    const boletosAntes = new Map(
      (this.raffleParticipants[this.padronDe(eventId)] ?? []).map((x) => [
        x.identityKey,
        x.tickets ?? 1,
      ]),
    )
    const cambios: RaffleTicketChange[] = []
    const anotar = (x: RaffleParticipantItem, antes: number) => {
      if ((x.tickets ?? 1) === antes) return
      cambios.push({
        fullName: x.fullName,
        previousTickets: antes,
        newTickets: x.tickets ?? 1,
        changedByName: currentMockIdentity().nombre,
        source,
        changedAt: this.now(),
      })
    }

    for (const raw of body.participants) {
      fila++
      const fullName = raw.fullName?.trim()
      if (!fullName) continue
      const cleanCode = raw.employeeCode?.trim() || null
      const correoDado = raw.email?.trim().toLowerCase() || null
      // Como events-service: sin correo ni ID no hay cómo reconocer a la persona.
      if (!correoDado && !cleanCode) {
        rejected.push({ row: fila, reason: 'missing_email_and_id' })
        continue
      }
      const boletosDados = raw.tickets
      if (
        boletosDados != null &&
        !(Number.isInteger(boletosDados) && boletosDados >= 1 && boletosDados <= 10_000)
      ) {
        rejected.push({ row: fila, reason: 'invalid_tickets' })
        continue
      }
      // Manda el código; el correo solo une si no contradice el código.
      const duenoCorreo = correoDado ? porEmail.get(correoDado) : undefined
      const correoDeOtro =
        !!duenoCorreo &&
        !!cleanCode &&
        !!duenoCorreo.employeeCode &&
        duenoCorreo.employeeCode.toLowerCase() !== cleanCode.toLowerCase()
      const existing =
        (cleanCode ? porCodigo.get(cleanCode.toLowerCase()) : undefined) ??
        (correoDeOtro ? undefined : duenoCorreo) ??
        (raw.qrCode ? porQr.get(raw.qrCode.trim().toLowerCase()) : undefined)
      const libre = (c: string) => !porEmail.has(c) || porEmail.get(c) === existing
      // Un correo compartido no tumba la carga: el ID manda y el segundo entra sin ese correo.
      const email = correoDado && libre(correoDado) ? correoDado : (existing?.email ?? null)
      const identityKey =
        claveDePersona(email, cleanCode ?? existing?.employeeCode) ?? existing?.identityKey ?? ''
      const checkedIn = body.markCheckedIn ?? raw.checkedIn ?? true
      const now = checkedIn ? this.now() : null
      if (existing) {
        existing.fullName = fullName
        existing.email = email
        existing.identityKey = identityKey
        if (raw.company !== undefined) existing.company = raw.company?.trim() || null
        if (raw.department !== undefined) existing.department = raw.department?.trim() || null
        if (raw.location !== undefined) existing.location = raw.location?.trim() || null
        if (raw.firstName !== undefined) existing.firstName = raw.firstName?.trim() || null
        if (raw.lastName !== undefined) existing.lastName = raw.lastName?.trim() || null
        if (cleanCode) existing.employeeCode = cleanCode
        if (raw.phone !== undefined) existing.phone = raw.phone?.trim() || null
        const antes = existing.tickets ?? 1
        if (raw.tickets != null) existing.tickets = raw.tickets
        anotar(existing, antes)
        if (raw.qrCode?.trim()) existing.qrCode = raw.qrCode.trim()
        if (body.markCheckedIn !== undefined || raw.checkedIn !== undefined) {
          existing.checkedIn = checkedIn
          existing.checkedInAt = checkedIn ? (existing.checkedInAt ?? now) : null
        }
        existing.source = source
        if (email) porEmail.set(email, existing)
        if (cleanCode) porCodigo.set(cleanCode.toLowerCase(), existing)
        porQr.set(existing.qrCode.toLowerCase(), existing)
        const ov = decisionDe.get(identityKey) ?? null
        existing.override = ov
        existing.qualified =
          ov === 'included' ? true : ov === 'excluded' ? false : existing.checkedIn
        const regId = `reg-${eventId}-${existing.id}`
        if (existing.checkedIn) {
          if (!this.checkIns.has(regId)) {
            this.checkIns.set(regId, {
              checkedInAt: existing.checkedInAt ?? this.now(),
              checkedInById: currentMockIdentity().sub,
            })
          }
        } else {
          this.checkIns.delete(regId)
        }
        updated++
      } else {
        const id = this.newId('part')
        const qrCode =
          raw.qrCode?.trim() ||
          `QR-${eventId
            .replace(/[^a-zA-Z0-9]/g, '')
            .slice(-4)
            .toUpperCase()}-${this.sequence}`
        const ov = decisionDe.get(identityKey) ?? null
        const ticketNumber = nuevoBoleto(boletos)
        boletos.add(ticketNumber)
        const item: RaffleParticipantItem = {
          id,
          ticketNumber,
          tickets: raw.tickets ?? 1,
          fullName,
          email,
          identityKey,
          company: raw.company?.trim() || raw.department?.trim() || null,
          department: raw.department?.trim() || raw.company?.trim() || null,
          location: raw.location?.trim() || null,
          firstName: raw.firstName?.trim() || null,
          lastName: raw.lastName?.trim() || null,
          employeeCode: cleanCode,
          phone: raw.phone?.trim() || null,
          qrCode,
          checkedIn,
          checkedInAt: now,
          source,
          qualified: ov === 'included' ? true : ov === 'excluded' ? false : checkedIn,
          override: ov,
        }
        current.push(item)
        anotar(item, body.replaceExisting ? (boletosAntes.get(identityKey) ?? 1) : 1)
        if (email) porEmail.set(email, item)
        if (cleanCode) porCodigo.set(cleanCode.toLowerCase(), item)
        porQr.set(qrCode.toLowerCase(), item)
        if (checkedIn) {
          this.checkIns.set(`reg-${eventId}-${id}`, {
            checkedInAt: now ?? this.now(),
            checkedInById: currentMockIdentity().sub,
          })
        }
        imported++
      }
    }

    this.raffleParticipants[this.padronDe(eventId)] = current
    if (cambios.length > 0) {
      const padron = this.padronDe(eventId)
      this.ticketChanges[padron] = [...cambios, ...(this.ticketChanges[padron] ?? [])].slice(0, 200)
    }
    this.persistState()
    const list = await this.listRaffleParticipants(eventId)
    return { imported, updated, total: list.length, participants: list, rejected }
  }

  async setRaffleParticipantCheckIn(
    eventId: string,
    registrationIdOrCode: string,
    checkedIn: boolean,
  ): Promise<RaffleParticipantItem> {
    await this.delay()
    this.sorteoSiHay(eventId)
    const norm = registrationIdOrCode.trim().toLowerCase()
    const list = this.raffleParticipants[this.padronDe(eventId)] ?? []
    const item = list.find(
      (p) =>
        p.id.toLowerCase() === norm ||
        p.qrCode.toLowerCase() === norm ||
        p.email?.toLowerCase() === norm ||
        (p.employeeCode && p.employeeCode.toLowerCase() === norm),
    )
    if (!item) throw rechazo('REGISTRATION_NOT_FOUND', 404)
    item.checkedIn = checkedIn
    item.checkedInAt = checkedIn ? (item.checkedInAt ?? this.now()) : null
    const regId = `reg-${eventId}-${item.id}`
    if (checkedIn) {
      this.checkIns.set(regId, {
        checkedInAt: item.checkedInAt ?? this.now(),
        checkedInById: currentMockIdentity().sub,
      })
    } else {
      this.checkIns.delete(regId)
    }
    const ov =
      (this.raffleOverrides[eventId] ?? []).find((o) => o.identityKey === item.identityKey)
        ?.decision ?? null
    item.override = ov
    item.qualified = ov === 'included' ? true : ov === 'excluded' ? false : checkedIn
    this.persistState()
    return structuredClone(item)
  }

  async bulkRaffleCheckIn(eventId: string, checkedIn: boolean): Promise<void> {
    await this.delay()
    this.sorteoSiHay(eventId)
    const list = this.raffleParticipants[this.padronDe(eventId)] ?? []
    const now = this.now()
    const sub = currentMockIdentity().sub
    const overrides = this.raffleOverrides[eventId] ?? []
    for (const p of list) {
      p.checkedIn = checkedIn
      p.checkedInAt = checkedIn ? (p.checkedInAt ?? now) : null
      const regId = `reg-${eventId}-${p.id}`
      if (checkedIn) {
        this.checkIns.set(regId, { checkedInAt: p.checkedInAt ?? now, checkedInById: sub })
      } else {
        this.checkIns.delete(regId)
      }
      const ov = overrides.find((o) => o.identityKey === p.identityKey)?.decision ?? null
      p.qualified = ov === 'included' ? true : ov === 'excluded' ? false : checkedIn
    }
    this.persistState()
  }

  async getRaffleBadgesPdf(eventId: string): Promise<Blob> {
    await this.delay()
    void eventId
    throw new ApiError(
      'La descarga del PDF oficial de gafetes (badges.pdf) requiere conexión al backend.',
      501,
      undefined,
      'MOCK_UNSUPPORTED',
    )
  }

  async removeRaffleParticipant(eventId: string, emailOrCode: string): Promise<void> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const raffle = this.sorteoSiHay(eventId)
    if (raffle && raffle.state !== 'draft') throw rechazo('RAFFLE_NOT_DRAFT')
    // Como el servicio: por id, correo o ID de empleado.
    const norm = emailOrCode.trim().toLowerCase()
    const existing = this.raffleParticipants[this.padronDe(eventId)] ?? []
    const target = existing.find(
      (p) =>
        p.id.toLowerCase() === norm ||
        p.email === norm ||
        p.employeeCode?.trim().toLowerCase() === norm,
    )
    if (target) {
      this.checkIns.delete(`reg-${eventId}-${target.id}`)
    }
    this.raffleParticipants[this.padronDe(eventId)] = existing.filter((p) => p !== target)
    this.persistState()
  }

  async getCurrentAccount(): Promise<AccountSummary> {
    await this.delay()
    const account = this.currentAccountRecord()
    const plan = getPlanDefinition(account.plan)
    const period = this.planPeriods[account.id] ?? { startedAt: account.createdAt, expiresAt: null }
    const activeRaffles = Object.values(this.raffles).filter(
      (r) => r.state === 'draft' || r.state === 'in_progress',
    ).length
    const now = new Date()
    const nextMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1, 4, 0, 0))
    return {
      id: account.id,
      name: account.name,
      plan: plan.key,
      planName: plan.displayName,
      status: account.status,
      planStartedAt: period.startedAt,
      planExpiresAt: period.expiresAt,
      usage: {
        activeRaffles,
        monthlyRafflesCreated: Object.keys(this.raffles).length,
        users: this.accountUsers.filter((u) => u.enabled).length,
      },
      limits: { ...plan.limits },
      resetsAt: nextMonth.toISOString(),
      features: { ...plan.features },
    }
  }

  async listAccountPlanRequests(): Promise<AccountPlanRequestsResponse> {
    await this.delay()
    this.assertUsersManage()
    const account = this.currentAccountRecord()
    const period = this.planPeriods[account.id]
    const requests = this.planRequests
      .filter((r) => r.accountId === account.id)
      .toSorted((a, b) => b.requestedAt.localeCompare(a.requestedAt))
    return {
      accountId: account.id,
      accountName: account.name,
      currentPlan: getPlanDefinition(account.plan).key,
      planExpiresAt: period?.expiresAt ?? null,
      bankTransfer: { ...this.mockBankTransfer },
      requests: structuredClone(requests),
    }
  }

  async createAccountPlanRequest(body: CreatePlanRequestInput): Promise<PlanRequest> {
    await this.delay()
    this.assertUsersManage()
    if (!isPaidPlan(body.plan)) {
      throw rechazo('PLAN_REQUEST_INVALID_PLAN', 400)
    }
    const account = this.currentAccountRecord()
    if (this.planRequests.some((r) => r.accountId === account.id && r.status === 'pending')) {
      throw rechazo('PLAN_REQUEST_PENDING', 409)
    }
    const plan = getPlanDefinition(body.plan)
    const identity = currentMockIdentity()
    const req: PlanRequest = {
      id: crypto.randomUUID(),
      accountId: account.id,
      accountName: account.name,
      requestedPlan: plan.key,
      requestedPlanName: plan.displayName,
      monthlyPriceDop: plan.monthlyPriceDop,
      status: 'pending',
      transferReference: body.transferReference?.trim() || null,
      requestedAt: new Date().toISOString(),
      requestedById: identity.sub,
      requesterEmail: identity.email ?? null,
      decidedAt: null,
      decidedById: null,
      rejectionReason: null,
      paidPeriodStart: null,
      paidPeriodEnd: null,
    }
    this.planRequests.unshift(req)
    this.persistState()
    return structuredClone(req)
  }

  async cancelAccountPlanRequest(id: string): Promise<PlanRequest> {
    await this.delay()
    this.assertUsersManage()
    const account = this.currentAccountRecord()
    const req = this.planRequests.find((r) => r.id === id && r.accountId === account.id)
    if (!req) throw rechazo('PLAN_REQUEST_NOT_FOUND', 404)
    if (req.status !== 'pending') throw rechazo('PLAN_REQUEST_NOT_PENDING', 409)
    req.status = 'cancelled'
    req.decidedAt = new Date().toISOString()
    req.decidedById = currentMockIdentity().sub
    this.persistState()
    return structuredClone(req)
  }

  async listAdminPlanRequests(status?: PlanRequestStatus): Promise<PlanRequest[]> {
    await this.delay()
    this.assertPlatformAdmin()
    const list = status ? this.planRequests.filter((r) => r.status === status) : this.planRequests
    return structuredClone(list.toSorted((a, b) => b.requestedAt.localeCompare(a.requestedAt)))
  }

  async approvePlanRequest(id: string, body?: ApprovePlanRequestInput): Promise<PlanRequest> {
    await this.delay()
    this.assertPlatformAdmin()
    const req = this.planRequests.find((r) => r.id === id)
    if (!req) throw rechazo('PLAN_REQUEST_NOT_FOUND', 404)
    if (req.status !== 'pending') throw rechazo('PLAN_REQUEST_NOT_PENDING', 409)
    const now = new Date()
    const start = body?.paidPeriodStart ? new Date(body.paidPeriodStart) : now
    const end = body?.paidPeriodEnd
      ? new Date(body.paidPeriodEnd)
      : new Date(start.getTime() + 30 * 24 * 60 * 60 * 1000)
    if (end.getTime() <= start.getTime()) {
      throw rechazo('PLAN_REQUEST_INVALID_PERIOD', 400)
    }
    req.status = 'approved'
    req.decidedAt = now.toISOString()
    req.decidedById = currentMockIdentity().sub
    req.paidPeriodStart = start.toISOString()
    req.paidPeriodEnd = end.toISOString()
    const account = this.platformAccounts.find((a) => a.id === req.accountId)
    if (account) {
      account.plan = req.requestedPlan
      this.planPeriods[account.id] = {
        startedAt: req.paidPeriodStart,
        expiresAt: req.paidPeriodEnd,
      }
    }
    this.persistState()
    return structuredClone(req)
  }

  async rejectPlanRequest(id: string, body: RejectPlanRequestInput): Promise<PlanRequest> {
    await this.delay()
    this.assertPlatformAdmin()
    const req = this.planRequests.find((r) => r.id === id)
    if (!req) throw rechazo('PLAN_REQUEST_NOT_FOUND', 404)
    if (req.status !== 'pending') throw rechazo('PLAN_REQUEST_NOT_PENDING', 409)
    const reason = body.reason?.trim()
    if (!reason) throw rechazo('PLAN_REQUEST_REJECTION_REASON_REQUIRED', 400)
    req.status = 'rejected'
    req.rejectionReason = reason
    req.decidedAt = new Date().toISOString()
    req.decidedById = currentMockIdentity().sub
    this.persistState()
    return structuredClone(req)
  }

  /** Solo para pruebas: cambia el plan de la cuenta activa en el mock. */
  setMockAccountPlan(plan: PlanKey): void {
    const account = this.currentAccountRecord()
    account.plan = plan
  }

  private _prizeWheels?: PrizeWheelMockStore

  private prizeWheels(): PrizeWheelMockStore {
    if (!this._prizeWheels) {
      const defaultEventId = this.eventos[0]?.id ?? 'evt-demo-1'
      const defaultAccountId = this.currentAccountRecord().id
      this._prizeWheels = new PrizeWheelMockStore(defaultEventId, defaultAccountId)
    }
    return this._prizeWheels
  }

  private ensurePrizeWheelAvailable(): void {
    const enabled = this.featureSwitches.some((r) => r.key === 'sorteo.prize-wheel' && r.enabled)
    if (!enabled) {
      throw new ApiError(
        'La ruleta de premios en stand todavía no está activada.',
        403,
        undefined,
        'FEATURE_DISABLED',
      )
    }
    const plan = this.currentAccountRecord().plan
    if (plan !== 'pro' && plan !== 'advanced') {
      throw new ApiError(
        'Tu plan actual no incluye la función ruleta de premios.',
        403,
        undefined,
        'PLAN_FEATURE_NOT_INCLUDED',
      )
    }
  }

  private wheelChannel(wheelId: string): BroadcastChannel | null {
    return typeof BroadcastChannel === 'undefined'
      ? null
      : new BroadcastChannel(`sorteo360.ruleta.${wheelId}`)
  }

  async listEventPrizeWheels(eventId: string): Promise<PrizeWheel[]> {
    return this.prizeWheels().listByEvent(eventId)
  }

  async createPrizeWheel(eventId: string, body: SavePrizeWheelRequest): Promise<PrizeWheel> {
    this.ensurePrizeWheelAvailable()
    return this.prizeWheels().create(eventId, this.currentAccountRecord().id, body)
  }

  async getPrizeWheel(wheelId: string): Promise<PrizeWheel> {
    return this.prizeWheels().getById(wheelId)
  }

  async updatePrizeWheel(wheelId: string, body: SavePrizeWheelRequest): Promise<PrizeWheel> {
    this.ensurePrizeWheelAvailable()
    return this.prizeWheels().update(wheelId, body)
  }

  async openPrizeWheel(wheelId: string): Promise<PrizeWheel> {
    this.ensurePrizeWheelAvailable()
    return this.prizeWheels().setOpen(wheelId, true)
  }

  async closePrizeWheel(wheelId: string): Promise<PrizeWheel> {
    return this.prizeWheels().setOpen(wheelId, false)
  }

  async deletePrizeWheel(wheelId: string): Promise<void> {
    this.prizeWheels().delete(wheelId)
  }

  async identifyPrizeWheelPerson(
    wheelId: string,
    identifier: string,
  ): Promise<PrizeWheelIdentifiedPerson> {
    const wheel = this.prizeWheels().getById(wheelId)
    const participants = await this.listRaffleParticipants(wheel.eventId)
    return this.prizeWheels().identify(wheelId, identifier, participants)
  }

  async spinPrizeWheel(
    wheelId: string,
    requestId: string,
    identifier?: string | null,
  ): Promise<PrizeWheelSpin> {
    this.ensurePrizeWheelAvailable()
    const wheel = this.prizeWheels().getById(wheelId)
    const participants = await this.listRaffleParticipants(wheel.eventId)
    return this.prizeWheels().spin(wheelId, requestId, identifier, participants)
  }

  async listPrizeWheelSpins(wheelId: string): Promise<PrizeWheelSpin[]> {
    return this.prizeWheels().listSpins(wheelId)
  }

  async deliverPrizeWheelSpin(wheelId: string, spinId: string): Promise<PrizeWheelSpin> {
    return this.prizeWheels().deliver(wheelId, spinId, currentMockIdentity().sub)
  }

  async exportPrizeWheelSpinsCsv(wheelId: string): Promise<string> {
    return this.prizeWheels().exportCsv(wheelId)
  }

  async getPrizeWheelPublicInfo(wheelId: string): Promise<PrizeWheelPublicInfo> {
    this.ensurePrizeWheelAvailable()
    const wheel = this.prizeWheels().getById(wheelId)
    const ev = this.eventos.find((e) => e.id === wheel.eventId)
    return this.prizeWheels().getPublicInfo(wheelId, ev?.name ?? 'Evento')
  }

  async registerPrizeWheelPublicPlayer(
    wheelId: string,
    body: RegisterPrizeWheelPlayerRequest,
  ): Promise<RegisterPrizeWheelPlayerResponse> {
    this.ensurePrizeWheelAvailable()
    return this.prizeWheels().registerPublicPlayer(wheelId, body)
  }

  async publishPrizeWheelScreenState(
    wheelId: string,
    state: Record<string, unknown>,
  ): Promise<void> {
    const ch = this.wheelChannel(wheelId)
    ch?.postMessage({ type: 'state', data: state })
    ch?.close()
  }

  async sendPrizeWheelScreenCommand(
    wheelId: string,
    command: Record<string, unknown>,
  ): Promise<void> {
    const ch = this.wheelChannel(wheelId)
    if (!ch) {
      throw new ApiError('El canal de control remoto no está disponible en este navegador.', 503)
    }
    ch.postMessage({ type: 'command', data: command })
    ch.close()
  }

  openPrizeWheelScreenStream(
    wheelId: string,
    onEvent: (type: 'state' | 'command', data: Record<string, unknown>) => void,
  ): () => void {
    const ch = this.wheelChannel(wheelId)
    if (!ch) return () => {}
    ch.onmessage = (ev) => {
      const msg = ev.data as { type?: 'state' | 'command'; data?: Record<string, unknown> }
      if ((msg.type === 'state' || msg.type === 'command') && msg.data) {
        onEvent(msg.type, msg.data)
      }
    }
    return () => ch.close()
  }

  // ---------- Fase 3.2: Turnos de personal (StaffShifts) ----------

  private staffShiftsByEvent = new Map<string, StaffShiftResponse[]>()
  private teamShareLinksByEvent = new Map<
    string,
    Array<{ link: TeamShareLinkResponse; token: string }>
  >()

  async listStaffShifts(
    eventId: string,
    params?: ListStaffShiftsParams,
  ): Promise<StaffShiftResponse[]> {
    const list = this.staffShiftsByEvent.get(eventId) ?? []
    const filtered = list.filter((s) => {
      if (params?.doorId && s.doorId !== params.doorId) return false
      if (params?.status && s.status !== params.status) return false
      if (params?.activeAt) {
        const at = new Date(params.activeAt).getTime()
        if (new Date(s.startsAt).getTime() > at || new Date(s.endsAt).getTime() < at) return false
      }
      return true
    })
    return structuredClone(filtered)
  }

  async createStaffShift(
    eventId: string,
    body: CreateStaffShiftRequest,
  ): Promise<StaffShiftResponse> {
    if (!body.roleTitle.trim() || !body.locationLabel.trim() || !body.assigneeName.trim()) {
      throw new ApiError('Puesto, ubicación y asignado son obligatorios.', 400, undefined, 'SHIFT_INVALID_INPUT')
    }
    if (new Date(body.endsAt).getTime() <= new Date(body.startsAt).getTime()) {
      throw new ApiError('La hora de fin debe ser posterior a la de inicio.', 400, undefined, 'SHIFT_INVALID_TIME_RANGE')
    }
    const now = this.now()
    const shiftId = `shift-${++this.sequence}`
    const tasks: StaffShiftTaskResponse[] = (body.tasks ?? []).map((t, idx) => ({
      id: `task-${++this.sequence}`,
      eventId,
      shiftId,
      title: t.title.trim(),
      details: t.details ?? null,
      sortOrder: t.sortOrder ?? idx,
      isCompleted: false,
      completedAt: null,
      completedByName: null,
      createdAt: now,
      updatedAt: now,
    }))
    const shift: StaffShiftResponse = {
      id: shiftId,
      eventId,
      doorId: body.doorId ?? null,
      roleTitle: body.roleTitle.trim(),
      locationLabel: body.locationLabel.trim(),
      assigneeUserId: body.assigneeUserId ?? null,
      assigneeName: body.assigneeName.trim(),
      assigneeContact: body.assigneeContact ?? null,
      startsAt: body.startsAt,
      endsAt: body.endsAt,
      status: 'scheduled',
      notes: body.notes ?? null,
      createdById: currentMockIdentity()?.sub ?? 'mock-user',
      createdAt: now,
      updatedAt: now,
      tasks,
    }
    const list = this.staffShiftsByEvent.get(eventId) ?? []
    list.push(shift)
    this.staffShiftsByEvent.set(eventId, list)
    return structuredClone(shift)
  }

  async updateStaffShift(
    eventId: string,
    shiftId: string,
    body: UpdateStaffShiftRequest,
  ): Promise<StaffShiftResponse> {
    const list = this.staffShiftsByEvent.get(eventId) ?? []
    const shift = list.find((s) => s.id === shiftId)
    if (!shift) throw new ApiError('Turno no encontrado.', 404)
    const nextStart = body.startsAt ?? shift.startsAt
    const nextEnd = body.endsAt ?? shift.endsAt
    if (new Date(nextEnd).getTime() <= new Date(nextStart).getTime()) {
      throw new ApiError('La hora de fin debe ser posterior a la de inicio.', 400, undefined, 'SHIFT_INVALID_TIME_RANGE')
    }
    if (body.updateDoorId) shift.doorId = body.doorId ?? null
    if (body.roleTitle != null) shift.roleTitle = body.roleTitle.trim()
    if (body.locationLabel != null) shift.locationLabel = body.locationLabel.trim()
    if (body.updateAssigneeUserId) shift.assigneeUserId = body.assigneeUserId ?? null
    if (body.assigneeName != null) shift.assigneeName = body.assigneeName.trim()
    if (body.updateAssigneeContact) shift.assigneeContact = body.assigneeContact ?? null
    shift.startsAt = nextStart
    shift.endsAt = nextEnd
    if (body.status != null) shift.status = body.status
    if (body.updateNotes) shift.notes = body.notes ?? null
    shift.updatedAt = this.now()
    return structuredClone(shift)
  }

  async deleteStaffShift(eventId: string, shiftId: string): Promise<void> {
    const list = this.staffShiftsByEvent.get(eventId) ?? []
    const idx = list.findIndex((s) => s.id === shiftId)
    if (idx < 0) throw new ApiError('Turno no encontrado.', 404)
    if (list[idx].status !== 'scheduled') {
      throw new ApiError('Solo se pueden eliminar turnos en estado scheduled.', 409)
    }
    list.splice(idx, 1)
  }

  async addStaffShiftTask(
    eventId: string,
    shiftId: string,
    body: CreateStaffShiftTaskRequest,
  ): Promise<StaffShiftTaskResponse> {
    const list = this.staffShiftsByEvent.get(eventId) ?? []
    const shift = list.find((s) => s.id === shiftId)
    if (!shift) throw new ApiError('Turno no encontrado.', 404)
    const now = this.now()
    const task: StaffShiftTaskResponse = {
      id: `task-${++this.sequence}`,
      eventId,
      shiftId,
      title: body.title.trim(),
      details: body.details ?? null,
      sortOrder: body.sortOrder ?? shift.tasks.length,
      isCompleted: false,
      completedAt: null,
      completedByName: null,
      createdAt: now,
      updatedAt: now,
    }
    shift.tasks.push(task)
    shift.updatedAt = now
    return structuredClone(task)
  }

  async updateStaffShiftTask(
    eventId: string,
    shiftId: string,
    taskId: string,
    body: UpdateStaffShiftTaskRequest,
    teamLinkToken?: string,
  ): Promise<StaffShiftTaskResponse> {
    let actorName = currentMockIdentity()?.nombre ?? 'Operador'
    if (teamLinkToken) {
      const resolved = await this.resolveTeamShareLink({ token: teamLinkToken })
      if (resolved.eventId !== eventId || resolved.shiftId !== shiftId) {
        throw new ApiError('El enlace no tiene permiso para este turno.', 403)
      }
      actorName = resolved.label
    }
    const list = this.staffShiftsByEvent.get(eventId) ?? []
    const shift = list.find((s) => s.id === shiftId)
    if (!shift) throw new ApiError('Turno no encontrado.', 404)
    const task = shift.tasks.find((t) => t.id === taskId)
    if (!task) throw new ApiError('Tarea no encontrada.', 404)
    const now = this.now()
    if (body.isCompleted !== undefined && body.isCompleted !== null) {
      task.isCompleted = body.isCompleted
      task.completedAt = body.isCompleted ? now : null
      task.completedByName = body.isCompleted ? actorName : null
    }
    if (body.title != null) task.title = body.title.trim()
    if (body.updateDetails) task.details = body.details ?? null
    if (body.sortOrder != null) task.sortOrder = body.sortOrder
    task.updatedAt = now
    shift.updatedAt = now
    return structuredClone(task)
  }

  async deleteStaffShiftTask(eventId: string, shiftId: string, taskId: string): Promise<void> {
    const list = this.staffShiftsByEvent.get(eventId) ?? []
    const shift = list.find((s) => s.id === shiftId)
    if (!shift) throw new ApiError('Turno no encontrado.', 404)
    const idx = shift.tasks.findIndex((t) => t.id === taskId)
    if (idx < 0) throw new ApiError('Tarea no encontrada.', 404)
    shift.tasks.splice(idx, 1)
    shift.updatedAt = this.now()
  }

  // ---------- Fase 3.3: Enlaces de equipo con vencimiento (TeamShareLinks) ----------

  async listTeamShareLinks(eventId: string): Promise<TeamShareLinkResponse[]> {
    const entries = this.teamShareLinksByEvent.get(eventId) ?? []
    const now = Date.now()
    return entries.map(({ link }) => ({
      ...structuredClone(link),
      status: link.revokedAt
        ? 'revoked'
        : new Date(link.expiresAt).getTime() <= now
          ? 'expired'
          : 'active',
    }))
  }

  async createTeamShareLink(
    eventId: string,
    body: CreateTeamShareLinkRequest,
  ): Promise<CreateTeamShareLinkResponse> {
    if (!body.label.trim()) {
      throw new ApiError('La etiqueta del enlace es obligatoria.', 400, undefined, 'TEAM_LINK_INVALID_INPUT')
    }
    const now = new Date()
    const expiresAt = body.expiresAt ?? new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString()
    if (new Date(expiresAt).getTime() <= now.getTime()) {
      throw new ApiError('La fecha de vencimiento debe ser futura.', 400, undefined, 'TEAM_LINK_INVALID_EXPIRY')
    }
    const id = `tlink-${++this.sequence}`
    const token = `tlk_${id}_${Math.random().toString(36).slice(2, 10)}`
    const link: TeamShareLinkResponse = {
      id,
      eventId,
      doorId: body.doorId ?? null,
      shiftId: body.shiftId ?? null,
      label: body.label.trim(),
      scope: body.scope,
      status: 'active',
      expiresAt,
      revokedAt: null,
      lastUsedAt: null,
      useCount: 0,
      createdAt: now.toISOString(),
    }
    const entries = this.teamShareLinksByEvent.get(eventId) ?? []
    entries.push({ link, token })
    this.teamShareLinksByEvent.set(eventId, entries)
    return {
      link: structuredClone(link),
      token,
      sharePath: `/equipo#${token}`,
    }
  }

  async revokeTeamShareLink(eventId: string, linkId: string): Promise<TeamShareLinkResponse> {
    const entries = this.teamShareLinksByEvent.get(eventId) ?? []
    const entry = entries.find((e) => e.link.id === linkId)
    if (!entry) throw new ApiError('Enlace de equipo no encontrado.', 404)
    if (!entry.link.revokedAt) {
      entry.link.revokedAt = this.now()
      entry.link.status = 'revoked'
    }
    return structuredClone(entry.link)
  }

  async resolveTeamShareLink(
    body: ResolveTeamShareLinkRequest,
  ): Promise<ResolveTeamShareLinkResponse> {
    if (!body.token?.trim()) {
      throw new ApiError('Token requerido.', 400, undefined, 'TEAM_LINK_INVALID_INPUT')
    }
    for (const entries of this.teamShareLinksByEvent.values()) {
      const entry = entries.find((e) => e.token === body.token)
      if (!entry) continue
      if (entry.link.revokedAt) {
        throw new ApiError('El enlace fue revocado.', 410, undefined, 'TEAM_LINK_REVOKED')
      }
      if (new Date(entry.link.expiresAt).getTime() <= Date.now()) {
        throw new ApiError('El enlace expiró.', 410, undefined, 'TEAM_LINK_EXPIRED')
      }
      entry.link.lastUsedAt = this.now()
      entry.link.useCount += 1
      return {
        linkId: entry.link.id,
        eventId: entry.link.eventId,
        doorId: entry.link.doorId,
        shiftId: entry.link.shiftId,
        scope: entry.link.scope,
        label: entry.link.label,
        expiresAt: entry.link.expiresAt,
      }
    }
    throw new ApiError('Enlace de equipo no encontrado.', 404)
  }
}

/** La imagen achicada a `lado` px en su lado mayor. PNG y WebP conservan la transparencia. */
async function reducirImagen(file: File, lado: number): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const escala = Math.min(1, lado / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * escala)
  canvas.height = Math.round(bitmap.height * escala)
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return file.type === 'image/jpeg'
    ? canvas.toDataURL('image/jpeg', 0.82)
    : canvas.toDataURL(file.type === 'image/webp' ? 'image/webp' : 'image/png')
}
