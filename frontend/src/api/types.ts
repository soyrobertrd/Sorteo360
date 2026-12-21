/**
 * Contratos HTTP de eventos-service (v1). Los nombres de propiedad reflejan
 * exactamente el JSON del backend (camelCase, dominio en inglés — ADR-0008).
 *
 * Algunos campos están marcados "(frontend)" porque no existen todavía en el
 * backend: se conservan como opcionales para no perder la funcionalidad de la
 * demo, pero no se persisten contra el servicio real hasta que se agreguen
 * allá. No los envíes como obligatorios en ningún formulario.
 */

/** El tipo de celebración. Códigos en inglés (ADR-0008); la etiqueta en español vive en labels.ts. */
export type EventoType =
  | 'Corporate'
  | 'Christmas'
  | 'Wedding'
  | 'Birthday'
  | 'Concert'
  | 'Graduation'
  | 'Conference'
  | 'Other'
  | 'Webinar'
  | 'Seminar'
  | 'Workshop'
  | 'Anniversary'
  | 'Expo'
  | 'Launch'
  | 'Gala'
  | 'Sports'
/** Lo que un evento usa además de su lista (events-service `EventModule`). */
export type EventoModulo = 'raffles' | 'sessions' | 'access' | 'vendors' | 'connectors' | 'walk_ins'
/** Quién entra por una puerta. */
export type DoorAudience = 'all' | 'participants' | 'vendors'
/** El tipo de sorteo (events-service `RaffleKind`). */
export type RaffleKind = 'attendees' | 'registered' | 'grand_prize' | 'rounds' | 'session' | 'quick'
export type EventoStatus = 'planning' | 'in_progress' | 'closed' | 'cancelled'
export type Idioma = 'es' | 'en' | 'fr' | 'de' | 'pt' | 'it'
/** Si el evento sale en la cartelera pública de convocatorias-service. */
export type EventoVisibility = 'public' | 'private'
export type Currency = 'USD' | 'EUR'

/**
 * Códigos máquina que el backend publica en la extensión `code` del ProblemDetails.
 * Distinguen dos fallos que comparten estado HTTP (dos 409 por motivos distintos) sin
 * leer el mensaje, que es prosa para una persona y no un contrato. Su traducción vive
 * en `apiErrorCodeLabel` (`src/lib/labels.ts`); un código ausente de esta unión cae al
 * mensaje del servicio.
 */
export type ApiErrorCode =
  | 'PLAN_PARTICIPANT_LIMIT'
  | 'PLAN_ACTIVE_RAFFLE_LIMIT'
  | 'PLAN_MONTHLY_RAFFLE_LIMIT'
  | 'PLAN_ROUND_LIMIT'
  | 'PLAN_PRIZE_LIMIT'
  | 'PLAN_USER_LIMIT'
  | 'PLAN_FEATURE_NOT_INCLUDED'
  | 'WHEEL_NOT_FOUND'
  | 'WHEEL_NOT_OPEN'
  | 'WHEEL_ATTEMPTS_EXHAUSTED'
  | 'WHEEL_NOT_CHECKED_IN'
  | 'WHEEL_PERSON_NOT_FOUND'
  | 'WHEEL_IDENTIFIER_REQUIRED'
  | 'WHEEL_CONSENT_REQUIRED'
  | 'WHEEL_PHONE_ALREADY_REGISTERED'
  | 'WHEEL_PUBLIC_REGISTRATION_DISABLED'
  | 'WHEEL_SPIN_NOT_PRIZE'
  | 'PLAN_REQUEST_PENDING'
  | 'PLAN_REQUEST_INVALID_PLAN'
  | 'PLAN_REQUEST_NOT_PENDING'
  | 'PLAN_REQUEST_REJECTION_REASON_REQUIRED'
  | 'PLAN_REQUEST_INVALID_PERIOD'
  | 'PLAN_REQUEST_NOT_FOUND'
  | 'ACCOUNT_NOT_ACTIVE'
  | 'ACCOUNT_NOT_FOUND'
  | 'ACCOUNT_REQUIRED'
  | 'ACCOUNT_EMAIL_TAKEN'
  | 'EVENT_PARENT_INVALID'
  | 'DOOR_INVALID'
  | 'CONNECTOR_INVALID'
  | 'VENDOR_INVALID'
  | 'VENDOR_NOT_FOUND'
  | 'VENDOR_STAFF_NOT_FOUND'
  | 'VENDOR_WINDOW_NOT_FOUND'
  | 'VENDOR_PORTAL_CLOSED'
  | 'VENDOR_STAFF_LIMIT'
  | 'VENDOR_STAFF_DUPLICATE_ID'
  | 'VENDOR_DOCUMENT_NOT_FOUND'
  | 'VENDOR_DOCUMENT_LIMIT'
  | 'DEMO_REQUEST_INVALID'
  | 'DEMO_REQUEST_NOT_FOUND'
  | 'QUICK_RAFFLE_INVALID'
  | 'QUICK_RAFFLE_LOCKED'
  | 'QUICK_SPLIT_INVALID'
  | 'QUICK_SPLIT_NOT_FOUND'
  | 'CONNECTOR_NOT_FOUND'
  | 'CONNECTOR_UNAVAILABLE'
  | 'CONNECTOR_SECRET_KEY_MISSING'
  | 'SESSION_INVALID'
  | 'SESSION_NOT_FOUND'
  | 'SESSION_REGISTRATION_CLOSED'
  | 'SESSION_PERSON_NOT_FOUND'
  | 'DOOR_NOT_FOUND'
  | 'DOOR_NAME_TAKEN'
  | 'DOOR_INACTIVE'
  | 'DOOR_VENDORS_ONLY'
  | 'DOOR_WALK_INS_CLOSED'
  | 'DOOR_CAPACITY_REACHED'
  | 'DOOR_DOOR_CAPACITY_REACHED'
  | 'DOOR_OUTSIDE_WINDOW'
  | 'DOOR_AUDIENCE_NOT_ALLOWED'
  | 'DOOR_NOT_CHECKED_IN'
  | 'DOOR_INVALID_ACTION_TIME'
  | 'DOOR_ACCESS_EXPIRED'
  | 'DOOR_ACCESS_REVOKED'
  | 'DOOR_ACCESS_DENIED'
  | 'DOOR_WRONG_DOOR'
  | 'CHECK_IN_NOT_FOUND'
  | 'PRESENCE_INVALID'
  | 'PRESENCE_NO_LIVE_DRAW'
  | 'RAFFLE_UNCONFIRMED_WITH_PRIZES_LEFT'
  | 'EVENT_HAS_RAFFLES'
  | 'ACTIVATION_TOKEN_INVALID'
  | 'OPT_OFFICE_NOT_AVAILABLE'
  | 'OPT_CONTACT_NOT_AVAILABLE'
  | 'CRM_UNAVAILABLE'
  | 'EVENT_NOT_STARTABLE'
  | 'EVENT_NOT_CANCELLABLE'
  | 'EVENT_NOT_EDITABLE'
  | 'EVENT_LANGUAGE_REQUIRED'
  | 'EVENT_NOT_CLOSABLE'
  | 'TIME_ZONE_UNKNOWN'
  | 'TOTAL_COST_NO_QUOTES'
  | 'TOTAL_COST_QUOTE_DRAFT'
  | 'TOTAL_COST_QUOTE_UNDECIDED'
  | 'TOTAL_COST_WINNER_UNKNOWN'
  | 'TOTAL_COST_FINAL_AMOUNT_AMBIGUOUS'
  | 'TOTAL_COST_MISSING_FINAL_AMOUNT'
  | 'TOTAL_COST_FINAL_AMOUNT_PENDING'
  | 'TOTAL_COST_MIXED_CURRENCIES'
  | 'MAX_CANDIDATES'
  | 'CANDIDATES_OUT_OF_RANGE'
  | 'NO_RECOMMENDED'
  | 'EXCEPTION_REQUIRED'
  | 'SELF_DECISION'
  | 'REASON_REQUIRED'
  | 'WINNER_NOT_IN_QUOTE'
  | 'QUOTE_NOT_DRAFT'
  | 'QUOTE_NOT_SUBMITTED'
  | 'QUOTE_APPROVED'
  | 'FINAL_AMOUNT_NOT_APPROVED'
  | 'FINAL_AMOUNT_NOT_WINNER'
  | 'FINAL_AMOUNT_CURRENCY_MISMATCH'
  | 'FINAL_AMOUNT_NOT_PENDING'
  | 'FINAL_AMOUNT_PENDING_CHANGED'
  | 'FINAL_AMOUNT_SELF_DECISION'
  | 'FINAL_QUOTE_NOT_A_QUOTE'
  | 'SUPPLIER_CAPACITY_NOT_APPLICABLE'
  | 'SUPPLIER_SECONDARY_CATEGORY_IS_MAIN'
  | 'SUPPLIER_EVALUATION_EVENT_NOT_CLOSED'
  | 'SUPPLIER_EVALUATION_SUPPLIER_NOT_WINNER'
  | 'SUPPLIER_EVALUATION_RESET_REASON_REQUIRED'
  | 'CONCURRENCY_CONFLICT'
  | 'OPT_NOT_ASSIGNED'
  | 'CONTACT_LIST_NOT_FOUND'
  | 'DB_CONFLICT'
  | 'INVALID_AFFILIATION_END_DATE'
  | 'FILE_TOO_LARGE'
  | 'FILE_TYPE_NOT_ALLOWED'
  | 'FILE_TYPE_MISMATCH'
  | 'FILE_TYPE_HEIC_NOT_SUPPORTED'
  | 'SUPPLIER_PHOTO_LIMIT_REACHED'
  | 'PROPOSAL_ATTACHMENT_LIMIT_REACHED'
  | 'CANDIDATE_NOT_FOUND'
  | 'CANDIDATE_PROPOSAL_NOT_FOUND'
  | 'CANDIDATE_LAST_PROPOSAL'
  | 'PROPOSAL_ATTACHMENT_NOT_FOUND'
  | 'PROPOSAL_ATTACHMENT_KIND_NOT_SUPPORTED'
  | 'SUPPLIER_PHOTO_NOT_FOUND'
  | 'SUPPLIER_SERVICE_NOT_FOUND'
  | 'SUPPLIER_SERVICE_DUPLICATED'
  | 'SUPPLIER_SERVICE_LIMIT_REACHED'
  | 'FILE_MISSING'
  | 'FILE_STORE_UNAVAILABLE'
  | 'COMPANY_FILE_LIMIT_REACHED'
  | 'EVENT_GALLERY_IMAGE_LIMIT_REACHED'
  | 'QUOTE_STATUS_NOT_SUPPORTED'
  | 'QUOTE_CATEGORY_NOT_SUPPORTED'
  | 'CANDIDATE_TEARDOWN_BEFORE_SETUP'
  | 'CANDIDATE_PICKED_SERVICE_CURRENCY_MISMATCH'
  | 'COMPANY_NOT_AVAILABLE'
  | 'INVALID_COMPANY_CATEGORY'
  | 'INVALID_CONTACT_CLASSIFICATION'
  | 'DUPLICATE_CONTACT_EMAIL'
  | 'SUPPLIER_COMPANY_ALREADY_REGISTERED'
  | 'company.suspension_not_editable'
  | 'company.suspension_reason_required'
  | 'company.already_suspended'
  | 'company.not_suspended'
  | 'company.duplicate_domain'
  | 'company.duplicate_name'
  | 'vip.reason_required'
  | 'contact.suspension_reason_required'
  | 'contact.already_suspended'
  | 'contact.not_suspended'
  | 'contact.company_suspended'
  | 'contact.unknown_status'
  | 'task.contact_not_found'
  | 'contact_list.contacts_not_found'
  | 'interaction.meeting_outside_contact_opt'
  | 'responsible_officer.not_found'
  | 'bank_account.invalid_currency'
  | 'bank_account.invalid_bank_country'
  | 'bank_account.invalid_swift_bic'
  | 'bank_account.aba_required'
  | 'bank_account.invalid_aba'
  | 'bank_account.invalid_iban'
  | 'bank_account.invalid_intermediary_swift_bic'
  | 'bank_account.invalid_intermediary_aba'
  | 'bank.invalid_country'
  | 'bank.invalid_swift_bic'
  | 'bank.duplicate_swift_bic'
  | 'feature_switch.invalid_key'
  | 'origin_source.not_found'
  | 'CANDIDATE_BANK_ACCOUNT_NOT_AVAILABLE'
  | 'CANDIDATE_SUPPLIER_ALREADY_QUOTED'
  // Portal de registro (convocatorias-service, anónimo)
  | 'PUBLIC_REGISTRATION_NOT_FOUND'
  | 'PUBLIC_UNSUBSCRIBE_NOT_FOUND'
  | 'REGISTRATIONS_CLOSED'
  | 'REGISTRATION_NOT_INVITED'
  | 'RATE_LIMITED'
  // Carga de proveedores (convocatorias-service, anónima)
  | 'SUPPLIER_INTAKE_LINK_NOT_FOUND'
  | 'SUPPLIER_INTAKE_DAILY_CAP_REACHED'
  | 'SUPPLIER_INTAKE_SENDER_NOT_ALLOWED'
  | 'SUPPLIER_INTAKE_COMPANY_EXISTS'
  | 'SUPPLIER_INTAKE_NOT_READY'
  // Enlaces de la carga de proveedores (convocatorias-service, administración central)
  | 'SUPPLIER_INTAKE_LINK_ALREADY_ACTIVE'
  | 'OPT_OFFICE_NOT_FOUND'
  | 'CAMPAIGN_NOT_DRAFT'
  | 'CAMPAIGN_TEMPLATE_NOT_FOUND'
  | 'CAMPAIGN_DIRECT_MESSAGE_MISMATCH'
  | 'CAMPAIGN_HAS_NO_RECIPIENTS'
  | 'CAMPAIGN_HAS_NO_MAILABLE_RECIPIENTS'
  | 'CAMPAIGN_RECIPIENTS_CHANGED'
  | 'CAMPAIGN_TRANSITION_NOT_ALLOWED'
  | 'UPLOAD_TOO_MANY_ROWS'
  | 'UPLOAD_EXPANDED_TOO_LARGE'
  | 'UPLOAD_TOO_MANY_COLUMNS'
  | 'UPLOAD_NO_HEADER_ROW'
  | 'EVENT_NOT_CANCELLED'
  | 'CANCELLATION_NOTICE_UNAVAILABLE'
  | 'UPLOAD_NOT_FOUND'
  | 'CAMPAIGN_EVENT_CANCELLED'
  | 'CAMPAIGN_REGISTRATIONS_CLOSED'
  | 'TEMPLATE_EVENT_VALUES_MISSING'
  | 'EVENTS_UNAVAILABLE'
  | 'NOTIFICATIONS_UNAVAILABLE'
  | 'CAMPAIGN_NOT_SENDING'
  // Sorteos (events-service)
  | 'RAFFLE_ALREADY_EXISTS'
  | 'RAFFLE_NOT_FOUND'
  | 'RAFFLE_NOT_DRAFT'
  | 'RAFFLE_BULK_EXCLUDE_SOURCE_REQUIRED'
  | 'RAFFLE_BULK_EXCLUDE_TOO_MANY'
  | 'RAFFLE_BULK_EXCLUDE_SAME_EVENT'
  | 'RAFFLE_LINK_INVALID'
  | 'USER_NOT_FOUND'
  | 'API_KEY_NOT_FOUND'
  | 'ROSTER_HAS_ENTRIES'
  | 'USER_EMAIL_TAKEN'
  | 'USER_ROLE_NOT_ALLOWED'
  | 'USER_CANNOT_DISABLE_SELF'
  | 'IDENTITY_PROVIDER_UNAVAILABLE'
  | 'PASSWORD_POLICY_REJECTED'
  | 'RAFFLE_DISPLAY_FIELDS_INVALID'
  | 'RAFFLE_NOT_IN_PROGRESS'
  | 'RAFFLE_ATTENDEE_NOT_VOIDED'
  | 'RAFFLE_COMPLETED'
  | 'RAFFLE_NOT_COMPLETED'
  | 'RAFFLE_HAS_DRAWS'
  | 'RAFFLE_AUTHORITIES_REQUIRED'
  | 'RAFFLE_PICKUP_INSTRUCTIONS_REQUIRED'
  | 'RAFFLE_NO_PARTICIPANTS'
  | 'RAFFLE_POOL_EXHAUSTED'
  | 'ROUND_NOT_FOUND'
  | 'ROUND_NOT_EMPTY'
  | 'PRIZE_NOT_FOUND'
  | 'PRIZE_HAS_DRAWS'
  | 'PRIZE_ALREADY_DRAWN'
  | 'PRIZE_NOT_DRAWN'
  | 'PRIZE_ALREADY_REDEEMED'
  | 'PRIZE_NOT_REDEEMED'
  | 'REDEMPTION_CODE_NOT_FOUND'
  // Check-in en la puerta (convocatorias-service)
  | 'CHECK_IN_CODE_NOT_FOUND'
  | 'CHECK_IN_WRONG_EVENT'
  | 'REGISTRATION_NOT_FOUND'
  | 'ATTENDANCE_UNAVAILABLE'
  | 'ATTENDANCE_TOO_MANY_ROWS'
  | 'PARTICIPANT_NOT_CHECKED_IN'
  | 'CONTACT_NOT_FOUND'
  | 'CONTACT_OPTED_OUT'

export const CATEGORIAS_PROVEEDOR = [
  'Venue',
  'Ambientacion',
  'Audiovisuales',
  'Seguridad',
  'Traductores',
  'Edecanes',
  'Alimentacion',
  'Transporte',
  'Fotografia',
  'Produccion',
  'Tecnologia',
  'Mobiliario',
  'Entretenimiento',
  'Limpieza',
  'Logistica',
  'OrganizadoresDeFerias',
] as const
export type CategoriaProveedor = (typeof CATEGORIAS_PROVEEDOR)[number]

/**
 * Un servicio del catálogo del proveedor, como lo devuelve `GET /v1/service-suppliers/{id}`. El
 * `id` lo pone events-service y no cambia; el precio lleva su moneda, USD o EUR.
 */
export interface ProveedorServiceItem {
  id: string
  name: string
  /** Texto libre, como "Día" o "Pax". */
  unit: string
  referencePrice: Money
  /** (frontend) El servicio no guarda descripción: solo la demo de Ferias la trae. */
  description?: string | null
}

/**
 * Un servicio en el alta o la edición de la ficha. Sin `id` es nuevo y el servidor le pone uno;
 * con `id` se conserva. Un id que el servidor no dio es 400 `SUPPLIER_SERVICE_NOT_FOUND`, así que
 * los ids que la pantalla inventa para sus filas nunca viajan.
 */
export interface ProveedorServiceRequest {
  id?: string | null
  name: string
  unit: string
  referencePrice: Money
}

export interface Money {
  amount: number
  currency: Currency
}

// ---------- Empresas (crm-service API) ----------

/**
 * La página del CRM, que **no** es la de eventos: cuenta en `totalCount` y no en
 * `total`. Son dos servicios y dos formas; mezclarlas deja el total en `undefined`
 * y la paginación mostrando "NaN".
 */
export interface CrmPagedResponse<T> {
  items: T[]
  totalCount: number
  page: number
  pageSize: number
}

/**
 * Una categoría del catálogo administrable de crm-service (`GET /v1/company-categories`).
 * El `code` es estable y es lo que filtra el listado; el `name` es lo que se lee y un
 * `central_admin` lo puede cambiar.
 */
export interface CompanyCategoryResponse {
  id: string
  code: string
  name: string
  /** Una empresa con alguna categoría de persona es una persona (`docs/adr/0032`). */
  isPerson: boolean
}

/** Organización o persona: lo calcula crm-service de las categorías y no se escribe. */
export type CompanyKind = 'Organization' | 'Individual'

/**
 * Una fuente de origen del catálogo de crm-service (`GET /v1/origin-sources`): dónde
 * conoció la organización a la empresa o al contacto. Solo llegan las vigentes; el `code` no cambia y
 * el `name` lo corrige un `central_admin`.
 */
export interface OriginSourceResponse {
  id: string
  code: string
  name: string
}

/**
 * La relación de la organización con la empresa. `Inactive`: la empresa ya no existe (quebró,
 * cerró) y su ficha se conserva. `Suspended`: existe, pero la organización la suspendió de hacer
 * negocios con la organización; ni el PATCH la pone ni la quita. Viaja como texto.
 */
export type CompanyStatus = 'Active' | 'Inactive' | 'Suspended'

/**
 * Hasta dónde llegó la empresa con la organización (*relación con la organización*, ). No es `status`:
 * no tiene inactiva. Opcional; nulo es "Sin definir".
 */
export type RelationshipStage = 'Prospect' | 'Contacted' | 'Active' | 'KeyAlly'

/** Cuánta atención le da la organización a la empresa. No es la marca VIP. Opcional. */
export type StrategicPriority = 'Strategic' | 'Key' | 'Regular'

/** Hasta dónde llegan las operaciones de la empresa. Opcional. */
export type GeographicScope = 'Local' | 'Regional' | 'National' | 'International' | 'Multinational'

/** Por qué viajan los viajeros a los que vende la empresa. No es un país. */
export type Market = 'Leisure' | 'Mice' | 'Golf' | 'Weddings' | 'Cruises'

/** La clase de producto que vende la empresa. Reuniones y eventos son el mercado MICE. */
export type TourismSegment =
  'SunAndBeach' | 'Luxury' | 'Food' | 'Culture' | 'Ecotourism' | 'Adventure' | 'Sports' | 'Wellness'

/** Un polo turístico dominicano que la empresa promueve. No es una provincia. */
export type Destination =
  | 'PuntaCana'
  | 'SantoDomingo'
  | 'PuertoPlata'
  | 'Samana'
  | 'LaRomana'
  | 'Miches'
  | 'Santiago'
  | 'Pedernales'

/** La relación de la organización con la persona: un contacto nunca está inactivo. */
export type ContactStatus = 'Active' | 'Suspended'

/**
 * Cuánto pesa el contacto en un acuerdo con su empresa. No es el cargo, que es texto
 * libre en la afiliación. Viaja como texto; sin valor, la pantalla dice "Sin definir".
 */
export type DecisionLevel = 'CLevel' | 'Director' | 'Manager' | 'Operational'

/** Una empresa tal como la devuelve crm-service. */
export interface CompanyResponse {
  id: string
  name: string
  /** Nombre comercial, cuando difiere del registrado. */
  commercialName?: string | null
  /** Razón social: la que consta en el registro mercantil (Marriott International, Inc.). */
  legalName?: string | null
  /** RNC de una organización, cédula de una persona o su equivalente en otro país. */
  taxId?: string | null
  /** Perfiles en redes sociales (usuarios o enlaces), como los escribió el usuario. */
  socialNetworks?: string | null
  description?: string | null
  /** El host ya normalizado. */
  domain?: string | null
  /** Exactamente lo que el usuario escribió; `null` siempre que `domain` lo sea. */
  domainRaw?: string | null
  country: string
  city?: string | null
  streetAddress1?: string | null
  streetAddress2?: string | null
  phone?: string | null
  email?: string | null
  /**
   * La OPT dueña del registro. La estampa el servicio a partir del `opt_code` del
   * token: no viaja en el request y no se puede elegir desde la pantalla.
   */
  optOfficeId: string
  /** La relación comercial. Sin filtro de `status`, el listado solo trae `Active`. */
  status: CompanyStatus
  /** Derivado de `status`: `true` solo cuando es `Active`. */
  isActive: boolean
  /** El motivo de la suspensión. Solo tiene valor mientras `status` es `Suspended`. */
  suspensionReason?: string | null
  /**
   * Quién cambió `status` por última vez y cuándo. Lo estampan suspender, levantar la
   * suspensión y un PATCH que cambia `status`; nulos en una empresa que nunca cambió.
   */
  statusChangedAt?: string | null
  statusChangedById?: string | null
  /** La baja del registro — eje distinto de `isActive`. En el listado siempre `false`. */
  isDeleted: boolean
  createdAt: string
  updatedAt: string
  /**
   * Sus categorías, ordenadas por nombre. No viajan en el POST ni en el PATCH: se
   * reemplazan aparte con `PUT /v1/companies/{id}/categories`.
   */
  categories: CompanyCategoryResponse[]
  kind: CompanyKind
  /**
   * El oficial responsable: un `OptStaff` de cualquier OPT, por id. `responsibleOfficerName`
   * lo resuelve crm-service al leer, también si esa persona ya dejó su oficina.
   */
  responsibleOfficerId?: string | null
  responsibleOfficerName?: string | null
  /**
   * La fuente de origen, por id. `originSourceName` lo resuelve crm-service al leer,
   * también si la fuente ya se retiró del catálogo.
   */
  originSourceId?: string | null
  originSourceName?: string | null
  /**
   * La marca de cuenta estratégica, o `null` si no lo es. No viaja en el POST ni en el
   * PATCH: se pone con `PUT /v1/companies/{id}/vip` y se quita con `DELETE`.
   */
  vip?: VipResponse | null
  /** Etapa de relación, prioridad estratégica y alcance geográfico; nulos son "Sin definir". */
  relationshipStage?: RelationshipStage | null
  strategicPriority?: StrategicPriority | null
  geographicScope?: GeographicScope | null
  /**
   * Mercados, segmentos turísticos y destinos: cada valor una vez y en el orden del conjunto.
   * El servicio siempre los manda, vacíos si la empresa no tiene ninguno.
   */
  markets?: Market[]
  tourismSegments?: TourismSegment[]
  destinations?: Destination[]
}

/** La marca VIP de una empresa o de un contacto: por qué, cuándo y quién. */
export interface VipResponse {
  reason: string
  markedAt: string
  markedById: string
}

// ---------- Contactos (crm-service API) ----------

export type SuppressionReason = 'no_email' | 'opted_out' | 'suspended' | 'do_not_invite'

export interface ContactCompanyRef {
  id: string
  name: string
}

/**
 * Una clasificación del catálogo administrable de crm-service
 * (`GET /v1/contact-classifications`). Como las categorías de empresa: el `code` es estable
 * y es lo que filtra el listado; el `name` es lo que se lee. El catálogo nace vacío y lo
 * llena un `central_admin`.
 */
export interface ContactClassificationResponse {
  id: string
  code: string
  name: string
}

/**
 * Un contacto tal como lo devuelve crm-service: el nombre y el apellido por separado, y
 * `name` ya juntado para mostrar.
 *
 * El consentimiento y las marcas de supresión no están y no deben estar: el servicio
 * nunca los devuelve (docs/specs/crm/03-contacts-gdpr.md). De ellos solo publica la
 * respuesta, `canBeEmailed` y `suppressionReason`; lo que la ficha muestra de más vive
 * en el store local.
 */
export interface ContactInput {
  firstName?: string | null
  lastName?: string | null
  email?: string | null
  phone?: string | null
  company?: string | null
}

export interface ContactImportResult {
  created: number
  updated: number
  /** Sin nombre o sin un correo válido. */
  skipped: number
}

export interface ContactResponse {
  id: string
  doNotInvite?: boolean
  name: string
  firstName: string
  lastName: string
  email?: string | null
  phone?: string | null
  /** País y ciudad donde trabaja, no donde vive. Empiezan siendo los de su empresa. */
  country?: string | null
  city?: string | null
  /** Número de WhatsApp, aparte del teléfono. */
  whatsApp?: string | null
  preferredLanguage?: Idioma | null
  decisionLevel?: DecisionLevel | null
  createdAt: string
  updatedAt: string

  // Mailability y supresión (calculados en crm-service)
  canBeEmailed: boolean
  suppressionReason: SuppressionReason | null

  // Afiliaciones activas a empresas (display)
  companies?: ContactCompanyRef[]

  /**
   * La OPT de su empresa actual, que crm-service deduce en cada lectura: el contacto no
   * tiene OPT propia y ninguna escritura la acepta. Nula si no tiene empresa vigente.
   */
  optOfficeId?: string | null

  /**
   * El "Agente Responsable": un `OptStaff` de cualquier OPT, por id, que no cambia porque el
   * contacto cambie de empresa. `responsibleOfficerName` lo resuelve crm-service al leer.
   */
  responsibleOfficerId?: string | null
  responsibleOfficerName?: string | null

  /**
   * La fuente de origen, del mismo catálogo que la de la empresa, por id.
   * `originSourceName` lo resuelve crm-service al leer, también si la fuente ya se retiró.
   */
  originSourceId?: string | null
  originSourceName?: string | null

  /**
   * La marca de contacto VIP, o `null` si no lo es. No viaja en el POST ni en el PATCH: se
   * pone con `PUT /v1/contacts/{id}/vip` y se quita con `DELETE`.
   */
  vip?: VipResponse | null

  /**
   * Activo o suspendido, nunca inactivo. Se suspende con `POST /v1/contacts/{id}/suspension`
   * y se levanta con `DELETE`. `suspensionReason` existe solo mientras está
   * suspendido; quién y cuándo dicen el último cambio de estado.
   */
  status?: ContactStatus
  suspensionReason?: string | null
  statusChangedAt?: string | null
  statusChangedById?: string | null
  /**
   * La empresa cuya suspensión se copió al contacto: suspendido porque su empresa lo
   * fue. Nulo en una suspensión propia o en un contacto activo.
   */
  suspendedByCompanyId?: string | null

  /**
   * Sus clasificaciones vigentes, ordenadas por nombre. No viajan en el POST ni en el PATCH:
   * se reemplazan aparte con `PUT /v1/contacts/{id}/classifications`.
   */
  classifications: ContactClassificationResponse[]
}

/**
 * Lo que comparten POST /v1/contacts y PATCH /v1/contacts/{id}. El PATCH reemplaza la
 * representación completa, así que omitir un campo lo borra: quien cambie una sola cosa
 * manda igual el resto tal como vino.
 *
 * La empresa a la que pertenece el contacto **no** está acá: es un recurso aparte, la
 * afiliación (`CreateAffiliationRequest`), con su cargo y su departamento. Si `empresaId`
 * aparece en este tipo, deja de compilar.
 */
export interface ContactRequest {
  firstName: string
  lastName: string
  email?: string | null
  phone?: string | null
  /** Dónde trabaja: el formulario los toma de la empresa elegida y se pueden cambiar. */
  country?: string | null
  city?: string | null
  whatsApp?: string | null
  /** Uno de los códigos de `Idioma`; cualquier otro valor es un 400 de campo. */
  preferredLanguage?: Idioma | null
  /** Uno de los cuatro de `DecisionLevel`; nulo lo quita y cualquier otro valor es un 400. */
  decisionLevel?: DecisionLevel | null
  /**
   * El oficial responsable: el id de un `OptStaff` vigente de cualquier OPT (`GET /v1/opts`).
   * Nulo lo quita. Un id que no es personal vigente es 400 `responsible_officer.not_found`,
   * salvo que sea el que el registro ya tenía.
   */
  responsibleOfficerId?: string | null
  /**
   * La fuente de origen: el id de una vigente del catálogo. Nulo la quita. Una que no existe
   * o está retirada es 400 `origin_source.not_found`, salvo que sea la que ya tenía.
   */
  originSourceId?: string | null
}

export interface ListContactsParams {
  page?: number
  pageSize?: number
  /** Búsqueda en nombre y correo (substring). */
  search?: string
  /** Búsqueda por correo exacto (contra email_normalized). */
  email?: string
  /** Filtro por categoría de empresa (código). Repetible/Array. */
  companyCategory?: string | string[]
  /**
   * El `code` de una clasificación, no su id: coincidencia exacta, distinguiendo mayúsculas.
   * Varios códigos se repiten como `classification=A&classification=B` y se combinan con OR.
   */
  classification?: string | string[]
  /** Ids exactos, hasta 100 por llamada (400 si son más); uno inexistente o dado de baja no vuelve. */
  id?: string[]
  /** Sin él vienen todos los estados, suspendidos incluidos. Repetible/Array. */
  status?: ContactStatus | ContactStatus[]
}

// ---------- Afiliaciones empresa↔contacto (crm-service) ----------

/**
 * POST /v1/companies/{companyId}/contacts. Cargo y departamento son opcionales (hasta
 * 120 caracteres; vacío se guarda como null) y `startDate` es una fecha sin hora, `YYYY-MM-DD`. Un contacto tiene
 * una sola afiliación vigente por empresa: la segunda responde 409 `DB_CONFLICT`.
 */
export interface CreateAffiliationRequest {
  contactId: string
  jobTitle: string | null
  department: string | null
  startDate: string
}

// ---------- Listas de contactos (crm-service) ----------

/**
 * Una lista de `GET /v1/contact-lists`: un conjunto fijo de contactos que una OPT arma a mano,
 * no una búsqueda guardada. Solo se ven las de la OPT de quien pregunta; la de otra OPT es un
 * 404, y un usuario sin OPT recibe 403 `OPT_NOT_ASSIGNED` en todas las rutas. `memberCount`
 * cuenta solo contactos vivos: uno dado de baja sale de toda lista sin que nadie la toque.
 */
export interface ContactListResponse {
  id: string
  name: string
  memberCount: number
  createdAt: string
  createdById: string
  updatedAt: string
  updatedById: string
}

/** `GET /v1/contact-lists/{id}`: además, la OPT dueña y los ids de sus contactos vivos. */
export interface ContactListDetailResponse extends ContactListResponse {
  optOfficeId: string
  contactIds: string[]
}

// ---------- Interruptores de funciones (crm-service, docs/adr/0039) ----------

/**
 * Una fila guardada de `GET /v1/feature-switches`. Solo llegan las filas que existen: una clave
 * sin fila está encendida. `changedByName` es el nombre que traía el token al escribir, y los tres
 * campos del cambio vienen en null en una fila que sembró una migración.
 */
export interface FeatureSwitchResponse {
  key: string
  enabled: boolean
  changedById: string | null
  changedByName: string | null
  changedAt: string | null
}

/** El cuerpo de `PUT /v1/feature-switches/{key}`, que pide `feature-switches:write`. */
export interface SetFeatureSwitchRequest {
  enabled: boolean
}

// ---------- Eventos ----------

export interface CiudadResponse {
  id: string
  name: string
  country: string
  date?: string | null
  displayOrder?: number | null
  /** Id IANA. events-service lo devuelve desde ; hasta entonces falta. */
  timeZone?: string | null
}

/**
 * Un evento que el terminal de la puerta puede elegir (`GET /v1/events/door`, `check-in:read`):
 * los que pasan entre un día antes de empezar y un día después de terminar, sin los cancelados.
 * Solo estos campos, a propósito (spec convocatorias/10 §4).
 */
export interface DoorEventResponse {
  id: string
  name: string
  startDate: string
  endDate: string
  cities: CiudadResponse[]
}

export interface EventoImage {
  id: string
  storedFileId: string
  fileName: string
  contentType: string
  sizeBytes: number
  createdAt: string
  kind: 'Cover' | 'Gallery'
  missing?: boolean
}

/**
 * El montaje del salón (`seatingLayout` en events-service): decide si hay asientos y cómo se
 * reparten. Es opcional en todo tipo de evento; sin valor quiere decir que nadie lo eligió
 * todavía, que no es lo mismo que `Cocktail`. Los textos en español están en `montajeLabel`.
 */
export const MONTAJES_EVENTO = [
  'Banquet',
  'Auditorium',
  'Conference',
  'Cocktail',
  'UShape',
  'Classroom',
] as const
export type MontajeEvento = (typeof MONTAJES_EVENTO)[number]

export interface EventoDetail {
  id: string
  type: EventoType
  name: string
  startDate: string
  endDate: string
  /** Hora de inicio del primer día (`HH:mm:ss`), o nula. */
  startTime?: string | null
  /** Hora de fin del último día (`HH:mm:ss`), o nula. */
  endTime?: string | null
  /** Lo que el evento usa; nulo o ausente, todo (eventos de antes). */
  modules?: EventoModulo[] | null
  status: EventoStatus
  visibility: EventoVisibility
  language?: Idioma | null
  externalUrl?: string | null
  invitedCount?: number | null
  description?: string | null
  estimatedBudget?: Money | null
  totalCost?: Money | null
  cancellationReason?: string | null
  cities: CiudadResponse[]
  images?: EventoImage[] | null
  /** (frontend) Código iframe o URL de Google Maps para la ubicación del venue */
  mapEmbedUrl?: string | null
  /** (frontend) Tipo de registro público: abierto o con whitelist previo */
  registrationType?: 'abierto' | 'whitelist' | null
  /** El montaje del salón; nulo cuando nadie lo eligió. */
  seatingLayout?: MontajeEvento | null
  /** El evento al que pertenece este sorteo: comparte su padrón y su check-in. */
  parentEventId?: string | null
  createdAt: string
  updatedAt: string
}

export interface EventoListItem {
  id: string
  type: EventoType
  name: string
  status: EventoStatus
  visibility: EventoVisibility
  startDate: string
  endDate: string
  /** Hora de inicio del primer día (`HH:mm:ss`), o nula. */
  startTime?: string | null
  /** Hora de fin del último día (`HH:mm:ss`), o nula. */
  endTime?: string | null
  /** Lo que el evento usa; nulo o ausente, todo (eventos de antes). */
  modules?: EventoModulo[] | null
  language?: Idioma | null
  invitedCount?: number | null
  /** (frontend) sin respaldo en events-service todavía. */
  estimatedBudget?: Money | null
  externalUrl?: string | null
  cover?: EventoImage | null
  totalCost?: Money | null
  /** El montaje del salón; nulo cuando nadie lo eligió. */
  seatingLayout?: MontajeEvento | null
  cities?: CiudadResponse[]
  /** El evento al que pertenece este sorteo: comparte su padrón y su check-in. */
  parentEventId?: string | null
  createdAt: string
  updatedAt: string
}

export interface PagedResponse<T> {
  total: number
  page: number
  pageSize: number
  items: T[]
}

export interface ListEventosParams {
  type?: EventoType
  status?: EventoStatus
  active?: boolean
  visibility?: EventoVisibility
  startDateFrom?: string
  startDateTo?: string
  page?: number
  pageSize?: number
  searchTerm?: string
  sortField?: string
  sortOrder?: string
}

/**
 * Exactamente lo que acepta POST /v1/events. Los campos que la pantalla muestra pero el
 * servicio no conoce (portada, galería, mapa, tipo de registro) viven en el
 * estado del formulario y no viajan: si alguno reaparece acá, deja de compilar.
 */
export interface CreateEventoRequest {
  type: EventoType
  name: string
  startDate: string
  endDate: string
  /** Hora de inicio del primer día (`HH:mm:ss`), o nula. */
  startTime?: string | null
  /** Hora de fin del último día (`HH:mm:ss`), o nula. */
  endTime?: string | null
  /** Lo que el evento usa; nulo o ausente, todo (eventos de antes). */
  modules?: EventoModulo[] | null
  language?: Idioma | null
  /** Sin valor el evento nace privado: nada sale a la cartelera sin que alguien lo decida. */
  visibility?: EventoVisibility | null
  externalUrl?: string | null
  invitedCount?: number | null
  city: string
  country: string
  /** La zona horaria de esa primera ciudad, id IANA. El servicio la ignora hasta . */
  timeZone: string
  estimatedBudget?: Money | null
  description?: string | null
  /** Sin valor el evento nace sin montaje del salón. Nunca `""`: el servicio lo rechaza. */
  seatingLayout?: MontajeEvento | null
  /**
   * El evento al que pertenece el nuevo cuando es uno de sus sorteos. De la misma cuenta y que no
   * sea a su vez un sorteo: si no, 400 `EVENT_PARENT_INVALID`.
   */
  parentEventId?: string | null
}

/**
 * Exactamente lo que acepta PATCH /v1/events/{id}. Reemplaza la representación editable
 * completa, así que omitir un campo lo borra (ADR-0009). Por eso acá ningún campo es opcional,
 * aunque el servicio acepte varios ausentes: quien edite una sola cosa manda igual el resto tal
 * como vino, nulo solo para quitarlo, y el compilador encuentra a cualquier emisor que se olvide
 * uno. El tipo, la ciudad y el país no se editan por esta vía — las ciudades tienen sus propios
 * endpoints.
 */
export interface UpdateEventoRequest {
  name: string
  startDate: string
  endDate: string
  /** Hora de inicio del primer día (`HH:mm:ss`), o nula. */
  startTime?: string | null
  /** Hora de fin del último día (`HH:mm:ss`), o nula. */
  endTime?: string | null
  /** Lo que el evento usa; nulo o ausente, todo (eventos de antes). */
  modules?: EventoModulo[] | null
  /**
   * Obligatorio. El PATCH reemplaza la representación editable completa, así que mandarlo nulo
   * (o no mandarlo) borraría el idioma guardado, y events-service lo rechaza con
   * `EVENT_LANGUAGE_REQUIRED`. Un evento sin idioma no tiene plantilla con la que convocar.
   */
  language: Idioma
  /**
   * Obligatorio acá aunque el servicio lo acepte ausente. Es el único campo del PATCH que omitir
   * no borra (lo deja como estaba), pero una pantalla que lo omite no puede despublicar nada:
   * quien edita manda siempre el valor, y el compilador encuentra a cualquier emisor nuevo.
   */
  visibility: EventoVisibility
  externalUrl: string | null
  invitedCount: number | null
  estimatedBudget: Money | null
  description: string | null
  seatingLayout: MontajeEvento | null
}

// ---------- Cartelera pública (convocatorias-service) ----------

/**
 * Una ciudad del recorrido tal como la ve un desconocido: sin id.
 */
export interface PublicCiudad {
  name: string
  country: string
  date?: string | null
  displayOrder?: number | null
}

/**
 * Un evento de la cartelera pública, `GET /v1/public/events` en convocatorias-service. Es una
 * vista recortada, no el evento: no trae estado, presupuesto, OPT, `invitedCount` ni imágenes.
 * La lista ya viene filtrada a los eventos públicos y activos.
 */
export interface PublicEvento {
  id: string
  name: string
  type: EventoType
  language: Idioma
  startDate: string
  endDate: string
  externalUrl?: string | null
  cities: PublicCiudad[]
  /** La ventana de inscripción de convocatorias. Una pista para la pantalla, no la guarda. */
  registrationOpen: boolean
}

/**
 * El detalle público, `GET /v1/public/events/{id}`. También sirve eventos cerrados, para que un
 * enlace compartido siga resolviendo; uno privado, cancelado o desconocido es un 404
 * `PUBLIC_EVENT_NOT_FOUND`, sin decir cuál.
 */
export interface PublicEventoDetail extends PublicEvento {
  description?: string | null
  /** Solo el nombre de la OPT. Nulo con el CRM caído, y entonces la página omite el bloque. */
  organizer?: string | null
  /** (frontend) Ver `EventoDetail.registrationType`: el mock lo conserva, el servicio no lo tiene. */
  registrationType?: 'abierto' | 'whitelist' | null
}

// ---------- Portal de registro (convocatorias-service, anónimo) ----------
// Las páginas a las que llevan los correos: `/publico/registro#t=`, `/publico/baja#u=` y
// `/publico/entrada/{qrCode}` (spec convocatorias/06).

/** `POST /v1/public/registrations/resolve`: el evento del enlace, y quién es solo si es privado. */
export interface ResolvedInvitationResponse {
  event: PublicEventoDetail
  /** Solo en un evento privado: un token público se reenvía y no puede enseñar al invitado. */
  prefill?: InvitationPrefill | null
}

export interface InvitationPrefill {
  firstName: string
  lastName: string
  email: string
}

/** `POST /v1/public/registrations`. Sin token solo se acepta en un evento público. */
export interface PublicRegisterRequest {
  eventId: string
  token?: string | null
  firstName: string
  lastName: string
  email: string
  phone?: string | null
  company?: string | null
  jobTitle?: string | null
  country?: string | null
  /** Tipo de participante para seleccionar el esquema de formulario dinámico (Fase 2 §1.4). */
  participantType?: string
  /** Respuestas personalizadas opcionales validadas contra `registration_form_schema`. */
  answers?: Record<string, unknown> | null
  /** Identificadores opcionales de sesiones solicitadas (Fase 2 §4.1). */
  sessionIds?: string[] | null
  /** Grupo de inscripción opcional (Fase 2 §4.2). */
  groupId?: string | null
}

/**
 * 201 en una inscripción nueva. En un reenvío, 200 con `alreadyRegistered` y **sin** los códigos:
 * con solo saber un correo no se saca la entrada de otra persona; le llega a su dueña por correo.
 */
export interface PublicRegistrationResponse {
  alreadyRegistered?: boolean
  /** `SORTEO360-<año>-<secuencia>`: legible, sin autoridad. Nulo en un reenvío. */
  reference: string | null
  /** Lo que codifica el QR y la llave de la entrada. Nunca se muestra como texto. Nulo en un reenvío. */
  qrCode: string | null
  event: PublicEventoDetail
}

/** `GET /v1/public/registrations/{qrCode}`: la entrada. */
export interface RegistrationTicketResponse {
  reference: string
  name: string
  company?: string | null
  event: PublicEventoDetail
}

/** `POST /v1/public/unsubscribe`: la dirección dada de baja, enmascarada (`a***@acme.com`). */
export interface UnsubscribeResponse {
  maskedEmail: string
}

// ---------- Registro e invitaciones Fase 2 (convocatorias-service) ----------

/** Estados de aprobación de una inscripción (Fase 2 §2.1). Ortogonal a `RegistrationRsvpStatus`. */
export type RegistrationApprovalStatus = 'pending_approval' | 'approved' | 'rejected'

/** Estados de respuesta RSVP de una inscripción (Fase 2 §2.1). */
export type RegistrationRsvpStatus = 'no_response' | 'rsvp_yes' | 'rsvp_no'

export type FormFieldType =
  | 'text'
  | 'textarea'
  | 'email'
  | 'phone'
  | 'number'
  | 'select'
  | 'multiselect'
  | 'checkbox'
  | 'date'

export type FieldVisibilityOperator = 'eq' | 'neq' | 'in' | 'not_empty'

/** Condición de visibilidad de profundidad 1 (`eq`, `neq`, `in`, `not_empty`). */
export interface FieldVisibilityCondition {
  field: string
  operator: FieldVisibilityOperator
  value?: unknown
}

/** Descriptor de un campo dinámico en `fields_json`. */
export interface RegistrationFormField {
  key: string
  label: string
  type: FormFieldType
  required?: boolean
  maxLength?: number | null
  min?: number | null
  max?: number | null
  options?: string[] | null
  visibleWhen?: FieldVisibilityCondition | null
}

export interface RegistrationFormSchemaResponse {
  id: string
  eventId: string
  participantType: string
  version: number
  isActive: boolean
  fields: RegistrationFormField[]
  createdAt: string
  updatedAt: string
}

export interface SaveRegistrationFormSchemaRequest {
  participantType: string
  fields: RegistrationFormField[]
  isActive?: boolean
}

export interface DecideRegistrationApprovalRequest {
  status: 'approved' | 'rejected'
  note?: string | null
}

export interface RegistrationApprovalDecisionResponse {
  registrationId: string
  approvalStatus: RegistrationApprovalStatus
  approvalDecidedAt: string
  approvalDecidedBy?: string | null
  approvalNote?: string | null
}

export interface SubmitPublicRsvpRequest {
  token: string
  status: 'rsvp_yes' | 'rsvp_no'
}

export interface SubmitPublicRsvpResponse {
  rsvpStatus: RegistrationRsvpStatus
  rsvpRespondedAt: string
}

export interface CiudadRequest {
  name: string
  country: string
  date?: string | null
  displayOrder?: number | null
  /**
   * Id IANA, como `America/Chicago`. Obligatorio: el PATCH lo exige desde y así el
   * compilador encuentra a quien no lo mande.
   */
  timeZone: string
}

// ---------- Proveedores ----------

export interface Contacto {
  name: string
  lastName?: string | null
  email: string
  phone?: string | null
}

export interface ProveedorFoto {
  id: string
  storedFileId: string
  fileName: string
  contentType: string
  sizeBytes: number
  createdAt: string
  missing?: boolean
}

/**
 * La empresa del CRM que un proveedor referencia, tal como events-service la resuelve
 * (ADR-0015). `name`/`country`/`city`/`isActive` viajan en `null` juntos cuando el
 * directorio no estaba disponible al armar la respuesta — nunca una ficha rota, una
 * fila que sigue ahí sin nombre. `isActive` es la relación comercial que el CRM lleva
 * con la empresa; no tiene nada que ver con `isHireable` del proveedor.
 */
export interface CompanyRefResponse {
  id: string
  name: string | null
  country: string | null
  city: string | null
  isActive: boolean | null
}

/** Un contacto de la empresa contratada, resuelto en vivo — solo en la ficha del proveedor. */
export interface CompanyContactResponse {
  id: string
  name: string
  email?: string | null
  phone?: string | null
  jobTitle: string | null
}

export interface ProveedorDocument {
  id: string
  name: string
  size?: string
  type: string
  url?: string | null
  uploadedAt: string
}

export interface ProveedorDetail {
  id: string
  category: CategoriaProveedor
  /**
   * Las otras categorías del proveedor, sin la principal (ADR-0034). Lo encuentran el listado y
   * el pool de cada una. Vacía cuando no tiene.
   */
  secondaryCategories?: CategoriaProveedor[]
  /**
   * `true` salvo que se apague explícitamente ("no volver a contratar"): saca al
   * proveedor del pool de candidatos futuros sin borrar su ficha ni su historial.
   */
  isHireable: boolean
  /**
   * Por qué se dejó de contratar, si se dio motivo. Siempre `null` con `isHireable` en `true`:
   * el servicio lo borra al volver a habilitar el proveedor. Solo lo trae la ficha, no el listado.
   */
  unhireableReason?: string | null
  /**
   * El promedio de sus evaluaciones, de 1 a 5 con un decimal, que calcula y redondea
   * events-service: cada evaluación aporta el promedio de sus cuatro notas, una por evento.
   * `null` sin evaluaciones, nunca cero. Lo traen también el listado y el pool.
   */
  averageScore?: number | null
  /** Cuántas evaluaciones cubre `averageScore`; `0` sin evaluaciones. */
  evaluationCount?: number
  /**
   * La empresa del CRM que se contrata, resuelta por events-service (ADR-0015): id, nombre,
   * país, ciudad y su relación comercial. `name`/`country`/`city`/`isActive` en `null`
   * significa que el directorio no resolvió, no una ficha incompleta. El proveedor apunta a
   * la empresa por `company.id`: el servicio no manda un `companyId` suelto.
   */
  company: CompanyRefResponse
  /**
   * (frontend) Nombre comercial, RNC, sitio web, dirección y mapa: en modo mock los guarda la
   * presentación. En http no llegan nunca: la ficha los lee de la empresa del CRM
   * (`GET /v1/companies/{id}`), que es su dueña (ADR-0015). La descripción no se muestra.
   */
  commercialName?: string | null
  rnc?: string | null
  websiteUrl?: string | null
  description?: string | null
  /** (frontend) El contacto principal de la demo: solo lo trae el mock, el servicio no. */
  contact?: Contacto | null
  /**
   * Los contactos de la empresa en el CRM (ADR-0015), que events-service resuelve en vivo solo
   * en esta lectura. `null` es "el CRM no respondió" y `[]` es "nadie registrado": la ficha los
   * muestra distinto. En mock son los que la presentación fue guardando.
   */
  contacts?: CompanyContactResponse[] | null
  address?: string | null
  locationMapUrl?: string | null
  comments?: string | null
  /**
   * Aforo máximo en montaje de auditorio; solo lo lleva un Venue. La ficha lo muestra en el
   * atributo "Aforo máximo" pero no lo edita: se reenvía intacto al editar (ver
   * `UpdateProveedorRequest`).
   */
  auditoriumCapacity?: number | null
  /** Aforo máximo en montaje de cóctel. Mismas reglas que `auditoriumCapacity`. */
  cocktailCapacity?: number | null
  photos: ProveedorFoto[]
  /**
   * (frontend) Los enlaces de "Documentos (URLs)" del formulario: solo los guarda el mock. Los
   * documentos que lista la ficha son los archivos de la empresa en el CRM (ADR-0033).
   */
  documents?: ProveedorDocument[]

  /** (frontend) Especificaciones técnicas dinámicas según la categoría del proveedor */
  technicalSpecs?: Record<string, unknown>
  /**
   * El catálogo de servicios, en el orden en que se guardó. Solo la ficha lo trae: el listado y el
   * pool no, así que quien lo necesita lee este detalle (`useServiciosDelProveedor`).
   */
  services?: ProveedorServiceItem[]

  createdAt: string
  updatedAt: string
}

/**
 * Los campos del contrato que la ficha llena, comunes al alta y a la edición. El proveedor
 * ya no lleva identidad propia: `companyId` apunta a la empresa del CRM que la tiene, y
 * events-service la valida en vivo contra crm-service antes de escribir.
 */
export interface ProveedorFichaRequest {
  companyId: string
  comments?: string | null
  /**
   * Las otras categorías, sin la principal (ADR-0034): repetirla es 400
   * `SUPPLIER_SECONDARY_CATEGORY_IS_MAIN`, y una que otra ficha de la misma empresa ya cubre es
   * 409 `SUPPLIER_COMPANY_ALREADY_REGISTERED`. Obligatoria en la edición: el PATCH reemplaza, así
   * que omitirla las borra.
   */
  secondaryCategories: CategoriaProveedor[]
  /**
   * El catálogo completo. El PATCH lo reemplaza y omitirlo lo vacía, igual que las secundarias:
   * toda edición lo reenvía (`toUpdateRequest`).
   */
  services: ProveedorServiceRequest[]
}

/**
 * Exactamente lo que acepta PATCH /v1/service-suppliers/{id}. Reemplaza la representación
 * editable completa, así que omitir un campo lo borra: quien cambie una sola cosa manda
 * igual el resto tal como vino.
 */
export interface UpdateProveedorRequest extends ProveedorFichaRequest {
  /**
   * Los aforos se fijan por API (Bruno, una herramienta futura) porque la ficha no los
   * muestra. Van en el payload justamente por eso: como el PATCH reemplaza todo, omitirlos
   * haría que una edición desde la pantalla borre una cifra que la pantalla no conoce.
   */
  auditoriumCapacity?: number | null
  cocktailCapacity?: number | null
  /**
   * Obligatorio: omitirlo es 400. `false` significa "no volver a contratar" — nunca se
   * adivina, así que toda edición manda el valor actual salvo que el toggle lo cambie.
   */
  isHireable: boolean
  /**
   * El motivo de "No usar en el futuro". Solo se guarda con `isHireable` en `false`; con `true`
   * el servicio lo descarta. Como todo el PATCH reemplaza, omitirlo borra el que hubiera.
   */
  unhireableReason?: string | null
}

// ---------- Convocatorias (convocatorias-service) ----------

/** Una fila del catálogo de plantillas. Fase 1: solo lectura, nadie la edita. */
export interface TemplateListItem {
  templateKey: string
  language: string
  /** `campaign` o `transactional`. */
  purpose: string
  /** Si una campaña la puede elegir como `templateKey`. */
  isCampaignSelectable: boolean
  subject: string
}

/** `draft → sending → sent | cancelled`. No hay `pending_approval`: ADR-0017 lo retiró. */
export type CampaignState = 'draft' | 'sending' | 'sent' | 'cancelled'

export interface CampaignResponse {
  id: string
  /** Nulo en un mensaje directo, que no convoca a ningún evento. */
  eventId: string | null
  /** Asunto y texto de un mensaje directo; nulos en una campaña de evento. */
  subject?: string | null
  message?: string | null
  templateKey: string
  language: string
  state: CampaignState
  /** Cuántos destinatarios lleva. Es el número que se manda al lanzar. */
  recipientCount: number
  /** Cuántas personas quedaron fuera al seleccionar. */
  exclusionCount: number
  launchedById?: string | null
  launchedAt?: string | null
  /** Fecha programada opcional para recordatorios/envíos diferidos (Fase 2 §3.2). */
  scheduledAt?: string | null
  /** Lo estampa el worker de la entrega; sigue nulo justo después de lanzar. */
  sentAt?: string | null
  createdAt: string
  updatedAt: string
}

/**
 * Una pasada del aviso de cancelación (spec `06` §4.7). Volver a pedirlo es seguro: solo les
 * escribe a los inscritos que siguen sin aviso, así que `failed` es lo que otra pasada reintenta.
 */
export interface CancellationNoticeResponse {
  eventId: string
  notified: number
  failed: number
}

/**
 * Sin evento es un mensaje directo: plantilla `direct_message`, con asunto (máx. 200) y texto
 * (máx. 10.000). Con evento no lleva ninguno de los dos. Romperlo es 400
 * `CAMPAIGN_DIRECT_MESSAGE_MISMATCH`.
 */
export interface CreateCampaignRequest {
  eventId: string | null
  templateKey: string
  language: string
  subject?: string
  message?: string
  /** Fecha/hora ISO futura opcional para programar el envío (Fase 2 §3.2). */
  scheduledAt?: string | null
}

/** PATCH de un borrador: plantilla e idioma, y el asunto y el texto solo de un mensaje directo. */
export interface UpdateCampaignRequest {
  templateKey?: string
  language?: string
  subject?: string
  message?: string
  scheduledAt?: string | null
}

export interface ListCampaignsParams {
  page?: number
  pageSize?: number
  eventId?: string
  state?: CampaignState
}

/**
 * El filtro con el que se construye la lista desde crm-service. Repetible dentro de
 * cada dimensión (O), y las dos dimensiones se combinan con Y. Ninguna de las dos
 * trae el directorio entero — una convocatoria masiva legítima.
 */
export interface SelectRecipientsRequest {
  classifications?: string[]
  companyCategories?: string[]
  /**
   * Contactos elegidos a mano, de 1 a 1.000. Va sin los dos filtros. Un id que el CRM no
   * devuelve no entra y no cuenta en `matched`.
   */
  contactIds?: string[]
  /**
   * Una lista de contactos del CRM de la OPT de quien lanza; entran sus miembros vivos. Va sola.
   * Sin OPT es 403 `OPT_NOT_ASSIGNED`, y una lista de otra OPT o inexistente es 404
   * `CONTACT_LIST_NOT_FOUND`.
   */
  contactListId?: string
}

export interface RecipientSelectionResponse {
  /** Contactos que devolvió el CRM para ese filtro. */
  matched: number
  /** Destinatarios nuevos que escribió esta selección. */
  added: number
  /** Exclusiones nuevas que escribió esta selección. */
  excluded: number
  /** Contactos que ya estaban en la campaña y no se volvieron a escribir. */
  skipped: number
  /** Por código: `no_email`, `opted_out`, `do_not_invite`, `contact_unavailable`. */
  excludedByReason: Record<string, number>
  campaign: CampaignResponse
}

export interface LaunchCampaignRequest {
  /** Los destinatarios que quien lanza tenía en pantalla. Obligatorio: omitirlo es 400. */
  expectedRecipientCount: number
  /** Fecha/hora ISO futura opcional para programar el envío (Fase 2 §3.2). */
  scheduledAt?: string | null
}

export type UploadRowBucket =
  | 'matched'
  | 'unmatched'
  | 'suppressed'
  | 'already_a_recipient'
  | 'duplicate_in_file'
  | 'malformed'
  | 'collapsed_exact_duplicates'

export interface RecipientUploadRow {
  sourceRowNumber: number
  firstName?: string | null
  lastName?: string | null
  email?: string | null
  phone?: string | null
  company?: string | null
  bucket: UploadRowBucket
  reasonCode?: string | null
  contactId?: string | null
  duplicateRowNumbers?: number[] | null
  collapsedDuplicates?: number | null
}

export interface UploadCounts {
  matched: number
  unmatched: number
  suppressed: number
  alreadyARecipient: number
  duplicateInFile: number
  malformed: number
  collapsedExactDuplicates: number
}

export interface RecipientUploadResponse {
  id: string
  campaignId: string
  originalFileName: string
  detectedEncoding: string
  rowCount: number
  counts: UploadCounts
  confirmableCount: number
  uploadedAt: string
  uploadedById: string
  confirmedAt?: string | null
  confirmedById?: string | null
  /** Solo en la respuesta de `stage`: la lista fila por fila para la pantalla de revisión. */
  rows?: RecipientUploadRow[]
}

/**
 * El resumen de un evento (spec convocatorias `07` §2). Nunca responde 404: un evento sin
 * campañas lanzadas devuelve ceros. No trae aperturas, rebotes ni bajas: no se sirven.
 */
export interface EventTrackingResponse {
  /** Solo las lanzadas (`launchedAt` puesto); nunca un borrador. */
  campaigns: TrackingCampaign[]
  people: { invited: number; pendingSend: number; failed: number; suppressed: number }
  registrations: { total: number; fromInvitation: number; referred: number; walkIn: number }
  /** Invitados sin inscripción. Nunca cuenta entradas libres. */
  notRegistered: number
  needsAttention: number
  registrationWindow: { open: boolean; closedAt?: string | null; closedById?: string | null }
}

/**
 * La ventana de inscripción de un evento, tal como la devuelven `close-registrations` y
 * `reopen-registrations` (spec convocatorias `06` §5.2). Un evento sin fila está abierto.
 */
export interface RegistrationWindowResponse {
  eventId: string
  open: boolean
  closedAt?: string | null
  /** Quién la cerró la última vez. Se conserva al reabrir, como registro. */
  closedById?: string | null
  reopenedAt?: string | null
  reopenedById?: string | null
}

export interface TrackingCampaign {
  id: string
  templateKey: string
  /** `sending`, `sent` o `cancelled`. */
  state: CampaignState
  sentAt?: string | null
  recipientCount: number
  exclusionCount: number
}

// ---------- Participantes de un evento (convocatorias-service, spec 07 §3) ----------

export type ParticipantOrigin = 'invited' | 'referred' | 'walk_in'
export type ParticipantSendStatus = 'handed_off' | 'pending' | 'failed' | 'suppressed' | 'none'

/**
 * Qué pasó con un correo ya entregado al proveedor, leído de notification-service.
 * Sin eventos del proveedor (Mailpit, o notification-service caído) se queda en `sent`.
 */
export type CampaignDeliveryStatus =
  'sent' | 'delivered' | 'bounced' | 'spam_report' | 'unsubscribed'

/** Filtros de `GET /events/{eventId}/participants` (spec 07 §3.3). Tope de página: 100. */
export interface ListParticipantsParams {
  page?: number
  pageSize?: number
  origin?: ParticipantOrigin
  sendStatus?: ParticipantSendStatus
  registered?: boolean
  search?: string
  /** Solo los destinatarios de esa campaña, borrador incluido. */
  campaignId?: string
}

/**
 * Una persona por evento: los destinatarios de todas sus campañas más las inscripciones, unidos
 * por el correo. Tres ejes que no se derivan entre sí: `origin`, `sendStatus` y `registered`.
 * No trae entregado, abierto ni rebotado (spec 07 §5).
 */
export interface ParticipantResponse {
  email: string
  firstName: string
  lastName: string
  company?: string | null
  origin: ParticipantOrigin
  sendStatus: ParticipantSendStatus
  registered: boolean
  registeredAt?: string | null
  reference?: string | null
  /** Solo en una fila `referred`, y solo el nombre de quien reenvió. */
  referredBy?: { name: string } | null
  campaignIds: string[]
  crmSyncPending: boolean
  /** La inscripción trae datos distintos de los del CRM: la reconciliación manual. */
  detailsDiffer: boolean
  /** Solo en la lista de una campaña y en una fila entregada al proveedor; si no, no viaja. */
  deliveryStatus?: CampaignDeliveryStatus
  /** Estado de aprobación de la inscripción (Fase 2 §2.1). */
  approvalStatus?: RegistrationApprovalStatus
  /** Respuesta RSVP de la inscripción (Fase 2 §2.1). */
  rsvpStatus?: RegistrationRsvpStatus
  /** Tipo de participante (Fase 2 §1.1). */
  participantType?: string
}

/**
 * Un evento al que asistió un contacto del CRM (`GET /v1/convocatorias/check-ins?contactId=`):
 * alguna inscripción suya en ese evento tiene check-in. Estar invitado o inscrito no cuenta. El
 * nombre y el lugar del evento no viajan: se leen de events-service por `eventId`.
 */
export interface ContactCheckInResponse {
  contactId: string
  eventId: string
  /** Cuándo entró, ISO: el día del evento en que estuvo. */
  checkedInAt: string
}

/**
 * La respuesta de un check-in, por QrCode o por inscripción (spec convocatorias/09 §3.1): la misma
 * con 201 la primera vez y con 200 después, cuando `checkedInAt` es la hora del primero. No trae
 * correo a propósito.
 */
export interface CheckInResponse {
  registrationId: string
  firstName: string
  lastName: string
  company: string | null
  reference: string
  checkedInAt: string
  checkedInById: string
  alreadyCheckedIn: boolean
}

/** Una fila de la lista de la puerta (spec convocatorias/09 §5.1). Nunca trae el correo. */
export interface DoorListItem {
  registrationId: string
  firstName: string
  lastName: string
  company: string | null
  reference: string
  checkedInAt: string | null
}

/** Los totales del evento, sin filtros: el pie del escáner (*Entradas: 287/412*). */
export interface DoorListTotals {
  registered: number
  checkedIn: number
}

export interface DoorListResponse extends PagedResponse<DoorListItem> {
  totals: DoorListTotals
}

export interface ListDoorRegistrationsParams {
  /** Cada palabra en el nombre, el apellido o la Reference; o el correo exacto. */
  search?: string
  checkedIn?: boolean
  page?: number
  pageSize?: number
}

/**
 * Una campaña lanzada que tuvo a un contacto del CRM en su lista
 * (`GET /v1/convocatorias/campaign-recipients?contactId=`). El nombre del evento no viaja: se lee
 * de events-service por `eventId`.
 */
export interface ContactCampaignResponse {
  contactId: string
  campaignId: string
  /** Nulo en un mensaje directo. */
  eventId: string | null
  /** El asunto de un mensaje directo; nulo en una campaña de evento. */
  subject: string | null
  /** Cuándo se lanzó la campaña, ISO: la fecha del envío. */
  launchedAt: string
  sendStatus: Exclude<ParticipantSendStatus, 'none'>
  /** Si se inscribió en el evento; nulo sin evento, que no tiene en qué inscribirse. */
  registered: boolean | null
  /** Nulo si no se entregó al proveedor: no hay correo del que decir nada. */
  deliveryStatus: CampaignDeliveryStatus | null
}

/** El CSV que arma el servicio, con el nombre de su `Content-Disposition`. */
export interface ParticipantsCsvFile {
  blob: Blob
  fileName: string
}

/** Alguien que la selección dejó fuera de una campaña (spec 07 §6.4). */
export interface CampaignExclusionRow {
  id: string
  contactId: string
  firstName: string
  lastName: string
  email?: string | null
  /** `no_email`, `opted_out`, `do_not_invite` o `contact_unavailable`. */
  reason: string
  excludedAt: string
}

// ---------- Historial de envíos (notification-service, spec notificaciones 05) ----------

/** Los siete estados de entrega del servicio. `dropped` es el que la pantalla llama suprimido. */
export const NOTIFICATION_DELIVERY_STATUSES = [
  'queued',
  'sent',
  'delivered',
  'bounced',
  'dropped',
  'deferred',
  'failed',
] as const

export type NotificationDeliveryStatus = (typeof NOTIFICATION_DELIVERY_STATUSES)[number]

/** Lo que hizo el destinatario con el correo, aparte de si llegó. */
export type NotificationRecipientAction = 'none' | 'unsubscribed' | 'complained'

/** Una entidad de la plataforma de la que trata el envío. Ids, nunca nombres. */
export interface NotificationAbout {
  sourceService: string
  entityType: string
  entityId: string
}

/**
 * Una fila del historial: un destinatario de un envío, con los datos del envío repetidos. Con
 * `deliveryTrackingAvailable` en falso, el estado nunca pasa de `sent`.
 */
export interface NotificationHistoryItem {
  id: string
  batchId: string
  /** El tipo que declaró quien envió, p. ej. `events.quote.submitted`. Abierto: puede llegar uno nuevo. */
  type: string
  subject: string
  language: string
  fromAddress: string
  fromName?: string | null
  email: string
  /** El nombre con que se envió. Puede faltar: un envío sin nombre, o uno anterior al campo. */
  name?: string | null
  deliveryStatus: NotificationDeliveryStatus
  recipientAction: NotificationRecipientAction
  deliveryTrackingAvailable: boolean
  queuedAt: string
  sentAt?: string | null
  attemptCount: number
  lastError?: string | null
  sgMessageId?: string | null
  smtpQueuedAs?: string | null
  about: NotificationAbout[]
}

/** Un envío entero, con el cuerpo sin sustituir y todos sus destinatarios. */
export interface NotificationBatch {
  id: string
  type: string
  subject: string
  body: string
  language: string
  fromAddress: string
  fromName?: string | null
  deliveryTrackingAvailable: boolean
  bodySha256: string
  createdAt: string
  about: NotificationAbout[]
  recipients: NotificationHistoryItem[]
}

/**
 * Filtros de `GET /v1/notifications`. `email` es exacto; `sentFrom` y `sentTo` son instantes ISO
 * sobre la fecha en que la plataforma aceptó el envío; `entityType` y `entityId` van juntos.
 * Página de 25 por defecto, tope 100.
 */
export interface ListNotificationsParams {
  page?: number
  pageSize?: number
  type?: string
  deliveryStatus?: NotificationDeliveryStatus
  recipientAction?: NotificationRecipientAction
  email?: string
  entityType?: string
  entityId?: string
  sourceService?: string
  sentFrom?: string
  sentTo?: string
}

// ---------- Sorteos (events-service, specs raffles/00–03) ----------
// Un sorteo por evento: toda ruta cuelga de `/v1/events/{eventId}/raffle`, y no hay lectura por id
// de sorteo. Los nombres y fechas del evento no viven aquí: los listados los traen unidos al leer y
// el detalle los lee del evento (ADR-0013).

export type RaffleState = 'draft' | 'in_progress' | 'completed'

/** El dato del padrón por el que una ronda segmenta su bombo o un premio grupal elige su grupo. */
export type RaffleGroupField = 'department' | 'location' | 'company'

/** Cómo se muestra en pantalla. No existe `tombola`: el valor heredado se escribe `ball_tombola`. */
export type RaffleVisualStyle =
  'roulette' | 'ball_tombola' | 'sequential_names' | 'elimination' | 'mystery_boxes'

/** Lo que impide arrancar. Solo en `draft`. */
export type RaffleBlockingReason =
  'no_qualified_attendees' | 'attendance_unavailable' | 'attendance_too_many_rows'

/** Lo que conviene saber sin que frene. */
export type RaffleWarning = 'attendance_copy_stale' | 'no_prizes'

/** No se guarda: sale de los sorteos del premio y de sus entregas. */
export type PrizeState = 'undrawn' | 'drawn' | 'redeemed'

export type PrizeDrawStatus = 'drawn' | 'redeemed' | 'voided'

export type PrizeDrawVoidCode = 'absent' | 'declined' | 'ineligible' | 'other'

/** Cómo terminó el correo al ganador; nulo mientras no se intentó. */
export type WinnerNotificationStatus = 'sent' | 'no_recipient' | 'failed'

/** Una versión del acta notarial. Los bytes se leen de `GET /v1/files/{storedFileId}/content`. */
export interface NotarialRecordResponse {
  version: number
  storedFileId: string
  generatedAt: string
  generatedById: string
}

export interface RaffleResetSummary {
  id: string
  resetAt: string
  resetById: string
  resetByName?: string | null
  drawsCleared: number
  keptExclusions: boolean
}

export interface PrizeDrawVoidSummary {
  code: PrizeDrawVoidCode
  note: string | null
  voidedAt: string
  /** Quién anuló, para la bitácora. Opcional hasta que el servicio lo sirva. */
  voidedByName?: string | null
}

/** Una entrega, viva o revertida. Viva es la que no tiene `reversedAt`. */
export interface PrizeHandoverSummary {
  id: string
  receiverName: string
  receiverIdentityDocument: string
  receiverIsWinner: boolean
  signatureStoredFileId: string
  redeemedAt: string
  redeemedById: string
  /** Quién registró la entrega, para la bitácora. Opcional hasta que el servicio lo sirva. */
  redeemedByName?: string | null
  reversedAt: string | null
  reversedById: string | null
  reversalReason: string | null
}

/** Un sorteo de premio. El ganador vivo es el que tiene `void` nulo. Sin correo. */
export interface PrizeDrawSummary {
  id: string
  winnerAttendeeId: string
  winnerName: string
  winnerCompany: string | null
  /**
   * Lo que el tablero de ganadores muestra junto al nombre (plans/tareas-completadas.md §A33). Opcionales hasta
   * que el servicio los sirva; sin ellos el tablero cae al nombre y la empresa.
   */
  winnerTicketNumber?: string | null
  winnerEmployeeCode?: string | null
  winnerDepartment?: string | null
  /** Del padrón, para los campos visibles (§10). Opcionales hasta que el servicio los sirva. */
  winnerLocation?: string | null
  winnerFirstName?: string | null
  winnerLastName?: string | null
  drawnAt: string
  /** Quién sorteó, para la bitácora. Opcional hasta que el servicio lo sirva. */
  drawnByName?: string | null
  eligiblePoolSize: number
  /** Boletos del ganador y del bombo; ponderado solo si `poolTickets > eligiblePoolSize`. */
  winnerTickets?: number
  poolTickets?: number
  /** Las dos reglas con que se sorteó: cambian a mitad del sorteo y aplican desde el próximo. */
  onePrizePerPerson: boolean
  onePrizePerCompany: boolean
  redemptionCode: string
  status: PrizeDrawStatus
  void: PrizeDrawVoidSummary | null
  handovers: PrizeHandoverSummary[]
  winnerNotificationStatus: WinnerNotificationStatus | null
  winnerNotificationId: string | null
  /** Premio grupal: el campo y el grupo ganador; el ganador lo recibe en su nombre. */
  winnerGroupField?: RaffleGroupField | null
  winnerGroup?: string | null
  /** Suplentes sorteados con el ganador, en el orden en que lo reemplazan. */
  alternateNames?: string[]
  /** El ganador era el suplente de un sorteo anulado del premio. */
  fromAlternate?: boolean
  /** Si el ganador se presentó: confirmado, sin confirmar (aparte, con nota) o nulo si nadie lo marcó. */
  presenceStatus?: PrizeDrawPresenceStatus | null
  presenceNote?: string | null
  presenceResolvedAt?: string | null
}

export type PrizeDrawPresenceStatus = 'confirmed' | 'unconfirmed'

/** `POST …/prizes/{prizeId}/presence`. */
export interface SetPrizeDrawPresenceRequest {
  status: PrizeDrawPresenceStatus
  note?: string | null
}

/** Un premio. El valor es texto tal como lo escribió el operador, no un monto. */
export interface PrizeResponse {
  id: string
  roundId: string
  name: string
  description: string | null
  value: string | null
  /** La foto del premio (A34). Premios iguales comparten la misma. Opcional hasta que el servicio la sirva. */
  imageUrl?: string | null
  /**
   * El patrocinador, o `null` si no tiene. Sin CRM llega como texto: `companyId` nulo y el nombre
   * en `companyName`. Opcional hasta que el servicio lo sirva.
   */
  sponsor?: PrizeSponsorResponse | null
  /** Premio grupal: el campo por el que se sortea. Nulo u omitido, premio individual. */
  groupField?: RaffleGroupField | null
  createdAt: string
  state: PrizeState
  /** Vivos y anulados, del más nuevo al más viejo. */
  draws: PrizeDrawSummary[]
}

/** El patrocinador de un premio: el texto que escribió el operador. */
export interface PrizeSponsorResponse {
  companyName: string | null
}

export interface RaffleRoundResponse {
  id: string
  number: number
  name: string
  description: string | null
  /** Rondas por segmento: solo entran al bombo quienes tienen este valor en este campo. */
  segmentField?: RaffleGroupField | null
  segmentValue?: string | null
  prizes: PrizeResponse[]
}

export interface RaffleResponse {
  id: string
  eventId: string
  state: RaffleState
  visualStyle: RaffleVisualStyle
  showPrizeOnScreen: boolean
  animationSeconds: number
  requiresPresenceConfirmation: boolean
  /**
   * Si solo entran a la tómbola quienes hicieron check-in (A35). Ausente = sí, la regla de siempre.
   * Apagado, entra todo el padrón activo.
   */
  requiresCheckIn?: boolean
  onePrizePerPerson: boolean
  onePrizePerCompany: boolean
  /**
   * Sorteos vinculados: el evento al que pertenece este sorteo. Los sorteos del mismo grupo (este
   * evento, o el propio evento sin vínculo) no repiten ganadores. Nulo sin vínculo.
   */
  linkedEventId?: string | null
  /** Opciones de sorteo, apagadas por omisión. */
  segmentedRounds?: boolean
  /** 0 = sin suplentes; hasta 3. */
  alternatesPerPrize?: number
  groupPrizes?: boolean
  /** Segundos que tiene el ganador para presentarse, de 15 a 300 (60 por omisión). */
  presenceSeconds?: number
  /** El diseño de la pantalla tal como se guardó (lo arma `features/sorteo/diseno.ts`). */
  displaySettings?: Record<string, unknown> | null
  /** El tipo de sorteo; nulo en los de antes. */
  kind?: RaffleKind | null
  /** Quiénes participan; nulo, la regla de siempre (`requiresCheckIn`). */
  eligibilityMode?: RaffleEligibilityMode | null
  eligibilityIds?: string[]
  earlyBirdMode?: RaffleEarlyBirdMode | null
  earlyBirdUntil?: string | null
  notaryName: string | null
  notaryIdentityDocument: string | null
  witnessOneName: string | null
  witnessOneIdentityDocument: string | null
  witnessTwoName: string | null
  witnessTwoIdentityDocument: string | null
  startedAt: string | null
  startedById: string | null
  pickupInstructions: string | null
  /** Los firmantes que el certificado de premio propone, en el orden de sus líneas; 0 a 2. */
  certificateSigners: CertificateSigner[]
  completedAt: string | null
  completedById: string | null
  /** De la más nueva a la más vieja; vacía hasta completar. */
  notarialRecords: NotarialRecordResponse[]
  /** Reinicios del sorteo en curso, del más nuevo al más viejo, para la bitácora. */
  resets?: RaffleResetSummary[]
  rounds: RaffleRoundResponse[]
  /** Nulo fuera de `draft`. */
  isReadyToStart: boolean | null
  /** Nulo fuera de `draft`. */
  blockingReasons: RaffleBlockingReason[] | null
  warnings: RaffleWarning[]
  /**
   * Los anulados que un administrador volvió a dejar entrar al bombo. Un anulado (por cualquier
   * motivo, también por no presentarse) queda fuera de los premios siguientes hasta estar aquí;
   * volver a anularlo lo saca de nuevo. Opcional hasta que el servicio lo sirva.
   */
  reinstatedAttendeeIds?: string[]
  /** Qué datos del ganador se muestran en pantalla (§10). Opcional hasta que el servicio lo sirva. */
  displayFields?: RaffleDisplayFields
}

export type DisplayNameMode = 'full_name' | 'first_and_last' | 'first_name'
export type DisplayIdentifierMode =
  'ticket_number' | 'employee_code' | 'employee_code_last4' | 'none'
export type DisplayDetailMode = 'department' | 'location' | 'company' | 'none'

/** `PUT …/raffle/display-fields`: solo en borrador; después queda fija, como la tómbola. */
export interface RaffleDisplayFields {
  name: DisplayNameMode
  identifier: DisplayIdentifierMode
  detail: DisplayDetailMode
}

/** Un firmante del certificado de premio: el nombre y el cargo que se imprimen bajo su línea. */
export interface CertificateSigner {
  name: string
  title: string
}

/**
 * Los firmantes del certificado, enteros (ADR-0009): reemplazan a los guardados y una lista vacía
 * los borra. Se arma solo con `toSetCertificateSignersRequest`.
 */
export interface SetCertificateSignersRequest {
  signers: CertificateSigner[]
}

/**
 * La representación editable completa del sorteo (ADR-0009): lo opcional omitido se borra. Se
 * arma solo con `toUpdateRaffleRequest` (`features/sorteo/raffleRequest.ts`).
 */
export interface UpdateRaffleRequest {
  visualStyle: RaffleVisualStyle
  showPrizeOnScreen: boolean
  animationSeconds: number
  requiresPresenceConfirmation: boolean
  requiresCheckIn: boolean
  onePrizePerPerson: boolean
  onePrizePerCompany: boolean
  /** Nulo u omitido desvincula: el PATCH reemplaza todo (ADR-0009). */
  linkedEventId?: string | null
  /** Las opciones de sorteo. Omitidas, el servicio conserva las guardadas. */
  segmentedRounds?: boolean
  alternatesPerPrize?: number
  groupPrizes?: boolean
  /** 15 a 300; omitido conserva el guardado. */
  presenceSeconds?: number
  /** Objeto JSON de hasta 16 KB; omitido conserva el guardado. */
  displaySettings?: Record<string, unknown>
  /** El tipo de sorteo; nulo en los de antes. */
  kind?: RaffleKind | null
  /** `event` vuelve a la regla de siempre; con sesiones o puertas, `eligibilityIds` dice cuáles. */
  eligibilityMode?: RaffleEligibilityMode
  eligibilityIds?: string[]
  /** Puntualidad: `off` la quita; con `only` o `double`, `earlyBirdUntil` es la hora de corte. */
  earlyBirdMode?: RaffleEarlyBirdMode
  earlyBirdUntil?: string | null
  notaryName: string | null
  notaryIdentityDocument: string | null
  witnessOneName: string | null
  witnessOneIdentityDocument: string | null
  witnessTwoName: string | null
  witnessTwoIdentityDocument: string | null
  pickupInstructions: string | null
}

/** El número no viaja: lo asigna el servicio. La descripción omitida se borra al editar. */
export interface RaffleRoundRequest {
  name: string
  description: string | null
  /** Omitido o nulo, la ronda no tiene segmento (al editar, lo borra). */
  segmentField?: RaffleGroupField | null
  segmentValue?: string | null
}

/** `quantity` es cuántas filas idénticas crear; el servicio las expande y devuelve todas. */
/**
 * Premios de un archivo en una sola petición y una sola transacción: el servicio crea las rondas
 * que falten por número (`Ronda N`) y rechaza todo si algo no pasa (hasta 10.000 premios).
 */
export interface ImportPrizesRequest {
  prizes: {
    roundNumber: number
    name: string
    value: string | null
    quantity: number
    /** Texto libre, opcional: en blanco o nulo es sin patrocinador. */
    sponsorName?: string | null
  }[]
}

export interface ImportPrizesResponse {
  created: number
  roundsCreated: number
}

export interface CreatePrizesRequest {
  roundId: string
  name: string
  description: string | null
  value: string | null
  quantity: number
  /** El patrocinador como texto libre, opcional. */
  sponsorName?: string | null
  /** Premio grupal: el campo por el que se sortea. */
  groupField?: RaffleGroupField | null
}

/** La ronda es obligatoria: cambiarla mueve el premio. */
export interface UpdatePrizeRequest {
  roundId: string
  name: string
  description: string | null
  value: string | null
  /** Reemplaza al guardado (ADR-0009): omitirlo o mandarlo nulo quita el patrocinador. */
  sponsorName?: string | null
  groupField?: RaffleGroupField | null
}

/** Una fila de `GET /v1/raffles`. `drawnCount` cuenta los premios con ganador vivo. */
export interface RaffleListItem {
  raffleId: string
  eventId: string
  eventName: string
  /** `YYYY-MM-DD`. */
  eventStartDate: string
  state: RaffleState
  prizeCount: number
  drawnCount: number
  redeemedCount: number
  startedAt: string | null
  completedAt: string | null
  /** El evento al que está vinculado (sorteos vinculados). */
  linkedEventId?: string | null
  /** El evento al que pertenece; nulo en un sorteo suelto. */
  parentEventId?: string | null
}

export interface RaffleTotals {
  raffles: number
  /** Los sorteos `in_progress`. */
  active: number
  prizes: number
  /** Los sorteos de premio vivos. */
  winners: number
  redeemed: number
  /** Los calificados de los bombos congelados; un borrador no aporta. */
  qualifiedParticipants: number
}

/** Por qué un asistente no califica. */
export type RaffleExclusionReason =
  | 'manually_excluded'
  /** Tiene un premio vivo en un sorteo vinculado (mismo evento): no entra a este bombo. */
  | 'won_in_linked_raffle'

export type AttendeeOverrideDecision = 'included' | 'excluded'

/** De dónde sale la lista de la puerta: en vivo, una copia anterior, o ninguna. */
export type AttendanceStatus = 'ok' | 'stale' | 'unavailable'

/** Un asistente, calificado o con el único motivo por el que no. */
export interface RaffleAttendeeResponse {
  tickets?: number
  /** Nulo si la persona entró solo con su ID. */
  email: string | null
  /** La clave interna de la persona en el evento (el correo, o `id:` + su ID). No se muestra. */
  identityKey: string
  firstName: string
  lastName: string
  company: string | null
  qualified: boolean
  exclusionReason: RaffleExclusionReason | null
  /** Haya ganado o no; nulo sin decisión manual. */
  manualDecision: AttendeeOverrideDecision | null
  /** Lo que la decisión manual venció, o lo que la venció a ella. */
  overruledReason: RaffleExclusionReason | null
  manualNote: string | null
  manualDecidedById: string | null
  manualDecidedAt: string | null
}

/**
 * `GET …/raffle/attendees`: las dos listas en una lectura. Sin ninguna copia de la puerta,
 * `checkedIn`, `qualified` y `attendees` son nulos: no se sabe quién está, que no es nadie.
 * Después de `start` es la lista congelada, con `attendanceFetchedAt` igual a `startedAt`.
 */
export interface RaffleAttendeesResponse {
  checkedIn: number | null
  qualified: number | null
  attendanceFetchedAt: string | null
  attendanceStatus: AttendanceStatus
  attendees: RaffleAttendeeResponse[] | null
}

/** La clave va en el cuerpo, nunca en la ruta. `POST` reemplaza la decisión anterior. */
export interface SetAttendeeOverrideRequest {
  /** La `identityKey` del asistente: con ella se decide también sobre quien no tiene correo. */
  identityKey: string
  decision: AttendeeOverrideDecision
  note: string | null
}

/**
 * `POST …/attendees/overrides/bulk-exclude`: exactamente una fuente. `sourceEventId` excluye a los
 * ganadores vivos del sorteo de ese evento; `identifiers`, a una lista de correos o IDs (hasta 5000).
 */
export interface BulkExcludeAttendeesRequest {
  sourceEventId: string | null
  identifiers: string[] | null
  note: string | null
}

/** Lo que hizo la exclusión en lote. Quien no se encontró se informa; no es un error. */
export interface BulkExcludeAttendeesResponse {
  /** Exclusiones nuevas, o inclusiones que pasaron a exclusión. */
  excluded: number
  /** Ya estaban excluidas; no se tocaron. */
  alreadyExcluded: number
  /** No están en el padrón o en la puerta de este evento. */
  notInRoster: string[]
  /** No parecen correo y ningún participante tiene ese ID. */
  invalid: string[]
  /** Solo con `sourceEventId`: ganadores sin correo ni ID, por su nombre. */
  unidentifiable: string[]
}

/** Un participante del bombo de un premio: nombre y empresa, y nada más, porque va al proyector. */
export interface EligibleParticipantResponse {
  attendeeId: string
  displayName: string
  company: string | null
  /** Para el modo de nombre de los campos visibles (§10). Opcionales hasta que el servicio los sirva. */
  firstName?: string | null
  lastName?: string | null
}

/**
 * `GET …/raffle/prizes/{id}/eligible`: quién puede ganar ese premio ahora, ordenados por id como los
 * numera el sorteo. Solo en curso. El sorteo no confía en esta lectura: recalcula al sortear.
 */
export interface EligibleResponse {
  count: number
  /** Boletos en el bombo; mayor que `count` solo si el sorteo es ponderado. */
  tickets?: number
  participants: EligibleParticipantResponse[]
}

/** La reemisión del acta: las seis autoridades, todas obligatorias, y nada más (spec raffles/03 §4.5). */
export interface ReissueRaffleRequest {
  notaryName: string
  notaryIdentityDocument: string
  witnessOneName: string
  witnessOneIdentityDocument: string
  witnessTwoName: string
  witnessTwoIdentityDocument: string
}

/** La anulación del ganador vivo. `note` es obligatoria con `other`; en blanco cuenta como nula. */
export interface VoidPrizeDrawRequest {
  code: PrizeDrawVoidCode
  note: string | null
}

/**
 * La entrega de un premio: quien retira, su documento, si es el ganador (lo declara el operador) y
 * la firma en PNG, en un solo multipart (spec raffles/03 §3.1).
 */
export interface HandOverPrizeRequest {
  receiverName: string
  receiverIdentityDocument: string
  receiverIsWinner: boolean
  signature: Blob
}

/** La reversión de la entrega viva: el motivo es obligatorio, de hasta 500 caracteres. */
export interface ReversePrizeHandoverRequest {
  reason: string
}

/**
 * `GET /v1/prize-draws/by-code/{code}`: de qué premio es un código y en qué está. Un código anulado
 * se contesta con su anulación, nunca como inexistente (spec raffles/03 §2.4).
 */
export interface PrizeDrawLookupResponse {
  drawId: string
  eventId: string
  raffleId: string
  prizeId: string
  prizeName: string
  winnerName: string
  winnerCompany: string | null
  status: PrizeDrawStatus
  /** Solo si está anulado. */
  void: { code: PrizeDrawVoidCode; voidedAt: string } | null
  /** La entrega viva, solo si se entregó. */
  handover: { receiverName: string; redeemedAt: string } | null
}

/**
 * Las extensiones de `RAFFLE_POOL_EXHAUSTED`: quién quedó fuera y por qué regla, en orden y la
 * primera que aplica, así que suman `participants` (spec raffles/02 §2.1).
 */
export interface PoolExhaustedCounts {
  participants: number
  excludedByVoid: number
  excludedByPerson: number
  excludedByCompany: number
  /** Fuera por tener un premio vivo en un sorteo vinculado. Opcional hasta que el servicio lo sirva. */
  excludedByLinkedRaffle?: number
  /** Fuera por no ser del segmento de la ronda. */
  excludedBySegment?: number
}

/** Solo paginación: ni el listado de sorteos ni el de ganadores filtran. Tope 100. */
export interface PagingParams {
  page?: number
  pageSize?: number
}

/** Participante a cargar en un sorteo (vía Excel, CSV, TXT, formulario manual, API o Webhook). */
export interface RaffleParticipantInput {
  fullName: string
  /** Nombre y apellido por separado (§10), opcionales: `fullName` sigue mandando. */
  firstName?: string | null
  lastName?: string | null
  email?: string | null
  company?: string | null
  department?: string | null
  location?: string | null
  employeeCode?: string | null
  phone?: string | null
  qrCode?: string | null
  checkedIn?: boolean
  /** Peso en el bombo, entero de 1 a 10 000. Sin dato se conserva el que tenía (1 si es nuevo). */
  tickets?: number | null
}

export interface ImportRaffleParticipantsRequest {
  participants: RaffleParticipantInput[]
  replaceExisting?: boolean
  markCheckedIn?: boolean
  source?:
    'excel' | 'csv' | 'txt' | 'manual' | 'api' | 'webhook' | 'door' | 'invitation' | 'youtube'
}

export interface RaffleParticipantItem {
  id: string
  /** Número de boleto al azar y único en el sorteo (`482-917`). Opcional hasta que el servicio lo sirva. */
  ticketNumber?: string | null
  /** Cuántos boletos tiene en el bombo. */
  tickets?: number
  fullName: string
  firstName?: string | null
  lastName?: string | null
  /** Nulo si la persona entró solo con su ID. */
  email: string | null
  /** La clave interna de la persona en el evento (el correo, o `id:` + su ID). No se muestra. */
  identityKey: string
  company: string | null
  department?: string | null
  location?: string | null
  employeeCode?: string | null
  phone?: string | null
  qrCode: string
  checkedIn: boolean
  checkedInAt: string | null
  /** Por qué puerta y quién registró la entrada (nulos si entró sin puerta). */
  checkedInDoorName?: string | null
  checkedInByName?: string | null
  /** El tipo de asistente de la carga, en minúsculas (`vip`, `prensa`…). */
  participantType?: string | null
  source:
    | 'convocatoria'
    | 'excel'
    | 'csv'
    | 'txt'
    | 'manual'
    | 'api'
    | 'webhook'
    | 'door'
    | 'invitation'
    | 'youtube'
  qualified: boolean
  override: AttendeeOverrideDecision | null
  /** Por qué no entra hoy, calculado por el servicio en cada lectura. Solo se usa `won_in_linked_raffle`. */
  exclusionReason?: string | null
}

/** Un cambio en los boletos de una persona: de cuántos a cuántos, quién y cuándo. */
export interface RaffleTicketChange {
  fullName: string
  previousTickets: number
  newTickets: number
  changedByName: string | null
  source: string
  changedAt: string
}

export interface ImportRaffleParticipantsResponse {
  imported: number
  updated: number
  total: number
  participants: RaffleParticipantItem[]
  /** Las filas que no se cargaron: número de fila (desde 1) y motivo (`missing_email_and_id`). */
  rejected?: RaffleParticipantImportRejection[]
}

export interface RaffleParticipantImportRejection {
  row: number
  reason: 'missing_email_and_id' | 'invalid_tickets'
}

// ---------- Cuentas: registro y activación (events-service, plans/reglas.md §9.3) ----------

export type AccountPlanKey = 'free' | 'basic' | 'pro' | 'advanced'
export type AccountBillingPeriod = 'monthly' | 'annual'

export interface SignupRequest {
  companyName: string
  fullName: string
  email: string
  /** Un plan de pago abre una solicitud; la cuenta arranca en Gratis (§9.5). */
  plan: AccountPlanKey
  billingPeriod: AccountBillingPeriod
  acceptTerms: boolean
}

export interface SignupResponse {
  /**
   * Solo el modo demo lo trae: la ruta `/activar/{token}` que el servidor manda por correo. El
   * servicio real nunca la devuelve.
   */
  demoActivationPath?: string | null
}

export interface ActivateAccountRequest {
  token: string
  password: string
}

export interface ActivateAccountResponse {
  email: string
  companyName: string
  /** El plan de pago pedido en el registro, pendiente de la transferencia; `null` si es Gratis. */
  requestedPlan: AccountPlanKey | null
}

// ---------- Usuarios de la cuenta (events-service, panel de Administración) ----------

/** El puesto del usuario: un rol compuesto del realm. */
export type AccountUserRole =
  | 'central_admin'
  | 'account_admin'
  | 'opt_director'
  | 'opt_coordinator'
  | 'proyector'
  | 'event_staff'

export interface AccountUser {
  id: string
  username: string
  email: string | null
  firstName: string
  lastName: string
  enabled: boolean
  role: AccountUserRole | null
  createdAt: string | null
}

/** La regla que convierte montos y puntos en boletos (`/v1/events/{id}/entry-rule`). */
export interface EntryRule {
  amountPerTicket: number | null
  pointsPerTicket: number | null
  maxTicketsPerEntry: number | null
  maxTicketsPerPerson: number | null
}

/** Una factura recibida por la API, para el historial de la consola. */
export interface EntryHistoryItem {
  reference: string
  amount: number | null
  points: number | null
  tickets: number
  capped: boolean
  fullName: string | null
  createdAt: string
  voidedAt: string | null
  voidReason: string | null
}

/** `GET /v1/account/api-keys`: una clave de API de la cuenta, sin secretos (ADR-0038). */
export interface ApiKey {
  id: string
  name: string
  prefix: string
  createdAt: string
  lastUsedAt: string | null
  revokedAt: string | null
}

/** `POST /v1/account/api-keys`. La clave y el secreto solo vienen aquí. */
export interface CreateApiKeyRequest {
  name: string
}

export interface CreatedApiKey {
  apiKey: ApiKey
  key: string
  signingSecret: string
}

/** `GET /v1/users`: los usuarios de la cuenta y los puestos que quien pregunta puede dar. */
export interface AccountUsersResponse {
  users: AccountUser[]
  assignableRoles: AccountUserRole[]
}

/** `POST /v1/users`. Entra con la contraseña temporal y Keycloak le pide cambiarla. */
export interface CreateAccountUserRequest {
  email: string
  firstName: string
  lastName: string | null
  role: AccountUserRole
  temporaryPassword: string
}

// ---------- Clientes de la plataforma (events-service, `platform-admin`) ----------

/** `GET /v1/admin/accounts`: una cuenta cliente. `eventsCount` es nulo fuera de la lista. */
export interface PlatformAccount {
  id: string
  name: string
  plan: AccountPlanKey
  status: 'Active' | 'Suspended' | 'PendingActivation'
  ownerEmail: string | null
  createdAt: string
  eventsCount: number | null
}

/** `POST /v1/admin/accounts`. */
export interface CreatePlatformAccountRequest {
  companyName: string
  plan: AccountPlanKey
  adminFullName: string
  adminEmail: string
}

/** La contraseña temporal llega solo en esta respuesta: no se puede volver a pedir. */
export interface CreatedPlatformAccount {
  account: PlatformAccount
  adminEmail: string
  temporaryPassword: string
}

// ---------- Puertas del evento (events-service) ----------

/** Proveedores del evento (events-service `/vendors`): trabajan en él, nunca entran a un sorteo. */
export type VendorStatus = 'invited' | 'submitted' | 'approved' | 'rejected'
export type VendorStaffStatus = 'pending' | 'approved' | 'rejected' | 'revoked'
export type VendorAccessResult =
  'allowed' | 'denied_window' | 'denied_door' | 'denied_status' | 'override' | 'not_found'
export type VendorDirection = 'in' | 'out'

export interface VendorInput {
  name: string
  taxId: string | null
  serviceType: string | null
  contactName: string | null
  contactPhone: string | null
  contactEmail: string | null
  notes: string | null
  maxStaff: number
  registrationDeadline: string | null
  windowIds: string[]
}

export interface EventVendor extends VendorInput {
  id: string
  status: VendorStatus
  portalLinkExpiresAt: string | null
  staff: number
  approved: number
  inside: number
}

export interface VendorStaffMember {
  id: string
  fullName: string
  idNumber: string | null
  position: string | null
  phone: string | null
  plate: string | null
  status: VendorStaffStatus
  credentialCode: string
  note: string | null
  /** Franjas propias de la persona; `null` usa las del proveedor. */
  windowIds: string[] | null
  /**
   * La foto: `/v1/files/{id}/content` (pide sesión; se muestra con `FotoPremio`) o, en el portal,
   * `/v1/vendor-portal/{token}/files/{id}`, que se abre sin sesión.
   */
  photoUrl: string | null
}

/** Un documento del proveedor (seguro, permiso) con su vencimiento. */
export interface VendorDocument {
  id: string
  name: string
  /** `yyyy-MM-dd`, o `null` si no vence. */
  expiresOn: string | null
  fileName: string
  contentType: string
  /** Igual que `photoUrl`: con sesión fuera del portal, por el enlace dentro. */
  url: string
  createdAt: string
}

export interface VendorStaffInput {
  fullName: string
  idNumber: string
  position: string | null
  phone: string | null
  plate: string | null
}

export interface VendorWindow {
  id: string
  name: string
  startsAt: string
  endsAt: string
  /** Vacío: todas las puertas. */
  doorIds: string[]
}

export interface VendorAccessRequest {
  code: string
  doorId: string | null
  direction: VendorDirection | null
  force?: boolean
  note?: string | null
}

export interface VendorAccessResponse {
  result: VendorAccessResult
  direction: VendorDirection | null
  staff: VendorStaffMember | null
  vendorName: string | null
  windowName: string | null
  message: string
  entryId: string | null
  windows: VendorWindow[]
}

export interface VendorAccessEntry {
  id: string
  staffId: string
  staffName: string
  vendorId: string
  vendorName: string
  doorName: string | null
  direction: VendorDirection
  at: string
  byName: string | null
  result: Exclude<VendorAccessResult, 'not_found'>
  note: string | null
}

export interface VendorInsideRow {
  vendorId: string
  vendorName: string
  people: string[]
  /** Quienes siguen adentro sin una franja suya en curso. */
  outsideWindow: string[]
}

export interface VendorPortal {
  eventName: string
  vendorName: string
  status: VendorStatus
  maxStaff: number
  registrationDeadline: string | null
  editable: boolean
  staff: VendorStaffMember[]
  /** Las franjas del proveedor y las propias de alguien de su personal. */
  windows: VendorWindow[]
  /** Las franjas del proveedor (las de quien no tiene propias). */
  vendorWindowIds: string[]
  documents: VendorDocument[]
}

/** Las conexiones del evento con el sistema del cliente (events-service `/connectors`). */
export type ConnectorKind = 'lookup' | 'roster_url'
export type ConnectorAuth = 'none' | 'api_key' | 'api_key_query' | 'bearer' | 'basic'

/** Dónde está cada dato: ruta JSON con puntos (`data.nombre`) o, en un CSV, el nombre de la columna. */
export interface ConnectorMapping {
  listPath: string | null
  name: string
  email: string | null
  id: string | null
  department: string | null
  location: string | null
  company: string | null
  checkedIn?: string | null
  qrCode?: string | null
  phone?: string | null
  httpMethod?: 'GET' | 'POST' | null
  requestBody?: string | null
  customHeaders?: Record<string, string> | null
  nextPagePath?: string | null
}

export interface EventConnector {
  id: string
  kind: ConnectorKind
  urlTemplate: string
  authType: ConnectorAuth
  authHeaderName: string | null
  /** El secreto nunca vuelve: solo se sabe si hay uno. */
  hasSecret: boolean
  mapping: ConnectorMapping
  intervalMinutes: number | null
  lastSyncAt: string | null
  lastStatus: string | null
}

export interface ConnectorInput {
  urlTemplate: string
  authType: ConnectorAuth
  authHeaderName: string | null
  /** Nulo conserva el guardado; vacío lo borra. */
  secret: string | null
  mapping: ConnectorMapping
  intervalMinutes: number | null
}

export interface ConnectorTestResult {
  httpStatus: number | null
  rawPreview: string
  people: { fullName: string; email?: string | null; employeeCode?: string | null }[]
  error: string | null
}

export interface ConnectorSyncResult {
  imported: number
  updated: number
  total: number
}

export interface EventDoor {
  id: string
  name: string
  active: boolean
  sessionId: string | null
  audience: DoorAudience
  capacity?: number | null
  opensAt?: string | null
  closesAt?: string | null
  allowedTypes?: string[] | null
}

export interface DoorConfigInput {
  capacity?: number | null
  opensAt?: string | null
  closesAt?: string | null
  allowedTypes?: string[] | null
}

export interface DoorPerson {
  id: string
  name: string
  employeeCode: string | null
  detail: string | null
  checkedIn: boolean
  checkedInAt: string | null
  doorName: string | null
  checkedInByName: string | null
  insideEvent?: boolean
  participantType?: string | null
}

export type DoorCheckInMethod = 'qr' | 'barcode' | 'typed_id' | 'name' | 'manual'

export interface DoorCheckInRequest {
  /** Como en `DoorWalkInRequest`. */
  authorizeOverLimit?: boolean
  code?: string | null
  participantId?: string | null
  doorId?: string | null
  method: DoorCheckInMethod
}

/** Verde (`entered` / `exited`), ámbar (`already` / `not_inside`), rojo (`not_found`) o elegir (`ambiguous`). */
export interface DoorCheckInResponse {
  status:
    'entered' | 'exited' | 'already' | 'not_inside' | 'not_found' | 'ambiguous' | 'not_registered'
  person: DoorPerson | null
  checkInId: string | null
  candidates: DoorPerson[]
  /** Con `not_registered`: por qué no puede entrar a la sesión de la puerta. */
  detail?: string | null
  insideEvent?: boolean
  checkedOutAt?: string | null
}

export type BatchCheckInAction = 'in' | 'out'

export interface BatchCheckInItem {
  idempotencyKey: string
  attendeeId?: string | null
  code?: string | null
  doorId?: string | null
  action: BatchCheckInAction
  actionAt: string
  method: DoorCheckInMethod
}

export interface BatchCheckInRequest {
  items: BatchCheckInItem[]
}

export type BatchCheckInItemStatus =
  | 'entered'
  | 'exited'
  | 'already'
  | 'duplicate'
  | 'not_found'
  | 'ambiguous'
  | 'not_registered'
  | 'denied'
  | 'invalid'

export interface BatchCheckInResultItem {
  idempotencyKey: string
  status: BatchCheckInItemStatus
  checkInId: string | null
  effectiveAt: string | null
  errorCode: string | null
  detail: string | null
  supersededLaterScan?: boolean
}

export interface BatchCheckInResponse {
  results: BatchCheckInResultItem[]
}

export type DoorAssignmentRole = 'write' | 'read'

export interface DoorAssignment {
  id: string
  eventId: string
  userId: string
  doorId: string | null
  role: DoorAssignmentRole
  expiresAt: string
  revokedAt: string | null
  createdAt: string
}

export interface CreateDoorAssignmentRequest {
  userId: string
  doorId?: string | null
  role: DoorAssignmentRole
  expiresAt?: string | null
}

// ---------- Sesiones del evento (conferencias, salas, zonas) ----------

export interface EventSession {
  id: string
  name: string
  startsAt: string
  endsAt: string
  location: string | null
  capacity: number | null
  requiresRegistration: boolean
  allowsOverlap: boolean
  publicRegistration: boolean
  cancelled: boolean
  registered: number
  checkedIn: number
  seatsLeft: number | null
}

export interface SessionRequest {
  name: string
  startsAt: string
  endsAt: string
  location?: string | null
  capacity?: number | null
  requiresRegistration: boolean
  allowsOverlap: boolean
  publicRegistration: boolean
}

export interface SessionRegistrationRequest {
  idOrEmail: string
  fullName?: string | null
  sessionIds: string[]
}

/** Quiénes participan en un sorteo de un evento con sesiones o puertas. */
export type RaffleEarlyBirdMode = 'off' | 'only' | 'double'
export type RaffleEligibilityMode =
  'event' | 'sessions_registered' | 'sessions_checked_in' | 'doors'

export interface DoorPeopleResponse {
  items: DoorPerson[]
  total: number
}

export interface DoorArrivalsByHour {
  hourIso: string
  inCount: number
  outCount: number
}

export interface DoorArrivalsByDoor {
  label: string
  count: number
  doorId?: string | null
  doorName?: string
  capacity?: number | null
  inCount?: number
  currentlyInside?: number
}

export interface DoorArrivalsByHost {
  hostLabel: string
  registered: number
  checkedIn: number
}

export interface DoorArrivalsByMethod {
  method: DoorCheckInMethod | string
  count: number
}

export interface DoorSummary {
  registered: number
  checkedIn: number
  checkedInUnique?: number
  currentlyInside?: number
  checkedOutTotal?: number
  byHour?: DoorArrivalsByHour[]
  byDoor: DoorArrivalsByDoor[]
  byDoorDetail?: DoorArrivalsByDoor[]
  byHost?: DoorArrivalsByHost[]
  byOperator: { label: string; count: number }[]
  byMethod?: DoorArrivalsByMethod[]
}

export type DoorArrivalsResponse = DoorSummary

/** `GET /v1/account/assets`: una tipografía o un marco de la biblioteca de la cuenta. */
export interface AccountAsset {
  id: string
  kind: 'font' | 'frame'
  name: string
  contentType: string
  /** `/v1/files/{id}/content`: pide sesión (se baja como blob). */
  url: string
  createdAt: string
}

/**
 * `GET /v1/account/screen-template`: el diseño de pantallas de la empresa, con el que arranca cada
 * sorteo nuevo. `template` es nulo si nunca guardó uno; `customScreen` es la pantalla a la medida
 * que le asignó la plataforma (la empresa no la cambia).
 */
export interface ScreenTemplateResponse {
  template: Record<string, unknown> | null
  updatedAt: string | null
  customScreen: string | null
}

/** `GET /v1/branding`: la marca global de la cuenta y la propia de cada sorteo (events-service). */
export interface BrandingResponse {
  global: {
    appName: string
    appSubtitle: string
    organizationName: string
    logoUrl: string
    logoDarkUrl: string
    primaryColor: string
    accentColor: string
  }
  byEvent: Record<string, { companyName: string | null; logoUrl: string | null }>
}

/** `PUT /v1/branding`: los campos que se mandan reemplazan a los guardados. */
export type UpdateBrandingRequest = Partial<BrandingResponse['global']>

/** `PUT /v1/events/{id}/raffle/branding`. */
export interface UpdateEventBrandingRequest {
  companyName?: string
  logoUrl?: string
}

/** Una solicitud de demo del landing (events-service `/demo-requests`). */
export type DemoRequestStatus = 'new' | 'contacted' | 'closed'

/** El sorteo rápido de la web pública (`/v1/quick-raffle`): sin sesión, 30 personas, 20 premios, uno por IP al día. */
export const QUICK_RAFFLE_MAX_PARTICIPANTS = 30
export const QUICK_RAFFLE_MAX_PRIZES = 20

export interface QuickRaffleInput {
  participants: string[]
  prizes: string[]
  /** Trampa para bots: una persona no la ve. */
  website: string
}

export interface QuickRaffleResult {
  winners: { prize: string; winner: string }[]
  nextAvailableAt: string
}

/** Los repartos públicos (`/v1/quick-split`): se sortean en el servidor y viven 24 horas. */
export type QuickSplitMode = 'secret_friend' | 'teams' | 'turns' | 'topics'
export const QUICK_SPLIT_MAX_LINES = 200

export interface QuickSplitInput {
  mode: QuickSplitMode
  participants: string[]
  topics: string[]
  teams: number | null
  /** Trampa para bots: una persona no la ve. */
  website: string
}

export interface QuickSplitView {
  mode: QuickSplitMode
  /** Nulo en amigo secreto: ahí cada grupo trae en `items` el identificador de su enlace. */
  shareId: string | null
  groups: { name: string | null; items: string[] }[]
  expiresAt: string
}

export interface QuickRaffleStatus {
  available: boolean
  nextAvailableAt: string | null
}

export interface DemoRequestInput {
  fullName: string
  company: string
  email: string
  phone: string | null
  eventType: string | null
  /** `yyyy-MM-dd`. */
  eventDate: string | null
  attendees: number | null
  message: string | null
  /** Trampa para bots: siempre vacía desde el formulario. */
  website: string
}

export interface DemoRequest extends Omit<DemoRequestInput, 'website'> {
  id: string
  status: DemoRequestStatus
  createdAt: string
}

/** Registrar en la puerta a quien no está en la lista (`POST …/door/walk-in`). */
export interface DoorWalkInRequest {
  fullName: string
  idNumber: string
  email?: string | null
  doorId?: string | null
  /** Dejar pasar sobre el tope de participantes; exige administrar el evento. */
  authorizeOverLimit?: boolean
}

/** Clave de plan del catálogo de Sorteo360. */
export type PlanKey = 'free' | 'basic' | 'pro' | 'advanced'

/** Estado de una solicitud de cambio de plan por transferencia. */
export type PlanRequestStatus = 'pending' | 'approved' | 'rejected' | 'cancelled'

export interface AccountUsage {
  activeRaffles: number
  monthlyRafflesCreated: number
  users: number
}

export interface AccountLimits {
  maxParticipantsPerRaffle: number | null
  maxActiveRaffles: number | null
  maxMonthlyRaffles: number | null
  maxRoundsPerRaffle: number | null
  maxPrizesPerRaffle: number | null
  maxUsers: number | null
}

export interface AccountFeatures {
  projector: boolean
  api: boolean
  branding: boolean
}

/** `GET /v1/account`: plan vigente, uso actual, topes, fecha de reinicio y funciones habilitadas. */
export interface AccountSummary {
  id: string
  name: string
  plan: PlanKey
  planName: string
  status: string
  planStartedAt: string | null
  planExpiresAt: string | null
  usage: AccountUsage
  limits: AccountLimits
  resetsAt: string
  features: AccountFeatures
}

export interface BankTransferInfo {
  bankName: string
  accountHolder: string
  accountNumber: string
  accountType: string
  taxId: string | null
  instructions: string | null
}

export interface PlanRequest {
  id: string
  accountId: string
  accountName: string
  requestedPlan: PlanKey
  requestedPlanName: string
  monthlyPriceDop: number
  status: PlanRequestStatus
  transferReference: string | null
  requestedAt: string
  requestedById: string
  requesterEmail: string | null
  decidedAt: string | null
  decidedById: string | null
  rejectionReason: string | null
  paidPeriodStart: string | null
  paidPeriodEnd: string | null
}

/** `GET /v1/account/plan-requests`. */
export interface AccountPlanRequestsResponse {
  accountId: string
  accountName: string
  currentPlan: PlanKey
  planExpiresAt: string | null
  bankTransfer: BankTransferInfo
  requests: PlanRequest[]
}

export interface CreatePlanRequestInput {
  plan: PlanKey
  transferReference?: string | null
}

export interface ApprovePlanRequestInput {
  paidPeriodStart?: string | null
  paidPeriodEnd?: string | null
}

export interface RejectPlanRequestInput {
  reason: string
}

// ---------------------------------------------------------------------------
// Ruleta de premios instantáneos en stand (S14)
// ---------------------------------------------------------------------------

export type PrizeWheelParticipationMode =
  'guest_list' | 'checked_in' | 'public_registration' | 'public_queue'

export type PrizeWheelCategory = 'strong' | 'promo' | 'retry' | 'none'

export interface PrizeWheelSegment {
  id: string
  wheelId: string
  sortOrder: number
  label: string
  category: PrizeWheelCategory
  initialStock: number
  remainingStock: number
  color: string | null
  /** Franja en la que la casilla puede salir (ISO). Sin valor, siempre disponible. */
  availableFrom?: string | null
  availableTo?: string | null
}

export interface PrizeWheelBatchProgress {
  batchNumber: number
  quotaStrong: number
  quotaPromo: number
  quotaRetry: number
  quotaNone: number
  usedStrong: number
  usedPromo: number
  usedRetry: number
  usedNone: number
  remainingStrong: number
  remainingPromo: number
  remainingRetry: number
  remainingNone: number
  totalQuota: number
  totalUsed: number
  totalRemaining: number
}

export interface PrizeWheel {
  id: string
  eventId: string
  accountId: string
  name: string
  isOpen: boolean
  participationMode: PrizeWheelParticipationMode
  maxAttemptsPerPerson: number
  quotaStrong: number
  quotaPromo: number
  quotaRetry: number
  quotaNone: number
  currentBatchNumber: number
  createdAt: string
  updatedAt: string
  segments: PrizeWheelSegment[]
  batchProgress: PrizeWheelBatchProgress
  totalSpins: number
  totalDelivered: number
  totalRegisteredPlayers: number
  /** Bases de participación del registro público; vacío usa el texto estándar. */
  termsText?: string | null
}

export interface PrizeWheelSegmentInput {
  id?: string | null
  label: string
  category: PrizeWheelCategory
  initialStock: number
  remainingStock?: number | null
  color?: string | null
  availableFrom?: string | null
  availableTo?: string | null
}

export interface SavePrizeWheelRequest {
  name: string
  participationMode: PrizeWheelParticipationMode
  maxAttemptsPerPerson: number
  quotaStrong: number
  quotaPromo: number
  quotaRetry: number
  quotaNone: number
  segments: PrizeWheelSegmentInput[]
  termsText?: string | null
}

export interface PrizeWheelIdentifiedPerson {
  personKey: string
  fullName: string
  identifier: string
  attemptsUsed: number
  maxAttempts: number
  attemptsRemaining: number
  participantId: string | null
  playerId: string | null
}

export interface PrizeWheelSpin {
  id: string
  wheelId: string
  batchNumber: number
  segmentId: string | null
  segmentLabel: string
  category: PrizeWheelCategory
  batchSlotCategory: PrizeWheelCategory
  personKey: string | null
  personName: string | null
  personIdentifier: string | null
  participantId: string | null
  playerId: string | null
  claimCode: string | null
  delivered: boolean
  deliveredAt: string | null
  deliveredById: string | null
  deliveredByName: string | null
  spunById: string | null
  spunAt: string
  requestId: string
}

export interface PrizeWheelPublicInfo {
  wheelId: string
  wheelName: string
  eventName: string
  isOpen: boolean
  allowsPublicRegistration: boolean
  termsText?: string | null
}

export interface RegisterPrizeWheelPlayerRequest {
  fullName: string
  phone: string
  email?: string | null
  consentAccepted: boolean
}

export interface RegisterPrizeWheelPlayerResponse {
  playerId: string
  fullName: string
  turnCode: string
  wheelName: string
}

// Portal de facturas (S4).
export interface InvoicePromo {
  startsAt: string
  endsAt: string
  termsText: string
  dailyFlagThreshold: number | null
  highAmountFlag: number | null
}

export interface InvoicePromoInfo {
  eventName: string
  amountPerTicket: number | null
  startsAt: string
  endsAt: string
  termsText: string
  isOpen: boolean
}

export interface SubmitInvoiceRequest {
  file: File
  ncf: string
  amount: number
  fullName: string
  cedula: string
  phone: string
  email: string
  consentAccepted: boolean
}

export type InvoiceStatus = 'pending' | 'approved' | 'rejected'
export type InvoiceQueueFilter = InvoiceStatus | 'suspicious'
export type InvoiceFlag = 'high_amount' | 'many_today' | 'repeated_ncf' | 'holder_mismatch'

export interface InvoiceStatusView {
  trackingCode: string
  ncf: string
  amount: number
  status: InvoiceStatus
  rejectReason: string | null
  tickets: number
  ticketNumber: string | null
  createdAt: string
}

export interface InvoiceQueueItem {
  id: string
  ncf: string
  amount: number
  fullName: string
  cedula: string
  phone: string
  email: string
  status: InvoiceStatus
  rejectReason: string | null
  tickets: number
  createdAt: string
  flags: InvoiceFlag[]
}

export interface InvoiceQueue {
  pending: number
  approved: number
  rejected: number
  suspicious: number
  items: InvoiceQueueItem[]
}

export interface ImportYouTubeCommentsRequest {
  videoUrl: string
  keyword?: string | null
  deduplicateByAuthor?: boolean
  replaceExisting?: boolean
  apiKey?: string | null
}

export interface ImportYouTubeCommentsResponse {
  videoId: string
  totalCommentsRead: number
  qualifiedParticipants: number
  importedCount: number
  updatedCount: number
}

// --- Modalidades empresariales expandidas (2027) ----------------------------
export interface TenureKpiEntry {
  fullName: string
  email?: string | null
  employeeCode?: string | null
  department?: string | null
  yearsOfService: number
  kpiMultiplier?: number
  completedCompliance?: boolean
}

export interface PerkDefinition {
  id: string
  name: string
  quota: number
  branch?: string | null
}

export interface BasketAllocation {
  basketId: string
  tickets: number
}

export interface BasketWinner {
  basketId: string
  basketName: string
  winnerKey: string
  winnerName: string
  ticketsInBasket: number
  totalBasketTickets: number
}

export interface SellerRankItem {
  sellerCode: string
  sellerName: string
  zone: string
  unitsSold: number
  ticketsEarned: number
}

// ---------- Fase 3.2: Turnos de personal (StaffShifts) ----------

export interface StaffShiftTaskResponse {
  id: string
  eventId: string
  shiftId: string
  title: string
  details: string | null
  sortOrder: number
  isCompleted: boolean
  completedAt: string | null
  completedByName: string | null
  createdAt: string
  updatedAt: string
}

export interface StaffShiftResponse {
  id: string
  eventId: string
  doorId: string | null
  roleTitle: string
  locationLabel: string
  assigneeUserId: string | null
  assigneeName: string
  assigneeContact: string | null
  startsAt: string
  endsAt: string
  status: string
  notes: string | null
  createdById: string
  createdAt: string
  updatedAt: string
  tasks: StaffShiftTaskResponse[]
}

export interface ListStaffShiftsParams {
  doorId?: string
  status?: string
  activeAt?: string
  mine?: boolean
}

export interface CreateStaffShiftTaskRequest {
  title: string
  details?: string | null
  sortOrder?: number | null
}

export interface CreateStaffShiftRequest {
  doorId?: string | null
  roleTitle: string
  locationLabel: string
  assigneeUserId?: string | null
  assigneeName: string
  assigneeContact?: string | null
  startsAt: string
  endsAt: string
  notes?: string | null
  tasks?: CreateStaffShiftTaskRequest[] | null
}

export interface UpdateStaffShiftRequest {
  updateDoorId?: boolean
  doorId?: string | null
  roleTitle?: string | null
  locationLabel?: string | null
  updateAssigneeUserId?: boolean
  assigneeUserId?: string | null
  assigneeName?: string | null
  updateAssigneeContact?: boolean
  assigneeContact?: string | null
  startsAt?: string | null
  endsAt?: string | null
  status?: string | null
  updateNotes?: boolean
  notes?: string | null
}

export interface UpdateStaffShiftTaskRequest {
  isCompleted?: boolean | null
  title?: string | null
  updateDetails?: boolean
  details?: string | null
  sortOrder?: number | null
}

// ---------- Fase 3.3: Enlaces de equipo con vencimiento (TeamShareLinks) ----------

export interface TeamShareLinkResponse {
  id: string
  eventId: string
  doorId: string | null
  shiftId: string | null
  label: string
  scope: string
  status: string
  expiresAt: string
  revokedAt: string | null
  lastUsedAt: string | null
  useCount: number
  createdAt: string
}

export interface CreateTeamShareLinkResponse {
  link: TeamShareLinkResponse
  token: string
  sharePath: string
}

export interface CreateTeamShareLinkRequest {
  doorId?: string | null
  shiftId?: string | null
  label: string
  scope: string
  expiresAt?: string | null
}

export interface ResolveTeamShareLinkRequest {
  token: string
}

export interface ResolveTeamShareLinkResponse {
  linkId: string
  eventId: string
  doorId: string | null
  shiftId: string | null
  scope: string
  label: string
  expiresAt: string
}

// ---------- Fase 2: Cuotas por sesión y registro grupal (convocatorias-service) ----------

export type SessionAccessMode = 'public' | 'registered_only' | 'checked_in_only'

export interface SessionQuotaInput {
  sessionId: string
  name: string
  room?: string | null
  capacity: number | null
  accessMode: SessionAccessMode
}

export interface SaveSessionQuotasRequest {
  sessions: SessionQuotaInput[]
}

export interface SessionAvailabilityResponse {
  sessionId: string
  name: string
  room?: string | null
  capacity: number | null
  accessMode: SessionAccessMode
  reservedCount: number
  remainingCapacity: number | null
  isFull: boolean
}

export interface ReservePublicSessionRequest {
  registrationId?: string | null
  email?: string | null
  name?: string | null
}

export interface SessionReservationResponse {
  id: string
  accountId: string
  eventId: string
  sessionId: string
  registrationId: string | null
  attendeeEmail: string | null
  attendeeName: string | null
  reservedAt: string
}

export interface GroupMemberInput {
  firstName: string
  lastName: string
  email: string
  phone?: string | null
  company?: string | null
  jobTitle?: string | null
  country?: string | null
  participantType?: string | null
}

export interface RegisterGroupRequest {
  leader: GroupMemberInput
  members: GroupMemberInput[]
}

export interface GroupRegistrationMemberResult {
  registrationId: string
  isLeader: boolean
  firstName: string
  lastName: string
  email: string
  reference: string
  qrCode: string
}

export interface GroupRegistrationResponse {
  groupId: string
  eventId: string
  totalRegistered: number
  members: GroupRegistrationMemberResult[]
}
