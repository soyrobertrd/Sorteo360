import { config } from '@/lib/config'
import { apiErrorCodeLabelFor, FORBIDDEN_MESSAGE } from '@/lib/labels'
import { ApiError, type ApiClient } from './client'
import type {
  ContactListDetailResponse,
  ContactListResponse,
  CampaignResponse,
  CancellationNoticeResponse,
  CiudadRequest,
  CiudadResponse,
  ContactClassificationResponse,
  ContactImportResult,
  ContactInput,
  ContactResponse,
  CreateCampaignRequest,
  CreateEventoRequest,
  CrmPagedResponse,
  EventTrackingResponse,
  RegistrationWindowResponse,
  EventoDetail,
  EventoListItem,
  EventoImage,
  LaunchCampaignRequest,
  ListCampaignsParams,
  ListParticipantsParams,
  ParticipantResponse,
  CheckInResponse,
  ContactCheckInResponse,
  DoorEventResponse,
  DoorListResponse,
  ListDoorRegistrationsParams,
  ContactCampaignResponse,
  ParticipantsCsvFile,
  ListContactsParams,
  ListEventosParams,
  ListNotificationsParams,
  NotificationBatch,
  NotificationHistoryItem,
  CreatePrizesRequest,
  EligibleResponse,
  PagingParams,
  HandOverPrizeRequest,
  PrizeDrawLookupResponse,
  PrizeResponse,
  RaffleListItem,
  RaffleResponse,
  RaffleRoundRequest,
  RaffleAttendeesResponse,
  RaffleTotals,
  ReissueRaffleRequest,
  ReversePrizeHandoverRequest,
  SetAttendeeOverrideRequest,
  BulkExcludeAttendeesRequest,
  BulkExcludeAttendeesResponse,
  SetCertificateSignersRequest,
  RaffleDisplayFields,
  UpdatePrizeRequest,
  UpdateRaffleRequest,
  VoidPrizeDrawRequest,
  SetPrizeDrawPresenceRequest,
  RaffleParticipantItem,
  ImportRaffleParticipantsRequest,
  ImportRaffleParticipantsResponse,
  ImportYouTubeCommentsRequest,
  ImportYouTubeCommentsResponse,
  RaffleTicketChange,
  PagedResponse,
  PublicEvento,
  PublicEventoDetail,
  PublicRegisterRequest,
  PublicRegistrationResponse,
  RegistrationApprovalDecisionResponse,
  RegistrationFormSchemaResponse,
  RegistrationTicketResponse,
  ResolvedInvitationResponse,
  SaveRegistrationFormSchemaRequest,
  SubmitPublicRsvpRequest,
  SubmitPublicRsvpResponse,
  UnsubscribeResponse,
  DecideRegistrationApprovalRequest,
  RecipientSelectionResponse,
  RecipientUploadResponse,
  SelectRecipientsRequest,
  TemplateListItem,
  UpdateCampaignRequest,
  UpdateEventoRequest,
} from './types'
import type { CampaignExclusionRow } from './types'
import type {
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
  VendorDocument,
  DemoRequest,
  DemoRequestInput,
  QuickRaffleInput,
  QuickSplitInput,
  QuickSplitView,
  QuickRaffleResult,
  QuickRaffleStatus,
  DemoRequestStatus,
  VendorStaffInput,
  VendorStaffMember,
  VendorWindow,
  EventSession,
  SessionRegistrationRequest,
  SessionRequest,
} from './types'
import { CABECERA_CUENTA, leerCuentaActiva } from '@/auth/cuentaActiva'
import type { BrandingResponse, UpdateBrandingRequest, UpdateEventBrandingRequest } from './types'
import type {
  ActivateAccountRequest,
  ActivateAccountResponse,
  SignupRequest,
  SignupResponse,
  ImportPrizesRequest,
  ImportPrizesResponse,
  PrizeWheel,
  SavePrizeWheelRequest,
  PrizeWheelIdentifiedPerson,
  PrizeWheelSpin,
  PrizeWheelPublicInfo,
  RegisterPrizeWheelPlayerRequest,
  RegisterPrizeWheelPlayerResponse,
  StaffShiftResponse,
  StaffShiftTaskResponse,
  ListStaffShiftsParams,
  CreateStaffShiftRequest,
  CreateStaffShiftTaskRequest,
  UpdateStaffShiftRequest,
  UpdateStaffShiftTaskRequest,
  TeamShareLinkResponse,
  CreateTeamShareLinkRequest,
  CreateTeamShareLinkResponse,
  ResolveTeamShareLinkRequest,
  ResolveTeamShareLinkResponse,
  SessionAvailabilityResponse,
  SaveSessionQuotasRequest,
  ReservePublicSessionRequest,
  SessionReservationResponse,
  RegisterGroupRequest,
  GroupRegistrationResponse,
} from './types'
import type { FeatureSwitchResponse, SetFeatureSwitchRequest } from './types'

interface ProblemDetails {
  title?: string
  detail?: string
  errors?: Record<string, string[]>
  /** Extensión `code`: el código máquina del fallo. Ausente en las validaciones de campo. */
  code?: string
  /** El resto de las extensiones: lo que cada rechazo adjunta además de su código. */
  [extension: string]: unknown
}

/** Los miembros de RFC 7807 y los que `ApiError` ya lleva aparte; lo demás es extensión. */
const MIEMBROS_PROPIOS = new Set([
  'type',
  'title',
  'status',
  'detail',
  'instance',
  'errors',
  'code',
])

function extensionsOf(problem: ProblemDetails): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(problem).filter(([member]) => !MIEMBROS_PROPIOS.has(member)),
  )
}

// Inyectados por AuthProvider en modo http: token portador y reacción ante 401
// (sesión vencida → volver al login de Keycloak).
type TokenProvider = () => Promise<string | null>
let tokenProvider: TokenProvider | null = null
let unauthorizedHandler: (() => void) | null = null

export function setTokenProvider(provider: TokenProvider): void {
  tokenProvider = provider
}

let redirectingOnUnauthorized = false

export function setUnauthorizedHandler(handler: () => void): void {
  unauthorizedHandler = handler
  redirectingOnUnauthorized = false
}

/**
 * La petición no llegó a tener respuesta: el servicio está apagado, el proxy no lo
 * alcanza o la red se cortó. No hay estado HTTP que reportar, así que se usa el cero
 * para que quien atrape el error lo distinga de cualquier respuesta real.
 */
export const NETWORK_ERROR_STATUS = 0

/** Último recurso: la respuesta no traía cuerpo, así que solo queda el estado. */
function statusFallback(status: number): string {
  if (status === 404) return 'Recurso no encontrado.'
  if (status === 403) return FORBIDDEN_MESSAGE
  // 502 y 504 los pone el proxy cuando el servicio detrás no está en pie: para quien
  // mira la pantalla es lo mismo que el 503 que el propio servicio devuelve.
  if (status === 502 || status === 503 || status === 504) {
    return 'El servicio no está disponible. Intente nuevamente en unos minutos.'
  }
  return `Error ${status}`
}

/**
 * La petición con la sesión puesta. `headers` reemplaza los del `init`, así que el token no se
 * pierde. Ni la red caída ni la sesión vencida llegan como respuesta: salen como `ApiError`.
 */
async function fetchWithSession(
  path: string,
  init: RequestInit | undefined,
  headers: Record<string, string>,
): Promise<Response> {
  if (tokenProvider) {
    const token = await tokenProvider()
    if (token) headers.Authorization = `Bearer ${token}`
  }
  // platform-admin trabajando dentro de la cuenta de un cliente; a los demás el servicio la ignora.
  const cuenta = leerCuentaActiva()
  if (cuenta) headers[CABECERA_CUENTA] = cuenta.id

  const mergedHeaders = new Headers(init?.headers)
  for (const [key, value] of Object.entries(headers)) {
    mergedHeaders.set(key, value)
  }

  let response: Response
  try {
    response = await fetch(`${config.eventosApiUrl}${path}`, {
      ...init,
      headers: mergedHeaders,
    })
  } catch {
    // `fetch` solo rechaza cuando no hubo respuesta. Se traduce acá para que ninguna
    // pantalla termine mostrando el "Failed to fetch" del navegador.
    throw new ApiError(
      'No se pudo contactar el servicio. Verifique su conexión e intente nuevamente.',
      NETWORK_ERROR_STATUS,
    )
  }

  if (response.status === 401 && unauthorizedHandler) {
    if (!redirectingOnUnauthorized) {
      redirectingOnUnauthorized = true
      setTimeout(() => {
        redirectingOnUnauthorized = false
      }, 5000)
      unauthorizedHandler()
    }
    throw new ApiError('La sesión expiró; redirigiendo al inicio de sesión…', 401)
  }
  return response
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetchWithSession(path, init, { 'Content-Type': 'application/json' })

  if (!response.ok) throw await apiErrorFrom(response)

  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

/** Una respuesta fallida, traducida: el código máquina manda sobre la prosa del servicio. */
async function apiErrorFrom(response: Response): Promise<ApiError> {
  let problem: ProblemDetails = {}
  try {
    problem = await response.json()
  } catch {
    // 404/204 sin cuerpo
  }

  // El código máquina manda: es lo único estable que trae la respuesta. El estado HTTP
  // no alcanza (dos 409 pueden ser cosas distintas) y el mensaje del servicio es prosa
  // que puede cambiar sin previo aviso. Un código que esta versión no conoce cae a esa
  // prosa, que ya viene en español.
  // Una validación de campo no trae código, y su `title` es la prosa en inglés que pone
  // ASP.NET. El detalle de cada campo ya viaja en `errors` y lo muestra el formulario
  // sobre el input; acá solo queda decir en español que algo no pasó la validación.
  const validacionDeCampo =
    problem.errors && Object.keys(problem.errors).length > 0
      ? `Algún dato no es válido: ${Object.entries(problem.errors)
          .map(([field, errs]) => `${field} (${Array.isArray(errs) ? errs.join(', ') : errs})`)
          .join('; ')}`
      : undefined

  const extensions = extensionsOf(problem)
  const message =
    apiErrorCodeLabelFor(problem.code, extensions) ??
    validacionDeCampo ??
    problem.detail ??
    problem.title ??
    statusFallback(response.status)
  return new ApiError(message, response.status, problem.errors, problem.code, extensions)
}

function query(
  params: Record<string, string | number | boolean | (string | number | boolean)[] | undefined>,
): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      if (Array.isArray(value)) {
        for (const item of value) {
          if (item !== undefined && item !== '') {
            search.append(key, String(item))
          }
        }
      } else {
        search.set(key, String(value))
      }
    }
  }
  const qs = search.toString()
  return qs ? `?${qs}` : ''
}

/** Las rutas del portal se abren sin sesión con `<img src>` o un enlace: necesitan el host del servicio. */
const urlApi = (url: string) => (url.startsWith('/v1/') ? `${config.eventosApiUrl}${url}` : url)

function portalConUrls(p: VendorPortal): VendorPortal {
  return {
    ...p,
    staff: p.staff.map((s) => ({ ...s, photoUrl: s.photoUrl && urlApi(s.photoUrl) })),
    documents: p.documents.map((d) => ({ ...d, url: urlApi(d.url) })),
  }
}

export class HttpApiClient implements ApiClient {
  // ---------- Contactos (convocatorias-service) ----------

  listContacts(params: ListContactsParams): Promise<CrmPagedResponse<ContactResponse>> {
    return request(`/v1/convocatorias/contacts${query({ ...params })}`)
  }

  importContacts(contacts: ContactInput[]): Promise<ContactImportResult> {
    return request('/v1/convocatorias/contacts/import', {
      method: 'POST',
      body: JSON.stringify({ contacts }),
    })
  }

  setContactDoNotInvite(id: string, doNotInvite: boolean): Promise<void> {
    return request(`/v1/convocatorias/contacts/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ doNotInvite }),
    })
  }

  deleteContact(id: string): Promise<void> {
    return request(`/v1/convocatorias/contacts/${encodeURIComponent(id)}`, { method: 'DELETE' })
  }

  // El directorio propio no tiene clasificaciones ni listas fijas: nada que pedir.
  listContactClassifications(): Promise<ContactClassificationResponse[]> {
    return Promise.resolve([])
  }

  listContactLists(): Promise<ContactListResponse[]> {
    return Promise.resolve([])
  }

  getContactList(id: string): Promise<ContactListDetailResponse> {
    return request(`/v1/contact-lists/${encodeURIComponent(id)}`)
  }

  // ---------- Interruptores de funciones (events-service) ----------

  listFeatureSwitches(): Promise<FeatureSwitchResponse[]> {
    return request('/v1/feature-switches')
  }

  listPublicFeatureSwitches(): Promise<FeatureSwitchResponse[]> {
    return request('/v1/public/feature-switches')
  }

  // ---------- Claves de API de la cuenta (events-service) ----------

  listApiKeys(): Promise<ApiKey[]> {
    return request('/v1/account/api-keys')
  }

  createApiKey(body: CreateApiKeyRequest): Promise<CreatedApiKey> {
    return request('/v1/account/api-keys', { method: 'POST', body: JSON.stringify(body) })
  }

  revokeApiKey(id: string): Promise<void> {
    return request(`/v1/account/api-keys/${encodeURIComponent(id)}`, { method: 'DELETE' })
  }

  // ---------- Usuarios de la cuenta (events-service) ----------

  listAccountUsers(): Promise<AccountUsersResponse> {
    return request('/v1/users')
  }

  async createAccountUser(body: CreateAccountUserRequest): Promise<void> {
    await request('/v1/users', { method: 'POST', body: JSON.stringify(body) })
  }

  setAccountUserEnabled(userId: string, enabled: boolean): Promise<void> {
    return request(`/v1/users/${encodeURIComponent(userId)}/enabled`, {
      method: 'PUT',
      body: JSON.stringify({ enabled }),
    })
  }

  resetAccountUserPassword(userId: string, temporaryPassword: string): Promise<void> {
    return request(`/v1/users/${encodeURIComponent(userId)}/password`, {
      method: 'POST',
      body: JSON.stringify({ temporaryPassword }),
    })
  }

  // ---------- Clientes de la plataforma (events-service, `platform-admin`) ----------

  async createDemoRequest(body: DemoRequestInput): Promise<void> {
    await request('/v1/demo-requests', { method: 'POST', body: JSON.stringify(body) })
  }

  quickRaffleStatus(): Promise<QuickRaffleStatus> {
    return request('/v1/quick-raffle/status')
  }

  drawQuickRaffle(body: QuickRaffleInput): Promise<QuickRaffleResult> {
    return request('/v1/quick-raffle', { method: 'POST', body: JSON.stringify(body) })
  }

  drawQuickSplit(body: QuickSplitInput): Promise<QuickSplitView> {
    return request('/v1/quick-split', { method: 'POST', body: JSON.stringify(body) })
  }

  getQuickSplit(id: string): Promise<QuickSplitView> {
    return request(`/v1/quick-split/${encodeURIComponent(id)}`)
  }

  listDemoRequests(): Promise<DemoRequest[]> {
    return request('/v1/admin/demo-requests')
  }

  setDemoRequestStatus(id: string, status: DemoRequestStatus): Promise<DemoRequest> {
    return request(`/v1/admin/demo-requests/${encodeURIComponent(id)}/status`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    })
  }

  listPlatformAccounts(): Promise<PlatformAccount[]> {
    return request('/v1/admin/accounts')
  }

  createPlatformAccount(body: CreatePlatformAccountRequest): Promise<CreatedPlatformAccount> {
    return request('/v1/admin/accounts', { method: 'POST', body: JSON.stringify(body) })
  }

  async publishScreenState(eventId: string, state: Record<string, unknown>): Promise<void> {
    await request(`/v1/events/${encodeURIComponent(eventId)}/raffle/screen/state`, {
      method: 'POST',
      body: JSON.stringify(state),
    })
  }

  async sendScreenCommand(eventId: string, command: Record<string, unknown>): Promise<void> {
    await request(`/v1/events/${encodeURIComponent(eventId)}/raffle/screen/command`, {
      method: 'POST',
      body: JSON.stringify(command),
    })
  }

  openScreenStream(
    eventId: string,
    onEvent: (type: 'state' | 'command', data: Record<string, unknown>) => void,
  ): () => void {
    return this.openSseStream(
      `/v1/events/${encodeURIComponent(eventId)}/raffle/screen/stream`,
      onEvent,
    )
  }

  private openSseStream(
    path: string,
    onEvent: (type: 'state' | 'command', data: Record<string, unknown>) => void,
  ): () => void {
    // EventSource no manda la cabecera Authorization: se lee el stream con fetch.
    const control = new AbortController()
    const conectar = async () => {
      let backoffMs = 2000
      while (!control.signal.aborted) {
        try {
          const res = await fetchWithSession(path, { signal: control.signal }, {})
          // Errores 4xx definitivos (401/403/404) no se arreglan reintentando.
          if (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429) {
            return
          }
          if (!res.ok || !res.body) throw new Error(`stream ${res.status}`)
          backoffMs = 2000
          const lector = res.body.pipeThrough(new TextDecoderStream()).getReader()
          let pendiente = ''
          for (;;) {
            const { value, done } = await lector.read()
            if (done) break
            pendiente += value
            let fin: number
            while ((fin = pendiente.indexOf('\n\n')) >= 0) {
              const bloque = pendiente.slice(0, fin)
              pendiente = pendiente.slice(fin + 2)
              const tipo = /^event: (\w+)$/m.exec(bloque)?.[1]
              const datos = /^data: (.*)$/m.exec(bloque)?.[1]
              if ((tipo === 'state' || tipo === 'command') && datos) {
                try {
                  onEvent(tipo, JSON.parse(datos) as Record<string, unknown>)
                } catch {
                  // Un mensaje roto no tumba el canal.
                }
              }
            }
          }
        } catch (err) {
          if (control.signal.aborted) return
          if (err instanceof ApiError && err.status === 401) return
        }
        // Backoff exponencial con jitter (2s → 4s → 8s → máx 30s), cancelable al cerrar.
        const espera = backoffMs + Math.floor(Math.random() * 500)
        backoffMs = Math.min(backoffMs * 2, 30_000)
        await new Promise<void>((resolve) => {
          if (control.signal.aborted) {
            resolve()
            return
          }
          const onAbort = () => {
            clearTimeout(timer)
            resolve()
          }
          const timer = setTimeout(() => {
            control.signal.removeEventListener('abort', onAbort)
            resolve()
          }, espera)
          control.signal.addEventListener('abort', onAbort, { once: true })
        })
      }
    }
    void conectar()
    return () => control.abort()
  }

  listVendors(eventId: string): Promise<EventVendor[]> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/vendors`)
  }

  createVendor(
    eventId: string,
    body: VendorInput,
    sendEmail = false,
  ): Promise<{ vendor: EventVendor; portalToken: string; emailed: boolean }> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/vendors?sendEmail=${encodeURIComponent(sendEmail)}`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    )
  }

  updateVendor(eventId: string, vendorId: string, body: VendorInput): Promise<EventVendor> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/vendors/${encodeURIComponent(vendorId)}`,
      {
        method: 'PUT',
        body: JSON.stringify(body),
      },
    )
  }

  async deleteVendor(eventId: string, vendorId: string): Promise<void> {
    await request(
      `/v1/events/${encodeURIComponent(eventId)}/vendors/${encodeURIComponent(vendorId)}`,
      { method: 'DELETE' },
    )
  }

  regenerateVendorLink(
    eventId: string,
    vendorId: string,
    sendEmail = false,
  ): Promise<{ portalToken: string; emailed: boolean }> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/vendors/${encodeURIComponent(vendorId)}/portal-link?sendEmail=${encodeURIComponent(sendEmail)}`,
      {
        method: 'POST',
      },
    )
  }

  decideVendor(
    eventId: string,
    vendorId: string,
    status: 'approved' | 'rejected',
  ): Promise<EventVendor> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/vendors/${encodeURIComponent(vendorId)}/decision`,
      {
        method: 'POST',
        body: JSON.stringify({ status }),
      },
    )
  }

  listVendorStaff(eventId: string, vendorId: string): Promise<VendorStaffMember[]> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/vendors/${encodeURIComponent(vendorId)}/staff`,
    )
  }

  setVendorStaffWindows(
    eventId: string,
    vendorId: string,
    staffId: string,
    windowIds: string[],
  ): Promise<VendorStaffMember> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/vendors/${encodeURIComponent(vendorId)}/staff/${encodeURIComponent(staffId)}/windows`,
      {
        method: 'PUT',
        body: JSON.stringify({ windowIds }),
      },
    )
  }

  decideVendorStaff(
    eventId: string,
    vendorId: string,
    staffId: string,
    status: VendorStaffMember['status'],
    note?: string | null,
  ): Promise<VendorStaffMember> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/vendors/${encodeURIComponent(vendorId)}/staff/${encodeURIComponent(staffId)}/decision`,
      {
        method: 'POST',
        body: JSON.stringify({ status, note: note ?? null }),
      },
    )
  }

  listVendorWindows(eventId: string): Promise<VendorWindow[]> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/vendors/windows`)
  }

  createVendorWindow(eventId: string, body: Omit<VendorWindow, 'id'>): Promise<VendorWindow> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/vendors/windows`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  async deleteVendorWindow(eventId: string, windowId: string): Promise<void> {
    await request(
      `/v1/events/${encodeURIComponent(eventId)}/vendors/windows/${encodeURIComponent(windowId)}`,
      { method: 'DELETE' },
    )
  }

  vendorAccessLog(eventId: string): Promise<VendorAccessEntry[]> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/vendors/access-log`)
  }

  vendorsInside(eventId: string): Promise<VendorInsideRow[]> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/vendors/inside`)
  }

  vendorAccess(eventId: string, body: VendorAccessRequest): Promise<VendorAccessResponse> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/vendor-access`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  async getVendorPortal(token: string): Promise<VendorPortal> {
    return portalConUrls(
      await request<VendorPortal>(`/v1/vendor-portal/${encodeURIComponent(token)}`),
    )
  }

  private async multipart<T>(path: string, form: FormData): Promise<T> {
    // Sin Content-Type: el navegador pone el multipart con su boundary.
    const res = await fetchWithSession(path, { method: 'POST', body: form }, {})
    if (!res.ok) throw await apiErrorFrom(res)
    return res.json() as Promise<T>
  }

  private static formDocumento(body: { name: string; expiresOn: string | null; file: File }) {
    const form = new FormData()
    form.append('file', body.file)
    form.append('name', body.name)
    if (body.expiresOn) form.append('expiresOn', body.expiresOn)
    return form
  }

  setVendorStaffPhoto(
    eventId: string,
    vendorId: string,
    staffId: string,
    file: File,
  ): Promise<VendorStaffMember> {
    const form = new FormData()
    form.append('file', file)
    return this.multipart(
      `/v1/events/${encodeURIComponent(eventId)}/vendors/${encodeURIComponent(vendorId)}/staff/${encodeURIComponent(staffId)}/photo`,
      form,
    )
  }

  removeVendorStaffPhoto(
    eventId: string,
    vendorId: string,
    staffId: string,
  ): Promise<VendorStaffMember> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/vendors/${encodeURIComponent(vendorId)}/staff/${encodeURIComponent(staffId)}/photo`,
      {
        method: 'DELETE',
      },
    )
  }

  listVendorDocuments(eventId: string, vendorId: string): Promise<VendorDocument[]> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/vendors/${encodeURIComponent(vendorId)}/documents`,
    )
  }

  addVendorDocument(
    eventId: string,
    vendorId: string,
    body: { name: string; expiresOn: string | null; file: File },
  ): Promise<VendorDocument> {
    return this.multipart(
      `/v1/events/${encodeURIComponent(eventId)}/vendors/${encodeURIComponent(vendorId)}/documents`,
      HttpApiClient.formDocumento(body),
    )
  }

  async deleteVendorDocument(eventId: string, vendorId: string, documentId: string) {
    await request(
      `/v1/events/${encodeURIComponent(eventId)}/vendors/${encodeURIComponent(vendorId)}/documents/${encodeURIComponent(documentId)}`,
      {
        method: 'DELETE',
      },
    )
  }

  async setVendorPortalPhoto(token: string, staffId: string, file: File) {
    const form = new FormData()
    form.append('file', file)
    const s = await this.multipart<VendorStaffMember>(
      `/v1/vendor-portal/${encodeURIComponent(token)}/staff/${encodeURIComponent(staffId)}/photo`,
      form,
    )
    return { ...s, photoUrl: s.photoUrl && urlApi(s.photoUrl) }
  }

  async addVendorPortalDocument(
    token: string,
    body: { name: string; expiresOn: string | null; file: File },
  ) {
    const d = await this.multipart<VendorDocument>(
      `/v1/vendor-portal/${encodeURIComponent(token)}/documents`,
      HttpApiClient.formDocumento(body),
    )
    return { ...d, url: urlApi(d.url) }
  }

  async deleteVendorPortalDocument(token: string, documentId: string) {
    await request(
      `/v1/vendor-portal/${encodeURIComponent(token)}/documents/${encodeURIComponent(documentId)}`,
      {
        method: 'DELETE',
      },
    )
  }

  async saveVendorPortal(
    token: string,
    staff: VendorStaffInput[],
    submit: boolean,
  ): Promise<VendorPortal> {
    return portalConUrls(
      await request<VendorPortal>(`/v1/vendor-portal/${encodeURIComponent(token)}/staff`, {
        method: 'PUT',
        body: JSON.stringify({ staff, submit }),
      }),
    )
  }

  listConnectors(eventId: string): Promise<EventConnector[]> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/connectors`)
  }

  saveConnector(
    eventId: string,
    kind: ConnectorKind,
    body: ConnectorInput,
  ): Promise<EventConnector> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/connectors/${encodeURIComponent(kind)}`,
      {
        method: 'PUT',
        body: JSON.stringify(body),
      },
    )
  }

  async deleteConnector(eventId: string, kind: ConnectorKind): Promise<void> {
    await request(
      `/v1/events/${encodeURIComponent(eventId)}/connectors/${encodeURIComponent(kind)}`,
      { method: 'DELETE' },
    )
  }

  testConnector(
    eventId: string,
    kind: ConnectorKind,
    sampleCode?: string,
  ): Promise<ConnectorTestResult> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/connectors/${encodeURIComponent(kind)}/test`,
      {
        method: 'POST',
        body: JSON.stringify({ sampleCode: sampleCode ?? null }),
      },
    )
  }

  syncConnectorRoster(eventId: string): Promise<ConnectorSyncResult> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/connectors/roster_url/sync`, {
      method: 'POST',
    })
  }

  listDoors(eventId: string): Promise<EventDoor[]> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/doors`)
  }

  createDoor(
    eventId: string,
    name: string,
    sessionId?: string | null,
    audience?: DoorAudience,
    config?: DoorConfigInput,
  ): Promise<EventDoor> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/doors`, {
      method: 'POST',
      body: JSON.stringify({
        name,
        sessionId: sessionId ?? null,
        audience: audience ?? null,
        capacity: config?.capacity ?? null,
        opensAt: config?.opensAt ?? null,
        closesAt: config?.closesAt ?? null,
        allowedTypes: config?.allowedTypes ?? null,
      }),
    })
  }

  updateDoor(
    eventId: string,
    doorId: string,
    name: string,
    active: boolean,
    audience?: DoorAudience,
    config?: DoorConfigInput,
  ): Promise<EventDoor> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/doors/${encodeURIComponent(doorId)}`,
      {
        method: 'PUT',
        body: JSON.stringify({
          name,
          active,
          audience: audience ?? null,
          ...(config !== undefined
            ? {
                capacity: config.capacity ?? null,
                opensAt: config.opensAt ?? null,
                closesAt: config.closesAt ?? null,
                allowedTypes: config.allowedTypes ?? null,
              }
            : {}),
        }),
      },
    )
  }

  async deleteDoor(eventId: string, doorId: string): Promise<void> {
    await request(`/v1/events/${encodeURIComponent(eventId)}/doors/${encodeURIComponent(doorId)}`, {
      method: 'DELETE',
    })
  }

  doorCheckIn(eventId: string, body: DoorCheckInRequest): Promise<DoorCheckInResponse> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/door/check-in`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  doorCheckOut(eventId: string, body: DoorCheckInRequest): Promise<DoorCheckInResponse> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/door/check-out`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  batchCheckIn(
    eventId: string,
    body: BatchCheckInRequest,
    idempotencyKey?: string,
  ): Promise<BatchCheckInResponse> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/door/batch-check-in`, {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      body: JSON.stringify(body),
    })
  }

  async undoDoorCheckIn(eventId: string, checkInId: string): Promise<void> {
    await request(
      `/v1/events/${encodeURIComponent(eventId)}/door/check-in/${encodeURIComponent(checkInId)}/undo`,
      { method: 'POST' },
    )
  }

  searchDoorPeople(
    eventId: string,
    params: { q?: string; checkedIn?: boolean; page?: number; pageSize?: number },
  ): Promise<DoorPeopleResponse> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/door/people${query({ ...params })}`)
  }

  doorWalkIn(eventId: string, body: DoorWalkInRequest): Promise<DoorCheckInResponse> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/door/walk-in`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  doorSummary(eventId: string): Promise<DoorSummary> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/door/summary`)
  }

  doorArrivals(eventId: string): Promise<DoorArrivalsResponse> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/door/arrivals`)
  }

  listDoorAssignments(eventId: string): Promise<DoorAssignment[]> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/door-assignments`)
  }

  createDoorAssignment(
    eventId: string,
    body: CreateDoorAssignmentRequest,
  ): Promise<DoorAssignment> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/door-assignments`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  async revokeDoorAssignment(eventId: string, assignmentId: string): Promise<void> {
    await request(
      `/v1/events/${encodeURIComponent(eventId)}/door-assignments/${encodeURIComponent(assignmentId)}`,
      { method: 'DELETE' },
    )
  }

  listSessions(eventId: string): Promise<EventSession[]> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/sessions`)
  }

  createSession(eventId: string, body: SessionRequest): Promise<EventSession> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/sessions`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  updateSession(eventId: string, sessionId: string, body: SessionRequest): Promise<EventSession> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/sessions/${encodeURIComponent(sessionId)}`,
      {
        method: 'PUT',
        body: JSON.stringify(body),
      },
    )
  }

  async cancelSession(eventId: string, sessionId: string): Promise<void> {
    await request(
      `/v1/events/${encodeURIComponent(eventId)}/sessions/${encodeURIComponent(sessionId)}`,
      { method: 'DELETE' },
    )
  }

  registerInSessions(eventId: string, body: SessionRegistrationRequest): Promise<EventSession[]> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/sessions/registrations`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  listPublicSessions(eventId: string): Promise<EventSession[]> {
    return request(`/v1/event-registration/${encodeURIComponent(eventId)}/sessions`)
  }

  publicRegisterInSessions(
    eventId: string,
    body: SessionRegistrationRequest,
  ): Promise<EventSession[]> {
    return request(`/v1/event-registration/${encodeURIComponent(eventId)}`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  listAccountAssets(): Promise<AccountAsset[]> {
    return request('/v1/account/assets')
  }

  getScreenTemplate(): Promise<ScreenTemplateResponse> {
    return request('/v1/account/screen-template')
  }

  saveScreenTemplate(template: Record<string, unknown>): Promise<ScreenTemplateResponse> {
    return request('/v1/account/screen-template', {
      method: 'PUT',
      body: JSON.stringify({ template }),
    })
  }

  getAccountScreenTemplate(accountId: string): Promise<ScreenTemplateResponse> {
    return request(`/v1/platform/accounts/${encodeURIComponent(accountId)}/screen-template`)
  }

  saveAccountScreenTemplate(
    accountId: string,
    template: Record<string, unknown>,
  ): Promise<ScreenTemplateResponse> {
    return request(`/v1/platform/accounts/${encodeURIComponent(accountId)}/screen-template`, {
      method: 'PUT',
      body: JSON.stringify({ template }),
    })
  }

  listAccountFeatureSwitches(
    accountId: string,
  ): Promise<{ key: string; enabled: boolean; scope: 'global' | 'account' }[]> {
    return request(`/v1/admin/accounts/${encodeURIComponent(accountId)}/feature-switches`)
  }

  setAccountFeatureSwitch(
    accountId: string,
    key: string,
    enabled: boolean,
  ): Promise<{ key: string; enabled: boolean; scope: 'global' | 'account' }> {
    return request(
      `/v1/admin/accounts/${encodeURIComponent(accountId)}/feature-switches/${encodeURIComponent(key)}`,
      {
        method: 'PUT',
        body: JSON.stringify({ enabled }),
      },
    )
  }

  clearAccountFeatureSwitch(accountId: string, key: string): Promise<void> {
    return request(
      `/v1/admin/accounts/${encodeURIComponent(accountId)}/feature-switches/${encodeURIComponent(key)}`,
      { method: 'DELETE' },
    )
  }

  async uploadAccountAsset(
    kind: AccountAsset['kind'],
    name: string,
    file: File,
  ): Promise<AccountAsset> {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('kind', kind)
    formData.append('name', name)
    // Sin Content-Type: el navegador pone el multipart con su boundary.
    const res = await fetchWithSession('/v1/account/assets', { method: 'POST', body: formData }, {})
    if (!res.ok) throw await apiErrorFrom(res)
    return res.json()
  }

  async deleteAccountAsset(id: string): Promise<void> {
    await request(`/v1/account/assets/${encodeURIComponent(id)}`, { method: 'DELETE' })
  }

  setPlatformAccountEnabled(accountId: string, enabled: boolean): Promise<PlatformAccount> {
    return request(`/v1/admin/accounts/${encodeURIComponent(accountId)}/status`, {
      method: 'POST',
      body: JSON.stringify({ enabled }),
    })
  }

  deleteEvento(eventId: string): Promise<void> {
    return request(`/v1/events/${encodeURIComponent(eventId)}`, { method: 'DELETE' })
  }

  // ---------- Cuentas (events-service, anónimas) ----------
  // Bajo /v1/accounts y no /v1/public: el proxy manda /v1/public/ a convocatorias-service.

  signup(body: SignupRequest): Promise<SignupResponse> {
    return request('/v1/accounts/signup', { method: 'POST', body: JSON.stringify(body) })
  }

  resendActivation(email: string): Promise<SignupResponse> {
    return request('/v1/accounts/signup/resend', {
      method: 'POST',
      body: JSON.stringify({ email }),
    })
  }

  activateAccount(body: ActivateAccountRequest): Promise<ActivateAccountResponse> {
    return request('/v1/accounts/activate', { method: 'POST', body: JSON.stringify(body) })
  }

  setFeatureSwitch(key: string, body: SetFeatureSwitchRequest): Promise<void> {
    return request(`/v1/feature-switches/${encodeURIComponent(key)}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    })
  }

  // ---------- Marca ----------

  getBranding(eventId?: string): Promise<BrandingResponse> {
    return request(`/v1/branding${eventId ? `?eventId=${encodeURIComponent(eventId)}` : ''}`)
  }

  updateBranding(body: UpdateBrandingRequest): Promise<void> {
    return request('/v1/branding', { method: 'PUT', body: JSON.stringify(body) })
  }

  updateEventBranding(eventId: string, body: UpdateEventBrandingRequest): Promise<void> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/raffle/branding`, {
      method: 'PUT',
      body: JSON.stringify(body),
    })
  }

  // ---------- Eventos ----------

  listEventos(params: ListEventosParams): Promise<PagedResponse<EventoListItem>> {
    return request(`/v1/events${query({ ...params })}`)
  }

  listDoorEvents(): Promise<DoorEventResponse[]> {
    return request(`/v1/events/door`)
  }

  getEvento(id: string): Promise<EventoDetail> {
    return request(`/v1/events/${encodeURIComponent(id)}`)
  }

  async createEvento(body: CreateEventoRequest): Promise<string> {
    const res = await request<{ id?: string } | string>(`/v1/events`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
    if (typeof res === 'object' && res !== null && 'id' in res) {
      return res.id as string
    }
    return String(res).replace(/^"|"$/g, '')
  }

  updateEvento(id: string, body: UpdateEventoRequest): Promise<EventoDetail> {
    return request(`/v1/events/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    })
  }

  iniciarEvento(id: string): Promise<EventoDetail> {
    return request(`/v1/events/${encodeURIComponent(id)}/start`, { method: 'POST' })
  }

  // ---------- Cartelera pública (convocatorias-service) ----------
  // Anónima: el proxy manda `/v1/public/` a convocatorias, que republica una vista recortada
  // del evento. events-service no se alcanza desde internet.

  listPublicEventos(): Promise<PublicEvento[]> {
    return request(`/v1/public/events`)
  }

  getPublicEvento(id: string): Promise<PublicEventoDetail> {
    return request(`/v1/public/events/${encodeURIComponent(id)}`)
  }

  // ---------- Portal de registro (convocatorias-service) ----------
  // El token viaja en el cuerpo de un POST, nunca en la URL: así no queda en ningún registro de
  // acceso (spec convocatorias/06 §2.1).

  resolveRegistration(token: string): Promise<ResolvedInvitationResponse> {
    return request(`/v1/public/registrations/resolve`, {
      method: 'POST',
      body: JSON.stringify({ token }),
    })
  }

  register(body: PublicRegisterRequest): Promise<PublicRegistrationResponse> {
    return request(`/v1/public/registrations`, { method: 'POST', body: JSON.stringify(body) })
  }

  getTicket(qrCode: string): Promise<RegistrationTicketResponse> {
    return request(`/v1/public/registrations/${encodeURIComponent(qrCode)}`)
  }

  ticketQrUrl(qrCode: string): string {
    return `${config.eventosApiUrl}/v1/public/registrations/${encodeURIComponent(qrCode)}/qr`
  }

  unsubscribe(token: string): Promise<UnsubscribeResponse> {
    return request(`/v1/public/unsubscribe`, { method: 'POST', body: JSON.stringify({ token }) })
  }

  getRegistrationFormSchema(
    eventId: string,
    participantType?: string,
  ): Promise<RegistrationFormSchemaResponse> {
    return request(
      `/v1/convocatorias/events/${encodeURIComponent(eventId)}/form-schema${query({ participantType })}`,
    )
  }

  saveRegistrationFormSchema(
    eventId: string,
    body: SaveRegistrationFormSchemaRequest,
  ): Promise<RegistrationFormSchemaResponse> {
    return request(`/v1/convocatorias/events/${encodeURIComponent(eventId)}/form-schema`, {
      method: 'PUT',
      body: JSON.stringify(body),
    })
  }

  getPublicFormSchema(
    eventId: string,
    participantType?: string,
  ): Promise<RegistrationFormSchemaResponse> {
    return request(
      `/v1/public/events/${encodeURIComponent(eventId)}/form-schema${query({ participantType })}`,
    )
  }

  decideRegistrationApproval(
    _eventId: string,
    registrationId: string,
    body: DecideRegistrationApprovalRequest,
  ): Promise<RegistrationApprovalDecisionResponse> {
    return request(
      `/v1/convocatorias/registrations/${encodeURIComponent(registrationId)}/approval`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    )
  }

  submitPublicRsvp(body: SubmitPublicRsvpRequest): Promise<SubmitPublicRsvpResponse> {
    return request('/v1/public/invitations/rsvp', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  cerrarEvento(id: string): Promise<EventoDetail> {
    return request(`/v1/events/${encodeURIComponent(id)}/close`, { method: 'POST' })
  }

  cancelarEvento(id: string, razon: string): Promise<EventoDetail> {
    return request(`/v1/events/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason: razon }),
    })
  }

  async uploadEventoImage(
    eventId: string,
    file: File,
    kind: 'Cover' | 'Gallery',
  ): Promise<EventoImage> {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('kind', kind)
    const path = `/v1/events/${encodeURIComponent(eventId)}/images`
    // Sin Content-Type: el navegador pone el multipart con su boundary.
    const res = await fetchWithSession(path, { method: 'POST', body: formData }, {})
    if (!res.ok) throw await apiErrorFrom(res)
    return res.json()
  }

  async listEventoImages(eventId: string, kind?: 'Cover' | 'Gallery'): Promise<EventoImage[]> {
    const query = kind ? `?kind=${kind}` : ''
    return request(`/v1/events/${encodeURIComponent(eventId)}/images${query}`)
  }

  async deleteEventoImage(eventId: string, imageId: string): Promise<void> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/images/${encodeURIComponent(imageId)}`,
      { method: 'DELETE' },
    )
  }

  // ---------- Ciudades ----------

  updateCiudad(eventoId: string, ciudadId: string, body: CiudadRequest): Promise<CiudadResponse> {
    return request(
      `/v1/events/${encodeURIComponent(eventoId)}/cities/${encodeURIComponent(ciudadId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(body),
      },
    )
  }

  // ---------- Convocatorias (convocatorias-service) ----------

  listTemplates(selectable?: boolean): Promise<TemplateListItem[]> {
    return request(`/v1/convocatorias/templates${query({ selectable })}`)
  }

  listCampaigns(params: ListCampaignsParams): Promise<PagedResponse<CampaignResponse>> {
    return request(`/v1/convocatorias/campaigns${query({ ...params })}`)
  }

  listContactCheckIns(contactIds: string[]): Promise<ContactCheckInResponse[]> {
    return request(`/v1/convocatorias/check-ins${query({ contactId: contactIds })}`)
  }

  checkIn(eventId: string, qrCode: string): Promise<CheckInResponse> {
    return request(`/v1/convocatorias/events/${encodeURIComponent(eventId)}/check-ins`, {
      method: 'POST',
      body: JSON.stringify({ qrCode }),
    })
  }

  checkInByRegistration(eventId: string, registrationId: string): Promise<CheckInResponse> {
    return request(
      `/v1/convocatorias/events/${encodeURIComponent(eventId)}/check-ins/by-registration`,
      {
        method: 'POST',
        body: JSON.stringify({ registrationId }),
      },
    )
  }

  undoCheckIn(eventId: string, registrationId: string): Promise<void> {
    return request(
      `/v1/convocatorias/events/${encodeURIComponent(eventId)}/check-ins/${encodeURIComponent(registrationId)}`,
      {
        method: 'DELETE',
      },
    )
  }

  listDoorRegistrations(
    eventId: string,
    params: ListDoorRegistrationsParams,
  ): Promise<DoorListResponse> {
    return request(
      `/v1/convocatorias/events/${encodeURIComponent(eventId)}/registrations/door${query({ ...params })}`,
    )
  }

  listContactCampaigns(contactIds: string[]): Promise<ContactCampaignResponse[]> {
    return request(`/v1/convocatorias/campaign-recipients${query({ contactId: contactIds })}`)
  }

  getCampaign(id: string): Promise<CampaignResponse> {
    return request(`/v1/convocatorias/campaigns/${encodeURIComponent(id)}`)
  }

  createCampaign(body: CreateCampaignRequest): Promise<CampaignResponse> {
    return request(`/v1/convocatorias/campaigns`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  updateCampaign(id: string, body: UpdateCampaignRequest): Promise<CampaignResponse> {
    return request(`/v1/convocatorias/campaigns/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    })
  }

  selectCampaignRecipients(
    id: string,
    body: SelectRecipientsRequest,
  ): Promise<RecipientSelectionResponse> {
    return request(`/v1/convocatorias/campaigns/${encodeURIComponent(id)}/recipients/select`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  launchCampaign(id: string, body: LaunchCampaignRequest): Promise<CampaignResponse> {
    return request(`/v1/convocatorias/campaigns/${encodeURIComponent(id)}/launch`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  cancelCampaign(id: string): Promise<CampaignResponse> {
    return request(`/v1/convocatorias/campaigns/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
    })
  }

  retryCampaignFailed(id: string): Promise<CampaignResponse> {
    return request(`/v1/convocatorias/campaigns/${encodeURIComponent(id)}/retry-failed`, {
      method: 'POST',
    })
  }

  async stageCampaignRecipientUpload(id: string, file: File): Promise<RecipientUploadResponse> {
    const formData = new FormData()
    formData.append('file', file)
    const path = `/v1/convocatorias/campaigns/${encodeURIComponent(id)}/recipient-uploads`
    // Sin Content-Type: el navegador pone el multipart con su boundary.
    const res = await fetchWithSession(path, { method: 'POST', body: formData }, {})
    if (!res.ok) throw await apiErrorFrom(res)
    return res.json()
  }

  confirmCampaignRecipientUpload(id: string): Promise<RecipientUploadResponse> {
    return request(
      `/v1/convocatorias/campaigns/${encodeURIComponent(id)}/recipient-uploads/confirm`,
      {
        method: 'POST',
      },
    )
  }

  sendCancellationNotice(eventId: string): Promise<CancellationNoticeResponse> {
    return request(`/v1/convocatorias/events/${encodeURIComponent(eventId)}/cancellation-notice`, {
      method: 'POST',
    })
  }

  getEventTracking(eventId: string): Promise<EventTrackingResponse> {
    return request(`/v1/convocatorias/events/${encodeURIComponent(eventId)}/tracking`)
  }

  closeEventRegistrations(eventId: string): Promise<RegistrationWindowResponse> {
    return request(`/v1/convocatorias/events/${encodeURIComponent(eventId)}/close-registrations`, {
      method: 'POST',
    })
  }

  reopenEventRegistrations(eventId: string): Promise<RegistrationWindowResponse> {
    return request(`/v1/convocatorias/events/${encodeURIComponent(eventId)}/reopen-registrations`, {
      method: 'POST',
    })
  }

  listEventParticipants(
    eventId: string,
    params: ListParticipantsParams,
  ): Promise<PagedResponse<ParticipantResponse>> {
    return request(
      `/v1/convocatorias/events/${encodeURIComponent(eventId)}/participants${query({ ...params })}`,
    )
  }

  listCampaignRecipients(
    id: string,
    params: { page?: number; pageSize?: number },
  ): Promise<PagedResponse<ParticipantResponse>> {
    return request(
      `/v1/convocatorias/campaigns/${encodeURIComponent(id)}/recipients${query({ ...params })}`,
    )
  }

  async exportEventParticipantsCsv(
    eventId: string,
    params: ListParticipantsParams,
  ): Promise<ParticipantsCsvFile> {
    const token = tokenProvider ? await tokenProvider() : null
    const headers: Record<string, string> = {}
    if (token) headers.Authorization = `Bearer ${token}`

    // El CSV ignora la paginación: viajan solo los cinco filtros.
    const { origin, sendStatus, registered, search, campaignId } = params
    const filters = query({ origin, sendStatus, registered, search, campaignId })
    const path = `/v1/convocatorias/events/${encodeURIComponent(eventId)}/participants.csv${encodeURIComponent(filters)}`
    const res = await fetch(`${config.eventosApiUrl}${path}`, { headers }).catch(() => {
      throw new ApiError(
        'No se pudo contactar el servicio. Verifique su conexión e intente nuevamente.',
        NETWORK_ERROR_STATUS,
      )
    })
    if (res.status === 401 && unauthorizedHandler) {
      unauthorizedHandler()
      throw new ApiError('La sesión expiró; redirigiendo al inicio de sesión…', 401)
    }
    if (!res.ok) {
      const problem: ProblemDetails = await res.json().catch(() => ({}))
      throw new ApiError(
        apiErrorCodeLabelFor(problem.code) ?? 'No se pudo exportar la lista de participantes.',
        res.status,
        problem.errors,
        problem.code,
      )
    }
    const disposition = res.headers.get('Content-Disposition') ?? ''
    const fileName =
      /filename="?([^";]+)"?/i.exec(disposition)?.[1] ?? `convocatoria-${eventId}.csv`
    return { blob: await res.blob(), fileName }
  }

  listCampaignExclusions(
    id: string,
    params: { page?: number; pageSize?: number },
  ): Promise<PagedResponse<CampaignExclusionRow>> {
    return request(
      `/v1/convocatorias/campaigns/${encodeURIComponent(id)}/exclusions${query({ ...params })}`,
    )
  }

  async getFileContentUrl(storedFileId: string): Promise<string> {
    const res = await fetchWithSession(
      `/v1/files/${encodeURIComponent(storedFileId)}/content`,
      undefined,
      {},
    )
    if (!res.ok) throw await apiErrorFrom(res)
    const blob = await res.blob()
    return URL.createObjectURL(blob)
  }

  // ---------- Historial de envíos (notification-service) ----------
  // El host de la aplicación enruta solo estos dos GET a notification-service (ADR-0023).

  listNotifications(
    params: ListNotificationsParams,
  ): Promise<PagedResponse<NotificationHistoryItem>> {
    return request(`/v1/notifications${query({ ...params })}`)
  }

  getNotificationBatch(batchId: string): Promise<NotificationBatch> {
    return request(`/v1/notifications/batches/${encodeURIComponent(batchId)}`)
  }

  // ---------- Sorteos ----------

  getRaffle(eventId: string): Promise<RaffleResponse> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/raffle`)
  }

  createRaffle(eventId: string): Promise<string> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/raffle`, { method: 'POST' })
  }

  updateRaffle(eventId: string, body: UpdateRaffleRequest): Promise<void> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/raffle`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    })
  }

  deleteRaffle(eventId: string): Promise<void> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/raffle`, { method: 'DELETE' })
  }

  startRaffle(eventId: string): Promise<RaffleResponse> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/raffle/start`, { method: 'POST' })
  }

  reopenRaffle(eventId: string): Promise<RaffleResponse> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/raffle/reopen`, { method: 'POST' })
  }

  resetRaffle(eventId: string, keepExclusions = false): Promise<RaffleResponse> {
    const query = keepExclusions ? '?keepExclusions=true' : ''
    return request(`/v1/events/${encodeURIComponent(eventId)}/raffle/reset${query}`, {
      method: 'POST',
    })
  }

  completeRaffle(eventId: string): Promise<RaffleResponse> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/raffle/complete`, { method: 'POST' })
  }

  reissueRaffle(eventId: string, body: ReissueRaffleRequest): Promise<RaffleResponse> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/raffle/reissue`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  setRaffleDisplayFields(eventId: string, body: RaffleDisplayFields): Promise<RaffleResponse> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/raffle/display-fields`, {
      method: 'PUT',
      body: JSON.stringify(body),
    })
  }

  setCertificateSigners(eventId: string, body: SetCertificateSignersRequest): Promise<void> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/raffle/certificate-signers`, {
      method: 'PUT',
      body: JSON.stringify(body),
    })
  }

  getRaffleAttendees(eventId: string): Promise<RaffleAttendeesResponse> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/raffle/attendees`)
  }

  setAttendeeOverride(eventId: string, body: SetAttendeeOverrideRequest): Promise<void> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/raffle/attendees/overrides`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  bulkExcludeAttendees(
    eventId: string,
    body: BulkExcludeAttendeesRequest,
  ): Promise<BulkExcludeAttendeesResponse> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/raffle/attendees/overrides/bulk-exclude`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    )
  }

  removeAttendeeOverride(eventId: string, identityKey: string): Promise<void> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/raffle/attendees/overrides`, {
      method: 'DELETE',
      body: JSON.stringify({ identityKey }),
    })
  }

  createRaffleRound(eventId: string, body: RaffleRoundRequest): Promise<string> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/raffle/rounds`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  updateRaffleRound(eventId: string, roundId: string, body: RaffleRoundRequest): Promise<void> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/raffle/rounds/${encodeURIComponent(roundId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(body),
      },
    )
  }

  deleteRaffleRound(eventId: string, roundId: string): Promise<void> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/raffle/rounds/${encodeURIComponent(roundId)}`,
      { method: 'DELETE' },
    )
  }

  createPrizes(eventId: string, body: CreatePrizesRequest): Promise<PrizeResponse[]> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/raffle/prizes`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  async setPrizeImage(
    eventId: string,
    prizeIds: string[],
    file: File,
  ): Promise<{ imageUrl: string }> {
    const formData = new FormData()
    formData.append('file', file)
    for (const id of prizeIds) formData.append('prizeIds', id)
    // Sin Content-Type: el navegador pone el multipart con su boundary.
    const res = await fetchWithSession(
      `/v1/events/${encodeURIComponent(eventId)}/raffle/prizes/image`,
      { method: 'POST', body: formData },
      {},
    )
    if (!res.ok) throw await apiErrorFrom(res)
    return res.json()
  }

  removePrizeImage(eventId: string, prizeIds: string[]): Promise<void> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/raffle/prizes/image/remove`, {
      method: 'POST',
      body: JSON.stringify({ prizeIds }),
    })
  }

  importPrizes(eventId: string, body: ImportPrizesRequest): Promise<ImportPrizesResponse> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/raffle/prizes/import`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  updatePrize(eventId: string, prizeId: string, body: UpdatePrizeRequest): Promise<void> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/raffle/prizes/${encodeURIComponent(prizeId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(body),
      },
    )
  }

  deletePrize(eventId: string, prizeId: string): Promise<void> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/raffle/prizes/${encodeURIComponent(prizeId)}`,
      { method: 'DELETE' },
    )
  }

  getPrizeEligible(eventId: string, prizeId: string, limit?: number): Promise<EligibleResponse> {
    const query = limit ? `?limit=${limit}` : ''
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/raffle/prizes/${encodeURIComponent(prizeId)}/eligible${query}`,
    )
  }

  drawPrize(eventId: string, prizeId: string): Promise<PrizeResponse> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/raffle/prizes/${encodeURIComponent(prizeId)}/draw`,
      { method: 'POST' },
    )
  }

  drawPrizeBatch(eventId: string, prizeIds: string[]): Promise<PrizeResponse[]> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/raffle/prizes/draw-batch`, {
      method: 'POST',
      body: JSON.stringify({ prizeIds }),
    })
  }

  reinstateRaffleAttendee(eventId: string, attendeeId: string): Promise<RaffleResponse> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/raffle/attendees/${encodeURIComponent(attendeeId)}/reinstate`,
      {
        method: 'POST',
      },
    )
  }

  setPrizeDrawPresence(
    eventId: string,
    prizeId: string,
    body: SetPrizeDrawPresenceRequest,
  ): Promise<PrizeResponse> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/raffle/prizes/${encodeURIComponent(prizeId)}/presence`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    )
  }

  voidPrizeDraw(
    eventId: string,
    prizeId: string,
    body: VoidPrizeDrawRequest,
  ): Promise<PrizeResponse> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/raffle/prizes/${encodeURIComponent(prizeId)}/void`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    )
  }

  async handOverPrize(
    eventId: string,
    prizeId: string,
    body: HandOverPrizeRequest,
  ): Promise<PrizeResponse> {
    const formData = new FormData()
    formData.append('receiverName', body.receiverName)
    formData.append('receiverIdentityDocument', body.receiverIdentityDocument)
    formData.append('receiverIsWinner', String(body.receiverIsWinner))
    formData.append('signature', body.signature, 'firma.png')
    // Sin Content-Type: el navegador pone el multipart con su boundary.
    const response = await fetchWithSession(
      `/v1/events/${encodeURIComponent(eventId)}/raffle/prizes/${encodeURIComponent(prizeId)}/handover`,
      { method: 'POST', body: formData },
      {},
    )
    if (!response.ok) throw await apiErrorFrom(response)
    return (await response.json()) as PrizeResponse
  }

  reversePrizeHandover(
    eventId: string,
    prizeId: string,
    body: ReversePrizeHandoverRequest,
  ): Promise<PrizeResponse> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/raffle/prizes/${encodeURIComponent(prizeId)}/handover/reverse`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    )
  }

  findPrizeDrawByCode(code: string): Promise<PrizeDrawLookupResponse> {
    return request(`/v1/prize-draws/by-code/${encodeURIComponent(code)}`)
  }

  listRaffles(params: PagingParams): Promise<PagedResponse<RaffleListItem>> {
    return request(`/v1/raffles${query({ ...params })}`)
  }

  getRaffleTotals(): Promise<RaffleTotals> {
    return request(`/v1/raffles/totals`)
  }

  listRaffleParticipants(eventId: string): Promise<RaffleParticipantItem[]> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/raffle/participants`)
  }

  getEntryRule(eventId: string): Promise<EntryRule> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/entry-rule`)
  }

  saveEntryRule(eventId: string, rule: EntryRule): Promise<EntryRule> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/entry-rule`, {
      method: 'PUT',
      body: JSON.stringify(rule),
    })
  }

  listRaffleEntries(eventId: string): Promise<EntryHistoryItem[]> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/entries`)
  }

  listRaffleTicketHistory(eventId: string): Promise<RaffleTicketChange[]> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/raffle/participants/ticket-history`)
  }

  importRaffleParticipants(
    eventId: string,
    body: ImportRaffleParticipantsRequest,
  ): Promise<ImportRaffleParticipantsResponse> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/raffle/participants/import`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  importYouTubeComments(
    eventId: string,
    body: ImportYouTubeCommentsRequest,
  ): Promise<ImportYouTubeCommentsResponse> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/raffle/participants/from-youtube`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  setRaffleParticipantCheckIn(
    eventId: string,
    registrationIdOrCode: string,
    checkedIn: boolean,
    idempotencyKey?: string,
  ): Promise<RaffleParticipantItem> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/raffle/participants/check-in`, {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      body: JSON.stringify({ code: registrationIdOrCode, checkedIn }),
    })
  }

  bulkRaffleCheckIn(eventId: string, checkedIn: boolean): Promise<void> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/raffle/participants/check-in-bulk`, {
      method: 'POST',
      body: JSON.stringify({ checkedIn }),
    })
  }

  removeRaffleParticipant(eventId: string, email: string): Promise<void> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/raffle/participants/remove`, {
      method: 'POST',
      body: JSON.stringify({ email }),
    })
  }

  async getRaffleBadgesPdf(eventId: string): Promise<Blob> {
    const res = await fetchWithSession(
      `/v1/events/${encodeURIComponent(eventId)}/raffle/participants/badges.pdf`,
      undefined,
      {},
    )
    if (!res.ok) throw await apiErrorFrom(res)
    return res.blob()
  }

  getCurrentAccount(): Promise<AccountSummary> {
    return request('/v1/account')
  }

  listAccountPlanRequests(): Promise<AccountPlanRequestsResponse> {
    return request('/v1/account/plan-requests')
  }

  createAccountPlanRequest(body: CreatePlanRequestInput): Promise<PlanRequest> {
    return request('/v1/account/plan-requests', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  cancelAccountPlanRequest(id: string): Promise<PlanRequest> {
    return request(`/v1/account/plan-requests/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
    })
  }

  listAdminPlanRequests(status?: PlanRequestStatus): Promise<PlanRequest[]> {
    return request(`/v1/admin/plan-requests${query({ status })}`)
  }

  approvePlanRequest(id: string, body?: ApprovePlanRequestInput): Promise<PlanRequest> {
    return request(`/v1/admin/plan-requests/${encodeURIComponent(id)}/approve`, {
      method: 'POST',
      body: JSON.stringify(body ?? {}),
    })
  }

  rejectPlanRequest(id: string, body: RejectPlanRequestInput): Promise<PlanRequest> {
    return request(`/v1/admin/plan-requests/${encodeURIComponent(id)}/reject`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  // ---------- Ruleta de premios instantáneos en stand (S14) ----------

  listEventPrizeWheels(eventId: string): Promise<PrizeWheel[]> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/prize-wheels`)
  }

  createPrizeWheel(eventId: string, body: SavePrizeWheelRequest): Promise<PrizeWheel> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/prize-wheels`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  getPrizeWheel(wheelId: string): Promise<PrizeWheel> {
    return request(`/v1/prize-wheels/${encodeURIComponent(wheelId)}`)
  }

  updatePrizeWheel(wheelId: string, body: SavePrizeWheelRequest): Promise<PrizeWheel> {
    return request(`/v1/prize-wheels/${encodeURIComponent(wheelId)}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    })
  }

  openPrizeWheel(wheelId: string): Promise<PrizeWheel> {
    return request(`/v1/prize-wheels/${encodeURIComponent(wheelId)}/open`, { method: 'POST' })
  }

  closePrizeWheel(wheelId: string): Promise<PrizeWheel> {
    return request(`/v1/prize-wheels/${encodeURIComponent(wheelId)}/close`, { method: 'POST' })
  }

  deletePrizeWheel(wheelId: string): Promise<void> {
    return request(`/v1/prize-wheels/${encodeURIComponent(wheelId)}`, { method: 'DELETE' })
  }

  identifyPrizeWheelPerson(
    wheelId: string,
    identifier: string,
  ): Promise<PrizeWheelIdentifiedPerson> {
    return request(`/v1/prize-wheels/${encodeURIComponent(wheelId)}/identify`, {
      method: 'POST',
      body: JSON.stringify({ identifier }),
    })
  }

  spinPrizeWheel(
    wheelId: string,
    requestId: string,
    identifier?: string | null,
  ): Promise<PrizeWheelSpin> {
    return request(`/v1/prize-wheels/${encodeURIComponent(wheelId)}/spin`, {
      method: 'POST',
      body: JSON.stringify({ requestId, identifier: identifier ?? null }),
    })
  }

  listPrizeWheelSpins(wheelId: string): Promise<PrizeWheelSpin[]> {
    return request(`/v1/prize-wheels/${encodeURIComponent(wheelId)}/spins`)
  }

  deliverPrizeWheelSpin(wheelId: string, spinId: string): Promise<PrizeWheelSpin> {
    return request(
      `/v1/prize-wheels/${encodeURIComponent(wheelId)}/spins/${encodeURIComponent(spinId)}/deliver`,
      {
        method: 'POST',
      },
    )
  }

  async exportPrizeWheelSpinsCsv(wheelId: string): Promise<string> {
    const res = await fetchWithSession(
      `/v1/prize-wheels/${encodeURIComponent(wheelId)}/spins/export.csv`,
      undefined,
      {},
    )
    if (!res.ok) throw await apiErrorFrom(res)
    return res.text()
  }

  getInvoicePromoInfo(eventId: string): Promise<InvoicePromoInfo> {
    return request(`/v1/invoice-promos/${encodeURIComponent(eventId)}`)
  }

  submitInvoice(eventId: string, body: SubmitInvoiceRequest): Promise<{ trackingCode: string }> {
    const form = new FormData()
    for (const [key, value] of Object.entries(body))
      form.append(key, value instanceof File ? value : String(value))
    return this.multipart(`/v1/invoice-promos/${encodeURIComponent(eventId)}/submissions`, form)
  }

  getInvoiceStatus(eventId: string, trackingCode: string): Promise<InvoiceStatusView> {
    return request(
      `/v1/invoice-promos/${encodeURIComponent(eventId)}/submissions/${encodeURIComponent(trackingCode)}`,
    )
  }

  getInvoicePromo(eventId: string): Promise<InvoicePromo> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/invoice-promo`)
  }

  saveInvoicePromo(eventId: string, promo: InvoicePromo): Promise<InvoicePromo> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/invoice-promo`, {
      method: 'PUT',
      body: JSON.stringify(promo),
    })
  }

  listInvoices(eventId: string, filter: InvoiceQueueFilter): Promise<InvoiceQueue> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/invoices?status=${encodeURIComponent(filter)}`,
    )
  }

  async getInvoiceFile(eventId: string, invoiceId: string): Promise<Blob> {
    const res = await fetchWithSession(
      `/v1/events/${encodeURIComponent(eventId)}/invoices/${encodeURIComponent(invoiceId)}/file`,
      undefined,
      {},
    )
    if (!res.ok) throw await apiErrorFrom(res)
    return res.blob()
  }

  approveInvoice(
    eventId: string,
    invoiceId: string,
    body: { ncf: string; amount: number; confirmHolder?: boolean },
  ): Promise<{ tickets: number }> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/invoices/${encodeURIComponent(invoiceId)}/approve`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    )
  }

  async rejectInvoice(eventId: string, invoiceId: string, reason: string): Promise<void> {
    const res = await fetchWithSession(
      `/v1/events/${encodeURIComponent(eventId)}/invoices/${encodeURIComponent(invoiceId)}/reject`,
      { method: 'POST', body: JSON.stringify({ reason }) },
      { 'Content-Type': 'application/json' },
    )
    if (!res.ok) throw await apiErrorFrom(res)
  }

  getPrizeWheelPublicInfo(wheelId: string): Promise<PrizeWheelPublicInfo> {
    return request(`/v1/prize-wheels/${encodeURIComponent(wheelId)}/public-info`)
  }

  registerPrizeWheelPublicPlayer(
    wheelId: string,
    body: RegisterPrizeWheelPlayerRequest,
  ): Promise<RegisterPrizeWheelPlayerResponse> {
    return request(`/v1/prize-wheels/${encodeURIComponent(wheelId)}/register`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  async publishPrizeWheelScreenState(
    wheelId: string,
    state: Record<string, unknown>,
  ): Promise<void> {
    await request(`/v1/prize-wheels/${encodeURIComponent(wheelId)}/screen/state`, {
      method: 'POST',
      body: JSON.stringify(state),
    })
  }

  async sendPrizeWheelScreenCommand(
    wheelId: string,
    command: Record<string, unknown>,
  ): Promise<void> {
    await request(`/v1/prize-wheels/${encodeURIComponent(wheelId)}/screen/command`, {
      method: 'POST',
      body: JSON.stringify(command),
    })
  }

  openPrizeWheelScreenStream(
    wheelId: string,
    onEvent: (type: 'state' | 'command', data: Record<string, unknown>) => void,
  ): () => void {
    return this.openSseStream(
      `/v1/prize-wheels/${encodeURIComponent(wheelId)}/screen/stream`,
      onEvent,
    )
  }

  // ---------- Fase 3.2: Turnos de personal (StaffShifts) ----------

  listStaffShifts(eventId: string, params?: ListStaffShiftsParams): Promise<StaffShiftResponse[]> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/shifts${query({
        doorId: params?.doorId,
        status: params?.status,
        activeAt: params?.activeAt,
        mine: params?.mine,
      })}`,
    )
  }

  createStaffShift(eventId: string, body: CreateStaffShiftRequest): Promise<StaffShiftResponse> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/shifts`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  updateStaffShift(
    eventId: string,
    shiftId: string,
    body: UpdateStaffShiftRequest,
  ): Promise<StaffShiftResponse> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/shifts/${encodeURIComponent(shiftId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(body),
      },
    )
  }

  deleteStaffShift(eventId: string, shiftId: string): Promise<void> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/shifts/${encodeURIComponent(shiftId)}`,
      { method: 'DELETE' },
    )
  }

  addStaffShiftTask(
    eventId: string,
    shiftId: string,
    body: CreateStaffShiftTaskRequest,
  ): Promise<StaffShiftTaskResponse> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/shifts/${encodeURIComponent(shiftId)}/tasks`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    )
  }

  updateStaffShiftTask(
    eventId: string,
    shiftId: string,
    taskId: string,
    body: UpdateStaffShiftTaskRequest,
    teamLinkToken?: string,
  ): Promise<StaffShiftTaskResponse> {
    const headers: Record<string, string> = {}
    if (teamLinkToken) headers['X-Team-Link-Token'] = teamLinkToken
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/shifts/${encodeURIComponent(shiftId)}/tasks/${encodeURIComponent(taskId)}`,
      {
        method: 'PATCH',
        headers,
        body: JSON.stringify(body),
      },
    )
  }

  deleteStaffShiftTask(eventId: string, shiftId: string, taskId: string): Promise<void> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/shifts/${encodeURIComponent(shiftId)}/tasks/${encodeURIComponent(taskId)}`,
      { method: 'DELETE' },
    )
  }

  // ---------- Fase 3.3: Enlaces de equipo con vencimiento (TeamShareLinks) ----------

  listTeamShareLinks(eventId: string): Promise<TeamShareLinkResponse[]> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/team-links`)
  }

  createTeamShareLink(
    eventId: string,
    body: CreateTeamShareLinkRequest,
  ): Promise<CreateTeamShareLinkResponse> {
    return request(`/v1/events/${encodeURIComponent(eventId)}/team-links`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  revokeTeamShareLink(eventId: string, linkId: string): Promise<TeamShareLinkResponse> {
    return request(
      `/v1/events/${encodeURIComponent(eventId)}/team-links/${encodeURIComponent(linkId)}/revoke`,
      { method: 'POST' },
    )
  }

  resolveTeamShareLink(body: ResolveTeamShareLinkRequest): Promise<ResolveTeamShareLinkResponse> {
    return request('/v1/public/team-links/resolve', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  // ---------- Fase 2: Cuotas por sesión y registro grupal (convocatorias-service) ----------

  getSessionQuotas(eventId: string): Promise<SessionAvailabilityResponse[]> {
    return request(`/v1/convocatorias/events/${encodeURIComponent(eventId)}/sessions`)
  }

  saveSessionQuotas(
    eventId: string,
    body: SaveSessionQuotasRequest,
  ): Promise<SessionAvailabilityResponse[]> {
    return request(`/v1/convocatorias/events/${encodeURIComponent(eventId)}/sessions`, {
      method: 'PUT',
      body: JSON.stringify(body),
    })
  }

  getPublicSessions(eventId: string): Promise<SessionAvailabilityResponse[]> {
    return request(`/v1/public/events/${encodeURIComponent(eventId)}/sessions`)
  }

  reservePublicSession(
    eventId: string,
    sessionId: string,
    body: ReservePublicSessionRequest,
  ): Promise<SessionReservationResponse> {
    return request(
      `/v1/public/events/${encodeURIComponent(eventId)}/sessions/${encodeURIComponent(sessionId)}/reserve`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    )
  }

  registerGroup(eventId: string, body: RegisterGroupRequest): Promise<GroupRegistrationResponse> {
    return request(`/v1/public/events/${encodeURIComponent(eventId)}/register-group`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }
}
