// same origin when served by nginx (:8080); file:// falls back to the local load balancer
const API_BASE_URL = location.protocol === 'file:' ? 'http://localhost:8080' : '';

type Role = 'ADMIN' | 'TRAINER' | 'MEMBER';
type Page = 'dashboard' | 'members' | 'workouts' | 'checkins';

interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  member?: { id: string } | null;
}

interface Member {
  id: string;
  status: string;
  phone: string | null;
  birthDate?: string | null;
  user: { id: string; name: string; email: string };
}

interface Exercise {
  name: string;
  sets: number;
  reps: number;
  load?: number;
}

type Focus = 'FULL_BODY' | 'LOWER' | 'UPPER' | 'ARMS_CORE';

interface Workout {
  id: string;
  title: string;
  focus?: Focus;
  description?: string | null;
  exercises: Exercise[];
  trainerId: string;
  member?: { user?: { name?: string } };
  trainer?: { id?: string; name?: string };
  createdAt: string;
}

interface CheckIn {
  id: string;
  createdAt: string;
  memberId?: string;
  member?: { user?: { name?: string; email?: string } };
  recordedBy?: { id?: string; name?: string; role?: Role } | null;
}

interface ApiResponse<T> {
  data: T;
  meta?: { total?: number; page?: number; limit?: number; totalPages?: number };
}

interface ApiFailure {
  error?: { message?: string; details?: Array<{ field?: string; message?: string }> };
}

class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

/* ---------- elementos do html ---------- */
function el<T extends HTMLElement = HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Elemento não encontrado no HTML: #${id}`);
  return node as T;
}

const els = {
  sidebar: el('sidebar'),
  btnMenu: el<HTMLButtonElement>('btnMenu'),
  btnLogout: el<HTMLButtonElement>('btnLogout'),
  userCard: el('userCard'),
  userAvatar: el('userAvatar'),
  userName: el('userName'),
  userRole: el('userRole'),
  badgeRole: el('badgeRole'),
  instanceChip: el('instanceChip'),
  instanceName: el('instanceName'),
  navMembersLabel: el('navMembersLabel'),
  // auth
  authOverlay: el('authOverlay'),
  authTitle: el('authTitle'),
  authSubtitle: el('authSubtitle'),
  authForm: el<HTMLFormElement>('authForm'),
  authMode: el<HTMLInputElement>('authMode'),
  registerFields: el('registerFields'),
  authBtn: el<HTMLButtonElement>('authBtn'),
  switchText: el('switchText'),
  switchLink: el('switchLink'),
  authError: el('authError'),
  // páginas
  pages: {
    dashboard: el('pageDashboard'),
    members: el('pageMembers'),
    workouts: el('pageWorkouts'),
    checkins: el('pageCheckins'),
  } as Record<Page, HTMLElement>,
  pageTitle: el('pageTitle'),
  navItems: Array.from(document.querySelectorAll<HTMLElement>('.nav-item')),
  // dashboard
  statMembers: el('statMembers'),
  statMembersLabel: el('statMembersLabel'),
  statWorkouts: el('statWorkouts'),
  statWorkoutsLabel: el('statWorkoutsLabel'),
  statInstance: el('statInstance'),
  recentCheckins: el('recentCheckins'),
  weekChart: el('weekChart'),
  weekTotal: el('weekTotal'),
  calendarGrid: el('calendarGrid'),
  calendarTitle: el('calendarTitle'),
  profileMonth: el('profileMonth'),
  calPrev: el<HTMLButtonElement>('calPrev'),
  calNext: el<HTMLButtonElement>('calNext'),
  pageSub: el('pageSub'),
  // membros
  memberSearch: el<HTMLInputElement>('memberSearch'),
  memberStatus: el<HTMLSelectElement>('memberStatus'),
  membersBody: el<HTMLTableSectionElement>('membersBody'),
  btnNewMember: el<HTMLButtonElement>('btnNewMember'),
  // treinos
  workoutSearch: el<HTMLInputElement>('workoutSearch'),
  workoutsBody: el<HTMLTableSectionElement>('workoutsBody'),
  btnNewWorkout: el<HTMLButtonElement>('btnNewWorkout'),
  // check-ins
  checkinSearch: el<HTMLInputElement>('checkinSearch'),
  checkinsBody: el<HTMLTableSectionElement>('checkinsBody'),
  btnNewCheckin: el<HTMLButtonElement>('btnNewCheckin'),
  // modais
  overlay: el('overlay'),
  modal: el('modalForm'),
  btnCloseModal: el<HTMLButtonElement>('btnCloseModal'),
  modalTitle: el('modalTitle'),
  modalFields: el('modalFields'),
  formModal: el<HTMLFormElement>('formModal'),
  btnModalCancel: el<HTMLButtonElement>('btnModalCancel'),
  modalError: el('modalError'),
  checkinModal: el('modalCheckin'),
  checkinStaffField: el('checkinStaffField'),
  checkinSelf: el('checkinSelf'),
  memberEmail: el<HTMLInputElement>('memberEmail'),
  btnCloseCheckin: el<HTMLButtonElement>('btnCloseCheckin'),
  formCheckin: el<HTMLFormElement>('formCheckin'),
  btnCheckinCancel: el<HTMLButtonElement>('btnCheckinCancel'),
  checkinError: el('checkinError'),
  viewModal: el('modalView'),
  viewEyebrow: el('viewEyebrow'),
  viewTitle: el('viewTitle'),
  viewBody: el('viewBody'),
  btnCloseView: el<HTMLButtonElement>('btnCloseView'),
  toast: el('toast'),
};

const ui = {
  boot: el('boot'),
  bootText: el('bootText'),
  authPassword: el<HTMLInputElement>('authPassword'),
  authEmail: el<HTMLInputElement>('authEmail'),
  togglePassword: el<HTMLButtonElement>('togglePassword'),
  capsHint: el('capsHint'),
  cardMembers: el<HTMLButtonElement>('cardMembers'),
  cardWorkouts: el<HTMLButtonElement>('cardWorkouts'),
  cardCheckins: el<HTMLButtonElement>('cardCheckins'),
  cardInstance: el<HTMLButtonElement>('cardInstance'),
  statMembersHint: el('statMembersHint'),
  statWorkoutsHint: el('statWorkoutsHint'),
  statInstanceHint: el('statInstanceHint'),
  weekNote: el('weekNote'),
  recentNote: el('recentNote'),
  calendarNote: el('calendarNote'),
  calLegend: el('calLegend'),
  checkinDayChip: el('checkinDayChip'),
  checkinDayLabel: el('checkinDayLabel'),
  checkinDayClear: el<HTMLButtonElement>('checkinDayClear'),
  checkinPeriod: el<HTMLSelectElement>('checkinPeriod'),
  membersFoot: el('membersFoot'),
  workoutsFoot: el('workoutsFoot'),
  checkinsFoot: el('checkinsFoot'),
  dayTrack: el('dayTrack'),
  dayPrev: el<HTMLButtonElement>('dayPrev'),
  dayNext: el<HTMLButtonElement>('dayNext'),
  dayLabel: el('dayLabel'),
  dayLive: el('dayLive'),
  memberTabs: el('memberTabs'),
  workoutTabs: el('workoutTabs'),
  heatmap: el('heatmap'),
  heatPeak: el('heatPeak'),
  heatTitle: el('heatTitle'),
  heatNote: el('heatNote'),
};

/* ---------- estado ---------- */
let token = sessionStorage.getItem('token') || '';
let me: PublicUser | null = null;
let currentPage: Page = 'dashboard';
let modalSubmit: ((data: FormData) => Promise<void>) | null = null;
let workoutsCache: Workout[] = [];
let checkinsCache: CheckIn[] = [];
let checkinDay: Date | null = null; // filtro vindo do gráfico ou do calendário
const replicaHistory: string[] = [];
let toastTimer = 0;

const role = (): Role | null => me?.role ?? null;
const isStaff = (): boolean => role() === 'ADMIN' || role() === 'TRAINER';

/* ---------- helpers ---------- */
const ROLE_LABEL: Record<Role, string> = { ADMIN: 'Gestor', TRAINER: 'Treinador', MEMBER: 'Aluno' };
const STATUS_LABEL: Record<string, string> = { ACTIVE: 'Ativo', INACTIVE: 'Inativo', SUSPENDED: 'Suspenso' };

const svg = (body: string) =>
  `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

// one icon per role so staff and members are told apart at a glance
const ROLE_ICON: Record<Role, string> = {
  ADMIN: svg('<rect x="5" y="4" width="14" height="17.5" rx="2.5"/><rect x="8.5" y="2.2" width="7" height="4" rx="1.4" fill="currentColor" stroke="none"/><path d="M9 11.5h6M9 15.5h3.5"/>'),
  TRAINER: svg('<circle cx="8.5" cy="14.5" r="5.5"/><circle cx="8.5" cy="14.5" r="2" fill="currentColor" stroke="none"/><path d="M12.6 10.8 21 8.2v4.4l-6.6 1.2"/><path d="M5.5 9.3 4 5.5"/>'),
  MEMBER: svg('<rect x="2.5" y="5" width="19" height="14" rx="3"/><circle cx="8.5" cy="10.5" r="2.3" fill="currentColor" stroke="none"/><path d="M5.3 16c.5-1.6 1.7-2.5 3.2-2.5s2.7.9 3.2 2.5"/><path d="M14.5 10h4M14.5 14h3"/>'),
};

function roleTag(r: Role | undefined): string {
  if (!r) return '';
  return `<span class="role-tag role-${r.toLowerCase()}">${ROLE_ICON[r]}${ROLE_LABEL[r]}</span>`;
}

function skeletonRows(cols: number, rows = 5): string {
  const cell = '<td><span class="skeleton skeleton-text"></span></td>';
  return Array.from({ length: rows }, () => `<tr class="skeleton-row">${cell.repeat(cols)}</tr>`).join('');
}

function setBusy(button: HTMLButtonElement | null, busy: boolean): void {
  if (!button) return;
  button.disabled = busy;
  button.classList.toggle('is-loading', busy);
  button.setAttribute('aria-busy', String(busy));
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;



function show(target: HTMLElement, visible: boolean, display = 'block'): void {
  target.style.display = visible ? display : 'none';
}

function message(err: unknown): string {
  if (err instanceof Error && err.message) return err.message;
  return 'Erro inesperado. Tente novamente.';
}

type Notice = 'error' | 'warn' | 'info';
const NOTICE_ICON: Record<Notice, string> = {
  error: svg('<circle cx="12" cy="12" r="9"/><path d="M12 8v5"/><path d="M12 16.5h.01"/>'),
  warn: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  info: svg('<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/>'),
};

function showError(target: HTMLElement, msg: string, kind: Notice = 'error'): void {
  target.className = `msg ${kind}`;
  target.innerHTML = `${NOTICE_ICON[kind]}<span>${escapeHtml(msg)}</span>`;
  target.setAttribute('role', kind === 'error' ? 'alert' : 'status');
  show(target, true, 'flex');
}

function hideError(target: HTMLElement): void {
  target.textContent = '';
  show(target, false);
}

const wait = (ms: number) => new Promise((resolve) => { window.setTimeout(resolve, ms); });

// tela de transição: usada ao verificar a sessão, ao entrar e ao sair
function showBoot(text: string): void {
  ui.bootText.textContent = text;
  ui.boot.hidden = false;
}

function toast(msg: string, kind: 'ok' | 'error' = 'ok'): void {
  els.toast.textContent = msg;
  els.toast.className = `toast toast-${kind}`;
  els.toast.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { els.toast.hidden = true; }, 3500);
}

function escapeHtml(value: unknown): string {
  if (value == null) return '';
  const map: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value).replace(/[&<>"']/g, (c) => map[c] ?? c);
}

function formatDate(iso: string | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function relativeTime(iso: string): string {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return 'agora';
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.round(hours / 24);
  return `há ${days} ${days === 1 ? 'dia' : 'dias'}`;
}

function startOfDay(date = new Date()): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function startOfToday(): string {
  return startOfDay().toISOString();
}

// local yyyy-mm-dd, used to group check-ins by day
function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

const firstName = (name: string) => name.split(' ')[0] ?? name;
const initial = (name?: string) => (name || '?').charAt(0).toUpperCase();

function str(data: FormData, key: string): string {
  return String(data.get(key) ?? '').trim();
}

function setInstance(name: string | null): void {
  if (!name) return;
  els.instanceName.textContent = name;
  els.instanceChip.hidden = false;
}

async function api<T>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<ApiResponse<T>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}/api/v1${path}`, {
    method: opts.method ?? 'GET',
    headers,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  setInstance(res.headers.get('X-Instance'));

  if (res.status === 204) return { data: undefined as T };
  const payload = await res.json().catch(() => ({}));

  if (!res.ok) {
    const failure = payload as ApiFailure;
    const detail = failure.error?.details?.[0]?.message;
    const msg = failure.error?.message ?? `Erro ${res.status}`;
    // an expired token sends the user back to the login screen
    if (res.status === 401 && token) {
      clearAuth('Sua sessão expirou. Entre novamente.');
    }
    throw new ApiError(detail ? `${msg}: ${detail}` : msg, res.status);
  }
  return payload as ApiResponse<T>;
}

/* ---------- autenticação ---------- */
function setAuthMode(mode: 'login' | 'register'): void {
  const register = mode === 'register';
  els.authMode.value = mode;
  show(els.registerFields, register, 'flex');

  const nameInput = els.authForm.elements.namedItem('name') as HTMLInputElement | null;
  if (nameInput) {
    nameInput.disabled = !register;
    nameInput.required = register;
  }
  const password = els.authForm.elements.namedItem('password') as HTMLInputElement | null;
  if (password) password.autocomplete = register ? 'new-password' : 'current-password';

  els.authTitle.textContent = register ? 'Criar conta' : 'Entrar';
  els.authSubtitle.textContent = register ? 'Cadastro de aluno. Você entra como membro.' : 'Acesse o painel da academia.';
  els.authBtn.textContent = register ? 'Criar conta' : 'Entrar';
  els.switchText.textContent = register ? 'Já tem conta?' : 'Ainda não é aluno?';
  els.switchLink.textContent = register ? 'Entrar' : 'Criar conta';
  document.title = `${register ? 'Criar conta' : 'Entrar'} — Start Life Academia`;
  hideError(els.authError);
  setPasswordVisible(false);
  markInvalid(false);
}

function setPasswordVisible(visible: boolean): void {
  ui.authPassword.type = visible ? 'text' : 'password';
  ui.togglePassword.setAttribute('aria-pressed', String(visible));
  ui.togglePassword.setAttribute('aria-label', visible ? 'Ocultar senha' : 'Mostrar senha');
  ui.togglePassword.title = visible ? 'Ocultar senha' : 'Mostrar senha';
}

ui.togglePassword.addEventListener('click', () => {
  setPasswordVisible(ui.authPassword.type === 'password');
  // devolve o foco para continuar digitando sem perder a posição
  ui.authPassword.focus();
});

function markInvalid(invalid: boolean, fields: HTMLInputElement[] = [ui.authEmail, ui.authPassword]): void {
  [ui.authEmail, ui.authPassword].forEach((input) => input.removeAttribute('aria-invalid'));
  if (invalid) fields.forEach((input) => input.setAttribute('aria-invalid', 'true'));
}

[ui.authEmail, ui.authPassword].forEach((input) => input.addEventListener('input', () => {
  input.removeAttribute('aria-invalid');
}));

ui.authPassword.addEventListener('keydown', (e) => {
  ui.capsHint.hidden = !e.getModifierState('CapsLock');
});
ui.authPassword.addEventListener('blur', () => { ui.capsHint.hidden = true; });

function setAuthBusy(busy: boolean, label: string): void {
  els.authBtn.disabled = busy;
  els.authBtn.classList.toggle('is-busy', busy);
  els.authBtn.setAttribute('aria-busy', String(busy));
  els.authBtn.innerHTML = busy ? `<span class="spinner" aria-hidden="true"></span>${label}` : label;
  els.authForm.querySelectorAll('input').forEach((input) => { input.readOnly = busy; });
}

function shakeForm(): void {
  els.authForm.classList.remove('shake');
  void els.authForm.offsetWidth; // reinicia a animação se errar de novo
  els.authForm.classList.add('shake');
}

// traduz a falha em uma mensagem que diz o que fazer
function authFailure(err: unknown, mode: 'login' | 'register'): void {
  const status = err instanceof ApiError ? err.status : 0;
  if (status === 401) {
    showError(els.authError, 'E-mail ou senha incorretos. Confira os dados e tente de novo.');
    markInvalid(true);
    ui.authPassword.value = '';
    ui.authPassword.focus();
  } else if (status === 429) {
    showError(els.authError, 'Muitas tentativas seguidas. Espere alguns minutos antes de tentar de novo.', 'warn');
  } else if (status === 409) {
    showError(els.authError, 'Este e-mail já tem cadastro. Use "Entrar" para acessar.');
    markInvalid(true, [ui.authEmail]);
    ui.authEmail.focus();
  } else if (status === 0) {
    showError(els.authError, 'Sem conexão com o servidor. Verifique se a API está no ar e tente de novo.');
  } else {
    showError(els.authError, message(err));
    if (mode === 'register') markInvalid(true, [ui.authPassword]);
  }
  shakeForm();
}

els.switchLink.addEventListener('click', () => {
  setAuthMode(els.authMode.value === 'login' ? 'register' : 'login');
});

els.authForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideError(els.authError);
  markInvalid(false);
  const data = new FormData(els.authForm);
  const mode = els.authMode.value === 'register' ? 'register' : 'login';
  // the password goes exactly as typed (no trim)
  const password = String(data.get('password') ?? '');
  const body = mode === 'register'
    ? { name: str(data, 'name'), email: str(data, 'email'), password }
    : { email: str(data, 'email'), password };
  const idle = mode === 'register' ? 'Criar conta' : 'Entrar';

  setAuthBusy(true, mode === 'register' ? 'Criando conta…' : 'Verificando…');
  let res: ApiResponse<{ user: PublicUser; accessToken: string }>;
  try {
    res = await api<{ user: PublicUser; accessToken: string }>(`/auth/${mode}`, { method: 'POST', body });
  } catch (err) {
    setAuthBusy(false, idle);
    authFailure(err, mode);
    return;
  }

  const user = res.data.user;
  showBoot(`Entrando como ${firstName(user.name)}…`);
  els.authForm.reset();
  setAuthBusy(false, idle);
  // tempo mínimo para a transição ser percebida, mesmo com a api rápida
  await Promise.all([applyAuth(res.data.accessToken, user), wait(650)]);
  ui.boot.hidden = true;
  toast(mode === 'register'
    ? `Conta criada. Bem-vindo(a), ${firstName(user.name)}!`
    : `Olá, ${firstName(user.name)}. Você entrou como ${ROLE_LABEL[user.role].toLowerCase()}.`);
});

let expiryTimer = 0;

// reads exp from the jwt payload (no verification here, the api does that)
function tokenExpiry(jwt: string): number | null {
  try {
    const payload = JSON.parse(atob(jwt.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/'))) as { exp?: number };
    return payload.exp ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

function watchExpiry(jwt: string): void {
  window.clearTimeout(expiryTimer);
  const exp = tokenExpiry(jwt);
  if (!exp) return;
  expiryTimer = window.setTimeout(() => clearAuth('Sua sessão expirou. Entre novamente.'), Math.max(0, exp - Date.now()));
}

/* ---------- fundo do login: curvas de nível que reagem ao mouse ---------- */
const canvas = el<HTMLCanvasElement>('authCanvas');
const ctx = canvas.getContext('2d');
const brand = canvas.parentElement as HTMLElement;
const VIEW = { w: 1200, h: 1400 };
const GLOW_RADIUS = 230;
const PUSH_RADIUS = 150;

let sourceLines: number[][] = []; // pontos no espaço do svg
let screenLines: Float32Array[] = []; // mesmos pontos já na escala da tela
let logoZone = { x: 0, y: 0, rx: 0, ry: 0 };
const pointer = { x: 0, y: 0, inside: false };
const glow = { x: 0, y: 0, strength: 0, speed: 0 };
let canvasFrame = 0;
// 0 → 1 enquanto as curvas se desenham ao abrir o login
let reveal = 1;
let revealStart = -1;
const REVEAL_MS = 2200;

async function loadContours(): Promise<void> {
  try {
    const svg = await (await fetch('assets/topo.svg')).text();
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
    sourceLines = [...doc.querySelectorAll('path')].map((p) =>
      (p.getAttribute('d') ?? '').match(/-?\d+(\.\d+)?/g)?.map(Number) ?? []);
    layoutField();
  } catch {
    sourceLines = [];
  }
}

function layoutField(): void {
  const ratio = window.devicePixelRatio || 1;
  const box = canvas.getBoundingClientRect();
  canvas.width = Math.round(box.width * ratio);
  canvas.height = Math.round(box.height * ratio);

  // mesmo enquadramento do "slice" do svg: cobre a área toda, centralizado
  const scale = Math.max(box.width / VIEW.w, box.height / VIEW.h);
  const offsetX = (box.width - VIEW.w * scale) / 2;
  const offsetY = (box.height - VIEW.h * scale) / 2;
  screenLines = sourceLines.map((pts) => {
    const out = new Float32Array(pts.length);
    for (let i = 0; i < pts.length; i += 2) {
      out[i] = pts[i]! * scale + offsetX;
      out[i + 1] = pts[i + 1]! * scale + offsetY;
    }
    return out;
  });

  // área da logo e dos textos: as linhas somem ali para não brigar com a marca
  const parts = [...brand.children].filter((c) => c !== canvas).map((c) => c.getBoundingClientRect());
  if (parts.length) {
    const left = Math.min(...parts.map((r) => r.left)) - box.left;
    const right = Math.max(...parts.map((r) => r.right)) - box.left;
    const top = Math.min(...parts.map((r) => r.top)) - box.top;
    const bottom = Math.max(...parts.map((r) => r.bottom)) - box.top;
    logoZone = { x: (left + right) / 2, y: (top + bottom) / 2, rx: (right - left) / 2 + 70, ry: (bottom - top) / 2 + 60 };
  }
  wakeField();
}

function paintField(time: number): void {
  if (!ctx || !screenLines.length) return;
  const ratio = window.devicePixelRatio || 1;
  const still = reducedMotion();
  const push = (18 + Math.min(glow.speed, 40) * 0.9) * glow.strength;
  const sigma2 = 2 * PUSH_RADIUS * PUSH_RADIUS;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

  ctx.beginPath();
  const lines = screenLines.length;
  for (const [index, pts] of screenLines.entries()) {
    // cada curva começa um pouco depois da anterior e cresce do início para o fim
    const delay = (index / lines) * 0.5;
    const local = reveal >= 1 ? 1 : Math.min(1, Math.max(0, (reveal - delay) / 0.5));
    const visible = Math.floor((pts.length / 2) * (1 - (1 - local) ** 3)) * 2;
    if (visible < 4) continue;
    for (let i = 0; i < visible; i += 2) {
      let x = pts[i]!;
      let y = pts[i + 1]!;
      if (!still) {
        // respiração lenta das curvas, como relevo se mexendo
        x += Math.sin(time * 0.0004 + y * 0.006) * 4;
        y += Math.cos(time * 0.00035 + x * 0.005) * 4;
        // o mouse empurra as linhas para fora, mais forte quando se move rápido
        if (push > 0.1) {
          const dx = x - glow.x;
          const dy = y - glow.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < sigma2 * 4) {
            const dist = Math.sqrt(d2) || 1;
            const force = push * Math.exp(-d2 / sigma2);
            x += (dx / dist) * force;
            y += (dy / dist) * force;
          }
        }
      }
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  }

  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.stroke();

  if (glow.strength > 0.01) {
    // só as linhas mudam de cor: o mesmo traço repintado com gradiente no mouse
    const gradient = ctx.createRadialGradient(glow.x, glow.y, 0, glow.x, glow.y, GLOW_RADIUS);
    gradient.addColorStop(0, `rgba(2, 252, 4, ${0.9 * glow.strength})`);
    gradient.addColorStop(0.5, `rgba(2, 252, 4, ${0.35 * glow.strength})`);
    gradient.addColorStop(1, 'rgba(2, 252, 4, 0)');
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = gradient;
    ctx.stroke();
  }

  if (logoZone.rx) {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.translate(logoZone.x, logoZone.y);
    ctx.scale(logoZone.rx, logoZone.ry);
    const fade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    fade.addColorStop(0, 'rgba(0, 0, 0, 1)');
    fade.addColorStop(0.7, 'rgba(0, 0, 0, 1)');
    fade.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = fade;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function stepField(time: number): void {
  const still = reducedMotion();
  if (reveal < 1 && screenLines.length) {
    if (revealStart < 0) revealStart = time;
    reveal = still ? 1 : Math.min(1, (time - revealStart) / REVEAL_MS);
  }
  const prevX = glow.x;
  const prevY = glow.y;
  const ease = still ? 1 : 0.12;
  glow.x += (pointer.x - glow.x) * ease;
  glow.y += (pointer.y - glow.y) * ease;
  glow.speed += (Math.hypot(glow.x - prevX, glow.y - prevY) * 3 - glow.speed) * 0.1;
  glow.strength += ((pointer.inside ? 1 : 0) - glow.strength) * (still ? 1 : 0.06);
  paintField(time);

  const visible = els.authOverlay.style.display !== 'none';
  // com movimento reduzido só redesenha quando algo muda
  const idle = still && reveal >= 1 && Math.abs(pointer.x - glow.x) < 0.5 && Math.abs(pointer.y - glow.y) < 0.5;
  canvasFrame = visible && !idle ? requestAnimationFrame(stepField) : 0;
}

function wakeField(): void {
  if (!canvasFrame) canvasFrame = requestAnimationFrame(stepField);
}

function startField(): void {
  if (!reducedMotion()) {
    reveal = 0;
    revealStart = -1;
  }
  if (sourceLines.length) layoutField();
  else void loadContours();
}

brand.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  pointer.x = e.clientX - rect.left;
  pointer.y = e.clientY - rect.top;
  if (!pointer.inside) {
    // entra já no ponto do mouse, sem atravessar a tela
    glow.x = pointer.x;
    glow.y = pointer.y;
    pointer.inside = true;
  }
  wakeField();
});
brand.addEventListener('pointerleave', () => {
  pointer.inside = false;
  wakeField();
});
window.addEventListener('resize', () => {
  if (els.authOverlay.style.display !== 'none') layoutField();
});
brand.querySelector('img')?.addEventListener('load', () => {
  if (sourceLines.length) layoutField();
});

function finishBoot(): void {
  document.body.classList.remove('booting');
  ui.boot.hidden = true;
}

function applyAuth(newToken: string, user: PublicUser): Promise<void> {
  token = newToken;
  me = user;
  // session storage: the token dies with the tab
  sessionStorage.setItem('token', token);

  show(els.authOverlay, false);
  show(els.userCard, true, 'flex');
  els.userAvatar.textContent = initial(user.name || user.email);
  els.userName.textContent = user.name || user.email;
  els.userRole.innerHTML = roleTag(user.role);
  els.badgeRole.innerHTML = `${ROLE_ICON[user.role]}${ROLE_LABEL[user.role]}`;
  watchExpiry(newToken);
  els.navMembersLabel.textContent = isStaff() ? 'Membros' : 'Meu perfil';

  const page = applyRoute();
  showPage(page);
  syncUrl('replace');
  return loadPage(page);
}

function clearAuth(notice?: string, kind: Notice = 'warn'): void {
  token = '';
  me = null;
  window.clearTimeout(expiryTimer);
  sessionStorage.removeItem('token');
  closeModals();
  show(els.userCard, false);
  show(els.authOverlay, true, 'flex');
  setAuthMode('login');
  updatePermissions();
  if (notice) showError(els.authError, notice, kind);
  startField();
}

els.btnLogout.addEventListener('click', async () => {
  const name = me ? firstName(me.name) : '';
  els.btnLogout.disabled = true;
  showBoot('Saindo do sistema…');
  await wait(550);
  history.replaceState(null, '', '/');
  clearAuth(`Você saiu do sistema${name ? `, ${name}` : ''}. Até a próxima!`, 'info');
  els.btnLogout.disabled = false;
  ui.boot.hidden = true;
  ui.authEmail.focus();
});

async function restoreSession(): Promise<void> {
  const exp = token ? tokenExpiry(token) : null;
  if (!token || (exp && exp <= Date.now())) {
    clearAuth(token ? 'Sua sessão expirou. Entre novamente.' : undefined);
    finishBoot();
    return;
  }
  try {
    const res = await api<PublicUser>('/auth/me');
    await applyAuth(token, res.data);
  } catch {
    clearAuth();
  } finally {
    finishBoot();
  }
}

/* ---------- navegação / permissões ---------- */
const TITLES: Record<Page, string> = {
  dashboard: 'Início',
  members: 'Membros',
  workouts: 'Treinos',
  checkins: 'Presença',
};

const SUBTITLES: Record<Page, string> = {
  dashboard: '',
  members: 'Alunos cadastrados e situação da matrícula.',
  workouts: 'Fichas de treino montadas pelos treinadores.',
  checkins: 'Entradas registradas na recepção ou pelo próprio aluno.',
};

function updatePermissions(): void {
  const logged = !!token && !!me;
  show(els.btnLogout, logged, 'grid');
  show(els.btnNewMember, logged && role() === 'ADMIN', 'inline-flex');
  show(els.btnNewWorkout, logged && isStaff(), 'inline-flex');
  show(els.btnNewCheckin, logged, 'inline-flex');
  ui.memberTabs.hidden = !(logged && isStaff());
  show(els.memberSearch.parentElement as HTMLElement, logged && isStaff(), 'flex');
  show(els.checkinSearch.parentElement as HTMLElement, logged && isStaff(), 'flex');
}

function showPage(page: Page): void {
  currentPage = page;
  (Object.keys(els.pages) as Page[]).forEach((key) => show(els.pages[key], key === page));
  els.pageTitle.textContent = page === 'members' && !isStaff() ? 'Meu perfil' : TITLES[page];
  els.pageSub.textContent = SUBTITLES[page];
  document.title = `${page === 'members' && !isStaff() ? 'Meu perfil' : TITLES[page]} — Start Life Academia`;
  if (page === 'dashboard' && me) {
    els.pageTitle.textContent = `${greeting()}, ${firstName(me.name)}`;
    els.pageSub.textContent = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  }
  els.navItems.forEach((item) => {
    const active = item.dataset.page === page;
    item.classList.toggle('active', active);
    if (active) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  });
  els.sidebar.classList.remove('open');
  updatePermissions();
}

/* ---------- rotas: a página e os filtros ficam na url ---------- */
const PATHS: Record<Page, string> = { dashboard: '/', members: '/membros', workouts: '/treinos', checkins: '/presenca' };
const STATUS_SLUG: Record<string, string> = { ACTIVE: 'ativos', INACTIVE: 'inativos', SUSPENDED: 'suspensos' };
const PERIODS = ['hoje', '7dias', '30dias'];
const FOCUS_SLUG: Record<string, string> = { LOWER: 'inferiores', UPPER: 'superiores', ARMS_CORE: 'bracos-e-core', FULL_BODY: 'corpo-inteiro' };
const PAGE_SIZE = 20;
const listPage: Record<Page, number> = { dashboard: 1, members: 1, workouts: 1, checkins: 1 };

function pageFromPath(path: string): Page {
  const clean = path.replace(/\/+$/, '') || '/';
  return (Object.keys(PATHS) as Page[]).find((p) => PATHS[p] === clean) ?? 'dashboard';
}

function routeQuery(page: Page): URLSearchParams {
  const q = new URLSearchParams();
  const set = (key: string, value: string) => { if (value) q.set(key, value); };
  if (page === 'members' && isStaff()) {
    set('busca', els.memberSearch.value.trim());
    set('status', STATUS_SLUG[els.memberStatus.value] ?? '');
  }
  if (page === 'workouts') {
    set('busca', els.workoutSearch.value.trim());
    set('foco', FOCUS_SLUG[workoutFocus] ?? '');
  }
  if (page === 'checkins') {
    if (isStaff()) set('busca', els.checkinSearch.value.trim());
    if (checkinDay) set('dia', dayKey(checkinDay));
    else set('periodo', ui.checkinPeriod.value);
  }
  if (listPage[page] > 1) q.set('pagina', String(listPage[page]));
  return q;
}

const hasFilters = (page: Page) => [...routeQuery(page).keys()].some((k) => k !== 'pagina');

// push cria um passo no histórico (voltar funciona); replace só atualiza enquanto digita
function syncUrl(mode: 'push' | 'replace'): void {
  const query = routeQuery(currentPage).toString();
  const url = `${PATHS[currentPage]}${query ? `?${query}` : ''}`;
  if (url === location.pathname + location.search) return;
  if (mode === 'push') history.pushState(null, '', url);
  else history.replaceState(null, '', url);
}

// lê a url (link direto, recarregar, voltar/avançar) e aplica nos filtros
function applyRoute(): Page {
  const page = pageFromPath(location.pathname);
  const q = new URLSearchParams(location.search);
  const busca = (q.get('busca') ?? '').slice(0, 100);
  listPage[page] = Math.max(1, Math.floor(Number(q.get('pagina'))) || 1);
  if (page === 'members') {
    els.memberSearch.value = busca;
    els.memberStatus.value = Object.keys(STATUS_SLUG).find((k) => STATUS_SLUG[k] === q.get('status')) ?? '';
  }
  if (page === 'workouts') {
    els.workoutSearch.value = busca;
    workoutFocus = Object.keys(FOCUS_SLUG).find((k) => FOCUS_SLUG[k] === q.get('foco')) ?? '';
  }
  if (page === 'checkins') {
    els.checkinSearch.value = busca;
    const dia = q.get('dia') ?? '';
    checkinDay = /^\d{4}-\d{2}-\d{2}$/.test(dia) ? dayFromKey(dia) : null;
    const periodo = q.get('periodo') ?? '';
    ui.checkinPeriod.value = !checkinDay && PERIODS.includes(periodo) ? periodo : '';
  }
  return page;
}

function resetFilters(page: Page): void {
  listPage[page] = 1;
  if (page === 'members') { els.memberSearch.value = ''; els.memberStatus.value = ''; }
  if (page === 'workouts') { els.workoutSearch.value = ''; workoutFocus = ''; }
  if (page === 'checkins') { els.checkinSearch.value = ''; checkinDay = null; ui.checkinPeriod.value = ''; }
}

function goTo(page: Page): void {
  if (!token) return;
  showPage(page);
  syncUrl('push');
  void loadPage(page);
}

window.addEventListener('popstate', () => {
  if (!token) return;
  const page = applyRoute();
  showPage(page);
  void loadPage(page);
});

els.navItems.forEach((item) => {
  item.addEventListener('click', (e) => {
    // ctrl/cmd + clique continua abrindo em outra aba
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    const page = (item.dataset.page ?? 'dashboard') as Page;
    resetFilters(page);
    goTo(page);
  });
});

document.querySelectorAll<HTMLElement>('[data-goto]').forEach((link) => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    resetFilters(link.dataset.goto as Page);
    goTo(link.dataset.goto as Page);
  });
});

els.btnMenu.addEventListener('click', () => {
  const open = els.sidebar.classList.toggle('open');
  els.btnMenu.setAttribute('aria-expanded', String(open));
});

/* ---------- modais ---------- */
function openModal(title: string, fields: string, onSubmit: (data: FormData) => Promise<void>): void {
  els.modalTitle.textContent = title;
  els.modalFields.innerHTML = fields;
  modalSubmit = onSubmit;
  hideError(els.modalError);
  show(els.overlay, true, 'flex');
  show(els.modal, true, 'flex');
  els.modalFields.querySelector<HTMLElement>('input, select, textarea')?.focus();
}

function openView(eyebrow: string, title: string, body: string): void {
  els.viewEyebrow.textContent = eyebrow;
  els.viewTitle.textContent = title;
  els.viewBody.innerHTML = body;
  show(els.overlay, true, 'flex');
  show(els.viewModal, true, 'flex');
}

function closeModals(): void {
  [els.overlay, els.modal, els.checkinModal, els.viewModal].forEach((m) => show(m, false));
  modalSubmit = null;
}

els.overlay.addEventListener('click', closeModals);
[els.btnCloseModal, els.btnModalCancel, els.btnCloseCheckin, els.btnCheckinCancel, els.btnCloseView]
  .forEach((btn) => btn.addEventListener('click', closeModals));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeModals();
});

els.formModal.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideError(els.modalError);
  const submit = els.formModal.querySelector<HTMLButtonElement>('button[type="submit"]');
  setBusy(submit, true);
  try {
    if (modalSubmit) await modalSubmit(new FormData(els.formModal));
    closeModals();
  } catch (err) {
    showError(els.modalError, message(err));
  } finally {
    setBusy(submit, false);
  }
});

function field(name: string, label: string, input: string): string {
  return `<div class="field"><label for="f-${name}">${label}</label>${input.replace('<input', `<input id="f-${name}"`)
    .replace('<select', `<select id="f-${name}"`).replace('<textarea', `<textarea id="f-${name}"`)}</div>`;
}

/* ---------- início ---------- */
// junta páginas de 100 até cobrir o período (limite de segurança de 10 páginas)
async function fetchCheckins(from: Date, to?: Date): Promise<CheckIn[]> {
  const all: CheckIn[] = [];
  for (let page = 1; page <= 10; page++) {
    const params = new URLSearchParams({ limit: '100', page: String(page), from: from.toISOString() });
    if (to) params.set('to', to.toISOString());
    const res = await api<CheckIn[]>(`/check-ins?${params}`);
    all.push(...res.data);
    if (page >= (res.meta?.totalPages ?? 1)) break;
  }
  return all;
}

function countByDay(items: CheckIn[]): Map<string, number> {
  const byDay = new Map<string, number>();
  items.forEach((c) => {
    const key = dayKey(new Date(c.createdAt));
    byDay.set(key, (byDay.get(key) ?? 0) + 1);
  });
  return byDay;
}


const longDay = (d: Date) => d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
const shortDay = (d: Date) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// escala "redonda" para o eixo: 4, 6, 8, 10, 15, 20...
function niceMax(value: number): number {
  const steps = [4, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 80, 100];
  return steps.find((s) => s >= value) ?? Math.ceil(value / 50) * 50;
}

function renderWeek(byDay: Map<string, number>): void {
  const today = startOfDay();
  const dayAt = (back: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - back);
  const days = Array.from({ length: 7 }, (_, i) => dayAt(6 - i));
  const counts = days.map((d) => byDay.get(dayKey(d)) ?? 0);
  const total = counts.reduce((sum, n) => sum + n, 0);
  const previous = Array.from({ length: 7 }, (_, i) => byDay.get(dayKey(dayAt(13 - i))) ?? 0).reduce((s, n) => s + n, 0);
  const top = niceMax(Math.max(1, ...counts));
  const avg = total / 7;

  const change = previous ? Math.round(((total - previous) / previous) * 100) : null;
  const trend = change == null
    ? ''
    : `<span class="trend ${change > 0 ? 'up' : change < 0 ? 'down' : 'flat'}" title="Semana anterior: ${plural(previous, 'check-in', 'check-ins')}">${change > 0 ? '+' : change < 0 ? '−' : ''}${Math.abs(change)}% que a semana anterior</span>`;
  els.weekTotal.innerHTML = `<span class="pill">${plural(total, 'check-in', 'check-ins')}</span>${trend}`;

  const pct = (n: number) => `${(n / top) * 100}%`;
  const grid = [0, 0.5, 1].map((f) => `<span class="grid-line${f === 0 ? ' base' : ''}" style="bottom:${f * 100}%"></span>`).join('');
  const axis = [0, 0.5, 1].map((f) => `<span style="bottom:${f * 100}%">${Math.round(top * f)}</span>`).join('');
  const avgLine = total
    ? `<span class="week-avg" style="bottom:${pct(avg)}"><span>média ${avg.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}</span></span>`
    : '';
  const bars = days.map((d, i) => {
    const n = counts[i] ?? 0;
    const label = `${i === 6 ? 'Hoje' : longDay(d)}: ${plural(n, 'check-in', 'check-ins')}`;
    return `
      <button type="button" class="week-col${i === 6 ? ' today' : ''}${n ? '' : ' empty'}" data-day="${dayKey(d)}" aria-label="${label}. Abrir a presença deste dia.">
        <span class="week-count">${n}</span>
        <span class="week-bar" style="height:${n ? pct(n) : '4px'}"><span class="week-tip">${n ? 'ver quem treinou' : 'nenhuma entrada'}</span></span>
      </button>`;
  }).join('');
  const names = days.map((d, i) => `<span class="${i === 6 ? 'today' : ''}">${i === 6 ? 'hoje' : d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')}<strong>${d.getDate()}</strong></span>`).join('');

  els.weekChart.innerHTML = `
    <div class="chart">
      <div class="chart-y" aria-hidden="true">${axis}</div>
      <div class="chart-plot">${grid}<div class="chart-bars">${bars}</div>${avgLine}</div>
      <div class="chart-days" aria-hidden="true">${names}</div>
    </div>`;
}

/* ---------- check-ins por dia: carrossel ---------- */
const DAY_SPAN = 14;
let dayCounts: number[] = []; // índice 0 = 13 dias atrás, último = hoje

function dayTitle(date: Date, back: number): string {
  if (back === 0) return 'Check-ins hoje';
  if (back === 1) return 'Check-ins ontem';
  return `Check-ins ${date.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')}, ${date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`;
}

function renderDays(byDay: Map<string, number>): void {
  const today = startOfDay();
  const dates = Array.from({ length: DAY_SPAN }, (_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - (DAY_SPAN - 1 - i)));
  dayCounts = dates.map((d) => byDay.get(dayKey(d)) ?? 0);
  ui.dayTrack.innerHTML = dates.map((d, i) => {
    const n = dayCounts[i] ?? 0;
    const before = i > 0 ? dayCounts[i - 1] ?? 0 : null;
    const back = DAY_SPAN - 1 - i;
    const diff = before == null ? '' : n === before ? `Igual ao dia anterior (${before})` : `${n > before ? '+' : '−'}${Math.abs(n - before)} em relação ao dia anterior (${before})`;
    return `
      <button type="button" class="day-slide" data-day="${dayKey(d)}" data-title="${escapeHtml(dayTitle(d, back))}" aria-label="${escapeHtml(dayTitle(d, back))}: ${n}. Abrir a presença deste dia." tabindex="-1">
        <span class="stat-value">${n}</span>
        <span class="stat-hint">${diff || 'Primeiro dia do período'}</span>
      </button>`;
  }).join('');
  // começa em hoje (o último)
  ui.dayTrack.scrollLeft = ui.dayTrack.scrollWidth;
  syncDay();
}

function currentDayIndex(): number {
  const width = ui.dayTrack.clientWidth || 1;
  return Math.min(DAY_SPAN - 1, Math.max(0, Math.round(ui.dayTrack.scrollLeft / width)));
}

let lastDayIndex = -1;
function syncDay(): void {
  const index = currentDayIndex();
  const slide = ui.dayTrack.children[index] as HTMLElement | undefined;
  if (!slide) return;
  ui.dayLabel.textContent = slide.dataset.title ?? '';
  ui.dayPrev.disabled = index <= 0;
  ui.dayNext.disabled = index >= DAY_SPAN - 1;
  [...ui.dayTrack.children].forEach((s, i) => (s as HTMLElement).tabIndex = i === index ? 0 : -1);
  if (index !== lastDayIndex && lastDayIndex !== -1) {
    ui.dayLive.textContent = `${slide.dataset.title}: ${dayCounts[index] ?? 0}`;
  }
  lastDayIndex = index;
}

function goDay(index: number): void {
  const target = Math.min(DAY_SPAN - 1, Math.max(0, index));
  ui.dayTrack.scrollTo({ left: target * ui.dayTrack.clientWidth, behavior: reducedMotion() ? 'auto' : 'smooth' });
}

let dayScrollTimer = 0;
ui.dayTrack.addEventListener('scroll', () => {
  window.clearTimeout(dayScrollTimer);
  dayScrollTimer = window.setTimeout(syncDay, 60);
}, { passive: true });
ui.dayPrev.addEventListener('click', () => goDay(currentDayIndex() - 1));
ui.dayNext.addEventListener('click', () => goDay(currentDayIndex() + 1));
ui.dayTrack.addEventListener('keydown', (e) => {
  const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };
  if (e.key in moves) { e.preventDefault(); goDay(currentDayIndex() + (moves[e.key] ?? 0)); }
  if (e.key === 'Home') { e.preventDefault(); goDay(0); }
  if (e.key === 'End') { e.preventDefault(); goDay(DAY_SPAN - 1); }
});

// arrastar com o mouse (no toque a rolagem nativa já faz isso)
const drag = { active: false, moved: false, startX: 0, startLeft: 0 };
ui.dayTrack.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse' || e.button !== 0) return;
  drag.active = true;
  drag.moved = false;
  drag.startX = e.clientX;
  drag.startLeft = ui.dayTrack.scrollLeft;
});
window.addEventListener('pointermove', (e) => {
  if (!drag.active) return;
  const dx = e.clientX - drag.startX;
  if (Math.abs(dx) > 4) {
    drag.moved = true;
    ui.dayTrack.classList.add('is-dragging');
  }
  if (drag.moved) ui.dayTrack.scrollLeft = drag.startLeft - dx;
});
window.addEventListener('pointerup', () => {
  if (!drag.active) return;
  drag.active = false;
  if (!drag.moved) return;
  ui.dayTrack.classList.remove('is-dragging');
  const width = ui.dayTrack.clientWidth || 1;
  const delta = (ui.dayTrack.scrollLeft - drag.startLeft) / width;
  // um arrasto curto já troca de dia
  const base = Math.round(drag.startLeft / width);
  goDay(Math.abs(delta) > 0.15 ? base + Math.sign(delta) : base);
});
// clique depois de arrastar não abre a presença
ui.dayTrack.addEventListener('click', (e) => {
  if (drag.moved) { e.preventDefault(); e.stopPropagation(); drag.moved = false; return; }
  const slide = (e.target as HTMLElement).closest<HTMLElement>('[data-day]');
  if (slide?.dataset.day) openCheckinsOn(dayFromKey(slide.dataset.day));
}, true);
window.addEventListener('resize', () => {
  if (lastDayIndex >= 0) ui.dayTrack.scrollLeft = lastDayIndex * ui.dayTrack.clientWidth;
});

function dayFromKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y ?? 0, (m ?? 1) - 1, d ?? 1);
}

// gráfico e calendário levam para a presença já filtrada pelo dia
function openCheckinsOn(day: Date | null, search = ''): void {
  resetFilters('checkins');
  checkinDay = day;
  els.checkinSearch.value = search;
  goTo('checkins');
}

els.weekChart.addEventListener('click', (e) => {
  const col = (e.target as HTMLElement).closest<HTMLElement>('[data-day]');
  if (col?.dataset.day) openCheckinsOn(dayFromKey(col.dataset.day));
});

let calendarOffset = 0;

// one request per month shown, so the calendar can go back in time
async function renderCalendar(): Promise<void> {
  const today = startOfDay();
  const first = new Date(today.getFullYear(), today.getMonth() + calendarOffset, 1);
  const next = new Date(first.getFullYear(), first.getMonth() + 1, 1);
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const heads = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

  const byDay = new Map<string, number>();
  try {
    const params = new URLSearchParams({ limit: '100', from: first.toISOString(), to: new Date(next.getTime() - 1).toISOString() });
    (await api<CheckIn[]>(`/check-ins?${params}`)).data.forEach((c) => {
      const key = dayKey(new Date(c.createdAt));
      byDay.set(key, (byDay.get(key) ?? 0) + 1);
    });
  } catch {
    // calendar stays empty, the rest of the dashboard still works
  }

  const staff = isStaff();
  const peak = Math.max(1, ...byDay.values());
  let monthCount = 0;
  const cells = Array.from({ length: daysInMonth }, (_, i) => {
    const date = new Date(first.getFullYear(), first.getMonth(), i + 1);
    const n = byDay.get(dayKey(date)) ?? 0;
    if (n) monthCount++;
    const isToday = date.getTime() === today.getTime();
    if (date > today) return `<span class="cal-day future" aria-hidden="true">${i + 1}</span>`;
    // intensidade relativa ao dia mais cheio do mês
    const level = n ? Math.min(3, Math.ceil((n / peak) * 3)) : 0;
    const classes = ['cal-day', n && 'on', level && `lvl-${staff ? level : 3}`, isToday && 'today'].filter(Boolean).join(' ');
    const label = `${longDay(date)}: ${plural(n, 'check-in', 'check-ins')}`;
    const tip = staff ? plural(n, 'check-in', 'check-ins') : (n ? 'você treinou' : 'sem treino');
    return `<button type="button" class="${classes}" data-day="${dayKey(date)}" aria-label="${label}"><span aria-hidden="true">${i + 1}</span><span class="tip">${shortDay(date)}: ${tip}</span></button>`;
  });

  const monthName = first.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  els.calendarTitle.textContent = monthName.charAt(0).toUpperCase() + monthName.slice(1);
  els.calendarGrid.innerHTML = heads.map((h) => `<span class="cal-head" aria-hidden="true">${h}</span>`).join('')
    + '<span></span>'.repeat(first.getDay())
    + cells.join('');
  els.calNext.disabled = calendarOffset >= 0;
  const days = plural(monthCount, 'dia', 'dias');
  els.profileMonth.textContent = staff ? `${days} com check-in neste mês` : `${days} de treino neste mês`;
}

els.calendarGrid.addEventListener('click', (e) => {
  const day = (e.target as HTMLElement).closest<HTMLElement>('[data-day]');
  if (day?.dataset.day) openCheckinsOn(dayFromKey(day.dataset.day));
});
els.calPrev.addEventListener('click', () => { calendarOffset--; void renderCalendar(); });
els.calNext.addEventListener('click', () => {
  if (calendarOffset < 0) { calendarOffset++; void renderCalendar(); }
});

// cards: cada um leva para a lista que explica o número
ui.cardMembers.addEventListener('click', () => {
  if (isStaff()) {
    resetFilters('members');
    els.memberStatus.value = 'ACTIVE';
    goTo('members');
  } else {
    openCheckinsOn(null);
  }
});
ui.cardWorkouts.addEventListener('click', () => {
  resetFilters('workouts');
  goTo('workouts');
});

// chama o /health de novo para ver o balanceamento acontecendo
async function pingReplica(): Promise<void> {
  ui.cardInstance.classList.add('is-pinging');
  ui.cardInstance.setAttribute('aria-busy', 'true');
  try {
    const res = await fetch(`${API_BASE_URL}/health`, { cache: 'no-store' });
    const body = await res.json() as { instance?: string };
    const name = body.instance ?? '—';
    setInstance(res.headers.get('X-Instance') ?? name);
    els.statInstance.textContent = name;
    replicaHistory.unshift(name);
    replicaHistory.length = Math.min(replicaHistory.length, 4);
    const before = replicaHistory.slice(1);
    const distinct = new Set(replicaHistory).size;
    ui.statInstanceHint.textContent = before.length
      ? `Antes: ${before.join(', ')}. ${plural(distinct, 'réplica diferente', 'réplicas diferentes')}.`
      : 'Clique para chamar a API de novo';
  } catch {
    els.statInstance.textContent = 'offline';
    ui.statInstanceHint.textContent = 'A API não respondeu. Tente de novo.';
  } finally {
    ui.cardInstance.classList.remove('is-pinging');
    ui.cardInstance.setAttribute('aria-busy', 'false');
  }
}
ui.cardInstance.addEventListener('click', () => { void pingReplica(); });

els.recentCheckins.addEventListener('click', (e) => {
  const item = (e.target as HTMLElement).closest<HTMLElement>('[data-member]');
  if (item) openCheckinsOn(null, isStaff() ? item.dataset.member ?? '' : '');
  if ((e.target as HTMLElement).closest('[data-new-checkin]')) openCheckin();
});

async function loadDashboard(): Promise<void> {
  const staff = isStaff();
  const trainer = role() === 'TRAINER';
  els.statMembersLabel.textContent = staff ? 'Membros ativos' : 'Minhas presenças';
  els.statWorkoutsLabel.textContent = trainer ? 'Treinos criados por você' : staff ? 'Treinos cadastrados' : 'Meus treinos';
  ui.cardMembers.setAttribute('aria-label', staff ? 'Membros ativos: abrir a lista filtrada por ativos' : 'Minhas presenças: abrir meu histórico');
  ui.cardWorkouts.setAttribute('aria-label', 'Treinos: abrir a lista de treinos');
  ui.cardInstance.setAttribute('aria-label', 'Réplica que respondeu: chamar a API de novo para ver o balanceamento');
  ui.weekNote.textContent = staff ? 'Clique em um dia para ver quem treinou.' : 'Clique em um dia para ver suas entradas.';
  ui.recentNote.textContent = staff ? 'Clique em um aluno para ver as entradas dele.' : 'Suas entradas mais recentes.';
  ui.calendarNote.textContent = staff ? 'Quanto mais verde, mais check-ins no dia.' : 'Dias em verde são os dias em que você treinou.';
  ui.calLegend.hidden = !staff;

  const today = startOfDay();
  const since = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (DAY_SPAN - 1));

  // skeletons while the requests are in flight
  const stats = document.querySelector<HTMLElement>('.stats');
  stats?.classList.add('is-loading');
  els.recentCheckins.innerHTML = '<li class="skeleton-row"><span class="skeleton skeleton-avatar"></span><span class="skeleton skeleton-text"></span></li>'.repeat(4);

  const [first, workouts, history, health, everyone] = await Promise.allSettled([
    staff ? api<Member[]>('/members?status=ACTIVE&limit=1') : api<CheckIn[]>('/check-ins?limit=1'),
    api<Workout[]>('/workouts?limit=1'),
    fetchCheckins(since),
    fetch(`${API_BASE_URL}/health`).then((r) => r.json() as Promise<{ instance?: string }>),
    staff ? api<Member[]>('/members?limit=1') : Promise.reject(new Error('membro')),
  ]);

  const count = (r: PromiseSettledResult<ApiResponse<unknown[]>>): number | null =>
    r.status === 'fulfilled' ? r.value.meta?.total ?? r.value.data.length : null;
  const fmt = (n: number | null) => (n == null ? '—' : String(n));

  const items = history.status === 'fulfilled' ? history.value : [];
  const byDay = countByDay(items);
  const weekStart = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6);
  const weekItems = items.filter((c) => new Date(c.createdAt) >= weekStart);

  stats?.classList.remove('is-loading');
  const firstCount = count(first as PromiseSettledResult<ApiResponse<unknown[]>>);
  const allMembers = count(everyone as PromiseSettledResult<ApiResponse<unknown[]>>);
  els.statMembers.textContent = fmt(firstCount);
  els.statWorkouts.textContent = fmt(count(workouts));
  els.statInstance.textContent = health.status === 'fulfilled' ? health.value.instance ?? '—' : 'offline';
  if (health.status === 'fulfilled' && health.value.instance) {
    replicaHistory.length = 0;
    replicaHistory.push(health.value.instance);
  }

  ui.statMembersHint.textContent = staff
    ? (allMembers != null ? `de ${plural(allMembers, 'aluno cadastrado', 'alunos cadastrados')}` : 'Ver lista de membros')
    : `${plural(weekItems.length, 'entrada', 'entradas')} nos últimos 7 dias`;
  ui.statWorkoutsHint.textContent = staff ? 'Abrir as fichas de treino' : 'Ver exercícios, séries e cargas';
  ui.statInstanceHint.textContent = 'Clique para chamar a API de novo';

  renderDays(byDay);
  renderWeek(byDay);
  calendarOffset = 0;
  void renderCalendar();

  const chevron = svg('<path d="m9 18 6-6-6-6"/>').replace('class="icon"', 'class="icon chev"');
  els.recentCheckins.innerHTML = items.length
    ? items.slice(0, 6).map((c) => {
        const name = c.member?.user?.name ?? 'Membro';
        return `
        <li>
          <button type="button" class="activity-item" data-member="${escapeHtml(name)}" aria-label="${escapeHtml(name)}, ${relativeTime(c.createdAt)}. Ver entradas.">
            <span class="avatar" aria-hidden="true">${escapeHtml(initial(name))}</span>
            <span class="activity-text"><strong>${escapeHtml(name)}</strong>
              ${c.recordedBy && c.recordedBy.role !== 'MEMBER'
                ? `<span class="muted">registrado por ${escapeHtml(c.recordedBy.name)}</span> ${roleTag(c.recordedBy.role)}`
                : '<span class="muted">registrou a própria presença</span>'}</span>
            <time class="activity-time" datetime="${escapeHtml(c.createdAt)}" title="${formatDate(c.createdAt)}">${relativeTime(c.createdAt)}</time>
            ${chevron}
          </button>
        </li>`;
      }).join('')
    : '<li class="empty"><span>Nenhum check-in nos últimos dias.</span><button type="button" class="btn btn-sm" data-new-checkin>Registrar presença</button></li>';
}

/* ---------- listas: busca no backend, contagem e paginação ---------- */
const listSeq: Record<Page, number> = { dashboard: 0, members: 0, workouts: 0, checkins: 0 };
const LIST_UI: Record<Exclude<Page, 'dashboard'>, { body: HTMLElement; foot: HTMLElement; search: HTMLInputElement; noun: [string, string]; skeleton: (n: number) => string }> = {
  members: { body: els.membersBody, foot: ui.membersFoot, search: els.memberSearch, noun: ['aluno', 'alunos'], skeleton: (n) => skeletonRows(n) },
  workouts: { body: els.workoutsBody, foot: ui.workoutsFoot, search: els.workoutSearch, noun: ['treino', 'treinos'], skeleton: () => '<div class="skeleton-card skeleton-row"><span class="skeleton"></span><span class="skeleton skeleton-text"></span><span class="skeleton skeleton-text"></span></div>'.repeat(6) },
  checkins: { body: els.checkinsBody, foot: ui.checkinsFoot, search: els.checkinSearch, noun: ['check-in', 'check-ins'], skeleton: () => '<div class="skeleton-day skeleton-row"><span class="skeleton skeleton-text"></span><span class="skeleton skeleton-text"></span><span class="skeleton skeleton-text"></span></div>'.repeat(2) },
};

// primeira carga mostra skeleton; as seguintes só esmaecem a tabela, sem piscar
function beginList(page: Exclude<Page, 'dashboard'>, cols: number): number {
  const { body, skeleton } = LIST_UI[page];
  const panel = body.closest('.table-panel, .list-panel');
  const fresh = !body.querySelector(':scope > :not(.skeleton-row)');
  if (fresh) body.innerHTML = skeleton(cols);
  else panel?.classList.add('is-refreshing');
  return ++listSeq[page];
}

function endList(page: Exclude<Page, 'dashboard'>): void {
  LIST_UI[page].body.closest('.table-panel, .list-panel')?.classList.remove('is-refreshing');
  LIST_UI[page].search.parentElement?.classList.remove('is-searching');
}

const isCurrent = (page: Page, seq: number) => listSeq[page] === seq;

function highlight(text: string | null | undefined, term: string): string {
  const safe = escapeHtml(text);
  if (!term || !text) return safe;
  const at = text.toLowerCase().indexOf(term.toLowerCase());
  if (at < 0) return safe;
  return `${escapeHtml(text.slice(0, at))}<mark>${escapeHtml(text.slice(at, at + term.length))}</mark>${escapeHtml(text.slice(at + term.length))}`;
}

function emptyRow(page: Exclude<Page, 'dashboard'>, cols: number, text: string): string {
  const term = LIST_UI[page].search.value.trim();
  const detail = term ? `${text.replace(/\.$/, '')} para “${escapeHtml(term)}”.` : text;
  const clear = hasFilters(page) ? '<button type="button" class="btn btn-sm" data-clear-filters>Limpar filtros</button>' : '';
  if (LIST_UI[page].body.tagName !== 'TBODY') return `<div class="${page === 'workouts' ? 'grid-empty' : 'empty-state'}"><p>${detail}</p>${clear}</div>`;
  return `<tr><td colspan="${cols}" class="empty"><p>${detail}</p>${clear}</td></tr>`;
}

function renderFoot(page: Exclude<Page, 'dashboard'>, meta: ApiResponse<unknown>['meta'], shown: number): void {
  const { foot, noun } = LIST_UI[page];
  const total = meta?.total ?? shown;
  if (!total || !shown) { foot.innerHTML = ''; return; }
  const current = meta?.page ?? 1;
  const pages = meta?.totalPages ?? 1;
  const start = (current - 1) * (meta?.limit ?? PAGE_SIZE) + 1;
  const left = svg('<path d="m15 18-6-6 6-6"/>');
  const right = svg('<path d="m9 18 6-6-6-6"/>');
  foot.innerHTML = `
    <span aria-live="polite">${start}–${start + shown - 1} de ${plural(total, noun[0], noun[1])}${hasFilters(page) ? ' com estes filtros' : ''}</span>
    ${pages > 1 ? `<div class="pager" role="navigation" aria-label="Paginação">
      <button type="button" class="icon-btn" data-to="${current - 1}" ${current <= 1 ? 'disabled' : ''} aria-label="Página anterior">${left}</button>
      <span>Página ${current} de ${pages}</span>
      <button type="button" class="icon-btn" data-to="${current + 1}" ${current >= pages ? 'disabled' : ''} aria-label="Próxima página">${right}</button>
    </div>` : ''}`;
}

(['members', 'workouts', 'checkins'] as const).forEach((page) => {
  const { foot, search } = LIST_UI[page];
  foot.addEventListener('click', (e) => {
    const button = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-to]');
    if (!button || button.disabled) return;
    listPage[page] = Number(button.dataset.to);
    syncUrl('push');
    void loadPage(page);
    foot.closest('.table-panel, .list-panel')?.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' });
  });
  // digitar busca no backend depois de uma pausa curta; a url acompanha
  search.addEventListener('input', () => {
    if (!token) return;
    search.parentElement?.classList.add('is-searching');
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => {
      listPage[page] = 1;
      syncUrl('replace');
      void loadPage(page);
    }, 320);
  });
});

let searchTimer = 0;

[els.membersBody, els.workoutsBody, els.checkinsBody].forEach((body) => body.addEventListener('click', (e) => {
  if (!(e.target as HTMLElement).closest('[data-clear-filters]')) return;
  resetFilters(currentPage);
  syncUrl('push');
  void loadPage(currentPage);
}));

// "/" leva para a busca da página aberta
document.addEventListener('keydown', (e) => {
  if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
  const tag = (e.target as HTMLElement).tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || currentPage === 'dashboard') return;
  const input = LIST_UI[currentPage].search;
  if (input.offsetParent === null) return;
  e.preventDefault();
  input.focus();
  input.select();
});

/* ---------- indicadores no topo das listas ---------- */
interface Seg { value: string; label: string; mark: string }

function renderSegs(target: HTMLElement, segs: Seg[], active: string, counts: Array<number | null>): void {
  target.innerHTML = segs.map((s, i) => `
    <button type="button" class="seg-card" data-seg="${s.value}" aria-pressed="${s.value === active}">
      <span class="seg-top">${s.mark}${s.label}</span>
      <span class="seg-count">${counts[i] ?? '—'}</span>
    </button>`).join('');
}

// as contagens respeitam a busca digitada, para os números baterem com a lista
async function segCounts(path: string, key: string, values: string[], extra: URLSearchParams): Promise<Array<number | null>> {
  const results = await Promise.allSettled(values.map((v) => {
    const q = new URLSearchParams(extra);
    q.set('limit', '1');
    if (v) q.set(key, v);
    return api<unknown[]>(`${path}?${q}`);
  }));
  return results.map((r) => (r.status === 'fulfilled' ? r.value.meta?.total ?? r.value.data.length : null));
}

const MEMBER_SEGS: Seg[] = [
  { value: '', label: 'Todos', mark: '<span class="seg-dot all"></span>' },
  { value: 'ACTIVE', label: 'Ativos', mark: '<span class="seg-dot active"></span>' },
  { value: 'INACTIVE', label: 'Inativos', mark: '<span class="seg-dot inactive"></span>' },
  { value: 'SUSPENDED', label: 'Suspensos', mark: '<span class="seg-dot suspended"></span>' },
];

const FOCUS_LABEL: Record<Focus, string> = { FULL_BODY: 'Corpo inteiro', LOWER: 'Inferiores', UPPER: 'Superiores', ARMS_CORE: 'Braços e core' };
const FOCUS_TEXT: Record<Focus, string> = {
  FULL_BODY: 'corpo inteiro',
  LOWER: 'pernas e glúteos',
  UPPER: 'peito, costas e ombros',
  ARMS_CORE: 'braços e abdômen',
};

// figura do corpo com a região trabalhada em verde
function bodyArt(focus: Focus, size = ''): string {
  const on = (parts: Focus[]) => (parts.includes(focus) || focus === 'FULL_BODY' ? ' on' : '');
  return `<svg viewBox="0 0 120 140" ${size} aria-hidden="true">
    <circle class="body-head" cx="60" cy="14" r="10"/>
    <path class="body-part${on(['UPPER'])}" d="M39 30Q60 23 81 30L79 55Q60 60 41 55Z"/>
    <path class="body-part${on(['ARMS_CORE'])}" d="M43 58Q60 63 77 58L74 81Q60 86 46 81Z"/>
    <path class="body-part${on(['ARMS_CORE', 'UPPER'])}" d="M36 31Q27 34 26 47L23 76Q26 80 30 77L35 51Z"/>
    <path class="body-part${on(['ARMS_CORE', 'UPPER'])}" d="M84 31Q93 34 94 47L97 76Q94 80 90 77L85 51Z"/>
    <path class="body-part${on(['LOWER'])}" d="M46 85Q52 88 59 87L57 134Q52 137 48 134Z"/>
    <path class="body-part${on(['LOWER'])}" d="M61 87Q68 88 74 85L72 134Q68 137 63 134Z"/>
  </svg>`;
}

const WORKOUT_SEGS: Seg[] = [
  { value: '', label: 'Todos', mark: '<span class="seg-dot all"></span>' },
  ...(['LOWER', 'UPPER', 'ARMS_CORE', 'FULL_BODY'] as Focus[]).map((f) => ({
    value: f, label: FOCUS_LABEL[f], mark: bodyArt(f, 'class="seg-art"'),
  })),
];
let workoutFocus = '';

ui.memberTabs.addEventListener('click', (e) => {
  const seg = (e.target as HTMLElement).closest<HTMLElement>('[data-seg]');
  if (!seg) return;
  els.memberStatus.value = seg.dataset.seg ?? '';
  listPage.members = 1;
  syncUrl('push');
  void loadMembers();
});

ui.workoutTabs.addEventListener('click', (e) => {
  const seg = (e.target as HTMLElement).closest<HTMLElement>('[data-seg]');
  if (!seg) return;
  workoutFocus = seg.dataset.seg ?? '';
  listPage.workouts = 1;
  syncUrl('push');
  void loadWorkouts();
});

/* ---------- membros ---------- */
async function loadMembers(): Promise<void> {
  const seq = beginList('members', 5);
  try {
    let rows: Member[];
    let meta: ApiResponse<unknown>['meta'];
    const term = els.memberSearch.value.trim();
    if (isStaff()) {
      const params = new URLSearchParams({ page: String(listPage.members), limit: String(PAGE_SIZE) });
      const status = els.memberStatus.value;
      if (term) params.set('search', term);
      if (status) params.set('status', status);
      const countQuery = new URLSearchParams(term ? { search: term } : {});
      const [res, counts] = await Promise.all([
        api<Member[]>(`/members?${params}`),
        segCounts('/members', 'status', MEMBER_SEGS.map((s) => s.value), countQuery),
      ]);
      if (!isCurrent('members', seq)) return;
      renderSegs(ui.memberTabs, MEMBER_SEGS, status, counts);
      rows = res.data;
      meta = res.meta;
    } else {
      rows = [(await api<Member>('/members/me')).data];
    }
    if (!isCurrent('members', seq)) return;

    const canEdit = role() === 'ADMIN' || role() === 'MEMBER';
    els.membersBody.innerHTML = rows.length
      ? rows.map((m) => {
        const attrs = [
          `data-id="${escapeHtml(m.id)}"`,
          `data-phone="${escapeHtml(m.phone)}"`,
          `data-birthdate="${escapeHtml(m.birthDate?.slice(0, 10))}"`,
          `data-status="${escapeHtml(m.status)}"`,
        ].join(' ');
        return `
          <tr>
            <td><strong>${highlight(m.user.name, term)}</strong></td>
            <td>${highlight(m.user.email, term)}</td>
            <td><span class="badge status-${escapeHtml(m.status?.toLowerCase())}">${STATUS_LABEL[m.status] ?? escapeHtml(m.status)}</span></td>
            <td>${escapeHtml(m.phone) || '<span class="muted">—</span>'}</td>
            <td>${canEdit ? `<button type="button" class="btn btn-sm" data-action="edit-member" ${attrs} aria-label="Editar ${escapeHtml(m.user.name)}">Editar</button>` : '<span class="muted">—</span>'}</td>
          </tr>`;
      }).join('')
      : emptyRow('members', 5, 'Nenhum aluno encontrado.');
    if (isStaff()) renderFoot('members', meta, rows.length);
    else ui.membersFoot.innerHTML = '';
  } catch (err) {
    if (isCurrent('members', seq)) els.membersBody.innerHTML = `<tr><td colspan="5" class="empty">${escapeHtml(message(err))}</td></tr>`;
  } finally {
    if (isCurrent('members', seq)) endList('members');
  }
}

function memberBody(data: FormData, create: boolean): Record<string, unknown> {
  const body: Record<string, unknown> = {
    phone: str(data, 'phone') || null,
    birthDate: str(data, 'birthDate') || null,
  };
  if (create) {
    body.name = str(data, 'name');
    body.email = str(data, 'email');
    body.password = String(data.get('password') ?? '');
  } else if (str(data, 'status')) {
    body.status = str(data, 'status');
  }
  return body;
}

function openCreateMember(): void {
  openModal('Novo membro', `
    ${field('name', 'Nome completo', '<input name="name" required minlength="2" maxlength="120" />')}
    ${field('email', 'E-mail', '<input name="email" type="email" required />')}
    ${field('password', 'Senha inicial (mín. 8)', '<input name="password" type="password" required minlength="8" autocomplete="new-password" />')}
    ${field('phone', 'Telefone', '<input name="phone" placeholder="(89) 99999-0000" />')}
    ${field('birthDate', 'Data de nascimento', '<input name="birthDate" type="date" />')}
  `, async (data) => {
    await api<Member>('/members', { method: 'POST', body: memberBody(data, true) });
    toast('Membro cadastrado.');
    await loadMembers();
  });
}

function openEditMember(dataset: DOMStringMap): void {
  const option = (value: string) =>
    `<option value="${value}" ${dataset.status === value ? 'selected' : ''}>${STATUS_LABEL[value]}</option>`;
  const statusSelect = role() === 'ADMIN'
    ? field('status', 'Status', `<select name="status">${['ACTIVE', 'INACTIVE', 'SUSPENDED'].map(option).join('')}</select>`)
    : '';

  openModal('Editar membro', `
    ${field('phone', 'Telefone', `<input name="phone" value="${escapeHtml(dataset.phone)}" />`)}
    ${field('birthDate', 'Data de nascimento', `<input name="birthDate" type="date" value="${escapeHtml(dataset.birthdate)}" />`)}
    ${statusSelect}
  `, async (data) => {
    await api<Member>(`/members/${dataset.id ?? ''}`, { method: 'PATCH', body: memberBody(data, false) });
    toast('Membro atualizado.');
    await loadMembers();
  });
}

els.memberStatus.addEventListener('change', () => {
  if (!token || !isStaff()) return;
  listPage.members = 1;
  syncUrl('push');
  void loadMembers();
});
els.btnNewMember.addEventListener('click', () => {
  if (role() === 'ADMIN') openCreateMember();
});

/* ---------- treinos ---------- */
async function loadWorkouts(): Promise<void> {
  const seq = beginList('workouts', 6);
  const params = new URLSearchParams({ page: String(listPage.workouts), limit: String(PAGE_SIZE) });
  const term = els.workoutSearch.value.trim();
  if (term) params.set('search', term);
  if (workoutFocus) params.set('focus', workoutFocus);
  try {
    const [res, counts] = await Promise.all([
      api<Workout[]>(`/workouts?${params}`),
      segCounts('/workouts', 'focus', WORKOUT_SEGS.map((s) => s.value), new URLSearchParams(term ? { search: term } : {})),
    ]);
    if (!isCurrent('workouts', seq)) return;
    renderSegs(ui.workoutTabs, WORKOUT_SEGS, workoutFocus, counts);
    workoutsCache = res.data;
    renderWorkouts();
    renderFoot('workouts', res.meta, res.data.length);
  } catch (err) {
    if (isCurrent('workouts', seq)) els.workoutsBody.innerHTML = `<div class="grid-empty"><p>${escapeHtml(message(err))}</p></div>`;
  } finally {
    if (isCurrent('workouts', seq)) endList('workouts');
  }
}

function canManage(w: Workout): boolean {
  return role() === 'ADMIN' || (role() === 'TRAINER' && w.trainerId === me?.id);
}

function renderWorkouts(): void {
  const term = els.workoutSearch.value.trim();
  els.workoutsBody.innerHTML = workoutsCache.length
    ? workoutsCache.map((w) => {
        const focus = w.focus ?? 'FULL_BODY';
        const exercises = Array.isArray(w.exercises) ? w.exercises : [];
        const who = `${escapeHtml(w.title)} de ${escapeHtml(w.member?.user?.name)}`;
        const list = exercises.slice(0, 3).map((ex) => `<li>${escapeHtml(ex.name)}<span>${ex.sets}×${ex.reps}${ex.load != null ? ` · ${escapeHtml(ex.load)} kg` : ''}</span></li>`).join('');
        const more = exercises.length > 3 ? `<li class="more">e mais ${plural(exercises.length - 3, 'exercício', 'exercícios')}</li>` : '';
        return `
        <article class="workout-card">
          <div class="workout-art" role="img" aria-label="Ilustração do treino: foco em ${FOCUS_TEXT[focus]}">
            <span class="focus-tag">${FOCUS_LABEL[focus]}</span>
            ${bodyArt(focus)}
          </div>
          <div class="workout-info">
            <h3>${highlight(w.title, term)}</h3>
            <div class="workout-meta">
              <span>Para <strong>${highlight(w.member?.user?.name, term)}</strong></span>
              <span class="person">${ROLE_ICON.TRAINER}Montado por ${escapeHtml(w.trainer?.name)}, ${relativeTime(w.createdAt)}</span>
            </div>
            <ul class="ex-list" aria-label="Exercícios">${list || '<li class="more">Nenhum exercício cadastrado</li>'}${more}</ul>
            <div class="actions">
              <button type="button" class="btn btn-sm" data-action="view-workout" data-id="${escapeHtml(w.id)}" aria-label="Ver ${who}">Ver ficha</button>
              ${canManage(w) ? `
                <button type="button" class="btn btn-sm" data-action="edit-workout" data-id="${escapeHtml(w.id)}" aria-label="Editar ${who}">Editar</button>
                <button type="button" class="btn btn-sm btn-danger" data-action="delete-workout" data-id="${escapeHtml(w.id)}" aria-label="Excluir ${who}">Excluir</button>` : ''}
            </div>
          </div>
        </article>`;
      }).join('')
    : emptyRow('workouts', 1, 'Nenhum treino encontrado.');
}

function exerciseRow(ex?: Exercise): string {
  return `
    <div class="exercise-row">
      <input name="exName" placeholder="Exercício" aria-label="Nome do exercício" maxlength="100" value="${escapeHtml(ex?.name)}" />
      <input name="exSets" type="number" min="1" max="20" aria-label="Séries" placeholder="Séries" value="${escapeHtml(ex?.sets ?? 3)}" />
      <input name="exReps" type="number" min="1" max="200" aria-label="Repetições" placeholder="Reps" value="${escapeHtml(ex?.reps ?? 12)}" />
      <input name="exLoad" type="number" min="0" max="1000" step="0.5" aria-label="Carga em kg" placeholder="kg" value="${escapeHtml(ex?.load)}" />
      <button type="button" class="btn-icon" data-action="remove-exercise" aria-label="Remover exercício">×</button>
    </div>`;
}

function exercisesFrom(data: FormData): Exercise[] {
  const names = data.getAll('exName').map(String);
  const sets = data.getAll('exSets').map(Number);
  const reps = data.getAll('exReps').map(Number);
  const loads = data.getAll('exLoad').map(String);

  return names.flatMap((name, i) => {
    if (!name.trim()) return [];
    const load = loads[i]?.trim();
    return [{ name: name.trim(), sets: sets[i] || 1, reps: reps[i] || 1, ...(load ? { load: Number(load) } : {}) }];
  });
}

function exercisesEditor(list: Exercise[]): string {
  return `
    <div class="field">
      <span class="field-label">Exercícios</span>
      <div class="exercise-head" aria-hidden="true"><span>Nome</span><span>Séries</span><span>Reps</span><span>Carga</span><span></span></div>
      <div class="exercise-list" id="exerciseList">${(list.length ? list : [undefined]).map(exerciseRow).join('')}</div>
      <button type="button" class="btn btn-sm btn-secondary" data-action="add-exercise">+ Adicionar exercício</button>
    </div>`;
}

els.modalFields.addEventListener('click', (e) => {
  const button = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-action]');
  const list = els.modalFields.querySelector<HTMLElement>('#exerciseList');
  if (!button || !list) return;
  if (button.dataset.action === 'add-exercise') {
    list.insertAdjacentHTML('beforeend', exerciseRow());
    list.querySelector<HTMLInputElement>('.exercise-row:last-child input')?.focus();
  }
  if (button.dataset.action === 'remove-exercise') button.closest('.exercise-row')?.remove();
});

function focusField(current: Focus = 'FULL_BODY'): string {
  const options = (Object.keys(FOCUS_LABEL) as Focus[])
    .map((f) => `<option value="${f}" ${f === current ? 'selected' : ''}>${FOCUS_LABEL[f]}</option>`).join('');
  return field('focus', 'Foco do treino', `<select name="focus">${options}</select>`);
}

async function openCreateWorkout(): Promise<void> {
  let members: Member[];
  try {
    members = (await api<Member[]>('/members?status=ACTIVE&limit=100')).data;
  } catch (err) {
    toast(message(err), 'error');
    return;
  }
  if (!members.length) {
    toast('Cadastre um membro ativo antes de criar um treino.', 'error');
    return;
  }

  const options = members
    .map((m) => `<option value="${escapeHtml(m.id)}">${escapeHtml(m.user.name)} — ${escapeHtml(m.user.email)}</option>`)
    .join('');

  openModal('Novo treino', `
    ${field('title', 'Título', '<input name="title" required minlength="2" maxlength="120" placeholder="Treino A — Inferiores" />')}
    ${field('memberId', 'Membro', `<select name="memberId" required>${options}</select>`)}
    ${focusField()}
    ${field('description', 'Descrição', '<textarea name="description" rows="2" maxlength="2000"></textarea>')}
    ${exercisesEditor([])}
  `, async (data) => {
    await api<Workout>('/workouts', {
      method: 'POST',
      body: {
        title: str(data, 'title'),
        memberId: str(data, 'memberId'),
        focus: str(data, 'focus') || undefined,
        description: str(data, 'description') || null,
        exercises: exercisesFrom(data),
      },
    });
    toast('Treino criado.');
    await loadWorkouts();
  });
}

function openEditWorkout(id: string): void {
  const w = workoutsCache.find((item) => item.id === id);
  if (!w) return;

  openModal('Editar treino', `
    ${field('title', 'Título', `<input name="title" required minlength="2" maxlength="120" value="${escapeHtml(w.title)}" />`)}
    ${focusField(w.focus)}
    ${field('description', 'Descrição', `<textarea name="description" rows="2" maxlength="2000">${escapeHtml(w.description)}</textarea>`)}
    ${exercisesEditor(w.exercises ?? [])}
  `, async (data) => {
    await api<Workout>(`/workouts/${id}`, {
      method: 'PATCH',
      body: { title: str(data, 'title'), focus: str(data, 'focus') || undefined, description: str(data, 'description') || null, exercises: exercisesFrom(data) },
    });
    toast('Treino atualizado.');
    await loadWorkouts();
  });
}

async function viewWorkout(id: string): Promise<void> {
  try {
    const w = (await api<Workout>(`/workouts/${id}`)).data;
    const rows = (w.exercises ?? []).map((ex, i) => `
      <tr><td>${i + 1}</td><td><strong>${escapeHtml(ex.name)}</strong></td><td>${ex.sets}</td><td>${ex.reps}</td>
      <td>${ex.load != null ? `${escapeHtml(ex.load)} kg` : '—'}</td></tr>`).join('');

    openView(`Treino de ${w.member?.user?.name ?? 'membro'}`, w.title, `
      <dl class="meta">
        <div><dt>Membro</dt><dd>${escapeHtml(w.member?.user?.name)}</dd></div>
        <div><dt>Treinador</dt><dd>${escapeHtml(w.trainer?.name)}</dd></div>
        <div><dt>Criado em</dt><dd>${formatDate(w.createdAt)}</dd></div>
      </dl>
      ${w.description ? `<p class="view-text">${escapeHtml(w.description)}</p>` : ''}
      <div class="table-wrap"><table>
        <thead><tr><th>#</th><th>Exercício</th><th>Séries</th><th>Reps</th><th>Carga</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="5" class="empty">Sem exercícios.</td></tr>'}</tbody>
      </table></div>`);
  } catch (err) {
    toast(message(err), 'error');
  }
}

async function deleteWorkout(id: string): Promise<void> {
  if (!window.confirm('Excluir este treino? Essa ação não pode ser desfeita.')) return;
  try {
    await api(`/workouts/${id}`, { method: 'DELETE' });
    toast('Treino excluído.');
    await loadWorkouts();
  } catch (err) {
    toast(message(err), 'error');
  }
}

els.btnNewWorkout.addEventListener('click', () => {
  if (token && isStaff()) void openCreateWorkout();
});

/* ---------- check-ins ---------- */
const PERIOD_TEXT: Record<string, string> = {
  hoje: 'Entradas de hoje.',
  '7dias': 'Entradas dos últimos 7 dias.',
  '30dias': 'Entradas dos últimos 30 dias.',
};

function updateDayChip(): void {
  ui.checkinDayChip.hidden = !checkinDay;
  ui.checkinPeriod.hidden = !!checkinDay;
  if (checkinDay) {
    const today = checkinDay.getTime() === startOfDay().getTime();
    ui.checkinDayLabel.textContent = today ? 'Somente hoje' : `Somente ${checkinDay.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '')}`;
    els.pageSub.textContent = `Entradas de ${longDay(checkinDay)}.`;
  } else if (currentPage === 'checkins') {
    els.pageSub.textContent = PERIOD_TEXT[ui.checkinPeriod.value] ?? 'Entradas registradas na recepção ou pelo próprio aluno.';
  }
}

ui.checkinDayClear.addEventListener('click', () => {
  checkinDay = null;
  listPage.checkins = 1;
  syncUrl('push');
  void loadCheckins();
  ui.checkinPeriod.focus();
});

ui.checkinPeriod.addEventListener('change', () => {
  if (!token) return;
  listPage.checkins = 1;
  syncUrl('push');
  void loadCheckins();
});

function checkinRange(): { from?: Date; to?: Date } {
  const today = startOfDay();
  if (checkinDay) {
    const end = new Date(checkinDay.getFullYear(), checkinDay.getMonth(), checkinDay.getDate() + 1);
    return { from: checkinDay, to: new Date(end.getTime() - 1) };
  }
  const back = { hoje: 0, '7dias': 6, '30dias': 29 }[ui.checkinPeriod.value];
  if (back === undefined) return {};
  return { from: new Date(today.getFullYear(), today.getMonth(), today.getDate() - back) };
}

async function loadCheckins(): Promise<void> {
  const seq = beginList('checkins', 3);
  updateDayChip();
  const params = new URLSearchParams({ page: String(listPage.checkins), limit: String(PAGE_SIZE) });
  const { from, to } = checkinRange();
  if (from) params.set('from', from.toISOString());
  if (to) params.set('to', to.toISOString());
  const term = isStaff() ? els.checkinSearch.value.trim() : '';
  if (term) params.set('search', term);
  try {
    const res = await api<CheckIn[]>(`/check-ins?${params}`);
    if (!isCurrent('checkins', seq)) return;
    checkinsCache = res.data;
    renderCheckins(term);
    renderFoot('checkins', res.meta, res.data.length);
  } catch (err) {
    if (isCurrent('checkins', seq)) els.checkinsBody.innerHTML = `<tr><td colspan="3" class="empty">${escapeHtml(message(err))}</td></tr>`;
  } finally {
    if (isCurrent('checkins', seq)) endList('checkins');
  }
}

function dayHeading(date: Date): string {
  const today = startOfDay();
  const diff = Math.round((today.getTime() - startOfDay(date).getTime()) / 86400000);
  if (diff === 0) return 'Hoje';
  if (diff === 1) return 'Ontem';
  return date.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
}

function renderCheckins(term: string): void {
  const rows = checkinsCache;
  if (!rows.length) {
    els.checkinsBody.innerHTML = emptyRow('checkins', 1, checkinDay ? 'Ninguém fez check-in neste dia.' : 'Nenhum check-in encontrado.');
    return;
  }
  const groups = new Map<string, CheckIn[]>();
  rows.forEach((c) => {
    const key = dayKey(new Date(c.createdAt));
    groups.set(key, [...(groups.get(key) ?? []), c]);
  });
  els.checkinsBody.innerHTML = [...groups.entries()].map(([key, list]) => {
    const date = dayFromKey(key);
    const items = list.map((c) => {
      const at = new Date(c.createdAt);
      const self = !c.recordedBy || c.recordedBy.role === 'MEMBER';
      return `
        <li class="tl-item${self ? ' self' : ''}">
          <time datetime="${escapeHtml(c.createdAt)}">${at.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</time>
          <span class="tl-dot" aria-hidden="true"></span>
          <div class="tl-who">
            <strong>${highlight(c.member?.user?.name, term)}</strong>
            ${self
              ? '<span class="muted">registrou a própria presença</span>'
              : `<span class="muted">registrado por ${escapeHtml(c.recordedBy?.name)}</span>${roleTag(c.recordedBy?.role)}`}
          </div>
        </li>`;
    }).join('');
    return `
      <section class="tl-day" aria-label="${escapeHtml(dayHeading(date))}">
        <header><h3>${escapeHtml(dayHeading(date))}</h3><span>${plural(list.length, 'entrada', 'entradas')}</span></header>
        <ol class="tl-list">${items}</ol>
      </section>`;
  }).join('');
}

const HEAT_HOURS = Array.from({ length: 17 }, (_, i) => i + 5); // 5h às 21h
const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const WEEKDAYS_LONG = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
let heatLoadedAt = 0;

// mapa dia da semana × hora dos últimos 30 dias; clicar abre o último dia daquela semana
async function loadHeatmap(force = false): Promise<void> {
  if (!force && Date.now() - heatLoadedAt < 60_000) return;
  heatLoadedAt = Date.now();
  const staff = isStaff();
  ui.heatTitle.textContent = staff ? 'Quando a academia enche' : 'Seus horários de treino';
  ui.heatNote.textContent = staff ? 'Check-ins dos últimos 30 dias por dia da semana e hora. Clique em um horário para abrir o último dia.' : 'Suas entradas nos últimos 30 dias por dia da semana e hora.';
  ui.heatmap.style.setProperty('--hours', String(HEAT_HOURS.length));
  ui.heatmap.innerHTML = '<span class="skeleton" style="grid-column:1/-1;height:200px;width:100%"></span>';

  const today = startOfDay();
  let items: CheckIn[] = [];
  try {
    items = await fetchCheckins(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 29));
  } catch {
    ui.heatmap.innerHTML = '<p class="muted">Não foi possível carregar o mapa agora.</p>';
    return;
  }

  const grid = WEEKDAYS.map(() => HEAT_HOURS.map(() => 0));
  items.forEach((c) => {
    const at = new Date(c.createdAt);
    const h = HEAT_HOURS.indexOf(at.getHours());
    if (h >= 0) grid[at.getDay()]![h]! += 1;
  });
  const peak = Math.max(0, ...grid.flat());
  let best = { day: 0, hour: 0 };
  grid.forEach((row, d) => row.forEach((n, h) => { if (n === peak && peak) best = { day: d, hour: HEAT_HOURS[h]! }; }));
  ui.heatPeak.textContent = peak ? `Pico: ${WEEKDAYS_LONG[best.day]} às ${best.hour}h` : 'Sem entradas no período';

  const level = (n: number) => (!n ? '' : n >= peak * 0.85 ? ' h4' : n >= peak * 0.55 ? ' h3' : n >= peak * 0.3 ? ' h2' : ' h1');
  const head = '<span></span>' + HEAT_HOURS.map((h) => `<span class="heat-h">${h % 2 ? '' : `${h}h`}</span>`).join('');
  const rows = [1, 2, 3, 4, 5, 6, 0].map((d) => `<span class="heat-d">${WEEKDAYS[d]}</span>` + HEAT_HOURS.map((hour, h) => {
    const n = grid[d]![h]!;
    const label = `${WEEKDAYS_LONG[d]}, ${hour}h: ${plural(n, 'check-in', 'check-ins')}`;
    return `<button type="button" class="heat-cell${level(n)}" data-weekday="${d}" aria-label="${label}"><span class="tip">${label}</span></button>`;
  }).join('')).join('');
  ui.heatmap.innerHTML = head + rows;
}

ui.heatmap.addEventListener('click', (e) => {
  const cell = (e.target as HTMLElement).closest<HTMLElement>('[data-weekday]');
  if (!cell) return;
  const today = startOfDay();
  const back = (today.getDay() - Number(cell.dataset.weekday) + 7) % 7;
  openCheckinsOn(new Date(today.getFullYear(), today.getMonth(), today.getDate() - back));
});

function openCheckin(): void {
  const staff = isStaff();
  els.formCheckin.reset();
  show(els.checkinStaffField, staff, 'flex');
  show(els.checkinSelf, !staff);
  // a hidden required input would block the submit
  els.memberEmail.disabled = !staff;
  hideError(els.checkinError);
  show(els.overlay, true, 'flex');
  show(els.checkinModal, true, 'flex');
  if (staff) els.memberEmail.focus();
}

els.btnNewCheckin.addEventListener('click', () => {
  if (token) openCheckin();
});

els.formCheckin.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideError(els.checkinError);
  const submit = els.formCheckin.querySelector<HTMLButtonElement>('button[type="submit"]');
  setBusy(submit, true);
  try {
    let body: Record<string, unknown> = {};
    if (isStaff()) {
      const email = els.memberEmail.value.trim().toLowerCase();
      if (!email) throw new Error('Informe o e-mail do membro');
      const members = (await api<Member[]>(`/members?search=${encodeURIComponent(email)}&limit=50`)).data;
      const member = members.find((m) => m.user.email.toLowerCase() === email);
      if (!member) throw new Error('Membro não encontrado para este e-mail');
      body = { memberId: member.id };
    }
    await api('/check-ins', { method: 'POST', body });
    closeModals();
    toast('Presença registrada.');
    heatLoadedAt = 0;
    await loadPage(currentPage);
  } catch (err) {
    showError(els.checkinError, message(err));
  } finally {
    setBusy(submit, false);
  }
});

/* ---------- ações das tabelas ---------- */
function handleTableAction(event: MouseEvent): void {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-action]');
  const id = button?.dataset.id ?? '';
  switch (button?.dataset.action) {
    case 'edit-member': openEditMember(button.dataset); break;
    case 'view-workout': void viewWorkout(id); break;
    case 'edit-workout': openEditWorkout(id); break;
    case 'delete-workout': void deleteWorkout(id); break;
    default: break;
  }
}

els.membersBody.addEventListener('click', handleTableAction);
els.workoutsBody.addEventListener('click', handleTableAction);

/* ---------- carregamento por página ---------- */
async function loadPage(page: Page): Promise<void> {
  if (!token) return;
  if (page === 'dashboard') return loadDashboard();
  if (page === 'members') return loadMembers();
  if (page === 'workouts') return loadWorkouts();
  void loadHeatmap();
  return loadCheckins();
}

/* ---------- inicialização ---------- */
setAuthMode('login');
void restoreSession();
