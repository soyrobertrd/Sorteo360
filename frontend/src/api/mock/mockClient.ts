import { type ApiClient } from '../client'
import {
  AccountAsset,
  AccountUser,
  AccountUserRole,
  ApiKey,
  BankTransferInfo,
  BatchCheckInResponse,
  CompanyResponse,
  ContactClassificationResponse,
  ContactResponse,
  DemoRequest,
  DoorAssignment,
  EventConnector,
  EventDoor,
  EventSession,
  EventVendor,
  EventoDetail,
  PlanRequest,
  PlatformAccount,
  RegistrationWindowResponse,
  SignupRequest,
  VendorAccessEntry,
  VendorDocument,
  VendorStaffMember,
  VendorWindow,
  type CampaignResponse,
  type FeatureSwitchResponse,
  type GroupRegistrationResponse,
  type NotificationBatch,
  type RaffleAttendeeResponse,
  type RaffleParticipantItem,
  type RaffleTicketChange,
  type RecipientUploadResponse,
  type RecipientUploadRow,
  type RegistrationApprovalDecisionResponse,
  type RegistrationFormSchemaResponse,
  type SessionQuotaInput,
  type SessionReservationResponse,
  type StaffShiftResponse,
  type SubmitPublicRsvpResponse,
  type TeamShareLinkResponse,
} from '../types'
import {
  seedAffiliations,
  seedCampaigns,
  seedCompanies,
  seedContactClassifications,
  seedContactLists,
  seedContacts,
  seedEventos,
  seedFeatureSwitches,
  seedFrozenRaffleAttendees,
  seedNotificationBatches,
  seedRaffleAttendeeOverrides,
  seedRaffleDoorList,
  seedRaffleQualifiedCounts,
  seedRaffles,
  type MockAffiliation,
  type MockAttendeeOverride,
  type MockContactList,
  type MockRaffle,
} from './seed'
import { correoDeClave } from '@/lib/personIdentity'
import { MOCK_IDENTITIES } from '@/auth/mockIdentity'
import { InvoiceMockStore } from './invoiceMock'
import { PrizeWheelMockStore } from './prizeWheelMock'
import { SORT_MOCK_PERSIST_KEY, classifyDoorEntry, isBrowserPersist } from './mockShared'
import { contactosMock, type ContactosMock } from './contactos'
import { cuentasMock, type CuentasMock } from './cuentas'
import { sesionesMock, type SesionesMock } from './sesiones'
import { proveedoresMock, type ProveedoresMock } from './proveedores'
import { puertaMock, type PuertaMock } from './puerta'
import { plataformaMock, type PlataformaMock } from './plataforma'
import { eventosMock, type EventosMock } from './eventos'
import { portalMock, type PortalMock } from './portal'
import { campanasMock, type CampanasMock } from './campanas'
import { asistenciaMock, type AsistenciaMock } from './asistencia'
import { sorteoConfigMock, type SorteoConfigMock } from './sorteoConfig'
import { sorteoPremiosMock, type SorteoPremiosMock } from './sorteoPremios'
import { sorteoParticipantesMock, type SorteoParticipantesMock } from './sorteoParticipantes'
import { facturasMock, type FacturasMock } from './facturas'
import { planesMock, type PlanesMock } from './planes'
import { ruedasMock, type RuedasMock } from './ruedas'
import { turnosMock, type TurnosMock } from './turnos'

/**
 * Implementación de demostración: estado en memoria (se reinicia al recargar)
 * que replica las reglas de negocio de eventos-service para que el mockup
 * se comporte igual que el servicio real.
 */
// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging -- los métodos viven en los módulos de dominio y se montan en el prototipo (abajo)
export class MockApiClient implements ApiClient {
  companies: CompanyResponse[] = structuredClone(seedCompanies)

  contactClassifications: ContactClassificationResponse[] = structuredClone(
    seedContactClassifications,
  )

  contacts: ContactResponse[] = structuredClone(seedContacts)

  /** Quien se dio de baja: como en el servicio, editar el contacto no lo deshace. */
  optedOutIds = new Set<string>()

  eventos: EventoDetail[] = structuredClone(seedEventos)

  /** Las afiliaciones empresa↔contacto, con las terminadas como historial. */
  affiliations: MockAffiliation[] = structuredClone(seedAffiliations)

  /** Una fila por clave que alguien cambió; la que no tiene fila está encendida. */
  ticketChanges: Record<string, RaffleTicketChange[]> = {}

  featureSwitches: FeatureSwitchResponse[] = structuredClone(seedFeatureSwitches)

  /** Registros sin activar, por token, y los correos ya activados (§9.3). */
  pendingSignups: Record<string, SignupRequest & { expiresAt: number }> = {}

  activatedEmails: string[] = []

  contactLists: MockContactList[] = structuredClone(seedContactLists)

  campaigns: CampaignResponse[] = structuredClone(seedCampaigns)

  /** Solo lectura, como el historial real: nada en la pantalla envía ni reenvía. */
  notificationBatches: NotificationBatch[] = structuredClone(seedNotificationBatches)

  raffles: MockRaffle[] = structuredClone(seedRaffles)

  /** Lo suman los totales. Lo escriben `startRaffle` y `reopenRaffle`. */
  raffleQualifiedCounts: Record<string, number> = { ...seedRaffleQualifiedCounts }

  /** Los ajustes a mano de cada borrador, por evento. Sobreviven a `reopen`, como en el servicio. */
  raffleOverrides: Record<string, MockAttendeeOverride[]> = structuredClone(
    seedRaffleAttendeeOverrides,
  )

  /** La lista que congeló cada sorteo al arrancar, por sorteo. */
  frozenAttendees: Record<string, RaffleAttendeeResponse[]> = Object.fromEntries(
    Object.entries(seedFrozenRaffleAttendees).map(([id, door]) => [
      id,
      door.map((entry) => classifyDoorEntry(entry, undefined)),
    ]),
  )

  /** Cuándo se leyó la puerta por última vez: el servicio guarda la copia 30 segundos. */
  doorListFetchedAt = new Date().toISOString()

  /** Eventos cuyo aviso de cancelación ya salió: la segunda pasada no le escribe a nadie. */
  cancellationNoticeSent = new Set<string>()

  /** Solo los eventos que alguna vez se cerraron: sin fila, la ventana está abierta. */
  registrationWindows = new Map<string, RegistrationWindowResponse>()

  /** campaignId → ids de contacto que son destinatarios. */
  campaignRecipients = new Map<string, Set<string>>(
    seedCampaigns.map((c) => [
      c.id,
      new Set(seedContacts.filter((x) => x.canBeEmailed).map((x) => x.id)),
    ]),
  )

  /** campaignId → id de contacto excluido → código de razón y cuándo. */
  campaignExclusions = new Map<string, Map<string, { reason: string; excludedAt: string }>>(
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
  pendingUploads = new Map<string, RecipientUploadResponse & { rows: RecipientUploadRow[] }>()

  /** Participantes por evento (cargados vía Excel/CSV/TXT, API/Webhook, manuales o demo). */
  /**
   * El evento dueño del padrón, como `RosterOfAsync` del servicio: los sorteos de un evento leen y
   * escriben el padrón (y el check-in) del evento padre.
   */
  padronDe(eventId: string): string {
    return this.eventos.find((e) => e.id === eventId)?.parentEventId ?? eventId
  }

  raffleParticipants: Record<string, RaffleParticipantItem[]> = {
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

  sequence = 1000

  constructor() {
    this.hydrateState()
  }

  hydrateState(): void {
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

  persistState(): void {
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

  // shortcut: los usuarios del mock viven en memoria y se pierden al recargar; persistirlos si la
  // demo necesita que sobrevivan.
  accountUsers: AccountUser[] = MOCK_IDENTITIES.map((i) => ({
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
  apiKeys: ApiKey[] = []

  // shortcut: las cuentas del mock viven en memoria y entrar en una no cambia los datos (el mock
  // tiene una sola cuenta); separar los datos por cuenta si la demo lo necesita.
  platformAccounts: PlatformAccount[] = [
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

  planRequests: PlanRequest[] = []

  planPeriods: Record<string, { startedAt: string | null; expiresAt: string | null }> = {}

  readonly mockBankTransfer: BankTransferInfo = {
    bankName: 'Banco de Reservas (Banreservas)',
    accountHolder: 'Sorteo360 SRL',
    accountNumber: '960-000123-4',
    accountType: 'Cuenta corriente en pesos (DOP)',
    taxId: '1-32-00000-1',
    instructions:
      'Incluye el nombre de tu empresa en la referencia y guarda el comprobante. Activamos el plan al confirmar la transferencia.',
  }

  /** El cupo del sorteo rápido en memoria: recargar la página lo libera, y en el servicio es por IP. */
  ultimoSorteoRapido: number | null = null

  // shortcut: el historial de entradas del mock vive en memoria (deshacer solo en la misma pestaña);
  // las puertas y las entradas sí quedan guardadas.
  puertas: Record<string, EventDoor[]> = {}

  sesiones: Record<string, (EventSession & { eventId: string })[]> = {}

  inscripciones: { sessionId: string; participantId: string }[] = []

  entradasDeSesion: { id: string; sessionId: string; participantId: string }[] = []

  entradas: { id: string; roster: string; participantId: string; deshecha: boolean }[] = []

  conexiones: Record<string, EventConnector[]> = {}

  // ---- Proveedores (events-service /vendors): las mismas reglas que VendorService. ----
  proveedores: Record<
    string,
    (EventVendor & {
      token: string
      personal: VendorStaffMember[]
      documentos?: VendorDocument[]
    })[]
  > = {}

  franjas: Record<string, VendorWindow[]> = {}

  solicitudesDemo: DemoRequest[] = []

  accesosProveedor: Record<string, (VendorAccessEntry & { staffId: string })[]> = {}

  batchIdempotency = new Map<string, Map<string, BatchCheckInResponse['results'][number]>>()

  doorAssignments: Record<string, DoorAssignment[]> = {}

  // shortcut: la biblioteca del mock vive en memoria y sus archivos como blob del navegador.
  accountAssets: AccountAsset[] = []

  /** Plantilla de pantallas por cuenta (en el mock hay una sola cuenta de trabajo y las demás por id). */
  screenTemplates = new Map<string, { template: Record<string, unknown>; updatedAt: string }>()

  readonly accountFeatureOverrides = new Map<string, Map<string, boolean>>()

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
  portalRegistrations = new Map<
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

  readonly formSchemas = new Map<string, RegistrationFormSchemaResponse>()

  readonly registrationApprovals = new Map<string, RegistrationApprovalDecisionResponse>()

  readonly publicRsvps = new Map<string, SubmitPublicRsvpResponse>()

  // ---------- Check-in en la puerta (spec convocatorias/09 §3-§5) ----------

  /** registrationId → su check-in, las dos columnas del servicio. Deshacer las borra. */
  checkIns = new Map<string, { checkedInAt: string; checkedInById: string }>()

  invoiceStore?: InvoiceMockStore

  _prizeWheels?: PrizeWheelMockStore

  // ---------- Fase 3.2: Turnos de personal (StaffShifts) ----------

  staffShiftsByEvent = new Map<string, StaffShiftResponse[]>()

  teamShareLinksByEvent = new Map<string, Array<{ link: TeamShareLinkResponse; token: string }>>()

  // ---------- Fase 2: Cuotas por sesión y registro grupal (convocatorias-service) ----------

  sessionQuotasByEvent = new Map<string, SessionQuotaInput[]>()

  sessionReservationsByEvent = new Map<string, SessionReservationResponse[]>()

  groupRegistrationsByEvent = new Map<string, GroupRegistrationResponse[]>()
}

// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging -- los métodos viven en los módulos de dominio y se montan en el prototipo (abajo)
export interface MockApiClient
  extends
    ContactosMock,
    CuentasMock,
    SesionesMock,
    ProveedoresMock,
    PuertaMock,
    PlataformaMock,
    EventosMock,
    PortalMock,
    CampanasMock,
    AsistenciaMock,
    SorteoConfigMock,
    SorteoPremiosMock,
    SorteoParticipantesMock,
    FacturasMock,
    PlanesMock,
    RuedasMock,
    TurnosMock {}

Object.assign(
  MockApiClient.prototype,
  contactosMock,
  cuentasMock,
  sesionesMock,
  proveedoresMock,
  puertaMock,
  plataformaMock,
  eventosMock,
  portalMock,
  campanasMock,
  asistenciaMock,
  sorteoConfigMock,
  sorteoPremiosMock,
  sorteoParticipantesMock,
  facturasMock,
  planesMock,
  ruedasMock,
  turnosMock,
)
