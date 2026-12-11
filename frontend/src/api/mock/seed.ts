import type {
  FeatureSwitchResponse,
  CampaignResponse,
  CompanyCategoryResponse,
  OriginSourceResponse,
  CompanyKind,
  CompanyResponse,
  ContactClassificationResponse,
  ContactCheckInResponse,
  ContactResponse,
  EventoDetail,
  NotificationBatch,
  NotificationHistoryItem,
  ProveedorDetail,
  AttendeeOverrideDecision,
  RaffleResponse,
} from '../types'

/**
 * El catálogo de categorías de empresa tal como lo siembra la migración
 * `AddManageableCompanyCategories` de crm-service: mismos ids, códigos y nombres, así que
 * un filtro por código se comporta igual en los dos modos. Lo demás lo agrega un
 * `central_admin` por la API.
 */
const CATEGORIA_TOUR_OPERATOR: CompanyCategoryResponse = {
  id: '0b7e0001-0000-4000-8000-000000000001',
  code: 'TourOperator',
  name: 'Tour Operadores',
  isPerson: false,
}
const CATEGORIA_AIRLINE: CompanyCategoryResponse = {
  id: '0b7e0001-0000-4000-8000-000000000002',
  code: 'Airline',
  name: 'Aerolínea',
  isPerson: false,
}
const CATEGORIA_AGENCY: CompanyCategoryResponse = {
  id: '0b7e0001-0000-4000-8000-000000000003',
  code: 'Agency',
  name: 'Agencias de Viajes',
  isPerson: false,
}
const CATEGORIA_MICE: CompanyCategoryResponse = {
  id: '0b7e0001-0000-4000-8000-000000000004',
  code: 'Mice',
  name: 'Congresos y Eventos (MICE)',
  isPerson: false,
}

// Las que siembra `SeedMoreCompanyCategories` en crm-service: mismos ids, códigos y
// nombres. El formulario de empresa reconoce el código `Influencer` para cambiar sus etiquetas.
// `isPerson` como `AddPersonCategoriesAndTaxId`: solo Influencer y Freelance son personas.
const cat = (
  sufijo: string,
  code: string,
  name: string,
  isPerson = false,
): CompanyCategoryResponse => ({
  id: `0b7e0001-0000-4000-8000-0000000000${sufijo}`,
  code,
  name,
  isPerson,
})
const CATEGORIA_INFLUENCER = cat('0c', 'Influencer', 'Influencer', true)
const CATEGORIA_ARTESANO = cat('10', 'Artesano', 'Artesano')
const CATEGORIA_FREELANCE = cat('0d', 'Freelance', 'Independiente / Freelance', true)
const CATEGORIA_EVENT_SERVICES = cat('0e', 'EventServices', 'Servicios para eventos')
const CATEGORIA_FAIR_ORGANIZER = cat('11', 'FairOrganizers', 'Organizadores de Ferias')

/** Como `CompanyKindRule` de crm-service: alguna categoría de persona la hace persona. */
export const kindDe = (categories: CompanyCategoryResponse[]): CompanyKind =>
  categories.some((category) => category.isPerson) ? 'Individual' : 'Organization'

/**
 * Las fuentes de origen que siembra `AddOriginSources` en crm-service: mismos ids, códigos y
 * nombres. Ordenadas por nombre, como las lista el servicio.
 */
const fuente = (n: number, code: string, name: string): OriginSourceResponse => ({
  id: `0b7e0002-0000-4000-8000-00000000000${n}`,
  code,
  name,
})
const FUENTE_FITUR = fuente(1, 'Expo', 'Exposición')

/**
 * El catálogo de clasificaciones de contacto. En crm-service nace vacío (no hay migración
 * que lo siembre): estos son los códigos que esperan el filtro de Contactos y las rutas
 * /crm/aliados y /crm/agencias (`CLASIFICACION` en `features/crm/contactos.ts`), y un
 * `central_admin` los crea con los mismos códigos en cada ambiente. Los ids son del mock.
 */
const CLASIFICACION_ALLY: ContactClassificationResponse = {
  id: '0c1a0001-0000-4000-8000-000000000001',
  code: 'Ally',
  name: 'Aliado Estratégico',
}
const CLASIFICACION_TRAVEL_AGENCY: ContactClassificationResponse = {
  id: '0c1a0001-0000-4000-8000-000000000002',
  code: 'TravelAgency',
  name: 'Agencia de Viajes',
}
const CLASIFICACION_TOUR_OPERATOR: ContactClassificationResponse = {
  id: '0c1a0001-0000-4000-8000-000000000003',
  code: 'TourOperator',
  name: 'Tour Operador',
}
const CLASIFICACION_AIRLINE: ContactClassificationResponse = {
  id: '0c1a0001-0000-4000-8000-000000000004',
  code: 'Airline',
  name: 'Aerolínea',
}
const CLASIFICACION_PRESS: ContactClassificationResponse = {
  id: '0c1a0001-0000-4000-8000-000000000005',
  code: 'Press',
  name: 'Prensa & Medios',
}

/** Ordenado por nombre, como lo lista el servicio. */
export const seedContactClassifications: ContactClassificationResponse[] = [
  CLASIFICACION_AIRLINE,
  CLASIFICACION_TRAVEL_AGENCY,
  CLASIFICACION_ALLY,
  CLASIFICACION_PRESS,
  CLASIFICACION_TOUR_OPERATOR,
]

/** La clasificación de cada contacto sembrado, la misma que mostraba el store local. */
const CLASIFICACION_POR_CONTACTO: Record<string, ContactClassificationResponse> = {
  'crm-marriott-1': CLASIFICACION_ALLY,
  'crm-marriott-2': CLASIFICACION_ALLY,
  'crm-marriott-3': CLASIFICACION_ALLY,
  'crm-marriott-4': CLASIFICACION_ALLY,
  'crm-001': CLASIFICACION_TOUR_OPERATOR,
  'crm-tui-2': CLASIFICACION_TOUR_OPERATOR,
  'crm-tui-3': CLASIFICACION_TOUR_OPERATOR,
  'crm-tui-4': CLASIFICACION_TOUR_OPERATOR,
  'crm-tuispain-1': CLASIFICACION_TOUR_OPERATOR,
  'crm-tuispain-2': CLASIFICACION_TOUR_OPERATOR,
  'crm-tuispain-3': CLASIFICACION_TOUR_OPERATOR,
  'crm-002': CLASIFICACION_TRAVEL_AGENCY,
  'crm-exp-2': CLASIFICACION_TRAVEL_AGENCY,
  'crm-exp-3': CLASIFICACION_TRAVEL_AGENCY,
  'crm-exp-4': CLASIFICACION_TRAVEL_AGENCY,
  'crm-003': CLASIFICACION_AIRLINE,
  'crm-ib-2': CLASIFICACION_AIRLINE,
  'crm-ib-3': CLASIFICACION_AIRLINE,
  'crm-ib-4': CLASIFICACION_AIRLINE,
  'crm-004': CLASIFICACION_ALLY,
  'crm-melia-2': CLASIFICACION_ALLY,
  'crm-melia-3': CLASIFICACION_ALLY,
  'crm-melia-4': CLASIFICACION_ALLY,
  'crm-avoris-1': CLASIFICACION_TOUR_OPERATOR,
  'crm-avoris-2': CLASIFICACION_TOUR_OPERATOR,
  'crm-avoris-3': CLASIFICACION_TOUR_OPERATOR,
  'crm-avoris-4': CLASIFICACION_TOUR_OPERATOR,
}

/**
 * Las empresas del CRM, solo con lo que crm-service guarda. Los ids son los mismos
 * que usa el modelo local de la ficha (`features/crm/store.ts`), que es quien tiene
 * la clasificación, el nivel de alianza y las jerarquías: la pantalla junta las dos
 * mitades por id, así que un id distinto acá dejaría la ficha sin sus atributos.
 */
/**
 * Oficiales responsables de demostración, tomados del personal sembrado arriba. Uno es de otra
 * OPT a propósito: el oficial puede ser de cualquier oficina.
 */
const OFICIAL_ROBERTO = {
  responsibleOfficerId: 'c0000001-0000-4000-8000-000000000102',
  responsibleOfficerName: 'Roberto Guzmán',
}
const OFICIAL_JEAN_PAUL = {
  responsibleOfficerId: 'c0000002-0000-4000-8000-000000000202',
  responsibleOfficerName: 'Jean Paul Jiménez',
}
const OFICIAL_POR_REGISTRO: Record<string, typeof OFICIAL_ROBERTO> = {
  'emp-marriott': OFICIAL_ROBERTO,
  'emp-1': OFICIAL_JEAN_PAUL,
  'crm-marriott-1': OFICIAL_ROBERTO,
  'crm-001': OFICIAL_JEAN_PAUL,
}

// Sin `kind`: lo calcula `seedCompanies` de las categorías, como el servicio.
const rawSeedCompanies: Omit<CompanyResponse, 'kind'>[] = [
  {
    id: 'emp-marriott',
    name: 'Marriott International',
    country: 'Estados Unidos',
    city: 'Miami',
    streetAddress1: '7300 Corporate Center Dr',
    streetAddress2: 'Miami, FL 33126',
    phone: '+1 (305) 555-0900',
    email: 'corporate@marriott.com',
    optOfficeId: 'c0000001-0000-4000-8000-000000000001',
    commercialName: null,
    legalName: 'Marriott International, Inc.',
    description: null,
    // Con sitio web, para que el alta de otra empresa con `marriott.com` enseñe en el demo
    // el 409 `company.duplicate_domain`.
    domain: 'marriott.com',
    domainRaw: 'https://www.marriott.com',
    categories: [CATEGORIA_MICE],
    // Las tres valoraciones que el store local guardaba; el resto de las empresas no tiene.
    relationshipStage: 'KeyAlly',
    strategicPriority: 'Strategic',
    geographicScope: 'Multinational',
    // Lo que el store local le guardaba, ya en sus conjuntos: Eventos es el mercado MICE.
    markets: ['Leisure', 'Mice', 'Weddings'],
    tourismSegments: ['SunAndBeach', 'Luxury', 'Wellness'],
    destinations: ['PuntaCana', 'SantoDomingo', 'PuertoPlata', 'Samana', 'Pedernales'],
    status: 'Active',
    isActive: true,
    isDeleted: false,
    createdAt: '2025-01-15T14:00:00Z',
    updatedAt: '2026-08-01T14:00:00Z',
  },
  {
    id: 'emp-1',
    name: 'TUI Group Europe',
    country: 'España',
    city: 'Madrid',
    streetAddress1: 'Paseo de la Castellana 95',
    streetAddress2: null,
    phone: '+34 912 345 678',
    email: 'contacto@tuigroup.com',
    optOfficeId: 'c0000003-0000-4000-8000-000000000003',
    commercialName: null,
    legalName: 'TUI AG Corporation S.A.',
    description: null,
    domain: null,
    domainRaw: null,
    categories: [CATEGORIA_AGENCY, CATEGORIA_TOUR_OPERATOR],
    // El store local guardaba países como mercados y mercados como segmentos; estos son los reales.
    markets: ['Leisure', 'Golf', 'Mice', 'Cruises'],
    tourismSegments: ['SunAndBeach', 'Luxury'],
    destinations: ['PuntaCana', 'LaRomana'],
    status: 'Active',
    isActive: true,
    isDeleted: false,
    createdAt: '2025-02-10T14:00:00Z',
    updatedAt: '2026-07-28T14:00:00Z',
  },
  {
    id: 'emp-1-sub',
    name: 'TUI Spain & Caribbean Operations',
    country: 'España',
    city: 'Madrid',
    streetAddress1: 'Calle Gran Vía 28',
    streetAddress2: null,
    phone: '+34 912 999 888',
    email: null,
    optOfficeId: 'c0000003-0000-4000-8000-000000000003',
    commercialName: null,
    legalName: 'TUI España Operaciones Turísticas S.L.',
    description: null,
    domain: null,
    domainRaw: null,
    categories: [CATEGORIA_TOUR_OPERATOR],
    status: 'Active',
    isActive: true,
    isDeleted: false,
    createdAt: '2025-03-05T14:00:00Z',
    updatedAt: '2026-08-02T14:00:00Z',
  },
  {
    id: 'emp-2',
    name: 'Expedia Group Media Solutions',
    country: 'Estados Unidos',
    city: 'Miami',
    streetAddress1: null,
    streetAddress2: null,
    phone: '+1 (305) 555-0192',
    email: null,
    optOfficeId: 'c0000001-0000-4000-8000-000000000001',
    commercialName: null,
    legalName: 'Expedia Inc.',
    description: null,
    domain: null,
    domainRaw: null,
    categories: [CATEGORIA_AGENCY],
    markets: ['Leisure'],
    tourismSegments: ['SunAndBeach', 'Adventure'],
    destinations: ['PuntaCana', 'SantoDomingo', 'PuertoPlata'],
    status: 'Active',
    isActive: true,
    isDeleted: false,
    createdAt: '2025-04-01T14:00:00Z',
    updatedAt: '2026-08-01T14:00:00Z',
  },
  {
    id: 'emp-3',
    name: 'Iberia Líneas Aéreas',
    country: 'España',
    city: 'Madrid',
    streetAddress1: null,
    streetAddress2: null,
    phone: '+34 91 587 8000',
    email: null,
    optOfficeId: 'c0000003-0000-4000-8000-000000000003',
    commercialName: null,
    legalName: 'Iberia L.A.E. S.A. Operadora',
    description: null,
    domain: null,
    domainRaw: null,
    categories: [CATEGORIA_AIRLINE],
    status: 'Active',
    isActive: true,
    isDeleted: false,
    createdAt: '2025-05-20T14:00:00Z',
    updatedAt: '2026-08-01T14:00:00Z',
  },
  {
    id: 'emp-4',
    name: 'Meliá Hotels International',
    country: 'España',
    city: 'Palma de Mallorca',
    streetAddress1: null,
    streetAddress2: null,
    phone: '+34 971 22 44 00',
    email: null,
    optOfficeId: 'c0000003-0000-4000-8000-000000000003',
    commercialName: null,
    legalName: 'Meliá Hotels S.A.',
    description: null,
    domain: null,
    domainRaw: null,
    categories: [],
    markets: ['Leisure', 'Mice'],
    tourismSegments: ['Luxury'],
    destinations: ['PuntaCana', 'Samana'],
    status: 'Active',
    isActive: true,
    isDeleted: false,
    createdAt: '2025-06-11T14:00:00Z',
    updatedAt: '2026-08-03T14:00:00Z',
  },
  {
    id: 'emp-5',
    name: 'Avoris Travel Group',
    country: 'España',
    city: 'Barcelona',
    streetAddress1: null,
    streetAddress2: null,
    phone: '+34 934 11 22 33',
    email: null,
    optOfficeId: 'c0000003-0000-4000-8000-000000000003',
    commercialName: null,
    description: null,
    domain: null,
    domainRaw: null,
    categories: [CATEGORIA_TOUR_OPERATOR],
    status: 'Active',
    isActive: true,
    isDeleted: false,
    createdAt: '2025-07-02T14:00:00Z',
    updatedAt: '2026-07-27T14:00:00Z',
  },
  // Las empresas detrás de cada proveedor de `seedProveedores` — un proveedor apunta a
  // una empresa del CRM por `companyId`, así que cada ficha de proveedor necesita la
  // suya. `c0000005-…` es la OPT genérica que ya usa `createCompany` para altas nuevas.
  {
    id: 'emp-supplier-0001',
    name: 'Hotel Marriott Marquis Times Square',
    country: 'Estados Unidos',
    city: 'Nueva York',
    streetAddress1: '1535 Broadway, New York, NY 10036',
    streetAddress2: null,
    phone: '+12125550101',
    email: 'ljimenez@marriott.com',
    optOfficeId: 'c0000005-0000-4000-8000-000000000005',
    commercialName: null,
    description: null,
    domain: null,
    domainRaw: null,
    categories: [],
    status: 'Active',
    isActive: true,
    isDeleted: false,
    createdAt: '2025-09-10T15:00:00Z',
    updatedAt: '2025-09-10T15:00:00Z',
  },
  {
    id: 'emp-supplier-0002',
    name: 'The Plaza Hotel',
    country: 'Estados Unidos',
    city: 'Nueva York',
    streetAddress1: '768 5th Ave, New York, NY 10019',
    streetAddress2: null,
    phone: '+12125550188',
    email: 'events@theplaza.com',
    optOfficeId: 'c0000005-0000-4000-8000-000000000005',
    commercialName: null,
    description: null,
    domain: null,
    domainRaw: null,
    categories: [],
    status: 'Active',
    isActive: true,
    isDeleted: false,
    createdAt: '2025-10-05T12:00:00Z',
    updatedAt: '2025-10-05T12:00:00Z',
  },
  {
    id: 'emp-supplier-0003',
    name: 'Intercontinental Miami',
    country: 'Estados Unidos',
    city: 'Miami',
    streetAddress1: '100 Chopin Plaza, Miami, FL',
    streetAddress2: null,
    phone: '+13055550122',
    email: 'sdelgado@icmiami.com',
    optOfficeId: 'c0000005-0000-4000-8000-000000000005',
    commercialName: null,
    description: null,
    domain: null,
    domainRaw: null,
    categories: [],
    status: 'Active',
    isActive: true,
    isDeleted: false,
    createdAt: '2025-08-20T12:00:00Z',
    updatedAt: '2025-08-20T12:00:00Z',
  },
  {
    id: 'emp-supplier-0004',
    name: 'AV Partners NYC',
    country: 'Estados Unidos',
    city: 'Nueva York',
    streetAddress1: null,
    streetAddress2: null,
    phone: '+12125550140',
    email: 'jcarter@avpartners.com',
    optOfficeId: 'c0000005-0000-4000-8000-000000000005',
    commercialName: null,
    description: null,
    domain: null,
    domainRaw: null,
    categories: [],
    status: 'Active',
    isActive: true,
    isDeleted: false,
    createdAt: '2025-11-11T12:00:00Z',
    updatedAt: '2025-11-11T12:00:00Z',
  },
  {
    id: 'emp-supplier-0005',
    name: 'Stagecraft Productions',
    country: 'Estados Unidos',
    city: 'Nueva York',
    streetAddress1: null,
    streetAddress2: null,
    phone: null,
    email: 'emily@stagecraft.com',
    optOfficeId: 'c0000005-0000-4000-8000-000000000005',
    commercialName: null,
    description: null,
    domain: null,
    domainRaw: null,
    categories: [],
    status: 'Active',
    isActive: true,
    isDeleted: false,
    createdAt: '2025-12-01T12:00:00Z',
    updatedAt: '2025-12-01T12:00:00Z',
  },
  {
    id: 'emp-supplier-0006',
    name: 'Sabores del Caribe Catering',
    country: 'Estados Unidos',
    city: 'Miami',
    streetAddress1: null,
    streetAddress2: null,
    phone: '+18095550177',
    email: 'rpena@saborescaribe.com',
    optOfficeId: 'c0000005-0000-4000-8000-000000000005',
    commercialName: null,
    description: null,
    domain: null,
    domainRaw: null,
    categories: [],
    status: 'Active',
    isActive: true,
    isDeleted: false,
    createdAt: '2026-01-15T12:00:00Z',
    updatedAt: '2026-01-15T12:00:00Z',
  },
  {
    id: 'emp-supplier-0007',
    name: 'LinguaPro Services',
    country: 'Francia',
    city: 'París',
    streetAddress1: null,
    streetAddress2: null,
    phone: '+33155501234',
    email: 'contact@linguapro.fr',
    optOfficeId: 'c0000005-0000-4000-8000-000000000005',
    commercialName: null,
    description: null,
    domain: null,
    domainRaw: null,
    categories: [],
    status: 'Active',
    isActive: true,
    isDeleted: false,
    createdAt: '2025-06-01T12:00:00Z',
    updatedAt: '2025-06-01T12:00:00Z',
  },
  {
    id: 'emp-supplier-0008',
    name: 'Escenografía Quisqueya',
    country: 'Estados Unidos',
    city: 'Miami',
    streetAddress1: null,
    streetAddress2: null,
    phone: '+18295550133',
    email: 'pmartinez@quisqueya.do',
    optOfficeId: 'c0000005-0000-4000-8000-000000000005',
    commercialName: null,
    description: null,
    domain: null,
    domainRaw: null,
    categories: [],
    status: 'Active',
    isActive: true,
    isDeleted: false,
    createdAt: '2025-07-01T12:00:00Z',
    updatedAt: '2025-07-01T12:00:00Z',
  },
  {
    id: 'emp-supplier-0009',
    name: 'Madrid Event Staff SL',
    country: 'España',
    city: 'Madrid',
    streetAddress1: 'Calle Gran Vía 28, Madrid',
    streetAddress2: null,
    phone: '+34915550166',
    email: 'cgarcia@madridstaff.es',
    optOfficeId: 'c0000005-0000-4000-8000-000000000005',
    commercialName: null,
    description: null,
    domain: null,
    domainRaw: null,
    categories: [],
    status: 'Active',
    isActive: true,
    isDeleted: false,
    createdAt: '2025-05-01T12:00:00Z',
    updatedAt: '2025-05-01T12:00:00Z',
  },
  {
    id: 'emp-supplier-0010',
    name: 'Guardian Security Group',
    country: 'Estados Unidos',
    city: null,
    streetAddress1: null,
    streetAddress2: null,
    phone: '+12125550190',
    email: 'ops@guardiansg.com',
    optOfficeId: 'c0000005-0000-4000-8000-000000000005',
    commercialName: null,
    description: null,
    domain: null,
    domainRaw: null,
    categories: [],
    status: 'Active',
    isActive: true,
    isDeleted: false,
    createdAt: '2025-04-01T12:00:00Z',
    updatedAt: '2025-04-01T12:00:00Z',
  },
  {
    id: 'emp-supplier-0011',
    name: 'Expo Ferias Internacionales & Congresos',
    country: 'República Dominicana',
    city: 'Santo Domingo',
    streetAddress1: 'Av. Abraham Lincoln #1012, Piantini',
    streetAddress2: 'Torre Lincoln, Piso 8',
    phone: '+1 (809) 555-4321',
    email: 'contacto@expoferiasrd.com',
    optOfficeId: 'c0000005-0000-4000-8000-000000000005',
    commercialName: 'Expo Ferias RD',
    legalName: 'Expo Ferias & Montajes Internacionales SRL',
    description:
      'Empresa especializada en la organización integral de ferias comerciales, diseño de stands y logística de pabellones feriales.',
    domain: 'expoferiasrd.com',
    domainRaw: 'https://www.expoferiasrd.com',
    categories: [CATEGORIA_FAIR_ORGANIZER, CATEGORIA_EVENT_SERVICES],
    status: 'Active',
    isActive: true,
    isDeleted: false,
    createdAt: '2025-05-15T10:00:00Z',
    updatedAt: '2025-05-15T10:00:00Z',
  },
  {
    id: 'emp-inf-001',
    name: 'Carlos Torres (@carlostravelrd)',
    country: 'República Dominicana',
    city: 'Santo Domingo',
    streetAddress1: 'Av. Winston Churchill #1099',
    streetAddress2: null,
    phone: '+1 (809) 555-8822',
    email: 'contacto@carlostravelrd.com',
    optOfficeId: 'c0000001-0000-4000-8000-000000000001',
    commercialName: 'Carlos Torres Travel Content',
    legalName: 'Carlos Manuel Torres Peña',
    description:
      'Creador de contenido y travel blogger especializado en ecoturismo dominicano y playas vírgenes con +250k seguidores en Instagram y TikTok.',
    domain: 'carlostravelrd.com',
    domainRaw: 'https://carlostravelrd.com',
    categories: [CATEGORIA_INFLUENCER],
    relationshipStage: 'KeyAlly',
    strategicPriority: 'Strategic',
    geographicScope: 'National',
    markets: ['Leisure'],
    tourismSegments: ['Adventure', 'SunAndBeach'],
    destinations: ['Samana', 'Pedernales'],
    status: 'Active',
    isActive: true,
    isDeleted: false,
    createdAt: '2025-05-10T12:00:00Z',
    updatedAt: '2026-06-15T12:00:00Z',
  },
  {
    id: 'emp-inf-002',
    name: 'Elena Morales (@elenaviajera)',
    country: 'España',
    city: 'Madrid',
    streetAddress1: 'Calle Serrano 45',
    streetAddress2: null,
    phone: '+34 611 223 344',
    email: 'colab@elenaviajera.es',
    optOfficeId: 'c0000003-0000-4000-8000-000000000003',
    commercialName: 'Elena Viajera Luxury & Culture',
    legalName: 'Elena Morales Ruiz',
    description:
      'Periodista de viajes y creadora digital europea con enfoque en turismo gastronómico, patrimonio y resorts de lujo en el Caribe.',
    domain: 'elenaviajera.es',
    domainRaw: 'https://elenaviajera.es',
    categories: [CATEGORIA_INFLUENCER],
    relationshipStage: 'Active',
    strategicPriority: 'Key',
    geographicScope: 'International',
    markets: ['Leisure'],
    tourismSegments: ['Luxury'],
    destinations: ['PuntaCana', 'SantoDomingo'],
    status: 'Active',
    isActive: true,
    isDeleted: false,
    createdAt: '2025-06-20T12:00:00Z',
    updatedAt: '2026-07-10T12:00:00Z',
  },
  {
    id: 'emp-art-001',
    name: 'Taller Artesanal Larimar & Ámbar Quisqueya',
    country: 'República Dominicana',
    city: 'Puerto Plata',
    streetAddress1: 'Calle Beller #42, Centro Histórico',
    streetAddress2: null,
    phone: '+1 (809) 586-1234',
    email: 'tallereslarimar@quisqueyacraft.do',
    optOfficeId: 'c0000005-0000-4000-8000-000000000005',
    commercialName: 'Artesanías Dominicanas Larimar Quisqueya SRL',
    legalName: 'Artesanías Dominicanas Larimar Quisqueya SRL',
    description:
      'Empresa y cooperativa artesanal con 18 artesanos orfebres dedicados a joyería fina en Larimar, Ámbar certificado y plata 925.',
    domain: 'larimarquisqueya.do',
    domainRaw: 'https://larimarquisqueya.do',
    categories: [CATEGORIA_ARTESANO],
    relationshipStage: 'KeyAlly',
    strategicPriority: 'Strategic',
    geographicScope: 'National',
    markets: ['Leisure'],
    destinations: ['PuertoPlata', 'SantoDomingo'],
    status: 'Active',
    isActive: true,
    isDeleted: false,
    createdAt: '2025-04-12T10:00:00Z',
    updatedAt: '2026-08-01T10:00:00Z',
  },
  {
    id: 'emp-art-002',
    name: 'Ramón Almonte (Maestro de Barro y Fibras)',
    country: 'República Dominicana',
    city: 'Moca',
    streetAddress1: 'Comunidad El Higuerito',
    streetAddress2: null,
    phone: '+1 (829) 765-4321',
    email: 'ramon.almonte.arte@gmail.com',
    optOfficeId: 'c0000005-0000-4000-8000-000000000005',
    commercialName: 'Muñecas Limé y Alfarería El Higuerito',
    legalName: 'Ramón Antonio Almonte Cruz',
    description:
      'Maestro artesano independiente galardonado por la organización. Elaboración de muñecas sin rostro (Limé), alfarería tradicional en barro cocido y cestería en fibra de guajaca.',
    domain: null,
    domainRaw: null,
    categories: [CATEGORIA_ARTESANO],
    relationshipStage: 'Active',
    strategicPriority: 'Regular',
    geographicScope: 'National',
    destinations: ['Santiago', 'SantoDomingo'],
    status: 'Active',
    isActive: true,
    isDeleted: false,
    createdAt: '2025-05-18T10:00:00Z',
    updatedAt: '2026-08-05T10:00:00Z',
  },
  {
    id: 'emp-free-001',
    name: 'Lic. Marcos Peña (Consultor Ecoturístico)',
    country: 'República Dominicana',
    city: 'Las Terrenas',
    streetAddress1: 'Calle Principal #15',
    streetAddress2: null,
    phone: '+1 (809) 240-6789',
    email: 'marcos.pena@ecotoursrd.com',
    optOfficeId: 'c0000001-0000-4000-8000-000000000001',
    commercialName: 'Marcos Peña Ecotours & Consulting',
    legalName: 'Marcos Peña',
    description:
      'Consultor ambiental y guía profesional independiente para excursiones de observación de ballenas y senderismo sostenible en Samaná.',
    domain: 'marcospenaturismo.do',
    domainRaw: 'https://marcospenaturismo.do',
    categories: [CATEGORIA_FREELANCE],
    relationshipStage: 'Active',
    strategicPriority: 'Regular',
    geographicScope: 'National',
    destinations: ['Samana'],
    status: 'Active',
    isActive: true,
    isDeleted: false,
    createdAt: '2025-06-10T10:00:00Z',
    updatedAt: '2026-08-10T10:00:00Z',
  },
]

export const seedCompanies: CompanyResponse[] = rawSeedCompanies.map((company) => ({
  ...company,
  kind: kindDe(company.categories),
  // Como el servicio: las listas siempre vienen, vacías si la empresa no tiene ninguna.
  markets: company.markets ?? [],
  tourismSegments: company.tourismSegments ?? [],
  destinations: company.destinations ?? [],
  ...OFICIAL_POR_REGISTRO[company.id],
  // La que el modelo local le daba a Marriott antes de que la fuente viviera en crm-service.
  ...(company.id === 'emp-marriott'
    ? {
        originSourceId: FUENTE_FITUR.id,
        originSourceName: FUENTE_FITUR.name,
        // La cuenta estratégica que el modelo local le daba antes de que viviera en crm-service.
        vip: {
          reason:
            'Cadena hotelera con alta concentración de resorts y acuerdos de promoción estratégica en República Dominicana.',
          markedAt: '2025-01-15T12:00:00Z',
          markedById: '00000000-0000-4000-8000-000000000001',
        },
      }
    : {}),
}))

/**
 * Los contactos del CRM, solo con lo que crm-service devuelve: nombre, apellido, correo
 * y teléfono. Los ids son los mismos que usa el modelo local de la ficha
 * (`features/crm/store.ts`), que es quien tiene el cargo, la clasificación, la
 * jerarquía y —sobre todo— la empresa a la que pertenece el contacto: el servicio no
 * tiene afiliación, así que un id distinto acá dejaría al contacto sin empresa.
 *
 * El servicio guarda el nombre y el apellido por separado y devuelve además `name`, los
 * dos juntos; el seed hace lo mismo al armar la respuesta.
 */
const rawSeedContacts: Omit<
  ContactResponse,
  'name' | 'canBeEmailed' | 'suppressionReason' | 'classifications'
>[] = [
  {
    id: 'crm-marriott-1',
    firstName: 'Roberto',
    lastName: 'Alvarado',
    email: 'roberto.alvarado@marriott.com',
    phone: '+1 (305) 555-0901',
    country: 'Estados Unidos',
    city: 'Miami',
    whatsApp: '+1 (305) 555-0901',
    preferredLanguage: 'es',
    decisionLevel: 'Director',
    createdAt: '2025-01-16T14:00:00Z',
    updatedAt: '2026-08-04T14:00:00Z',
  },
  {
    id: 'crm-marriott-2',
    firstName: 'María',
    lastName: 'Torres',
    email: 'maria.torres@marriott.com',
    phone: '+1 (305) 555-0902',
    country: 'Estados Unidos',
    city: 'Miami',
    whatsApp: '+1 (305) 555-0902',
    preferredLanguage: 'es',
    decisionLevel: 'Director',
    createdAt: '2025-01-17T14:00:00Z',
    updatedAt: '2026-08-02T14:00:00Z',
  },
  {
    id: 'crm-marriott-3',
    firstName: 'Alejandro',
    lastName: 'Silva',
    email: 'alejandro.silva@marriott.com',
    phone: '+1 (305) 555-0903',
    country: 'Estados Unidos',
    city: 'Miami',
    decisionLevel: 'Manager',
    createdAt: '2025-01-18T14:00:00Z',
    updatedAt: '2026-07-28T14:00:00Z',
  },
  {
    id: 'crm-marriott-4',
    firstName: 'Laura',
    lastName: 'Benítez',
    email: 'laura.benitez@marriott.com',
    phone: '+1 (305) 555-0904',
    country: 'Estados Unidos',
    city: 'Miami',
    decisionLevel: 'Operational',
    createdAt: '2025-01-19T14:00:00Z',
    updatedAt: '2026-07-20T14:00:00Z',
  },
  {
    id: 'crm-001',
    firstName: 'Jean-Marc',
    lastName: 'Fontaine',
    email: 'jfontaine@tui-group.es',
    phone: '+34 912 345 678',
    country: 'España',
    city: 'Madrid',
    whatsApp: '+34 612 345 678',
    decisionLevel: 'Director',
    createdAt: '2025-02-11T14:00:00Z',
    updatedAt: '2026-07-28T14:00:00Z',
  },
  {
    id: 'crm-tui-2',
    firstName: 'Beatriz',
    lastName: 'Ruiz',
    email: 'beatriz.ruiz@tuigroup.com',
    phone: '+34 912 345 679',
    country: 'España',
    city: 'Madrid',
    decisionLevel: 'Manager',
    createdAt: '2025-02-12T14:00:00Z',
    updatedAt: '2026-08-01T14:00:00Z',
  },
  {
    id: 'crm-tui-3',
    firstName: 'Fernando',
    lastName: 'Blanco',
    email: 'fernando.blanco@tuigroup.com',
    phone: '+34 912 345 680',
    country: 'España',
    city: 'Madrid',
    decisionLevel: 'Director',
    createdAt: '2025-02-13T14:00:00Z',
    updatedAt: '2026-07-30T14:00:00Z',
  },
  {
    id: 'crm-tui-4',
    firstName: 'Carmen',
    lastName: 'Delgado',
    email: 'carmen.delgado@tuigroup.com',
    phone: '+34 912 345 681',
    country: 'España',
    city: 'Madrid',
    decisionLevel: 'Operational',
    createdAt: '2025-02-14T14:00:00Z',
    updatedAt: '2026-07-15T14:00:00Z',
  },
  {
    id: 'crm-tuispain-1',
    firstName: 'Ricardo',
    lastName: 'Alarcón',
    email: 'ricardo.alarcon@tui.es',
    phone: '+34 912 999 881',
    country: 'España',
    city: 'Madrid',
    decisionLevel: 'Director',
    createdAt: '2025-03-06T14:00:00Z',
    updatedAt: '2026-08-02T14:00:00Z',
  },
  {
    id: 'crm-tuispain-2',
    firstName: 'Isabel',
    lastName: 'Vega',
    email: 'isabel.vega@tui.es',
    phone: '+34 912 999 882',
    country: 'España',
    city: 'Madrid',
    decisionLevel: 'Manager',
    createdAt: '2025-03-07T14:00:00Z',
    updatedAt: '2026-07-25T14:00:00Z',
  },
  {
    id: 'crm-tuispain-3',
    firstName: 'Marcos',
    lastName: 'Morales',
    email: 'marcos.morales@tui.es',
    phone: '+34 912 999 883',
    country: 'España',
    city: 'Madrid',
    decisionLevel: 'Operational',
    createdAt: '2025-03-08T14:00:00Z',
    updatedAt: '2026-07-10T14:00:00Z',
  },
  {
    id: 'crm-002',
    firstName: 'Sarah',
    lastName: 'Jenkins',
    email: 'sjenkins@expedia.com',
    phone: '+1 (305) 555-0192',
    country: 'Estados Unidos',
    city: 'Miami',
    whatsApp: '+1 (305) 555-0192',
    decisionLevel: 'Director',
    createdAt: '2025-04-02T14:00:00Z',
    updatedAt: '2026-08-01T14:00:00Z',
  },
  {
    id: 'crm-exp-2',
    firstName: 'David',
    lastName: 'Miller',
    email: 'david.miller@expedia.com',
    phone: '+1 (305) 555-0193',
    country: 'Estados Unidos',
    city: 'Miami',
    decisionLevel: 'Director',
    createdAt: '2025-04-03T14:00:00Z',
    updatedAt: '2026-07-29T14:00:00Z',
  },
  {
    id: 'crm-exp-3',
    firstName: 'Patricia',
    lastName: 'Vance',
    email: 'pvance@expedia.com',
    phone: '+1 (305) 555-0194',
    country: 'Estados Unidos',
    city: 'Miami',
    decisionLevel: 'Manager',
    createdAt: '2025-04-04T14:00:00Z',
    updatedAt: '2026-07-18T14:00:00Z',
  },
  {
    id: 'crm-exp-4',
    firstName: 'Michael',
    lastName: 'Brown',
    email: 'mbrown@expedia.com',
    phone: '+1 (305) 555-0195',
    country: 'Estados Unidos',
    city: 'Miami',
    decisionLevel: 'Operational',
    createdAt: '2025-04-05T14:00:00Z',
    updatedAt: '2026-07-05T14:00:00Z',
  },
  {
    id: 'crm-003',
    firstName: 'Carlos',
    lastName: 'Mendoza',
    email: 'cmendoza@iberia.com',
    phone: '+34 91 587 8000',
    country: 'España',
    city: 'Madrid',
    decisionLevel: 'Manager',
    createdAt: '2025-05-21T14:00:00Z',
    updatedAt: '2026-07-15T14:00:00Z',
  },
  {
    id: 'crm-ib-2',
    firstName: 'Lucía',
    lastName: 'Fernández',
    email: 'lucia.fernandez@iberia.com',
    phone: '+34 91 587 8001',
    country: 'España',
    city: 'Madrid',
    decisionLevel: 'Director',
    createdAt: '2025-05-22T14:00:00Z',
    updatedAt: '2026-08-03T14:00:00Z',
  },
  {
    id: 'crm-ib-3',
    firstName: 'Javier',
    lastName: 'Navarro',
    email: 'jnavarro@iberia.com',
    phone: '+34 91 587 8002',
    country: 'España',
    city: 'Madrid',
    decisionLevel: 'Director',
    createdAt: '2025-05-23T14:00:00Z',
    updatedAt: '2026-08-01T14:00:00Z',
  },
  {
    id: 'crm-ib-4',
    firstName: 'Sofía',
    lastName: 'Ramos',
    email: 'sramos@iberia.com',
    phone: '+34 91 587 8003',
    country: 'España',
    city: 'Madrid',
    decisionLevel: 'Operational',
    createdAt: '2025-05-24T14:00:00Z',
    updatedAt: '2026-07-22T14:00:00Z',
  },
  {
    id: 'crm-004',
    firstName: 'Elena',
    lastName: 'Rostova',
    email: 'elena.rostova@melia.com',
    phone: '+34 971 22 44 00',
    country: 'España',
    city: 'Palma de Mallorca',
    decisionLevel: 'Director',
    createdAt: '2025-06-12T14:00:00Z',
    updatedAt: '2026-08-03T14:00:00Z',
  },
  {
    id: 'crm-melia-2',
    firstName: 'Gonzalo',
    lastName: 'Escudero',
    email: 'gonzalo.escudero@melia.com',
    phone: '+34 971 22 44 01',
    country: 'España',
    city: 'Palma de Mallorca',
    decisionLevel: 'Director',
    createdAt: '2025-06-13T14:00:00Z',
    updatedAt: '2026-07-29T14:00:00Z',
  },
  {
    id: 'crm-melia-3',
    firstName: 'Marta',
    lastName: 'Soler',
    email: 'marta.soler@melia.com',
    phone: '+34 971 22 44 02',
    country: 'España',
    city: 'Palma de Mallorca',
    decisionLevel: 'Director',
    createdAt: '2025-06-14T14:00:00Z',
    updatedAt: '2026-07-20T14:00:00Z',
  },
  {
    id: 'crm-melia-4',
    firstName: 'Jorge',
    lastName: 'Ballesteros',
    email: 'jorge.ballesteros@melia.com',
    phone: '+34 971 22 44 03',
    country: 'España',
    city: 'Palma de Mallorca',
    decisionLevel: 'Manager',
    createdAt: '2025-06-15T14:00:00Z',
    updatedAt: '2026-07-12T14:00:00Z',
  },
  {
    id: 'crm-avoris-1',
    firstName: 'Gabriel',
    lastName: 'Pons',
    email: 'gabriel.pons@avoristravel.com',
    phone: '+34 934 11 22 34',
    country: 'España',
    city: 'Barcelona',
    decisionLevel: 'Director',
    createdAt: '2025-07-03T14:00:00Z',
    updatedAt: '2026-08-01T14:00:00Z',
  },
  {
    id: 'crm-avoris-2',
    firstName: 'Nuria',
    lastName: 'Vidal',
    email: 'nuria.vidal@avoristravel.com',
    phone: '+34 934 11 22 35',
    country: 'España',
    city: 'Barcelona',
    decisionLevel: 'Director',
    createdAt: '2025-07-04T14:00:00Z',
    updatedAt: '2026-07-27T14:00:00Z',
  },
  {
    id: 'crm-avoris-3',
    firstName: 'Marc',
    lastName: 'Font',
    email: 'marc.font@avoristravel.com',
    phone: '+34 934 11 22 36',
    country: 'España',
    city: 'Barcelona',
    decisionLevel: 'Manager',
    createdAt: '2025-07-05T14:00:00Z',
    updatedAt: '2026-07-19T14:00:00Z',
  },
  {
    id: 'crm-avoris-4',
    firstName: 'Cristina',
    lastName: 'Serra',
    email: 'cristina.serra@avoristravel.com',
    phone: '+34 934 11 22 37',
    country: 'España',
    city: 'Barcelona',
    decisionLevel: 'Operational',
    createdAt: '2025-07-06T14:00:00Z',
    updatedAt: '2026-07-14T14:00:00Z',
  },
]

/**
 * Los contactos que el modelo local ya tenía como VIP antes de que la marca viviera en
 * crm-service, con el motivo que la ficha mostraba por defecto.
 */
const CONTACTOS_VIP = new Set([
  'crm-marriott-1',
  'crm-001',
  'crm-tui-3',
  'crm-tuispain-1',
  'crm-002',
  'crm-ib-2',
  'crm-ib-3',
  'crm-melia-2',
  'crm-avoris-1',
])
const MARCA_VIP_DE_SEMILLA = {
  reason:
    'Contacto VIP clave para alianzas turísticas y acuerdos estratégicos de promoción internacional.',
  markedAt: '2025-01-15T12:00:00Z',
  markedById: '00000000-0000-4000-8000-000000000001',
}

/** Un contacto suspendido, para que el filtro de estado y la ficha tengan algo que enseñar. */
const SUSPENSION_DE_SEMILLA: Record<string, string> = {
  'crm-avoris-2':
    'Uso indebido de la acreditación en la última feria; suspendido hasta revisar el caso.',
}

export const seedContacts: ContactResponse[] = rawSeedContacts.map((c) => ({
  ...c,
  vip: CONTACTOS_VIP.has(c.id) ? { ...MARCA_VIP_DE_SEMILLA } : null,
  name: `${c.firstName} ${c.lastName}`,
  // La misma precedencia que el servicio: sin correo pesa más que la suspensión.
  canBeEmailed: Boolean(c.email) && !SUSPENSION_DE_SEMILLA[c.id],
  suppressionReason: !c.email ? 'no_email' : SUSPENSION_DE_SEMILLA[c.id] ? 'suspended' : null,
  status: SUSPENSION_DE_SEMILLA[c.id] ? 'Suspended' : 'Active',
  suspensionReason: SUSPENSION_DE_SEMILLA[c.id] ?? null,
  statusChangedAt: SUSPENSION_DE_SEMILLA[c.id] ? '2026-09-02T15:00:00Z' : null,
  statusChangedById: SUSPENSION_DE_SEMILLA[c.id] ? MARCA_VIP_DE_SEMILLA.markedById : null,
  classifications: CLASIFICACION_POR_CONTACTO[c.id] ? [CLASIFICACION_POR_CONTACTO[c.id]] : [],
  ...OFICIAL_POR_REGISTRO[c.id],
}))

/** Una afiliación como la guarda el servicio; las fechas son `YYYY-MM-DD`. */
export interface MockAffiliation {
  id: string
  companyId: string
  contactId: string
  jobTitle: string | null
  department: string | null
  startDate: string
  endDate: string | null
}

/**
 * Las afiliaciones de los contactos de demostración: la empresa, el cargo y el departamento
 * que antes solo sabía el store local. Cada una empieza el día en que se creó el contacto.
 * Las dos terminadas le dan al historial laboral algo que enseñar.
 */
const cargosVigentes: Record<string, [contactId: string, jobTitle: string, department: string][]> =
  {
    'emp-marriott': [
      ['crm-marriott-1', 'VP Desarrollos & Resorts Caribe', 'Desarrollo Corporativo'],
      ['crm-marriott-2', 'Directora de Ventas Caribe', 'Ventas Regionales'],
      ['crm-marriott-3', 'Gerente de Cuentas Clave', 'Cuentas Corporativas'],
      ['crm-marriott-4', 'Coordinadora de Alianzas MICE', 'MICE & Eventos'],
    ],
    'emp-1': [
      ['crm-001', 'Director de Alianzas Caribe', 'Desarrollo de Negocio'],
      ['crm-tui-2', 'Gerente de Contratación Hotelera', 'Producto & Contratación'],
      ['crm-tui-3', 'VP de Operaciones Chárter', 'Operaciones Aéreas'],
      ['crm-tui-4', 'Coordinadora de Grupos MICE', 'Eventos Corporativos'],
    ],
    'emp-1-sub': [
      ['crm-tuispain-1', 'Director General España', 'Dirección General'],
      ['crm-tuispain-2', 'Gerente Comercial Caribe', 'Comercial'],
      ['crm-tuispain-3', 'Ejecutivo de Cuentas Agencias', 'Comercial'],
    ],
    'emp-2': [
      ['crm-002', 'VP Marketing Internacional', 'Marketing & Alianzas'],
      ['crm-exp-2', 'Director de Ventas Destinos LatAm', 'Ventas'],
      ['crm-exp-3', 'Gerente de Cuentas Estratégicas', 'Ventas'],
      ['crm-exp-4', 'Analista Comercial Senior', 'Comercial'],
    ],
    'emp-3': [
      ['crm-003', 'Gerente de Rutas Américas', 'Planificación de Red'],
      ['crm-ib-2', 'Directora de Ventas España', 'Ventas'],
      ['crm-ib-3', 'VP Alianzas Aéreas', 'Alianzas'],
      ['crm-ib-4', 'Ejecutiva de Cuentas Caribe', 'Ventas'],
    ],
    'emp-4': [
      ['crm-004', 'Director Comercial Global', 'Comercial'],
      ['crm-melia-2', 'VP Operaciones Resort Caribe', 'Operaciones'],
      ['crm-melia-3', 'Directora de Marketing Marca', 'Marketing'],
      ['crm-melia-4', 'Gerente de Expansión Caribe', 'Desarrollo'],
    ],
    'emp-5': [
      ['crm-avoris-1', 'Director General Tour Operación', 'Dirección General'],
      ['crm-avoris-2', 'Directora de Contratación Caribe', 'Producto & Contratación'],
      ['crm-avoris-3', 'Gerente Comercial Agencias', 'Comercial'],
      ['crm-avoris-4', 'Coordinadora de Producto República Dominicana', 'Producto'],
    ],
  }

export const seedAffiliations: MockAffiliation[] = [
  ...Object.entries(cargosVigentes).flatMap(([companyId, filas]) =>
    filas.map(([contactId, jobTitle, department]) => ({
      id: `cc-${contactId}`,
      companyId,
      contactId,
      jobTitle,
      department,
      startDate: rawSeedContacts.find((c) => c.id === contactId)!.createdAt.slice(0, 10),
      endDate: null,
    })),
  ),
  {
    id: 'cc-crm-001-previa',
    companyId: 'emp-5',
    contactId: 'crm-001',
    jobTitle: 'Gerente Comercial Caribe Norte',
    department: 'Comercial',
    startDate: '2019-03-01',
    endDate: '2023-12-31',
  },
  {
    id: 'cc-crm-002-previa',
    companyId: 'emp-3',
    contactId: 'crm-002',
    jobTitle: 'Gerente de Marketing Europa',
    department: 'Marketing',
    startDate: '2019-03-01',
    endDate: '2023-12-31',
  },
]

export const seedProveedores: ProveedorDetail[] = [
  {
    id: 'prov-0001',
    category: 'Venue',
    isHireable: true,
    company: {
      id: 'emp-supplier-0001',
      name: 'Hotel Marriott Marquis Times Square',
      country: 'Estados Unidos',
      city: 'Nueva York',
      isActive: true,
    },
    contact: {
      name: 'Laura',
      lastName: 'Jiménez',
      email: 'ljimenez@marriott.com',
      phone: '+12125550101',
    },
    address: '1535 Broadway, New York, NY 10036',
    locationMapUrl: 'https://maps.google.com/?q=Marriott+Marquis+Times+Square',
    comments: 'Salón para 300 personas. Usado en la fiesta de 2025 con buena experiencia.',
    // Los aforos son de la ficha, como en events-service: el candidato los lee de acá.
    auditoriumCapacity: 400,
    cocktailCapacity: 650,
    photos: [
      {
        id: 'foto-0001',
        storedFileId: 'file-0001',
        fileName: 'marriott-salon.jpg',
        contentType: 'image/jpeg',
        sizeBytes: 1024 * 350,
        createdAt: '2026-04-02T14:30:00Z',
        missing: false,
      },
    ],
    createdAt: '2025-09-10T15:00:00Z',
    updatedAt: '2026-04-02T14:30:00Z',
  },
  {
    id: 'prov-0002',
    category: 'Venue',
    isHireable: true,
    company: {
      id: 'emp-supplier-0002',
      name: 'The Plaza Hotel',
      country: 'Estados Unidos',
      city: 'Nueva York',
      isActive: true,
    },
    contact: {
      name: 'Michael',
      lastName: 'Ross',
      email: 'events@theplaza.com',
      phone: '+12125550188',
    },
    address: '768 5th Ave, New York, NY 10019',
    locationMapUrl: 'https://maps.google.com/?q=The+Plaza+Hotel+NY',
    comments: null,
    photos: [],
    createdAt: '2025-10-05T12:00:00Z',
    updatedAt: '2025-10-05T12:00:00Z',
  },
  {
    id: 'prov-0003',
    category: 'Venue',
    isHireable: true,
    company: {
      id: 'emp-supplier-0003',
      name: 'Intercontinental Miami',
      country: 'Estados Unidos',
      city: 'Miami',
      isActive: true,
    },
    contact: {
      name: 'Sofía',
      lastName: 'Delgado',
      email: 'sdelgado@icmiami.com',
      phone: '+13055550122',
    },
    address: '100 Chopin Plaza, Miami, FL',
    locationMapUrl: null,
    comments: 'Tarifa preferencial.',
    photos: [],
    createdAt: '2025-08-20T12:00:00Z',
    updatedAt: '2025-08-20T12:00:00Z',
  },
  {
    id: 'prov-0004',
    category: 'Audiovisuales',
    isHireable: true,
    company: {
      id: 'emp-supplier-0004',
      name: 'AV Partners NYC',
      country: 'Estados Unidos',
      city: 'Nueva York',
      isActive: true,
    },
    contact: {
      name: 'James',
      lastName: 'Carter',
      email: 'jcarter@avpartners.com',
      phone: '+12125550140',
    },
    address: null,
    locationMapUrl: null,
    comments: 'Pantallas LED, sonido y streaming.',
    photos: [],
    createdAt: '2025-11-11T12:00:00Z',
    updatedAt: '2025-11-11T12:00:00Z',
  },
  {
    id: 'prov-0005',
    category: 'Audiovisuales',
    isHireable: true,
    company: {
      id: 'emp-supplier-0005',
      name: 'Stagecraft Productions',
      country: 'Estados Unidos',
      city: 'Nueva York',
      isActive: true,
    },
    contact: {
      name: 'Emily',
      lastName: 'Nguyen',
      email: 'emily@stagecraft.com',
      phone: null,
    },
    address: null,
    locationMapUrl: null,
    comments: null,
    photos: [],
    createdAt: '2025-12-01T12:00:00Z',
    updatedAt: '2025-12-01T12:00:00Z',
  },
  {
    id: 'prov-0006',
    category: 'Alimentacion',
    isHireable: true,
    company: {
      id: 'emp-supplier-0006',
      name: 'Sabores del Caribe Catering',
      country: 'Estados Unidos',
      city: 'Miami',
      isActive: true,
    },
    contact: {
      name: 'Rosa',
      lastName: 'Peña',
      email: 'rpena@saborescaribe.com',
      phone: '+18095550177',
    },
    address: null,
    locationMapUrl: null,
    comments: 'Menú dominicano para eventos de promoción.',
    photos: [],
    createdAt: '2026-01-15T12:00:00Z',
    updatedAt: '2026-01-15T12:00:00Z',
  },
  {
    id: 'prov-0007',
    category: 'Traductores',
    isHireable: true,
    company: {
      id: 'emp-supplier-0007',
      name: 'LinguaPro Services',
      country: 'Francia',
      city: 'París',
      isActive: true,
    },
    contact: {
      name: 'Anne',
      lastName: 'Dupont',
      email: 'contact@linguapro.fr',
      phone: '+33155501234',
    },
    address: null,
    locationMapUrl: null,
    comments: 'Traducción simultánea ES/FR/EN.',
    photos: [],
    createdAt: '2025-06-01T12:00:00Z',
    updatedAt: '2025-06-01T12:00:00Z',
  },
  {
    id: 'prov-0008',
    category: 'Ambientacion',
    isHireable: true,
    company: {
      id: 'emp-supplier-0008',
      name: 'Escenografía Quisqueya',
      country: 'Estados Unidos',
      city: 'Miami',
      isActive: true,
    },
    contact: {
      name: 'Pedro',
      lastName: 'Martínez',
      email: 'pmartinez@quisqueya.do',
      phone: '+18295550133',
    },
    address: null,
    locationMapUrl: null,
    comments: 'Ambientación con marca país.',
    photos: [],
    createdAt: '2025-07-01T12:00:00Z',
    updatedAt: '2025-07-01T12:00:00Z',
  },
  {
    id: 'prov-0009',
    category: 'Edecanes',
    isHireable: true,
    company: {
      id: 'emp-supplier-0009',
      name: 'Madrid Event Staff SL',
      country: 'España',
      city: 'Madrid',
      isActive: true,
    },
    contact: {
      name: 'Carmen',
      lastName: 'García',
      email: 'cgarcia@madridstaff.es',
      phone: '+34915550166',
    },
    address: 'Calle Gran Vía 28, Madrid',
    locationMapUrl: null,
    comments: null,
    photos: [],
    createdAt: '2025-05-01T12:00:00Z',
    updatedAt: '2025-05-01T12:00:00Z',
  },
  {
    id: 'prov-0010',
    category: 'Seguridad',
    isHireable: true,
    company: {
      id: 'emp-supplier-0010',
      name: 'Guardian Security Group',
      country: 'Estados Unidos',
      city: null,
      isActive: true,
    },
    contact: {
      name: 'Robert',
      lastName: 'Hayes',
      email: 'ops@guardiansg.com',
      phone: '+12125550190',
    },
    address: null,
    locationMapUrl: null,
    comments: null,
    photos: [],
    createdAt: '2025-04-01T12:00:00Z',
    updatedAt: '2025-04-01T12:00:00Z',
  },
  {
    id: 'prov-0011',
    category: 'OrganizadoresDeFerias',
    isHireable: true,
    company: {
      id: 'emp-supplier-0011',
      name: 'Expo Ferias Internacionales & Congresos',
      country: 'República Dominicana',
      city: 'Santo Domingo',
      isActive: true,
    },
    contact: {
      name: 'Manuel',
      lastName: 'Santana',
      email: 'msantana@expoferiasrd.com',
      phone: '+18095554321',
    },
    address: 'Av. Abraham Lincoln #1012, Piantini, Santo Domingo',
    locationMapUrl: 'https://maps.google.com/?q=Santo+Domingo+RD',
    comments:
      'Especialistas en montaje integral de pabellones feriales para exposiciones y congresos.',
    photos: [],
    createdAt: '2025-05-15T10:00:00Z',
    updatedAt: '2025-05-15T10:00:00Z',
  },
]

export const seedEventos: EventoDetail[] = [
  {
    id: 'ev-0001',
    seatingLayout: 'Banquet',
    type: 'Christmas',
    name: 'Fiesta de Navidad Corporativa 2026',
    startDate: '2026-12-18',
    endDate: '2026-12-18',
    status: 'in_progress',
    visibility: 'public',
    language: 'es',
    externalUrl: null,
    invitedCount: 250,
    totalCost: null,
    cancellationReason: null,
    cities: [
      {
        id: 'ciu-0001',
        name: 'Santo Domingo',
        country: 'República Dominicana',
        date: '2026-12-18',
        displayOrder: 1,
      },
    ],
    createdAt: '2026-05-04T13:00:00Z',
    updatedAt: '2026-06-28T16:45:00Z',
  },
  {
    id: 'ev-0002',
    seatingLayout: 'Conference',
    type: 'Christmas',
    name: 'Cena Navideña del Equipo de Ventas',
    startDate: '2026-12-05',
    endDate: '2026-12-05',
    status: 'planning',
    visibility: 'public',
    language: 'es',
    externalUrl: null,
    invitedCount: 180,
    totalCost: null,
    cancellationReason: null,
    cities: [
      {
        id: 'ciu-0004',
        name: 'Santiago',
        country: 'República Dominicana',
        date: '2026-12-05',
        displayOrder: 1,
      },
    ],
    createdAt: '2026-06-10T09:30:00Z',
    updatedAt: '2026-06-10T09:30:00Z',
  },
  {
    id: 'ev-0003',
    seatingLayout: 'Cocktail',
    type: 'Christmas',
    name: 'Fiesta de Navidad 2025',
    startDate: '2025-12-19',
    endDate: '2025-12-19',
    status: 'closed',
    visibility: 'public',
    language: 'es',
    externalUrl: null,
    invitedCount: 120,
    totalCost: { amount: 148500, currency: 'USD' },
    cancellationReason: null,
    cities: [
      {
        id: 'ciu-0007',
        name: 'Santo Domingo',
        country: 'República Dominicana',
        date: '2025-12-19',
        displayOrder: 1,
      },
    ],
    createdAt: '2025-12-01T10:00:00Z',
    updatedAt: '2026-04-20T18:00:00Z',
  },
  {
    id: 'ev-0004',
    seatingLayout: 'Classroom',
    type: 'Christmas',
    name: 'Brindis de Año Nuevo 2027',
    startDate: '2026-12-30',
    endDate: '2026-12-30',
    status: 'planning',
    visibility: 'private',
    language: 'es',
    externalUrl: null,
    invitedCount: null,
    totalCost: null,
    cancellationReason: null,
    cities: [
      {
        id: 'ciu-0009',
        name: 'Santo Domingo',
        country: 'República Dominicana',
        date: '2026-12-30',
        displayOrder: 1,
      },
    ],
    createdAt: '2026-06-25T11:00:00Z',
    updatedAt: '2026-06-25T11:00:00Z',
  },
  {
    id: 'ev-0005',
    type: 'Christmas',
    name: 'Posada Navideña Sucursal Este',
    startDate: '2026-12-12',
    endDate: '2026-12-12',
    status: 'cancelled',
    visibility: 'public',
    language: 'es',
    externalUrl: null,
    invitedCount: 90,
    totalCost: null,
    cancellationReason: 'Reprogramado a 2027 por disponibilidad presupuestaria.',
    cities: [
      {
        id: 'ciu-0010',
        name: 'La Romana',
        country: 'República Dominicana',
        date: '2026-12-12',
        displayOrder: 1,
      },
    ],
    createdAt: '2026-03-15T10:00:00Z',
    updatedAt: '2026-05-30T14:00:00Z',
  },
  {
    id: 'ev-0006',
    type: 'Christmas',
    name: 'Cena de Gala de Fin de Año 2025',
    startDate: '2025-12-30',
    endDate: '2025-12-30',
    status: 'closed',
    visibility: 'public',
    language: 'es',
    externalUrl: null,
    invitedCount: 320,
    totalCost: { amount: 165000, currency: 'USD' },
    cancellationReason: null,
    cities: [
      {
        id: 'ciu-0012',
        name: 'Santo Domingo',
        country: 'República Dominicana',
        date: '2025-12-30',
        displayOrder: 1,
      },
    ],
    createdAt: '2025-06-01T10:00:00Z',
    updatedAt: '2025-10-25T14:00:00Z',
  },
  {
    id: 'ev-0007',
    type: 'Christmas',
    name: 'Encendido del Árbol de Navidad 2026',
    startDate: '2026-11-20',
    endDate: '2026-11-20',
    status: 'in_progress',
    visibility: 'public',
    language: 'es',
    externalUrl: null,
    invitedCount: 210,
    totalCost: null,
    cancellationReason: null,
    cities: [
      {
        id: 'ciu-0015',
        name: 'Santiago',
        country: 'República Dominicana',
        date: '2026-11-20',
        displayOrder: 1,
      },
    ],
    createdAt: '2026-04-10T11:00:00Z',
    updatedAt: '2026-08-15T09:00:00Z',
  },
  {
    id: 'ev-0008',
    type: 'Christmas',
    name: 'Fiesta Infantil de Navidad 2025',
    startDate: '2025-12-13',
    endDate: '2025-12-13',
    status: 'closed',
    visibility: 'public',
    language: 'es',
    externalUrl: null,
    invitedCount: 145,
    totalCost: { amount: 8500, currency: 'USD' },
    cancellationReason: null,
    cities: [
      {
        id: 'ciu-0018',
        name: 'Santo Domingo',
        country: 'República Dominicana',
        date: '2025-12-13',
        displayOrder: 1,
      },
    ],
    createdAt: '2026-02-01T10:00:00Z',
    updatedAt: '2026-03-16T18:00:00Z',
  },
  {
    id: 'ev-0009',
    type: 'Christmas',
    name: 'Fiesta de Navidad Región Este 2026',
    startDate: '2026-12-11',
    endDate: '2026-12-11',
    status: 'in_progress',
    visibility: 'public',
    language: 'es',
    externalUrl: null,
    invitedCount: 850,
    totalCost: null,
    cancellationReason: null,
    cities: [
      {
        id: 'ciu-0019',
        name: 'Punta Cana',
        country: 'República Dominicana',
        date: '2026-12-11',
        displayOrder: 1,
      },
    ],
    createdAt: '2025-11-20T10:00:00Z',
    updatedAt: '2026-06-01T15:00:00Z',
  },
  {
    id: 'ev-0010',
    type: 'Christmas',
    name: 'Intercambio de Regalos 2025',
    startDate: '2025-12-17',
    endDate: '2025-12-17',
    status: 'closed',
    visibility: 'public',
    language: 'es',
    externalUrl: null,
    invitedCount: 220,
    totalCost: { amount: 132000, currency: 'USD' },
    cancellationReason: null,
    cities: [
      {
        id: 'ciu-0020',
        name: 'Santiago',
        country: 'República Dominicana',
        date: '2025-12-17',
        displayOrder: 1,
      },
    ],
    createdAt: '2025-07-15T12:00:00Z',
    updatedAt: '2025-11-20T17:00:00Z',
  },
  {
    id: 'ev-0011',
    type: 'Christmas',
    name: 'Almuerzo Navideño de Jubilados 2026',
    startDate: '2026-12-08',
    endDate: '2026-12-08',
    status: 'in_progress',
    visibility: 'public',
    language: 'es',
    externalUrl: null,
    invitedCount: 175,
    totalCost: null,
    cancellationReason: null,
    cities: [
      {
        id: 'ciu-0023',
        name: 'Puerto Plata',
        country: 'República Dominicana',
        date: '2026-12-08',
        displayOrder: 1,
      },
    ],
    createdAt: '2026-05-18T10:00:00Z',
    updatedAt: '2026-08-20T11:00:00Z',
  },
  {
    id: 'ev-0012',
    type: 'Christmas',
    name: 'Navidad Solidaria 2025',
    startDate: '2025-12-20',
    endDate: '2025-12-20',
    status: 'closed',
    visibility: 'public',
    language: 'es',
    externalUrl: null,
    invitedCount: 95,
    totalCost: { amount: 12000, currency: 'USD' },
    cancellationReason: null,
    cities: [
      {
        id: 'ciu-0026',
        name: 'Santo Domingo',
        country: 'República Dominicana',
        date: '2025-12-20',
        displayOrder: 1,
      },
    ],
    createdAt: '2025-12-10T10:00:00Z',
    updatedAt: '2026-01-22T14:00:00Z',
  },
]

/**
 * Una campaña ya enviada para cada evento que la demo mostraba con convocatoria. Su lista es
 * el directorio entero, como una selección sin filtros: los contactos con correo son
 * destinatarios y los demás, exclusiones (`MockApiClient` arma los dos mapas desde aquí).
 */
const campaignRecipientCount = seedContacts.filter((c) => c.canBeEmailed).length

export const seedCampaigns: CampaignResponse[] = [
  { id: 'camp-0001', eventId: 'ev-0001', language: 'en', at: '2026-08-20T14:00:00Z' },
  { id: 'camp-0002', eventId: 'ev-0004', language: 'es', at: '2026-09-10T13:30:00Z' },
].map(({ id, eventId, language, at }) => ({
  id,
  eventId,
  templateKey: 'registration_invite',
  language,
  state: 'sent',
  recipientCount: campaignRecipientCount,
  exclusionCount: seedContacts.length - campaignRecipientCount,
  launchedById: null,
  launchedAt: at,
  sentAt: at,
  createdAt: at,
  updatedAt: at,
}))

/**
 * Quién entró a qué evento, como lo lee la ficha del contacto en http. Solo eventos que ya
 * empezaron (el aniversario, cerrado, y la fiesta de Navidad, en curso) y contactos sembrados
 * arriba; los demás contactos no fueron a ninguno.
 */
export const seedContactCheckIns: ContactCheckInResponse[] = [
  { contactId: 'crm-marriott-1', eventId: 'ev-0001', checkedInAt: '2026-09-14T22:10:00Z' },
  { contactId: 'crm-001', eventId: 'ev-0001', checkedInAt: '2026-09-15T23:05:00Z' },
  { contactId: 'crm-marriott-1', eventId: 'ev-0003', checkedInAt: '2026-04-06T22:42:00Z' },
  { contactId: 'crm-marriott-2', eventId: 'ev-0003', checkedInAt: '2026-04-06T22:51:00Z' },
  { contactId: 'crm-tui-2', eventId: 'ev-0003', checkedInAt: '2026-04-09T23:15:00Z' },
]

/**
 * El historial de envíos que en modo http sirve notification-service: cinco envíos, seis
 * destinatarios. Cada `about` apunta a un evento sembrado arriba, así que la línea OPT • evento
 * se resuelve igual que en http, leyendo el evento. Los destinatarios repiten los datos de su
 * envío, como en la respuesta del servicio.
 */
type SeedRecipient = Pick<
  NotificationHistoryItem,
  'id' | 'email' | 'name' | 'deliveryStatus' | 'recipientAction' | 'attemptCount' | 'lastError'
> & { sentAt: string | null; smtpQueuedAs?: string }

function seedBatch(
  batch: Omit<NotificationBatch, 'recipients' | 'fromAddress' | 'fromName'>,
  recipients: SeedRecipient[],
): NotificationBatch {
  const envio = {
    ...batch,
    fromAddress: 'notificaciones@empresa.example.com',
    fromName: 'Sorteo360',
  }
  return {
    ...envio,
    recipients: recipients.map(({ smtpQueuedAs, ...r }) => ({
      ...r,
      batchId: envio.id,
      type: envio.type,
      subject: envio.subject,
      language: envio.language,
      fromAddress: envio.fromAddress,
      fromName: envio.fromName,
      deliveryTrackingAvailable: envio.deliveryTrackingAvailable,
      queuedAt: envio.createdAt,
      sgMessageId: smtpQueuedAs ? `sg-${smtpQueuedAs}` : null,
      smtpQueuedAs: smtpQueuedAs ?? null,
      about: envio.about,
    })),
  }
}

const aboutEvento = (sourceService: string, eventId: string) => ({
  sourceService,
  entityType: 'event',
  entityId: eventId,
})

export const seedNotificationBatches: NotificationBatch[] = [
  seedBatch(
    {
      id: 'b0000001-0000-4000-8000-000000008801',
      type: 'convocatorias.campaign.invite',
      subject: 'Está invitado a Convención Anual de Ventas 2027 — registro abierto',
      body: '<p>Estimado/a {{nombre}}:</p><p>Le invitamos a {{evento_nombre}}. Regístrese en {{enlace_registro}}.</p>',
      language: 'es',
      deliveryTrackingAvailable: true,
      bodySha256: 'a1'.repeat(32),
      createdAt: '2026-09-10T13:30:00Z',
      about: [
        { sourceService: 'convocatorias', entityType: 'campaign', entityId: 'camp-0002' },
        aboutEvento('convocatorias', 'ev-0004'),
      ],
    },
    [
      {
        id: 'd0000001-0000-4000-8000-000000000101',
        email: 'maria.gonzalez@tui.com',
        name: 'María González',
        deliveryStatus: 'delivered',
        recipientAction: 'none',
        attemptCount: 1,
        lastError: null,
        sentAt: '2026-09-10T13:30:04Z',
        smtpQueuedAs: 'q-8801-01',
      },
      {
        id: 'd0000001-0000-4000-8000-000000000102',
        email: 'crodriguez@expedia.com',
        name: 'Carlos Rodríguez',
        deliveryStatus: 'delivered',
        recipientAction: 'none',
        attemptCount: 1,
        lastError: null,
        sentAt: '2026-09-10T13:30:05Z',
        smtpQueuedAs: 'q-8801-02',
      },
    ],
  ),
  seedBatch(
    {
      id: 'b0000001-0000-4000-8000-000000008802',
      type: 'convocatorias.registration.confirmation',
      subject: 'Confirmación de registro: Convención Anual de Ventas 2027',
      body: '<p>Hola {{nombre}}:</p><p>Su registro a {{evento_nombre}} quedó confirmado.</p>',
      language: 'es',
      deliveryTrackingAvailable: true,
      bodySha256: 'b2'.repeat(32),
      createdAt: '2026-09-14T15:20:00Z',
      about: [aboutEvento('convocatorias', 'ev-0004')],
    },
    [
      {
        id: 'd0000001-0000-4000-8000-000000000103',
        email: 'contacto_invalido@dominio-inexistente.com',
        name: 'Contacto Antiguo',
        deliveryStatus: 'bounced',
        recipientAction: 'none',
        attemptCount: 1,
        lastError: '550 5.1.1 User unknown / Host not found (Hard Bounce)',
        sentAt: '2026-09-14T15:20:02Z',
        smtpQueuedAs: 'q-8802-01',
      },
    ],
  ),
  seedBatch(
    {
      id: 'b0000001-0000-4000-8000-000000008803',
      type: 'convocatorias.campaign.invite',
      subject: 'You are invited to Fiesta de Navidad Corporativa 2026 — registration open',
      body: '<p>Dear {{nombre}},</p><p>You are invited to {{evento_nombre}}. Register at {{enlace_registro}}.</p>',
      language: 'en',
      deliveryTrackingAvailable: true,
      bodySha256: 'c3'.repeat(32),
      createdAt: '2026-08-20T14:00:00Z',
      about: [
        { sourceService: 'convocatorias', entityType: 'campaign', entityId: 'camp-0001' },
        aboutEvento('convocatorias', 'ev-0001'),
      ],
    },
    [
      {
        id: 'd0000001-0000-4000-8000-000000000104',
        email: 'jean.dupont@airfrance.fr',
        name: 'Jean Dupont',
        deliveryStatus: 'dropped',
        recipientAction: 'unsubscribed',
        attemptCount: 0,
        lastError: 'Dirección suprimida: el destinatario se dio de baja antes del envío',
        sentAt: null,
      },
    ],
  ),
  seedBatch(
    {
      id: 'b0000001-0000-4000-8000-000000008804',
      type: 'events.quote.submitted',
      subject: 'Cotización pendiente de aprobación: Boda Pérez–Santos',
      body: '<p>{{nombre}}:</p><p>Hay una cotización de {{categoria}} esperando su decisión.</p>',
      language: 'es',
      deliveryTrackingAvailable: true,
      bodySha256: 'd4'.repeat(32),
      createdAt: '2026-09-16T08:00:00Z',
      about: [
        aboutEvento('events', 'ev-0002'),
        { sourceService: 'events', entityType: 'quote', entityId: 'cot-0005' },
      ],
    },
    [
      {
        id: 'd0000001-0000-4000-8000-000000000105',
        email: 'alberto.director@empresa.example.com',
        name: 'Lic. Alberto Gómez',
        deliveryStatus: 'delivered',
        recipientAction: 'none',
        attemptCount: 1,
        lastError: null,
        sentAt: '2026-09-16T08:00:02Z',
        smtpQueuedAs: 'q-8804-01',
      },
    ],
  ),
  seedBatch(
    {
      id: 'b0000001-0000-4000-8000-000000008805',
      type: 'events.quote.approved',
      subject: 'Cotización aprobada: Fiesta de Navidad Corporativa 2026',
      body: '<p>{{nombre}}:</p><p>La cotización de {{categoria}} fue aprobada.</p>',
      language: 'es',
      deliveryTrackingAvailable: true,
      bodySha256: 'e5'.repeat(32),
      createdAt: '2026-09-16T12:00:00Z',
      about: [
        aboutEvento('events', 'ev-0001'),
        { sourceService: 'events', entityType: 'quote', entityId: 'cot-0002' },
      ],
    },
    [
      {
        id: 'd0000001-0000-4000-8000-000000000106',
        email: 'roberto.guzman@turismo.gob.do',
        name: 'Roberto Guzmán',
        deliveryStatus: 'delivered',
        recipientAction: 'none',
        attemptCount: 1,
        lastError: null,
        sentAt: '2026-09-16T12:00:01Z',
        smtpQueuedAs: 'q-8805-01',
      },
    ],
  ),
]

/** Una lista de contactos como la guarda crm-service: la OPT dueña, la baja lógica y sus miembros. */
export interface MockContactList {
  id: string
  optOfficeId: string
  name: string
  contactIds: string[]
  createdAt: string
  createdById: string
  updatedAt: string
  updatedById: string
  deletedAt: string | null
}

/**
 * Dos listas de la oficina a cuyo nombre registra el mock (la Central) y una de Miami, que
 * ninguna identidad de demostración ve: la de otra OPT no aparece en el listado y su id es 404.
 */
export const seedContactLists: MockContactList[] = [
  {
    id: 'cl-0001',
    optOfficeId: 'c0000005-0000-4000-8000-000000000005',
    name: 'Fam trip Marriott 2026',
    contactIds: ['crm-marriott-1', 'crm-marriott-2', 'crm-marriott-3'],
    createdAt: '2026-09-01T14:00:00Z',
    createdById: 'u-dir',
    updatedAt: '2026-09-01T14:00:00Z',
    updatedById: 'u-dir',
    deletedAt: null,
  },
  {
    id: 'cl-0002',
    optOfficeId: 'c0000005-0000-4000-8000-000000000005',
    name: 'Operadores TUI',
    contactIds: ['crm-001', 'crm-tui-2', 'crm-tuispain-1'],
    createdAt: '2026-09-10T14:00:00Z',
    createdById: 'u-coord',
    updatedAt: '2026-09-10T14:00:00Z',
    updatedById: 'u-coord',
    deletedAt: null,
  },
  {
    id: 'cl-0003',
    optOfficeId: 'c0000001-0000-4000-8000-000000000001',
    name: 'Agencias Florida',
    contactIds: ['crm-001'],
    createdAt: '2026-09-12T14:00:00Z',
    createdById: 'u-otra-opt',
    updatedAt: '2026-09-12T14:00:00Z',
    updatedById: 'u-otra-opt',
    deletedAt: null,
  },
]

/** Los interruptores guardados: ninguno. Todo encendido; el administrador ve todos los módulos. */
export const seedFeatureSwitches: FeatureSwitchResponse[] = []

/**
 * Un sorteo tal como lo guarda el mock: lo que el servicio calcula al leer (si está listo, qué lo
 * frena y qué advierte, y el estado de cada premio) se deriva en `getRaffle`.
 */
export type MockRaffle = Omit<RaffleResponse, 'isReadyToStart' | 'blockingReasons' | 'warnings'>

/**
 * Dos sorteos: un borrador listo para arrancar en el evento en curso, y uno completado en el
 * cerrado, con sus dos ganadores y una entrega. Los nombres de evento salen de `seedEventos`.
 */
export const seedRaffles: MockRaffle[] = [
  {
    id: 'raffle-0001',
    eventId: 'ev-0001',
    state: 'draft',
    visualStyle: 'roulette',
    showPrizeOnScreen: true,
    animationSeconds: 5,
    requiresPresenceConfirmation: true,
    onePrizePerPerson: true,
    onePrizePerCompany: false,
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
    rounds: [
      {
        id: 'round-0001',
        number: 1,
        name: 'Ronda 1: Tecnología & Regalos Navideños',
        description: 'Premios de bienvenida para colaboradores presentes.',
        prizes: [
          {
            id: 'prize-0001',
            roundId: 'round-0001',
            name: 'Canasta Navideña Premium & Audífonos Bluetooth',
            description: 'Canasta gourmet navideña acompañada de audífonos inalámbricos.',
            value: 'RD$12,000',
            createdAt: '2026-09-01T14:00:00Z',
            state: 'undrawn',
            draws: [],
          },
          {
            id: 'prize-0002',
            roundId: 'round-0001',
            name: 'Smart TV 55" 4K UHD',
            description: 'Televisor inteligente 4K UHD para sala o habitación.',
            value: 'RD$32,000',
            createdAt: '2026-09-01T14:00:00Z',
            state: 'undrawn',
            draws: [],
          },
        ],
      },
      {
        id: 'round-0002',
        number: 2,
        name: 'Ronda 2: Grandes Premios de Navidad',
        description: 'Bonos, equipos y estadías especiales.',
        prizes: [
          {
            id: 'prize-0003',
            roundId: 'round-0002',
            name: 'Bono Navideño de Compra US$500',
            description: 'Tarjeta de regalo multipropósito por US$500.',
            value: 'US$500',
            createdAt: '2026-09-01T14:05:00Z',
            state: 'undrawn',
            draws: [],
          },
          {
            id: 'prize-0004',
            roundId: 'round-0002',
            name: 'Fin de Semana Todo Incluido para 2 Personas',
            description: 'Estadía de 3 días y 2 noches en resort todo incluido.',
            value: 'RD$95,000',
            createdAt: '2026-09-01T14:06:00Z',
            state: 'undrawn',
            draws: [],
          },
        ],
      },
      {
        id: 'round-0003',
        number: 3,
        name: 'Ronda 3: Bonos de compra',
        description:
          'Treinta bonos iguales, para sortear en lotes de 10 con el tablero de ganadores.',
        prizes: Array.from({ length: 30 }, (_, i) => ({
          id: `prize-03${String(i + 1).padStart(2, '0')}`,
          roundId: 'round-0003',
          name: 'Bono de compra',
          description: null,
          value: 'RD$10,000.00',
          createdAt: '2026-09-01T14:10:00Z',
          state: 'undrawn' as const,
          draws: [],
        })),
      },
      {
        id: 'round-0004',
        number: 4,
        name: 'Ronda 4: Tecnología',
        description: null,
        prizes: Array.from({ length: 5 }, (_, i) => ({
          id: `prize-04${String(i + 1).padStart(2, '0')}`,
          roundId: 'round-0004',
          name: 'Tablet 10"',
          description: null,
          value: 'RD$20,000.00',
          createdAt: '2026-09-01T14:12:00Z',
          state: 'undrawn' as const,
          draws: [],
        })),
      },
    ],
  },
  {
    id: 'raffle-0002',
    eventId: 'ev-0003',
    state: 'completed',
    visualStyle: 'sequential_names',
    showPrizeOnScreen: true,
    animationSeconds: 10,
    requiresPresenceConfirmation: false,
    onePrizePerPerson: true,
    onePrizePerCompany: true,
    notaryName: 'Lic. Manuel Rodríguez',
    notaryIdentityDocument: '001-1234567-8',
    witnessOneName: 'Licda. Carolina Ortiz',
    witnessOneIdentityDocument: '001-2345678-9',
    witnessTwoName: 'Ing. David Ramos',
    witnessTwoIdentityDocument: '001-3456789-0',
    startedAt: '2026-04-09T22:00:00Z',
    startedById: 'u-admin',
    pickupInstructions:
      'Mesa de entrega de premios en el salón principal, hasta el cierre del evento.',
    certificateSigners: [
      { name: 'Lic. Ramón Peña', title: 'Gerente General' },
      { name: 'Licda. Carolina Ortiz', title: 'Directora de Talento Humano' },
    ],
    completedAt: '2026-04-09T23:10:00Z',
    completedById: 'u-admin',
    // Un sorteo completado siempre tiene acta (spec raffles/03 §4.4)
    notarialRecords: [
      {
        version: 1,
        storedFileId: 'file-acta-0002-v1',
        generatedAt: '2026-04-09T23:10:00Z',
        generatedById: 'u-admin',
      },
    ],
    rounds: [
      {
        id: 'round-0101',
        number: 1,
        name: 'Ronda Única de Cierre',
        description: 'Sorteo general de clausura entre todos los asistentes.',
        prizes: [
          {
            id: 'prize-0101',
            roundId: 'round-0101',
            name: 'Tour en Helicóptero Punta Cana',
            description: 'Vuelo panorámico sobre la costa este dominicana.',
            value: 'RD$95,000',
            createdAt: '2026-04-01T15:00:00Z',
            state: 'redeemed',
            draws: [
              {
                id: 'draw-0101',
                winnerAttendeeId: 'att-david.miller@libertytravel.com',
                winnerName: 'David Miller',
                winnerCompany: 'Liberty Travel USA',
                drawnAt: '2026-04-09T22:15:00Z',
                eligiblePoolSize: 84,
                onePrizePerPerson: true,
                onePrizePerCompany: true,
                redemptionCode: 'RD-K7Q2-M9XD',
                status: 'redeemed',
                void: null,
                handovers: [
                  {
                    id: 'handover-0101',
                    receiverName: 'David Miller',
                    receiverIdentityDocument: 'P-55123987',
                    receiverIsWinner: true,
                    signatureStoredFileId: 'file-signature-0101',
                    redeemedAt: '2026-04-09T23:30:00Z',
                    redeemedById: 'u-admin',
                    reversedAt: null,
                    reversedById: null,
                    reversalReason: null,
                  },
                ],
                winnerNotificationStatus: 'sent',
                winnerNotificationId: null,
              },
            ],
          },
          {
            id: 'prize-0102',
            roundId: 'round-0101',
            name: 'Gift Card Amex Travel US$200',
            description: 'Bono canjeable en vuelos o estadías hoteleras.',
            value: 'US$200',
            createdAt: '2026-04-01T15:02:00Z',
            state: 'drawn',
            draws: [
              {
                id: 'draw-0102',
                winnerAttendeeId: 'att-sofia.bianchi@alpitour.it',
                winnerName: 'Sofia Bianchi',
                winnerCompany: 'Alpitour Italia',
                drawnAt: '2026-04-09T22:25:00Z',
                eligiblePoolSize: 82,
                onePrizePerPerson: true,
                onePrizePerCompany: true,
                redemptionCode: 'RD-R4TW-8HNB',
                status: 'drawn',
                void: null,
                handovers: [],
                winnerNotificationStatus: 'sent',
                winnerNotificationId: null,
              },
              // Anulado antes de volver a sortearlo: su código sigue respondiendo, como anulado
              {
                id: 'draw-0102-void',
                winnerAttendeeId: 'att-tom.becker@dertouristik.de',
                winnerName: 'Tom Becker',
                winnerCompany: 'DER Touristik',
                drawnAt: '2026-04-09T22:20:00Z',
                eligiblePoolSize: 83,
                onePrizePerPerson: true,
                onePrizePerCompany: true,
                redemptionCode: 'RD-H3PX-7MWQ',
                status: 'voided',
                void: { code: 'absent', note: null, voidedAt: '2026-04-09T22:23:00Z' },
                handovers: [],
                winnerNotificationStatus: null,
                winnerNotificationId: null,
              },
            ],
          },
        ],
      },
    ],
  },
]

/** Los calificados del bombo que cada sorteo congeló al arrancar; un borrador no tiene. */
export const seedRaffleQualifiedCounts: Record<string, number> = { 'raffle-0002': 84 }

/**
 * Una fila de la puerta con el motivo que la tubería del servicio le daría sin decisiones
 * manuales. El mock no califica (Decisión 3): solo aplica encima los ajustes a mano.
 */
export interface MockDoorEntry {
  tickets?: number
  identityKey: string
  firstName: string
  lastName: string
  company: string | null
}

export interface MockAttendeeOverride {
  identityKey: string
  decision: AttendeeOverrideDecision
  note: string | null
  decidedById: string
  decidedAt: string
}

/** Participantes corporativos iniciales para el evento de demostración (Fiesta de Navidad). */
export const seedRaffleDoorList: MockDoorEntry[] = [
  {
    identityKey: 'ana.martinez@empresa.com',
    firstName: 'Ana',
    lastName: 'Martínez',
    company: 'Tecnología & Sistemas',
  },
  {
    identityKey: 'carlos.perez@empresa.com.do',
    firstName: 'Carlos',
    lastName: 'Pérez',
    company: 'Operaciones',
  },
  {
    identityKey: 'pedro.gomez@empresa.com.do',
    firstName: 'Pedro',
    lastName: 'Gómez',
    company: 'Finanzas',
  },
  {
    identityKey: 'lucia.fernandez@empresa.com',
    firstName: 'Lucía',
    lastName: 'Fernández',
    company: 'Talento Humano',
  },
  {
    identityKey: 'emily.chen@empresa.com',
    firstName: 'Emily',
    lastName: 'Chen',
    company: 'Comercial',
  },
  {
    identityKey: 'jose.rodriguez@empresa.com.do',
    firstName: 'José',
    lastName: 'Rodríguez',
    company: 'Logística',
  },
  {
    identityKey: 'laura.santos@empresa.com',
    firstName: 'Laura',
    lastName: 'Santos',
    company: 'Atención al Cliente',
  },
  {
    identityKey: 'david.morales@empresa.com',
    firstName: 'David',
    lastName: 'Morales',
    company: 'Auditoria Interna',
  },
  // Hasta 50 presentes, para probar el tablero de ganadores con lotes de 10.
  ...Array.from({ length: 43 }, (_, i): MockDoorEntry => {
    const nombres = [
      'Frangi',
      'Soribel',
      'Kimberly',
      'Gilberto',
      'Koralina',
      'Yeiry',
      'Jeidis',
      'Mayvel',
      'Ángel',
      'Jesús',
      'Rafael',
      'Yohanna',
      'Wilson',
      'Patricia',
    ]
    const apellidos = [
      'Medrano Santos',
      'Ávila Jorge',
      'Jáquez de los Santos',
      'Ortiz Thompson',
      'Rodríguez Salas',
      'Garabitos Rodríguez',
      'Pérez Feliz',
      'Mateo Mordán',
      'Encarnación Cedeño',
      'Suárez Rodríguez',
      'Taveras Núñez',
    ]
    const areas = [
      'Gerencia Monitoreo y Seguimiento',
      'Oficina Zona Oriental',
      'Gerencia Soporte Cobros',
      'Oficina Blue Mall',
      'Dirección Alianzas Comerciales',
      'Oficina Pantoja',
      'Oficina San Cristóbal',
      'Gerencia Administrativa',
      'Oficina Malecón Center',
    ]
    return {
      // Sin correo en el padrón: la clave es su ID de empleado, como en el servicio.
      identityKey: `id:${19000 + (i + 8) * 311}`,
      firstName: nombres[i % nombres.length],
      lastName: apellidos[(i * 3) % apellidos.length],
      company: areas[i % areas.length],
    }
  }),
]

export const seedRaffleAttendeeOverrides: Record<string, MockAttendeeOverride[]> = {}

/** La lista que el sorteo completado congeló al arrancar, con sus dos ganadores. */
export const seedFrozenRaffleAttendees: Record<string, MockDoorEntry[]> = {
  'raffle-0002': [
    {
      identityKey: 'david.miller@libertytravel.com',
      firstName: 'David',
      lastName: 'Miller',
      company: 'Liberty Travel USA',
    },
    {
      identityKey: 'sofia.bianchi@alpitour.it',
      firstName: 'Sofia',
      lastName: 'Bianchi',
      company: 'Alpitour Italia',
    },
    {
      identityKey: 'james.wilson@virginholidays.co.uk',
      firstName: 'James',
      lastName: 'Wilson',
      company: 'Virgin Holidays',
    },
    {
      identityKey: 'claire.dubois@voyageursdumonde.fr',
      firstName: 'Claire',
      lastName: 'Dubois',
      company: 'Voyageurs du Monde',
    },
    {
      identityKey: 'rafael.diaz@hotelesdelmar.com.do',
      firstName: 'Rafael',
      lastName: 'Díaz',
      company: 'Hoteles del Mar',
    },
    {
      identityKey: 'kevin.lee@walkin-agency.com',
      firstName: 'Kevin',
      lastName: 'Lee',
      company: null,
    },
  ],
}
