// Mock: cuentas. Métodos de MockApiClient (se montan en el prototipo desde mockClient.ts).
import {
  AccountUser,
  AccountUserRole,
  AccountUsersResponse,
  ActivateAccountRequest,
  ActivateAccountResponse,
  ApiKey,
  CreateAccountUserRequest,
  CreateApiKeyRequest,
  CreatePlatformAccountRequest,
  CreatedApiKey,
  CreatedPlatformAccount,
  DemoRequest,
  DemoRequestInput,
  DemoRequestStatus,
  PlatformAccount,
  QuickRaffleInput,
  QuickRaffleResult,
  QuickRaffleStatus,
  QuickSplitInput,
  QuickSplitView,
  SignupRequest,
  SignupResponse,
  type FeatureSwitchResponse,
} from '../types'
import { ApiError } from '../client'
import { FORBIDDEN_MESSAGE, apiErrorCodeLabel } from '@/lib/labels'
import { getPlanDefinition } from '@/features/cuenta/planes'
import { currentMockIdentity } from '@/auth/mockIdentity'
import { ROLES } from '@/auth/roles'
import { leerCuentaActiva } from '@/auth/cuentaActiva'
import { leerReparto, sortearReparto } from './quickSplit'
import { rechazo, rechazoDeCampo } from './mockShared'
import type { MockApiClient } from './mockClient'

export const cuentasMock = {
  // ---------- Interruptores de funciones (crm-service) ----------

  /** La lectura anónima del portal público: las mismas filas, sin pedir rol. */
  async listPublicFeatureSwitches(this: MockApiClient): Promise<FeatureSwitchResponse[]> {
    await this.delay()
    return this.featureSwitches.map((row) => ({ ...row }))
  },

  // ---------- Cuentas (§9.3) ----------

  /**
   * Como el servicio: responde igual exista o no el correo. El enlace del correo vuelve en
   * `demoActivationPath` porque el modo demo no manda correos.
   */
  async signup(this: MockApiClient, body: SignupRequest): Promise<SignupResponse> {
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
  },

  async resendActivation(this: MockApiClient, email: string): Promise<SignupResponse> {
    await this.delay()
    const entry = Object.entries(this.pendingSignups).find(
      ([, p]) => p.email === email.trim().toLowerCase(),
    )
    if (!entry) return {}
    const [, pending] = entry
    return this.signup(pending)
  },

  async activateAccount(
    this: MockApiClient,
    { token, password }: ActivateAccountRequest,
  ): Promise<ActivateAccountResponse> {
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
  },

  async listApiKeys(this: MockApiClient): Promise<ApiKey[]> {
    await this.delay()
    this.assertUsersManage()
    return structuredClone(this.apiKeys)
  },

  async createApiKey(this: MockApiClient, body: CreateApiKeyRequest): Promise<CreatedApiKey> {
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
  },

  async revokeApiKey(this: MockApiClient, id: string): Promise<void> {
    await this.delay()
    this.assertUsersManage()
    const apiKey = this.apiKeys.find((k) => k.id === id)
    if (!apiKey) throw rechazo('API_KEY_NOT_FOUND', 404)
    apiKey.revokedAt ??= new Date().toISOString()
  },

  assertUsersManage(this: MockApiClient): void {
    if (!currentMockIdentity().roles.includes(ROLES.usersManage)) {
      throw new ApiError(FORBIDDEN_MESSAGE, 403)
    }
  },

  /** Como `AccountUserRoles.AssignableBy` del servicio. */
  assignableRoles(this: MockApiClient): AccountUserRole[] {
    const roles = currentMockIdentity().roles
    const out: AccountUserRole[] = ['opt_director', 'opt_coordinator', 'proyector', 'event_staff']
    if (roles.includes('account_admin') || roles.includes('central_admin'))
      out.unshift('account_admin')
    if (roles.includes('central_admin')) out.unshift('central_admin')
    return out
  },

  async listAccountUsers(this: MockApiClient): Promise<AccountUsersResponse> {
    await this.delay()
    this.assertUsersManage()
    return structuredClone({ users: this.accountUsers, assignableRoles: this.assignableRoles() })
  },

  async createAccountUser(this: MockApiClient, body: CreateAccountUserRequest): Promise<void> {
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
  },

  findAccountUser(this: MockApiClient, userId: string): AccountUser {
    const user = this.accountUsers.find((u) => u.id === userId)
    if (!user) throw rechazo('USER_NOT_FOUND', 404)
    return user
  },

  async setAccountUserEnabled(
    this: MockApiClient,
    userId: string,
    enabled: boolean,
  ): Promise<void> {
    await this.delay()
    this.assertUsersManage()
    const user = this.findAccountUser(userId)
    if (!enabled && userId === currentMockIdentity().sub) throw rechazo('USER_CANNOT_DISABLE_SELF')
    user.enabled = enabled
  },

  async resetAccountUserPassword(
    this: MockApiClient,
    userId: string,
    temporaryPassword: string,
  ): Promise<void> {
    await this.delay()
    this.assertUsersManage()
    this.findAccountUser(userId)
    if (temporaryPassword.length < 10) {
      throw rechazoDeCampo(
        'TemporaryPassword',
        'La contraseña temporal necesita al menos 10 caracteres.',
      )
    }
  },

  currentAccountRecord(this: MockApiClient): PlatformAccount {
    const active = leerCuentaActiva()
    if (active) {
      const found = this.platformAccounts.find((a) => a.id === active.id)
      if (found) return found
    }
    return this.platformAccounts[0]
  },

  assertPlatformAdmin(this: MockApiClient): void {
    if (!currentMockIdentity().roles.includes(ROLES.platformAdmin)) {
      throw new ApiError(FORBIDDEN_MESSAGE, 403)
    }
  },

  async quickRaffleStatus(this: MockApiClient): Promise<QuickRaffleStatus> {
    await this.delay()
    const next = (this.ultimoSorteoRapido ?? 0) + 24 * 3_600_000
    return this.ultimoSorteoRapido !== null && next > Date.now()
      ? { available: false, nextAvailableAt: new Date(next).toISOString() }
      : { available: true, nextAvailableAt: null }
  },

  /** Como `QuickRaffleService`: mismos topes, la trampa no gasta cupo, y el cupo se gasta al sortear. */
  async drawQuickRaffle(this: MockApiClient, body: QuickRaffleInput): Promise<QuickRaffleResult> {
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
  },

  async drawQuickSplit(this: MockApiClient, body: QuickSplitInput): Promise<QuickSplitView> {
    await this.delay()
    const r = sortearReparto(body)
    if ('error' in r) throw rechazo(r.error, r.error === 'QUICK_RAFFLE_LOCKED' ? 409 : 400)
    return r
  },

  async getQuickSplit(this: MockApiClient, id: string): Promise<QuickSplitView> {
    await this.delay()
    const r = leerReparto(id)
    if (!r) throw rechazo('QUICK_SPLIT_NOT_FOUND', 404)
    return r
  },

  /** Como `DemoRequestService`: la trampa llena contesta bien y no guarda; nombre, empresa y correo. */
  async createDemoRequest(this: MockApiClient, body: DemoRequestInput): Promise<void> {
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
  },

  async listDemoRequests(this: MockApiClient): Promise<DemoRequest[]> {
    await this.delay()
    this.assertPlatformAdmin()
    return structuredClone(this.solicitudesDemo)
  },

  async setDemoRequestStatus(
    this: MockApiClient,
    id: string,
    status: DemoRequestStatus,
  ): Promise<DemoRequest> {
    await this.delay()
    this.assertPlatformAdmin()
    const d = this.solicitudesDemo.find((x) => x.id === id)
    if (!d) throw rechazo('DEMO_REQUEST_NOT_FOUND', 404)
    d.status = status
    this.persistState()
    return structuredClone(d)
  },

  async listPlatformAccounts(this: MockApiClient): Promise<PlatformAccount[]> {
    await this.delay()
    this.assertPlatformAdmin()
    return structuredClone(this.platformAccounts.toSorted((a, b) => a.name.localeCompare(b.name)))
  },

  /** Como `PlatformAccountService.CreateAsync`: valida, rechaza el correo repetido y da una temporal. */
  async createPlatformAccount(
    this: MockApiClient,
    body: CreatePlatformAccountRequest,
  ): Promise<CreatedPlatformAccount> {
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
  },

  // shortcut: el canal en vivo del mock es un BroadcastChannel: une pestañas de este navegador, no
  // teléfonos (en modo http lo hace el servicio).
  canalRemoto(this: MockApiClient, eventId: string): BroadcastChannel | null {
    return typeof BroadcastChannel === 'undefined'
      ? null
      : new BroadcastChannel(`sorteo360.remoto.${eventId}`)
  },

  async publishScreenState(
    this: MockApiClient,
    eventId: string,
    state: Record<string, unknown>,
  ): Promise<void> {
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
  },

  async sendScreenCommand(
    this: MockApiClient,
    eventId: string,
    command: Record<string, unknown>,
  ): Promise<void> {
    this.assertRaffleRole(ROLES.rafflesDraw)
    const canal = this.canalRemoto(eventId)
    canal?.postMessage({ type: 'command', data: command })
    canal?.close()
  },

  openScreenStream(
    this: MockApiClient,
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
  },
}

export type CuentasMock = typeof cuentasMock
