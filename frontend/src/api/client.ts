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
  EventoImage,
  EventTrackingResponse,
  RegistrationWindowResponse,
  EventoDetail,
  EventoListItem,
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
  RecipientSelectionResponse,
  RecipientUploadResponse,
  SelectRecipientsRequest,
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
  DemoRequest,
  DemoRequestInput,
  QuickRaffleInput,
  QuickSplitInput,
  QuickSplitView,
  QuickRaffleResult,
  QuickRaffleStatus,
  DemoRequestStatus,
  AccountAsset,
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
  VendorDocument,
  VendorPortal,
  VendorStaffInput,
  VendorStaffMember,
  VendorWindow,
  EventSession,
  SessionRegistrationRequest,
  SessionRequest,
} from './types'
import type { BrandingResponse, UpdateBrandingRequest, UpdateEventBrandingRequest } from './types'
import type { ScreenTemplateResponse } from './types'
import type { FeatureSwitchResponse, SetFeatureSwitchRequest } from './types'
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

/**
 * Puerto de datos de la aplicación. Dos implementaciones:
 *  - HttpApiClient  → eventos-service real (VITE_API_MODE=http)
 *  - MockApiClient  → datos de demostración en memoria (VITE_API_MODE=mock)
 */
export interface ApiClient {
  // Contactos (crm-service)
  /** Misma forma paginada que las empresas: `totalCount`, no el `total` de eventos. */
  listContacts(params: ListContactsParams): Promise<CrmPagedResponse<ContactResponse>>
  importContacts(contacts: ContactInput[]): Promise<ContactImportResult>
  setContactDoNotInvite(id: string, doNotInvite: boolean): Promise<void>
  deleteContact(id: string): Promise<void>
  /** El catálogo de clasificaciones de contacto, ordenado por nombre. Lo administra `central_admin`. */
  listContactClassifications(): Promise<ContactClassificationResponse[]>

  // Listas de contactos (crm-service). Todo se acota a la OPT de quien pregunta.
  /** Las listas de mi OPT, sin paginar, por nombre. */
  listContactLists(): Promise<ContactListResponse[]>
  getContactList(id: string): Promise<ContactListDetailResponse>

  // Interruptores de funciones (crm-service, docs/adr/0039).
  /** Solo las filas guardadas; una clave sin fila está encendida. Pide `platform:staff`. */
  listFeatureSwitches(): Promise<FeatureSwitchResponse[]>
  /** Los mismos interruptores, sin sesión: el portal público los lee para saber si abrir. */
  listPublicFeatureSwitches(): Promise<FeatureSwitchResponse[]>

  // Claves de API de la cuenta (events-service, `users:manage`).
  listApiKeys(): Promise<ApiKey[]>
  createApiKey(body: CreateApiKeyRequest): Promise<CreatedApiKey>
  revokeApiKey(id: string): Promise<void>

  // Usuarios de la cuenta (events-service, `users:manage`).
  listAccountUsers(): Promise<AccountUsersResponse>
  createAccountUser(body: CreateAccountUserRequest): Promise<void>
  setAccountUserEnabled(userId: string, enabled: boolean): Promise<void>
  resetAccountUserPassword(userId: string, temporaryPassword: string): Promise<void>

  // Clientes de la plataforma (events-service, `platform-admin`).
  /** El formulario "Solicitar una demo" del landing, sin sesión. */
  createDemoRequest(body: DemoRequestInput): Promise<void>
  /** El sorteo rápido público: ¿esta conexión todavía puede sortear hoy? */
  quickRaffleStatus(): Promise<QuickRaffleStatus>
  /** Lo sortea el servidor y gasta el cupo de 24 horas de la IP (`QUICK_RAFFLE_LOCKED`, 409, si ya lo gastó). */
  drawQuickRaffle(body: QuickRaffleInput): Promise<QuickRaffleResult>
  drawQuickSplit(body: QuickSplitInput): Promise<QuickSplitView>
  getQuickSplit(id: string): Promise<QuickSplitView>
  listDemoRequests(): Promise<DemoRequest[]>
  setDemoRequestStatus(id: string, status: DemoRequestStatus): Promise<DemoRequest>
  listPlatformAccounts(): Promise<PlatformAccount[]>
  createPlatformAccount(body: CreatePlatformAccountRequest): Promise<CreatedPlatformAccount>
  setPlatformAccountEnabled(accountId: string, enabled: boolean): Promise<PlatformAccount>

  // Canal en vivo del sorteo (events-service, `raffles:draw`): la consola publica lo que se ve, el
  // control remoto manda órdenes, y los dos (más la pantalla del premio) escuchan.
  publishScreenState(eventId: string, state: Record<string, unknown>): Promise<void>
  sendScreenCommand(eventId: string, command: Record<string, unknown>): Promise<void>
  /** Escucha el canal; devuelve la función que lo cierra. Reconecta solo si se corta. */
  openScreenStream(
    eventId: string,
    onEvent: (type: 'state' | 'command', data: Record<string, unknown>) => void,
  ): () => void

  // Puertas del evento y entrada por ellas (events-service). Con el id de un sorteo de un evento,
  // todo se resuelve al evento: sus sorteos comparten puertas y entradas.
  listDoors(eventId: string): Promise<EventDoor[]>
  createDoor(
    eventId: string,
    name: string,
    sessionId?: string | null,
    audience?: DoorAudience,
    config?: DoorConfigInput,
  ): Promise<EventDoor>
  updateDoor(
    eventId: string,
    doorId: string,
    name: string,
    active: boolean,
    audience?: DoorAudience,
    config?: DoorConfigInput,
  ): Promise<EventDoor>
  deleteDoor(eventId: string, doorId: string): Promise<void>
  doorCheckIn(eventId: string, body: DoorCheckInRequest): Promise<DoorCheckInResponse>
  doorCheckOut(eventId: string, body: DoorCheckInRequest): Promise<DoorCheckInResponse>
  batchCheckIn(
    eventId: string,
    body: BatchCheckInRequest,
    idempotencyKey?: string,
  ): Promise<BatchCheckInResponse>
  /** Registrar en la puerta a quien no está en la lista, si el evento lo permite. */
  doorWalkIn(eventId: string, body: DoorWalkInRequest): Promise<DoorCheckInResponse>
  undoDoorCheckIn(eventId: string, checkInId: string): Promise<void>
  searchDoorPeople(
    eventId: string,
    params: { q?: string; checkedIn?: boolean; page?: number; pageSize?: number },
  ): Promise<DoorPeopleResponse>
  doorSummary(eventId: string): Promise<DoorSummary>
  doorArrivals(eventId: string): Promise<DoorArrivalsResponse>
  listDoorAssignments(eventId: string): Promise<DoorAssignment[]>
  createDoorAssignment(eventId: string, body: CreateDoorAssignmentRequest): Promise<DoorAssignment>
  revokeDoorAssignment(eventId: string, assignmentId: string): Promise<void>

  // Conexiones con el sistema del cliente (events-service): consulta por código y lista por enlace.
  listConnectors(eventId: string): Promise<EventConnector[]>
  saveConnector(eventId: string, kind: ConnectorKind, body: ConnectorInput): Promise<EventConnector>
  deleteConnector(eventId: string, kind: ConnectorKind): Promise<void>
  testConnector(
    eventId: string,
    kind: ConnectorKind,
    sampleCode?: string,
  ): Promise<ConnectorTestResult>
  syncConnectorRoster(eventId: string): Promise<ConnectorSyncResult>

  // Proveedores del evento (events-service): alta, aprobación, franjas, puerta y portal público.
  listVendors(eventId: string): Promise<EventVendor[]>
  /** Con `sendEmail` el servicio manda el enlace al correo del contacto; `emailed` dice si salió. */
  createVendor(
    eventId: string,
    body: VendorInput,
    sendEmail?: boolean,
  ): Promise<{ vendor: EventVendor; portalToken: string; emailed: boolean }>
  updateVendor(eventId: string, vendorId: string, body: VendorInput): Promise<EventVendor>
  deleteVendor(eventId: string, vendorId: string): Promise<void>
  regenerateVendorLink(
    eventId: string,
    vendorId: string,
    sendEmail?: boolean,
  ): Promise<{ portalToken: string; emailed: boolean }>
  decideVendor(
    eventId: string,
    vendorId: string,
    status: 'approved' | 'rejected',
  ): Promise<EventVendor>
  listVendorStaff(eventId: string, vendorId: string): Promise<VendorStaffMember[]>
  decideVendorStaff(
    eventId: string,
    vendorId: string,
    staffId: string,
    status: VendorStaffMember['status'],
    note?: string | null,
  ): Promise<VendorStaffMember>
  listVendorWindows(eventId: string): Promise<VendorWindow[]>
  createVendorWindow(eventId: string, body: Omit<VendorWindow, 'id'>): Promise<VendorWindow>
  deleteVendorWindow(eventId: string, windowId: string): Promise<void>
  vendorAccessLog(eventId: string): Promise<VendorAccessEntry[]>
  vendorsInside(eventId: string): Promise<VendorInsideRow[]>
  /** Franjas propias de una persona; vacío vuelve a las de su proveedor. */
  setVendorStaffWindows(
    eventId: string,
    vendorId: string,
    staffId: string,
    windowIds: string[],
  ): Promise<VendorStaffMember>
  vendorAccess(eventId: string, body: VendorAccessRequest): Promise<VendorAccessResponse>
  /** El portal del proveedor, sin sesión (`/v1/vendor-portal/{token}`). */
  getVendorPortal(token: string): Promise<VendorPortal>
  saveVendorPortal(token: string, staff: VendorStaffInput[], submit: boolean): Promise<VendorPortal>
  /** Foto de una persona (JPG, PNG o WebP). */
  setVendorStaffPhoto(
    eventId: string,
    vendorId: string,
    staffId: string,
    file: File,
  ): Promise<VendorStaffMember>
  removeVendorStaffPhoto(
    eventId: string,
    vendorId: string,
    staffId: string,
  ): Promise<VendorStaffMember>
  listVendorDocuments(eventId: string, vendorId: string): Promise<VendorDocument[]>
  addVendorDocument(
    eventId: string,
    vendorId: string,
    body: { name: string; expiresOn: string | null; file: File },
  ): Promise<VendorDocument>
  deleteVendorDocument(eventId: string, vendorId: string, documentId: string): Promise<void>
  setVendorPortalPhoto(token: string, staffId: string, file: File): Promise<VendorStaffMember>
  addVendorPortalDocument(
    token: string,
    body: { name: string; expiresOn: string | null; file: File },
  ): Promise<VendorDocument>
  deleteVendorPortalDocument(token: string, documentId: string): Promise<void>

  // Sesiones del evento e inscripciones (events-service).
  listSessions(eventId: string): Promise<EventSession[]>
  createSession(eventId: string, body: SessionRequest): Promise<EventSession>
  updateSession(eventId: string, sessionId: string, body: SessionRequest): Promise<EventSession>
  cancelSession(eventId: string, sessionId: string): Promise<void>
  registerInSessions(eventId: string, body: SessionRegistrationRequest): Promise<EventSession[]>
  /** El formulario público, sin sesión (`/v1/event-registration/{eventId}`). */
  listPublicSessions(eventId: string): Promise<EventSession[]>
  publicRegisterInSessions(
    eventId: string,
    body: SessionRegistrationRequest,
  ): Promise<EventSession[]>

  // Biblioteca de diseño de la cuenta (events-service): tipografías y marcos.
  listAccountAssets(): Promise<AccountAsset[]>
  uploadAccountAsset(kind: AccountAsset['kind'], name: string, file: File): Promise<AccountAsset>
  deleteAccountAsset(id: string): Promise<void>

  // Plantilla de pantallas de la empresa: el diseño con el que arranca cada sorteo nuevo.
  getScreenTemplate(): Promise<ScreenTemplateResponse>
  saveScreenTemplate(template: Record<string, unknown>): Promise<ScreenTemplateResponse>
  /** Personal de la plataforma: la plantilla de un cliente y su pantalla a la medida (`pantallaPropia`). */
  getAccountScreenTemplate(accountId: string): Promise<ScreenTemplateResponse>
  saveAccountScreenTemplate(
    accountId: string,
    template: Record<string, unknown>,
  ): Promise<ScreenTemplateResponse>

  /** Personal de la plataforma: interruptores efectivos y sobreescrituras por cuenta (`platform-admin`). */
  listAccountFeatureSwitches(
    accountId: string,
  ): Promise<{ key: string; enabled: boolean; scope: 'global' | 'account' }[]>
  setAccountFeatureSwitch(
    accountId: string,
    key: string,
    enabled: boolean,
  ): Promise<{ key: string; enabled: boolean; scope: 'global' | 'account' }>
  clearAccountFeatureSwitch(accountId: string, key: string): Promise<void>

  /** Borra el evento con su sorteo, en cualquier estado (`events:delete`, soft-delete). */
  deleteEvento(eventId: string): Promise<void>

  // Cuentas (anónimas): registro, reenvío del correo y activación con la contraseña.
  signup(body: SignupRequest): Promise<SignupResponse>
  resendActivation(email: string): Promise<SignupResponse>
  activateAccount(body: ActivateAccountRequest): Promise<ActivateAccountResponse>
  /**
   * `feature-switches:write`. Guarda la fila a nombre de quien llama. Una clave mal formada es 400
   * `feature_switch.invalid_key`; que la clave exista no se revisa.
   */
  setFeatureSwitch(key: string, body: SetFeatureSwitchRequest): Promise<void>

  // Marca (events-service). Sin sesión solo se lee la de un evento (`eventId`).
  getBranding(eventId?: string): Promise<BrandingResponse>
  /** `raffles:write`, y la función `branding` del plan. */
  updateBranding(body: UpdateBrandingRequest): Promise<void>
  updateEventBranding(eventId: string, body: UpdateEventBrandingRequest): Promise<void>

  // Eventos
  listEventos(params: ListEventosParams): Promise<PagedResponse<EventoListItem>>
  /** Los eventos que el terminal de la puerta puede elegir; `check-in:read` basta. */
  listDoorEvents(): Promise<DoorEventResponse[]>
  getEvento(id: string): Promise<EventoDetail>
  createEvento(body: CreateEventoRequest): Promise<string>
  updateEvento(id: string, body: UpdateEventoRequest): Promise<EventoDetail>
  iniciarEvento(id: string): Promise<EventoDetail>
  cerrarEvento(id: string): Promise<EventoDetail>
  cancelarEvento(id: string, razon: string): Promise<EventoDetail>
  uploadEventoImage(eventId: string, file: File, kind: 'Cover' | 'Gallery'): Promise<EventoImage>
  listEventoImages(eventId: string, kind?: 'Cover' | 'Gallery'): Promise<EventoImage[]>
  deleteEventoImage(eventId: string, imageId: string): Promise<void>

  // Cartelera pública (convocatorias-service, anónima)
  listPublicEventos(): Promise<PublicEvento[]>
  getPublicEvento(id: string): Promise<PublicEventoDetail>

  // Portal de registro (convocatorias-service, anónimo): las páginas de los enlaces del correo
  resolveRegistration(token: string): Promise<ResolvedInvitationResponse>
  register(body: PublicRegisterRequest): Promise<PublicRegistrationResponse>
  getTicket(qrCode: string): Promise<RegistrationTicketResponse>
  /** La URL de la imagen del QR de una entrada, para un `<img src>`. */
  ticketQrUrl(qrCode: string): string
  unsubscribe(token: string): Promise<UnsubscribeResponse>
  /** Esquema de formulario dinámico/condicional de un evento (Fase 2 §1). */
  getRegistrationFormSchema(
    eventId: string,
    participantType?: string,
  ): Promise<RegistrationFormSchemaResponse>
  saveRegistrationFormSchema(
    eventId: string,
    body: SaveRegistrationFormSchemaRequest,
  ): Promise<RegistrationFormSchemaResponse>
  getPublicFormSchema(
    eventId: string,
    participantType?: string,
  ): Promise<RegistrationFormSchemaResponse>
  /** Aprueba o rechaza una inscripción pendiente (Fase 2 §2.2). */
  decideRegistrationApproval(
    eventId: string,
    registrationId: string,
    body: DecideRegistrationApprovalRequest,
  ): Promise<RegistrationApprovalDecisionResponse>
  /** Registra la respuesta RSVP con el token en el cuerpo del POST (Fase 2 §2.2). */
  submitPublicRsvp(body: SubmitPublicRsvpRequest): Promise<SubmitPublicRsvpResponse>

  // Ciudades
  updateCiudad(eventoId: string, ciudadId: string, body: CiudadRequest): Promise<CiudadResponse>

  // ---------- Convocatorias (convocatorias-service) ----------

  /** Solo lectura en fase 1: nadie crea, edita ni borra una plantilla desde la pantalla. */
  listTemplates(selectable?: boolean): Promise<TemplateListItem[]>

  listCampaigns(params: ListCampaignsParams): Promise<PagedResponse<CampaignResponse>>
  getCampaign(id: string): Promise<CampaignResponse>
  createCampaign(body: CreateCampaignRequest): Promise<CampaignResponse>
  /** PATCH: solo mientras la campaña sigue en `draft`. */
  updateCampaign(id: string, body: UpdateCampaignRequest): Promise<CampaignResponse>
  /** Construye la lista desde crm-service; sin filtros trae el directorio entero. */
  selectCampaignRecipients(
    id: string,
    body: SelectRecipientsRequest,
  ): Promise<RecipientSelectionResponse>
  /** `expectedRecipientCount` es la guarda: lo que quien lanza tenía en pantalla. */
  launchCampaign(id: string, body: LaunchCampaignRequest): Promise<CampaignResponse>
  cancelCampaign(id: string): Promise<CampaignResponse>
  /**
   * Devuelve a la cola los destinatarios que el emisor rechazó. Solo sobre una campaña en
   * `sending` o `sent`; sin rechazados no hace nada y contesta igual.
   */
  retryCampaignFailed(id: string): Promise<CampaignResponse>
  /** Sube y parsea sin escribir nada; la revisión decide si se confirma. */
  stageCampaignRecipientUpload(id: string, file: File): Promise<RecipientUploadResponse>
  /** Sin cuerpo: confirma la carga pendiente que dejó `stageCampaignRecipientUpload`. */
  confirmCampaignRecipientUpload(id: string): Promise<RecipientUploadResponse>
  /** Avisa a los inscritos de un evento ya cancelado. Repetirlo solo reintenta a quien falta. */
  sendCancellationNotice(eventId: string): Promise<CancellationNoticeResponse>
  /** El resumen del evento: invitados, inscritos y quién falta. Nunca 404. */
  getEventTracking(eventId: string): Promise<EventTrackingResponse>
  /** Deja de aceptar inscripciones nuevas. Cerrar una ventana ya cerrada no cambia nada. */
  closeEventRegistrations(eventId: string): Promise<RegistrationWindowResponse>
  /** Vuelve a aceptarlas. Reabrir una ventana abierta no cambia nada. */
  reopenEventRegistrations(eventId: string): Promise<RegistrationWindowResponse>
  /** Una página de los participantes del evento; `campaignId` la reduce a una campaña. */
  listEventParticipants(
    eventId: string,
    params: ListParticipantsParams,
  ): Promise<PagedResponse<ParticipantResponse>>
  /**
   * Los destinatarios de una campaña, tenga evento o no: en una de evento, las mismas filas que
   * `listEventParticipants` con su `campaignId`. 404 si la campaña no existe.
   */
  listCampaignRecipients(
    id: string,
    params: { page?: number; pageSize?: number },
  ): Promise<PagedResponse<ParticipantResponse>>
  /**
   * Los eventos a los que asistieron estos contactos, una fila por contacto y evento, lo más
   * reciente primero. De 1 a 100 ids por llamada: una página del listado es una sola.
   */
  listContactCheckIns(contactIds: string[]): Promise<ContactCheckInResponse[]>
  /**
   * El check-in de un QrCode ya sin la URL del boleto. Repetirlo no es un error: responde la misma
   * inscripción con `alreadyCheckedIn` y la hora del primero. 404 `CHECK_IN_CODE_NOT_FOUND`, 409
   * `CHECK_IN_WRONG_EVENT`.
   */
  checkIn(eventId: string, qrCode: string): Promise<CheckInResponse>
  /** El mismo check-in, elegido en la lista de la puerta tras ver un documento de identidad. */
  checkInByRegistration(eventId: string, registrationId: string): Promise<CheckInResponse>
  /** Deshace un check-in; no falla si no había. 404 `REGISTRATION_NOT_FOUND`. */
  undoCheckIn(eventId: string, registrationId: string): Promise<void>
  /** La lista de la puerta, con los totales del evento sin filtrar. */
  listDoorRegistrations(
    eventId: string,
    params: ListDoorRegistrationsParams,
  ): Promise<DoorListResponse>
  /**
   * Las campañas lanzadas que tuvieron a estos contactos en su lista, una fila por contacto y
   * campaña, lo más reciente primero. De 1 a 100 ids por llamada.
   */
  listContactCampaigns(contactIds: string[]): Promise<ContactCampaignResponse[]>
  /** Todas las filas bajo los mismos filtros, sin paginar: el CSV lo arma el servicio. */
  exportEventParticipantsCsv(
    eventId: string,
    params: ListParticipantsParams,
  ): Promise<ParticipantsCsvFile>
  listCampaignExclusions(
    id: string,
    params: { page?: number; pageSize?: number },
  ): Promise<PagedResponse<CampaignExclusionRow>>
  getFileContentUrl(storedFileId: string): Promise<string>

  // ---------- Historial de envíos (notification-service, solo lectura, ADR-0023) ----------

  /** Filtra y pagina el servidor. Exige `notifications:read`. */
  listNotifications(
    params: ListNotificationsParams,
  ): Promise<PagedResponse<NotificationHistoryItem>>
  /** Un envío con su cuerpo sin sustituir y todos sus destinatarios. */
  getNotificationBatch(batchId: string): Promise<NotificationBatch>

  // ---------- Sorteos (events-service) ----------
  // Uno por evento, así que toda ruta se direcciona por el evento. Leer no exige permiso; armar
  // exige `raffles:write`.

  getRaffle(eventId: string): Promise<RaffleResponse>
  /** Nace en `draft`, sin rondas. Devuelve el id del sorteo. */
  createRaffle(eventId: string): Promise<string>
  /** Reemplaza la representación editable completa: armarla solo con `toUpdateRaffleRequest`. */
  updateRaffle(eventId: string, body: UpdateRaffleRequest): Promise<void>
  /** Solo un `draft`; se lleva rondas, premios y ajustes de asistentes. */
  deleteRaffle(eventId: string): Promise<void>
  /** Congela el bombo con la lista de la puerta leída en vivo. Exige `raffles:draw`. */
  startRaffle(eventId: string): Promise<RaffleResponse>
  /** La vuelta atrás de `start`, solo sin ningún sorteo de premio. Exige `raffles:draw`. */
  reopenRaffle(eventId: string): Promise<RaffleResponse>
  /**
   * Vuelve a borrador aunque ya se haya sorteado: borra sorteos, entregas y, salvo con
   * `keepExclusions`, las exclusiones manuales. Todos los premios quedan sin sortear. Exige
   * `raffles:draw`.
   */
  resetRaffle(eventId: string, keepExclusions?: boolean): Promise<RaffleResponse>
  /**
   * Cierra el sorteo: genera el acta, versión 1, y después avisa por correo a cada ganador vivo.
   * Exige las seis autoridades y las instrucciones de retiro, y `raffles:draw`.
   */
  completeRaffle(eventId: string): Promise<RaffleResponse>
  /**
   * Corrige las autoridades de un sorteo completado y genera una versión más del acta; las
   * anteriores quedan. No reenvía ningún correo. Exige `raffles:draw`.
   */
  reissueRaffle(eventId: string, body: ReissueRaffleRequest): Promise<RaffleResponse>
  /**
   * Reemplaza los firmantes que el certificado de premio propone: en cualquier estado del sorteo,
   * mientras el evento siga abierto. Armarlo solo con `toSetCertificateSignersRequest`. Exige
   * `raffles:write`.
   */
  setCertificateSigners(eventId: string, body: SetCertificateSignersRequest): Promise<void>
  /** Qué datos del ganador se ven en pantalla (§10); solo en borrador. */
  setRaffleDisplayFields(eventId: string, body: RaffleDisplayFields): Promise<RaffleResponse>
  /** Las dos listas en una lectura; tras `start`, la congelada. */
  getRaffleAttendees(eventId: string): Promise<RaffleAttendeesResponse>
  /** Mete o saca a alguien a mano; reemplaza la decisión anterior. Solo en `draft`. */
  setAttendeeOverride(eventId: string, body: SetAttendeeOverrideRequest): Promise<void>
  /** Retira la decisión manual. Idempotente. */
  removeAttendeeOverride(eventId: string, identityKey: string): Promise<void>
  /** Excluye en lote: los ganadores vivos de otro sorteo o una lista de correos e IDs. Solo en `draft`. */
  bulkExcludeAttendees(
    eventId: string,
    body: BulkExcludeAttendeesRequest,
  ): Promise<BulkExcludeAttendeesResponse>
  createRaffleRound(eventId: string, body: RaffleRoundRequest): Promise<string>
  updateRaffleRound(eventId: string, roundId: string, body: RaffleRoundRequest): Promise<void>
  /** Solo una ronda vacía; las que quedan se renumeran `1..n`. */
  deleteRaffleRound(eventId: string, roundId: string): Promise<void>
  /** El servicio expande `quantity` en filas idénticas y las devuelve todas. */
  createPrizes(eventId: string, body: CreatePrizesRequest): Promise<PrizeResponse[]>
  importPrizes(eventId: string, body: ImportPrizesRequest): Promise<ImportPrizesResponse>
  /** Una foto para varios premios a la vez (los iguales de un grupo). Devuelve su URL. */
  setPrizeImage(eventId: string, prizeIds: string[], file: File): Promise<{ imageUrl: string }>
  removePrizeImage(eventId: string, prizeIds: string[]): Promise<void>
  updatePrize(eventId: string, prizeId: string, body: UpdatePrizeRequest): Promise<void>
  deletePrize(eventId: string, prizeId: string): Promise<void>
  /** Quién puede ganar el premio ahora: los nombres de la ruleta. Solo en curso. */
  /**
   * El bombo de un premio. Con `limit`, `count` sigue siendo el total y `participants` es una
   * muestra al azar de ese tamaño (R14): con 25.000 en el padrón, la ruleta no baja a todos.
   */
  getPrizeEligible(eventId: string, prizeId: string, limit?: number): Promise<EligibleResponse>
  /**
   * Sortea el premio en el servicio y devuelve el premio entero; el ganador es el sorteo vivo.
   * Exige `raffles:draw`. Nunca se reintenta solo (spec raffles/02 §7.1).
   */
  drawPrize(eventId: string, prizeId: string): Promise<PrizeResponse>
  /**
   * Hasta 10 premios en una sola transacción (A33). Si el bombo se agota a mitad, responde
   * `409 RAFFLE_POOL_EXHAUSTED` con los ya sorteados en `extensions.drawn`.
   */
  drawPrizeBatch(eventId: string, prizeIds: string[]): Promise<PrizeResponse[]>
  /**
   * Vuelve a dejar entrar al bombo a un participante anulado (por ejemplo, el que no se presentó a
   * tiempo). Solo en curso. Exige `raffles:write`.
   */
  reinstateRaffleAttendee(eventId: string, attendeeId: string): Promise<RaffleResponse>
  /** La presencia del ganador vivo: confirmado o sin confirmar (con nota, sin anular). `raffles:draw`. */
  setPrizeDrawPresence(
    eventId: string,
    prizeId: string,
    body: SetPrizeDrawPresenceRequest,
  ): Promise<PrizeResponse>
  /** Anula el ganador vivo; el premio vuelve a `undrawn` y el sorteo anulado queda. Exige `raffles:draw`. */
  voidPrizeDraw(
    eventId: string,
    prizeId: string,
    body: VoidPrizeDrawRequest,
  ): Promise<PrizeResponse>
  /**
   * Registra quién retiró el premio, con su firma, sobre el ganador vivo; el premio queda
   * `redeemed`. En curso o completado. Exige `raffles:draw`.
   */
  handOverPrize(
    eventId: string,
    prizeId: string,
    body: HandOverPrizeRequest,
  ): Promise<PrizeResponse>
  /** Revierte la entrega viva con un motivo; la entrega queda y el premio vuelve a `drawn`. Exige `raffles:draw`. */
  reversePrizeHandover(
    eventId: string,
    prizeId: string,
    body: ReversePrizeHandoverRequest,
  ): Promise<PrizeResponse>
  /** Busca un código de canje en todos los sorteos. Nunca entrega. Leer no exige permiso. */
  findPrizeDrawByCode(code: string): Promise<PrizeDrawLookupResponse>
  /** Los sorteos de todos los eventos, del evento más nuevo al más viejo. */
  listRaffles(params: PagingParams): Promise<PagedResponse<RaffleListItem>>
  getRaffleTotals(): Promise<RaffleTotals>

  /** Participantes vinculados al sorteo (convocatoria + Excel/CSV/TXT + API/Webhook + manuales). */
  listRaffleParticipants(eventId: string): Promise<RaffleParticipantItem[]>
  listRaffleTicketHistory(eventId: string): Promise<RaffleTicketChange[]>
  getEntryRule(eventId: string): Promise<EntryRule>
  saveEntryRule(eventId: string, rule: EntryRule): Promise<EntryRule>
  listRaffleEntries(eventId: string): Promise<EntryHistoryItem[]>
  importRaffleParticipants(
    eventId: string,
    body: ImportRaffleParticipantsRequest,
  ): Promise<ImportRaffleParticipantsResponse>
  importYouTubeComments(
    eventId: string,
    body: ImportYouTubeCommentsRequest,
  ): Promise<ImportYouTubeCommentsResponse>
  setRaffleParticipantCheckIn(
    eventId: string,
    registrationIdOrCode: string,
    checkedIn: boolean,
    idempotencyKey?: string,
  ): Promise<RaffleParticipantItem>
  bulkRaffleCheckIn(eventId: string, checkedIn: boolean): Promise<void>
  removeRaffleParticipant(eventId: string, email: string): Promise<void>
  /** Descarga el PDF de gafetes con QR escaneable generado por el backend (`badges.pdf`). */
  getRaffleBadgesPdf(eventId: string): Promise<Blob>

  /** Plan vigente, uso actual, topes y funciones habilitadas (`GET /v1/account`). */
  getCurrentAccount(): Promise<AccountSummary>
  /** Solicitudes de plan de la cuenta actual y datos para transferencia. */
  listAccountPlanRequests(): Promise<AccountPlanRequestsResponse>
  /** Abre una solicitud de plan de pago por transferencia. */
  createAccountPlanRequest(body: CreatePlanRequestInput): Promise<PlanRequest>
  /** Cancela una solicitud de plan pendiente de la cuenta actual. */
  cancelAccountPlanRequest(id: string): Promise<PlanRequest>
  /** Lista todas las solicitudes de plan (`platform-admin`). */
  listAdminPlanRequests(status?: PlanRequestStatus): Promise<PlanRequest[]>
  /** Aprueba una solicitud pendiente y activa el plan (`platform-admin`). */
  approvePlanRequest(id: string, body?: ApprovePlanRequestInput): Promise<PlanRequest>
  /** Rechaza una solicitud pendiente con motivo (`platform-admin`). */
  rejectPlanRequest(id: string, body: RejectPlanRequestInput): Promise<PlanRequest>

  // ---------- Ruleta de premios instantáneos en stand (S14) ----------
  getInvoicePromoInfo(eventId: string): Promise<InvoicePromoInfo>
  submitInvoice(eventId: string, body: SubmitInvoiceRequest): Promise<{ trackingCode: string }>
  getInvoiceStatus(eventId: string, trackingCode: string): Promise<InvoiceStatusView>
  getInvoicePromo(eventId: string): Promise<InvoicePromo>
  saveInvoicePromo(eventId: string, promo: InvoicePromo): Promise<InvoicePromo>
  listInvoices(eventId: string, filter: InvoiceQueueFilter): Promise<InvoiceQueue>
  getInvoiceFile(eventId: string, invoiceId: string): Promise<Blob>
  approveInvoice(
    eventId: string,
    invoiceId: string,
    body: { ncf: string; amount: number; confirmHolder?: boolean },
  ): Promise<{ tickets: number }>
  rejectInvoice(eventId: string, invoiceId: string, reason: string): Promise<void>
  listEventPrizeWheels(eventId: string): Promise<PrizeWheel[]>
  createPrizeWheel(eventId: string, body: SavePrizeWheelRequest): Promise<PrizeWheel>
  getPrizeWheel(wheelId: string): Promise<PrizeWheel>
  updatePrizeWheel(wheelId: string, body: SavePrizeWheelRequest): Promise<PrizeWheel>
  openPrizeWheel(wheelId: string): Promise<PrizeWheel>
  closePrizeWheel(wheelId: string): Promise<PrizeWheel>
  deletePrizeWheel(wheelId: string): Promise<void>
  identifyPrizeWheelPerson(wheelId: string, identifier: string): Promise<PrizeWheelIdentifiedPerson>
  spinPrizeWheel(
    wheelId: string,
    requestId: string,
    identifier?: string | null,
  ): Promise<PrizeWheelSpin>
  listPrizeWheelSpins(wheelId: string): Promise<PrizeWheelSpin[]>
  deliverPrizeWheelSpin(wheelId: string, spinId: string): Promise<PrizeWheelSpin>
  exportPrizeWheelSpinsCsv(wheelId: string): Promise<string>
  getPrizeWheelPublicInfo(wheelId: string): Promise<PrizeWheelPublicInfo>
  registerPrizeWheelPublicPlayer(
    wheelId: string,
    body: RegisterPrizeWheelPlayerRequest,
  ): Promise<RegisterPrizeWheelPlayerResponse>
  publishPrizeWheelScreenState(wheelId: string, state: Record<string, unknown>): Promise<void>
  sendPrizeWheelScreenCommand(wheelId: string, command: Record<string, unknown>): Promise<void>
  openPrizeWheelScreenStream(
    wheelId: string,
    onEvent: (type: 'state' | 'command', data: Record<string, unknown>) => void,
  ): () => void

  // ---------- Fase 3.2: Turnos de personal (StaffShifts) ----------
  listStaffShifts(eventId: string, params?: ListStaffShiftsParams): Promise<StaffShiftResponse[]>
  createStaffShift(eventId: string, body: CreateStaffShiftRequest): Promise<StaffShiftResponse>
  updateStaffShift(
    eventId: string,
    shiftId: string,
    body: UpdateStaffShiftRequest,
  ): Promise<StaffShiftResponse>
  deleteStaffShift(eventId: string, shiftId: string): Promise<void>
  addStaffShiftTask(
    eventId: string,
    shiftId: string,
    body: CreateStaffShiftTaskRequest,
  ): Promise<StaffShiftTaskResponse>
  updateStaffShiftTask(
    eventId: string,
    shiftId: string,
    taskId: string,
    body: UpdateStaffShiftTaskRequest,
    teamLinkToken?: string,
  ): Promise<StaffShiftTaskResponse>
  deleteStaffShiftTask(eventId: string, shiftId: string, taskId: string): Promise<void>

  // ---------- Fase 3.3: Enlaces de equipo con vencimiento (TeamShareLinks) ----------
  listTeamShareLinks(eventId: string): Promise<TeamShareLinkResponse[]>
  createTeamShareLink(
    eventId: string,
    body: CreateTeamShareLinkRequest,
  ): Promise<CreateTeamShareLinkResponse>
  revokeTeamShareLink(eventId: string, linkId: string): Promise<TeamShareLinkResponse>
  resolveTeamShareLink(body: ResolveTeamShareLinkRequest): Promise<ResolveTeamShareLinkResponse>

  // ---------- Fase 2: Cuotas por sesión y registro grupal (convocatorias-service) ----------
  getSessionQuotas(eventId: string): Promise<SessionAvailabilityResponse[]>
  saveSessionQuotas(
    eventId: string,
    body: SaveSessionQuotasRequest,
  ): Promise<SessionAvailabilityResponse[]>
  getPublicSessions(eventId: string): Promise<SessionAvailabilityResponse[]>
  reservePublicSession(
    eventId: string,
    sessionId: string,
    body: ReservePublicSessionRequest,
  ): Promise<SessionReservationResponse>
  registerGroup(eventId: string, body: RegisterGroupRequest): Promise<GroupRegistrationResponse>
}

/** Error de negocio/HTTP normalizado para la UI (RFC 7807 en modo http). */
export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly fieldErrors?: Record<string, string[]>,
    /**
     * Código máquina del rechazo, tal como lo publica el servicio. `message` ya viene
     * traducido a partir de él; se conserva el código crudo porque es lo único estable
     * sobre lo que se puede ramificar. Ausente en las validaciones de campo y en los
     * rechazos del mock que todavía no tienen contraparte en el servicio.
     */
    public readonly code?: string,
    /**
     * Las demás extensiones ProblemDetails del rechazo, tal como llegaron: lo que el servicio
     * adjunta para resolver el conflicto sin otra petición (`candidateId` en
     * `CANDIDATE_SUPPLIER_ALREADY_QUOTED`, `existingContact` en `DUPLICATE_CONTACT_EMAIL`).
     * Sin tipar a propósito: cada pantalla valida la forma de la que le toca leer.
     */
    public readonly extensions: Readonly<Record<string, unknown>> = {},
  ) {
    super(message)
    this.name = 'ApiError'
  }
}
