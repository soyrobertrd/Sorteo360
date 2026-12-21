import { lazy, Suspense, type ComponentType } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  createBrowserRouter,
  Navigate,
  RouterProvider,
  Outlet,
  ScrollRestoration,
  useLocation,
  useParams,
  type RouteObject,
} from 'react-router-dom'
import { config } from '@/lib/config'
import { ApiError } from '@/api/client'
import { AuthProvider, requireLoginOutsidePublicPaths } from '@/auth/AuthProvider'
import { RequireModule, RequireRole } from '@/auth/RequireModule'
import { ADMIN_ROLES, ROLES } from '@/auth/roles'
import { RequireFeature, RequirePublicPortal } from '@/features/admin/FeatureGate'
import type { FeatureKey } from '@/features/admin/featureCatalogue'
import { PortalLayout } from './layout/PortalLayout'
import { AppShell } from './layout/AppShell'
import { PublicLayout } from './layout/PublicLayout'
import { Spinner } from '@/components/ui/Feedback'
import { AppToaster } from '@/components/ui/AppToaster'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Un 4xx no cambia por insistir: solo se reintenta la red o el servidor.
      retry: (fallos, error) =>
        fallos < 1 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
})

/** Cada página del ruteador se carga bajo demanda: evita un único bundle gigante con todos los módulos. */
function lazyPage(loader: () => Promise<Record<string, unknown>>, exportName: string) {
  const LazyComponent = lazy(() =>
    loader().then((module) => ({ default: module[exportName] as ComponentType })),
  )
  return (
    <Suspense fallback={<Spinner />}>
      <LazyComponent />
    </Suspense>
  )
}

const TerminosPage = () => lazyPage(() => import('@/features/legal/TerminosPage'), 'TerminosPage')
const PrivacidadPage = () =>
  lazyPage(() => import('@/features/legal/PrivacidadPage'), 'PrivacidadPage')
const CrearCuentaPage = () =>
  lazyPage(() => import('@/features/cuenta/CrearCuentaPage'), 'CrearCuentaPage')
const ActivarCuentaPage = () =>
  lazyPage(() => import('@/features/cuenta/ActivarCuentaPage'), 'ActivarCuentaPage')
const SorteoGratisPage = () =>
  lazyPage(() => import('@/features/sorteos/SorteoGratisPage'), 'SorteoGratisPage')
const SorteosIndexPage = () =>
  lazyPage(() => import('@/features/sorteos/SorteosIndexPage'), 'SorteosIndexPage')
const SorteoPaginaPage = () =>
  lazyPage(() => import('@/features/sorteos/SorteoPaginaPage'), 'SorteoPaginaPage')
const MensajesPublicoPage = () =>
  lazyPage(() => import('@/features/peerMessages/pages'), 'MensajesPublicoPage')
const MensajesConsolaPage = () =>
  lazyPage(() => import('@/features/peerMessages/ConsolaPage'), 'MensajesConsolaPage')
const MensajesProyectorPage = () =>
  lazyPage(() => import('@/features/peerMessages/pages'), 'MensajesProyectorPage')
const PortalPage = () => lazyPage(() => import('@/features/portal/PortalPage'), 'PortalPage')
const PublicEventosListPage = () =>
  lazyPage(() => import('@/features/publico/PublicEventosListPage'), 'PublicEventosListPage')
const PublicEventoDetailPage = () =>
  lazyPage(() => import('@/features/publico/PublicEventoDetailPage'), 'PublicEventoDetailPage')
const PublicCalendarioPage = () =>
  lazyPage(() => import('@/features/publico/PublicCalendarioPage'), 'PublicCalendarioPage')
const DinamicasPublicPage = () =>
  lazyPage(() => import('@/features/publico/DinamicasPublicPage'), 'DinamicasPublicPage')
const AngelitoRevealPage = () =>
  lazyPage(() => import('@/features/publico/DinamicasPublicPage'), 'AngelitoRevealPage')
const VerificarSorteoPage = () =>
  lazyPage(() => import('@/features/publico/DinamicasPublicPage'), 'VerificarSorteoPage')
const ConvocatoriasDashboardPage = () =>
  lazyPage(
    () => import('@/features/convocatorias/ConvocatoriasDashboardPage'),
    'ConvocatoriasDashboardPage',
  )
const ConvocatoriasEventosPage = () =>
  lazyPage(
    () => import('@/features/convocatorias/ConvocatoriasEventosPage'),
    'ConvocatoriasEventosPage',
  )
const CampanasPage = () =>
  lazyPage(() => import('@/features/convocatorias/CampanasPage'), 'CampanasPage')
const ConvocatoriaEventoPage = () =>
  lazyPage(
    () => import('@/features/convocatorias/ConvocatoriaEventoPage'),
    'ConvocatoriaEventoPage',
  )
const CampanaDetallePage = () =>
  lazyPage(() => import('@/features/convocatorias/CampanaDetallePage'), 'CampanaDetallePage')
const ContactosPage = () =>
  lazyPage(() => import('@/features/convocatorias/ContactosPage'), 'ContactosPage')
const InvitadosPage = () =>
  lazyPage(() => import('@/features/convocatorias/InvitadosPage'), 'InvitadosPage')
const InvitadosEventoDetailPage = () =>
  lazyPage(
    () => import('@/features/convocatorias/InvitadosEventoDetailPage'),
    'InvitadosEventoDetailPage',
  )
const CheckinPage = () =>
  lazyPage(() => import('@/features/convocatorias/CheckinPage'), 'CheckinPage')
const PlantillasConvocatoriaPage = () =>
  lazyPage(
    () => import('@/features/convocatorias/PlantillasConvocatoriaPage'),
    'PlantillasConvocatoriaPage',
  )
const AdminHubPage = () => lazyPage(() => import('@/features/admin/AdminHubPage'), 'AdminHubPage')
const UsuariosPage = () => lazyPage(() => import('@/features/admin/UsuariosPage'), 'UsuariosPage')
const ClientesPage = () => lazyPage(() => import('@/features/admin/ClientesPage'), 'ClientesPage')
const SolicitudesDemoPage = () =>
  lazyPage(() => import('@/features/admin/SolicitudesDemoPage'), 'SolicitudesDemoPage')
const SolicitudesPlanPage = () =>
  lazyPage(() => import('@/features/admin/SolicitudesPlanPage'), 'SolicitudesPlanPage')
const LandingPage = () => lazyPage(() => import('@/features/landing/LandingPage'), 'LandingPage')
const InscripcionPublicaPage = () =>
  lazyPage(() => import('@/features/sorteo/InscripcionPublicaPage'), 'InscripcionPublicaPage')
const PortalProveedorPage = () =>
  lazyPage(() => import('@/features/sorteo/PortalProveedorPage'), 'PortalProveedorPage')
const CredencialesProveedorPage = () =>
  lazyPage(() => import('@/features/sorteo/CredencialesProveedorPage'), 'CredencialesProveedorPage')
const PuertaPage = () => lazyPage(() => import('@/features/sorteo/PuertaPage'), 'PuertaPage')
const ControlRemotoPage = () =>
  lazyPage(() => import('@/features/sorteo/ControlRemotoPage'), 'ControlRemotoPage')
const PantallaPremioPage = () =>
  lazyPage(() => import('@/features/sorteo/PantallaPremioPage'), 'PantallaPremioPage')
const EventosSorteoPage = () =>
  lazyPage(() => import('@/features/sorteo/EventosSorteoPage'), 'EventosSorteoPage')
const EventoSorteoDetailPage = () =>
  lazyPage(() => import('@/features/sorteo/EventoSorteoDetailPage'), 'EventoSorteoDetailPage')
const FeatureSwitchesPage = () =>
  lazyPage(() => import('@/features/admin/FeatureSwitchesPage'), 'FeatureSwitchesPage')
const ConfiguracionPage = () =>
  lazyPage(() => import('@/features/usuario/ConfiguracionPage'), 'ConfiguracionPage')
const SorteoDashboardPage = () =>
  lazyPage(() => import('@/features/sorteo/SorteoDashboardPage'), 'SorteoDashboardPage')
const SorteosListPage = () =>
  lazyPage(() => import('@/features/sorteo/SorteosListPage'), 'SorteosListPage')
const SorteoDetailPage = () =>
  lazyPage(() => import('@/features/sorteo/SorteoDetailPage'), 'SorteoDetailPage')
const SorteoEjecucionPage = () =>
  lazyPage(() => import('@/features/sorteo/SorteoEjecucionPage'), 'SorteoEjecucionPage')
const HistorialGanadoresPage = () =>
  lazyPage(() => import('@/features/sorteo/HistorialGanadoresPage'), 'HistorialGanadoresPage')
const ProyectorPage = () =>
  lazyPage(() => import('@/features/sorteo/ProyectorPage'), 'ProyectorPage')
const FacturasPublicaPage = () =>
  lazyPage(() => import('@/features/facturas/FacturasPublicaPage'), 'FacturasPublicaPage')
const FacturasConsolaPage = () =>
  lazyPage(() => import('@/features/facturas/FacturasConsolaPage'), 'FacturasConsolaPage')
const OperacionEventoPage = () =>
  lazyPage(
    () => import('@/features/staffOperations/OperacionEventoPage'),
    'OperacionEventoPage',
  )
const FidelidadPage = () =>
  lazyPage(() => import('@/features/loyaltyCampaigns/FidelidadPage'), 'FidelidadPage')
const RuletaConfigPage = () =>
  lazyPage(() => import('@/features/ruleta-stand/RuletaConfigPage'), 'RuletaConfigPage')
const ModuloPage = () => lazyPage(() => import('@/features/portal/ModuloPage'), 'ModuloPage')
const RuletaStandPage = () =>
  lazyPage(() => import('@/features/ruleta-stand/RuletaStandPage'), 'RuletaStandPage')
const RuletaControlMovilPage = () =>
  lazyPage(() => import('@/features/ruleta-stand/RuletaControlMovilPage'), 'RuletaControlMovilPage')
const RuletaRegistroPublicoPage = () =>
  lazyPage(
    () => import('@/features/ruleta-stand/RuletaRegistroPublicoPage'),
    'RuletaRegistroPublicoPage',
  )
const RuletaSeguimientoPage = () =>
  lazyPage(() => import('@/features/ruleta-stand/RuletaSeguimientoPage'), 'RuletaSeguimientoPage')
const PwaScannerPage = () =>
  lazyPage(() => import('@/features/scanner/PwaScannerPage'), 'PwaScannerPage')
const PublicFormStandalonePage = () =>
  lazyPage(() => import('@/features/publico/PublicFormStandalonePage'), 'PublicFormStandalonePage')

// Las páginas a las que llevan los correos de convocatorias; anónimas, fuera de Keycloak.
const RegistroInvitacionPage = () =>
  lazyPage(
    () => import('@/features/publico/portal/RegistroInvitacionPage'),
    'RegistroInvitacionPage',
  )
const BajaPage = () => lazyPage(() => import('@/features/publico/portal/BajaPage'), 'BajaPage')
const EntradaPage = () =>
  lazyPage(() => import('@/features/publico/portal/EntradaPage'), 'EntradaPage')
import { NotFoundPage } from '@/features/errors/NotFoundPage'
import { ErrorDeRuta } from '@/features/errors/ErrorDeRuta'

/** Las rutas de una función, detrás de su interruptor. */
const feature = (featureKey: FeatureKey, children: RouteObject[]): RouteObject => ({
  element: <RequireFeature featureKey={featureKey} />,
  children,
})

/** `/sorteo/eventos/:id` → `/eventos/:id`, conservando la pestaña pedida. */
function RedirigirEvento() {
  const { id = '' } = useParams()
  const { search } = useLocation()
  return <Navigate to={`/eventos/${id}${search}`} replace />
}

const router = createBrowserRouter([
  {
    // Una sola red de errores para todas las rutas.
    errorElement: <ErrorDeRuta />,
    // Cada pantalla nueva empieza arriba, y "atrás" vuelve donde estaba.
    element: (
      <>
        <ScrollRestoration />
        <Outlet />
      </>
    ),
    children: [
      // La página pública: para que nos encuentren. "Entrar" lleva a /app.
      { path: '/', element: LandingPage() },
      // Con el registro apagado (VITE_SIGNUP_ENABLED=false) estas rutas vuelven al landing.
      {
        path: '/crear-cuenta',
        element: config.signupEnabled ? CrearCuentaPage() : <Navigate to="/" replace />,
      },
      { path: '/terminos', element: TerminosPage() },
      // Captación: la herramienta gratuita y las páginas por tipo de evento y formato (SEO).
      { path: '/sorteo-gratis', element: SorteoGratisPage() },
      { path: '/sorteo-gratis/:herramienta', element: SorteoGratisPage() },
      { path: '/sorteos', element: SorteosIndexPage() },
      { path: '/sorteos/:slug', element: SorteoPaginaPage() },
      // El formulario público de inscripción a las sesiones de un evento: sin sesión.
      { path: '/inscripcion/:eventId', element: InscripcionPublicaPage() },
      // Mensajes entre compañeros: el código del pase es la credencial, sin sesión.
      { path: '/publico/mensajes/:eventId', element: MensajesPublicoPage() },
      // Portal público de facturas: sin sesión.
      { path: '/facturas/:eventId', element: FacturasPublicaPage() },
      // Portal público de dinámicas interactivas, revelación de Angelito y verificador SHA-256: sin sesión.
      { path: '/dinamicas/:eventId', element: DinamicasPublicPage() },
      { path: '/angelito/:token', element: AngelitoRevealPage() },
      { path: '/verificar', element: VerificarSorteoPage() },
      // Registro público de feria para la ruleta de premios en stand: sin sesión.
      { path: '/ruleta/:wheelId/registro', element: RuletaRegistroPublicoPage() },
      // El portal del proveedor: el enlace con su token es la credencial, sin sesión.
      { path: '/proveedores/:token', element: PortalProveedorPage() },
      { path: '/privacidad', element: PrivacidadPage() },
      {
        path: '/activar/:token',
        element: config.signupEnabled ? ActivarCuentaPage() : <Navigate to="/" replace />,
      },
      {
        path: '/app',
        element: <PortalLayout />,
        children: [{ index: true, element: PortalPage() }],
      },
      {
        element: <RequireRole role={ROLES.checkInWrite} />,
        children: [
          { path: '/scanner', element: PwaScannerPage() },
          { path: '/puerta/:eventId', element: PuertaPage() },
        ],
      },
      {
        // La pantalla del salón: sin marco, la maneja la consola del operador desde esta laptop.
        element: <RequireModule module="sorteo" />,
        children: [
          { path: '/proyector/:eventId', element: ProyectorPage() },
          { path: '/mensajes-proyector/:eventId', element: MensajesProyectorPage() },
          { path: '/ruleta/:wheelId', element: RuletaStandPage() },
          { path: '/ruleta/:wheelId/control', element: RuletaControlMovilPage() },
          { path: '/control/:eventId', element: ControlRemotoPage() },
          { path: '/pantalla-premio/:eventId', element: PantallaPremioPage() },
          { path: '/credenciales/:eventId/:vendorId', element: CredencialesProveedorPage() },
        ],
      },
      {
        element: <AppShell />,
        children: [
          {
            element: <RequireModule module="contactos" />,
            children: [{ path: '/contactos', element: ContactosPage() }],
          },
          {
            element: <RequireModule module="sorteo" />,
            children: [
              { path: '/convocatorias', element: ConvocatoriasDashboardPage() },
              // El detalle de una campaña se abre desde su evento.
              feature('convocatorias.events', [
                { path: '/convocatorias/eventos', element: ConvocatoriasEventosPage() },
                { path: '/convocatorias/eventos/:id', element: ConvocatoriaEventoPage() },
                {
                  path: '/convocatorias/eventos/:id/campanas/:campaignId',
                  element: CampanaDetallePage(),
                },
              ]),
              feature('convocatorias.campaigns', [
                { path: '/convocatorias/campanas', element: CampanasPage() },
              ]),
              feature('convocatorias.templates', [
                { path: '/convocatorias/plantillas', element: PlantillasConvocatoriaPage() },
              ]),
              feature('convocatorias.guests', [
                { path: '/convocatorias/invitados', element: InvitadosPage() },
                { path: '/convocatorias/invitados/:id', element: InvitadosEventoDetailPage() },
              ]),
              feature('convocatorias.check-in', [
                { path: '/convocatorias/checkin', element: CheckinPage() },
              ]),
            ],
          },
          {
            element: <RequireModule module="sorteo" />,
            children: [
              { path: '/sorteo', element: SorteoDashboardPage() },
              { path: '/eventos/:eventId/ruleta', element: RuletaConfigPage() },
              {
                path: '/eventos/:eventId/ruleta/:wheelId/seguimiento',
                element: RuletaSeguimientoPage(),
              },
              { path: '/eventos/:eventId/facturas', element: FacturasConsolaPage() },
              { path: '/eventos/:eventId/operacion', element: OperacionEventoPage() },
              { path: '/fidelidad', element: FidelidadPage() },
              { path: '/mensajes/:eventId', element: MensajesConsolaPage() },
              feature('sorteo.events', [
                { path: '/eventos', element: EventosSorteoPage() },
                { path: '/eventos/:id', element: EventoSorteoDetailPage() },
                // Las direcciones de antes siguen sirviendo.
                { path: '/sorteo/eventos', element: <Navigate to="/eventos" replace /> },
                { path: '/sorteo/eventos/:id', element: <RedirigirEvento /> },
              ]),
              feature('sorteo.raffles', [
                { path: '/sorteo/sorteos', element: SorteosListPage() },
                { path: '/sorteo/modulos/:modulo', element: ModuloPage() },
                { path: '/sorteo/sorteos/:eventId', element: SorteoDetailPage() },
                { path: '/sorteo/sorteos/:eventId/ejecutar', element: SorteoEjecucionPage() },
              ]),
              feature('sorteo.winners-history', [
                { path: '/sorteo/historial', element: HistorialGanadoresPage() },
              ]),
            ],
          },
          {
            // El hub abre con cualquiera de los roles de Administración; cada herramienta pide el suyo.
            element: <RequireRole role={ADMIN_ROLES} />,
            children: [
              { path: '/admin', element: AdminHubPage() },
              {
                element: <RequireRole role={ROLES.featureSwitchesWrite} />,
                children: [{ path: '/admin/feature-switches', element: FeatureSwitchesPage() }],
              },
              {
                element: <RequireRole role={ROLES.usersManage} />,
                children: [{ path: '/admin/usuarios', element: UsuariosPage() }],
              },
              {
                element: <RequireRole role={ROLES.platformAdmin} />,
                children: [
                  { path: '/admin/clientes', element: ClientesPage() },
                  { path: '/admin/demos', element: SolicitudesDemoPage() },
                  { path: '/admin/planes', element: SolicitudesPlanPage() },
                ],
              },
            ],
          },
          { path: '/configuracion', element: ConfiguracionPage() },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      {
        // El portal público y el registro existen solo con convocatorias encendido.
        element: <RequirePublicPortal />,
        children: [
          { path: '/registro/:id', element: PublicFormStandalonePage() },
          { path: '/publico/registro', element: RegistroInvitacionPage() },
          { path: '/publico/entrada/:qrCode', element: EntradaPage() },
          {
            path: '/publico',
            element: <PublicLayout />,
            children: [
              { path: 'eventos', element: PublicEventosListPage() },
              { path: 'eventos/:id', element: PublicEventoDetailPage() },
              { path: 'calendario', element: PublicCalendarioPage() },
              { path: 'baja', element: BajaPage() },
              { path: '*', element: <NotFoundPage /> },
            ],
          },
        ],
      },
    ],
  },
])

// Quien entró sin login por una página pública no ve las del personal sin pasar por Keycloak.
router.subscribe(({ location }) => requireLoginOutsidePublicPaths(location.pathname))

export function App() {
  return (
    <AuthProvider>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
        <AppToaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}
