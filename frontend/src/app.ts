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

interface Workout {
  id: string;
  title: string;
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
  member?: { user?: { name?: string; email?: string } };
  recordedBy?: { name?: string; role?: Role } | null;
}

interface ApiResponse<T> {
  data: T;
  meta?: { total?: number };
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
  statMembersTrend: el('statMembersTrend'),
  statWorkouts: el('statWorkouts'),
  statWorkoutsLabel: el('statWorkoutsLabel'),
  statCheckins: el('statCheckins'),
  statInstance: el('statInstance'),
  recentCheckins: el('recentCheckins'),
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

/* ---------- estado ---------- */
let token = sessionStorage.getItem('token') || '';
let me: PublicUser | null = null;
let currentPage: Page = 'dashboard';
let modalSubmit: ((data: FormData) => Promise<void>) | null = null;
let workoutsCache: Workout[] = [];
let checkinsCache: CheckIn[] = [];
let toastTimer = 0;

const role = (): Role | null => me?.role ?? null;
const isStaff = (): boolean => role() === 'ADMIN' || role() === 'TRAINER';

/* ---------- helpers ---------- */
const ROLE_LABEL: Record<Role, string> = { ADMIN: 'Administrador', TRAINER: 'Treinador', MEMBER: 'Membro' };
const STATUS_LABEL: Record<string, string> = { ACTIVE: 'Ativo', INACTIVE: 'Inativo', SUSPENDED: 'Suspenso' };

function show(target: HTMLElement, visible: boolean, display = 'block'): void {
  target.style.display = visible ? display : 'none';
}

function message(err: unknown): string {
  if (err instanceof Error && err.message) return err.message;
  return 'Erro inesperado. Tente novamente.';
}

function showError(target: HTMLElement, msg: string): void {
  target.textContent = msg;
  show(target, true);
}

function hideError(target: HTMLElement): void {
  target.textContent = '';
  show(target, false);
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
  return `há ${Math.round(hours / 24)} d`;
}

function startOfToday(): string {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
}

function str(data: FormData, key: string): string {
  return String(data.get(key) ?? '').trim();
}

function setInstance(name: string | null): void {
  if (!name) return;
  els.instanceName.textContent = name;
  els.instanceChip.hidden = false;
  els.instanceChip.classList.remove('pulse');
  void els.instanceChip.offsetWidth; // restarts the css animation
  els.instanceChip.classList.add('pulse');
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

  els.authTitle.textContent = register ? 'Criar conta' : 'Bem-vindo de volta';
  els.authSubtitle.textContent = register ? 'Cadastre-se como membro da Starlife' : 'Acesse sua conta da Starlife';
  els.authBtn.textContent = register ? 'Criar conta' : 'Entrar';
  els.switchText.textContent = register ? 'Já tem conta?' : 'Não tem conta?';
  els.switchLink.textContent = register ? 'Entre' : 'Crie uma agora';
  hideError(els.authError);
}

els.switchLink.addEventListener('click', () => {
  setAuthMode(els.authMode.value === 'login' ? 'register' : 'login');
});

els.authForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideError(els.authError);
  const data = new FormData(els.authForm);
  const mode = els.authMode.value === 'register' ? 'register' : 'login';
  // the password goes exactly as typed (no trim)
  const password = String(data.get('password') ?? '');
  const body = mode === 'register'
    ? { name: str(data, 'name'), email: str(data, 'email'), password }
    : { email: str(data, 'email'), password };

  els.authBtn.disabled = true;
  try {
    const res = await api<{ user: PublicUser; accessToken: string }>(`/auth/${mode}`, { method: 'POST', body });
    els.authForm.reset();
    applyAuth(res.data.accessToken, res.data.user);
  } catch (err) {
    showError(els.authError, message(err));
  } finally {
    els.authBtn.disabled = false;
  }
});

function applyAuth(newToken: string, user: PublicUser): void {
  token = newToken;
  me = user;
  // session storage: the token dies with the tab
  sessionStorage.setItem('token', token);

  show(els.authOverlay, false);
  show(els.userCard, true, 'flex');
  els.userAvatar.textContent = (user.name || user.email || 'U').charAt(0).toUpperCase();
  els.userName.textContent = user.name || user.email;
  els.userRole.textContent = ROLE_LABEL[user.role];
  els.badgeRole.textContent = ROLE_LABEL[user.role];
  els.navMembersLabel.textContent = isStaff() ? 'Membros' : 'Meu perfil';

  showPage('dashboard');
  void loadPage('dashboard');
}

function clearAuth(notice?: string): void {
  token = '';
  me = null;
  sessionStorage.removeItem('token');
  closeModals();
  show(els.userCard, false);
  show(els.authOverlay, true, 'flex');
  setAuthMode('login');
  updatePermissions();
  if (notice) showError(els.authError, notice);
}

els.btnLogout.addEventListener('click', () => clearAuth());

async function restoreSession(): Promise<void> {
  if (!token) {
    clearAuth();
    return;
  }
  try {
    const res = await api<PublicUser>('/auth/me');
    applyAuth(token, res.data);
  } catch {
    clearAuth();
  }
}

/* ---------- navegação / permissões ---------- */
const TITLES: Record<Page, string> = {
  dashboard: 'Visão geral',
  members: 'Membros',
  workouts: 'Treinos',
  checkins: 'Check-ins',
};

function updatePermissions(): void {
  const logged = !!token && !!me;
  show(els.btnLogout, logged, 'flex');
  show(els.btnNewMember, logged && role() === 'ADMIN', 'inline-flex');
  show(els.btnNewWorkout, logged && isStaff(), 'inline-flex');
  show(els.btnNewCheckin, logged, 'inline-flex');
  show(els.memberStatus, logged && isStaff(), 'inline-block');
  show(els.memberSearch.parentElement as HTMLElement, logged && isStaff(), 'flex');
}

function showPage(page: Page): void {
  currentPage = page;
  (Object.keys(els.pages) as Page[]).forEach((key) => show(els.pages[key], key === page));
  els.pageTitle.textContent = page === 'members' && !isStaff() ? 'Meu perfil' : TITLES[page];
  els.navItems.forEach((item) => item.classList.toggle('active', item.dataset.page === page));
  els.sidebar.classList.remove('open');
  updatePermissions();
}

function goTo(page: Page): void {
  if (!token) return;
  showPage(page);
  void loadPage(page);
}

els.navItems.forEach((item) => {
  item.addEventListener('click', (e) => {
    e.preventDefault();
    goTo((item.dataset.page ?? 'dashboard') as Page);
  });
});

document.querySelectorAll<HTMLElement>('[data-goto]').forEach((link) => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    goTo(link.dataset.goto as Page);
  });
});

els.btnMenu.addEventListener('click', () => els.sidebar.classList.toggle('open'));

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
  if (submit) submit.disabled = true;
  try {
    if (modalSubmit) await modalSubmit(new FormData(els.formModal));
    closeModals();
  } catch (err) {
    showError(els.modalError, message(err));
  } finally {
    if (submit) submit.disabled = false;
  }
});

function field(name: string, label: string, input: string): string {
  return `<div class="field"><label for="f-${name}">${label}</label>${input.replace('<input', `<input id="f-${name}"`)
    .replace('<select', `<select id="f-${name}"`).replace('<textarea', `<textarea id="f-${name}"`)}</div>`;
}

/* ---------- dashboard ---------- */
async function loadDashboard(): Promise<void> {
  const staff = isStaff();
  els.statMembersLabel.textContent = staff ? 'Membros ativos' : 'Minhas presenças';
  els.statMembersTrend.textContent = staff ? 'ativos' : 'total';
  els.statWorkoutsLabel.textContent = role() === 'TRAINER' ? 'Treinos criados por você'
    : staff ? 'Treinos cadastrados' : 'Meus treinos';

  const [first, workouts, today, recent, health] = await Promise.allSettled([
    staff ? api<Member[]>('/members?status=ACTIVE&limit=1') : api<CheckIn[]>('/check-ins?limit=1'),
    api<Workout[]>('/workouts?limit=1'),
    api<CheckIn[]>(`/check-ins?limit=1&from=${encodeURIComponent(startOfToday())}`),
    api<CheckIn[]>('/check-ins?limit=6'),
    fetch(`${API_BASE_URL}/health`).then((r) => r.json() as Promise<{ instance?: string }>),
  ]);

  const total = (r: PromiseSettledResult<ApiResponse<unknown[]>>): string =>
    r.status === 'fulfilled' ? String(r.value.meta?.total ?? r.value.data.length) : '—';

  els.statMembers.textContent = total(first as PromiseSettledResult<ApiResponse<unknown[]>>);
  els.statWorkouts.textContent = total(workouts);
  els.statCheckins.textContent = total(today);
  els.statInstance.textContent = health.status === 'fulfilled' ? health.value.instance ?? '—' : 'offline';

  const items = recent.status === 'fulfilled' ? recent.value.data : [];
  els.recentCheckins.innerHTML = items.length
    ? items.map((c) => `
        <li>
          <span class="activity-avatar" aria-hidden="true">${escapeHtml((c.member?.user?.name ?? '?').charAt(0))}</span>
          <span class="activity-text"><strong>${escapeHtml(c.member?.user?.name ?? 'Membro')}</strong>
            registrou presença${c.recordedBy && c.recordedBy.role !== 'MEMBER' ? ` <span class="muted">via ${escapeHtml(c.recordedBy.name)}</span>` : ''}</span>
          <time class="activity-time" datetime="${escapeHtml(c.createdAt)}">${relativeTime(c.createdAt)}</time>
        </li>`).join('')
    : '<li class="activity-empty">Nenhum check-in ainda.</li>';
}

/* ---------- membros ---------- */
async function loadMembers(): Promise<void> {
  try {
    let rows: Member[];
    if (isStaff()) {
      const params = new URLSearchParams({ page: '1', limit: '50' });
      const search = els.memberSearch.value.trim();
      const status = els.memberStatus.value;
      if (search) params.set('search', search);
      if (status) params.set('status', status);
      rows = (await api<Member[]>(`/members?${params}`)).data;
    } else {
      rows = [(await api<Member>('/members/me')).data];
    }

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
            <td><strong>${escapeHtml(m.user.name)}</strong></td>
            <td>${escapeHtml(m.user.email)}</td>
            <td><span class="badge status-${escapeHtml(m.status?.toLowerCase())}">${STATUS_LABEL[m.status] ?? escapeHtml(m.status)}</span></td>
            <td>${escapeHtml(m.phone) || '<span class="muted">—</span>'}</td>
            <td>${canEdit ? `<button class="btn btn-sm btn-outline" data-action="edit-member" ${attrs}>Editar</button>` : '<span class="muted">—</span>'}</td>
          </tr>`;
      }).join('')
      : '<tr><td colspan="5" class="empty">Nenhum membro encontrado.</td></tr>';
  } catch (err) {
    els.membersBody.innerHTML = `<tr><td colspan="5" class="empty">${escapeHtml(message(err))}</td></tr>`;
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

let searchTimer = 0;
els.memberSearch.addEventListener('input', () => {
  // debounce: one request after the user stops typing
  window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => { if (token && isStaff()) void loadMembers(); }, 300);
});
els.memberStatus.addEventListener('change', () => {
  if (token && isStaff()) void loadMembers();
});
els.btnNewMember.addEventListener('click', () => {
  if (role() === 'ADMIN') openCreateMember();
});

/* ---------- treinos ---------- */
async function loadWorkouts(): Promise<void> {
  try {
    workoutsCache = (await api<Workout[]>('/workouts?limit=100')).data;
    renderWorkouts();
  } catch (err) {
    els.workoutsBody.innerHTML = `<tr><td colspan="6" class="empty">${escapeHtml(message(err))}</td></tr>`;
  }
}

function canManage(w: Workout): boolean {
  return role() === 'ADMIN' || (role() === 'TRAINER' && w.trainerId === me?.id);
}

function renderWorkouts(): void {
  const search = els.workoutSearch.value.trim().toLowerCase();
  const rows = workoutsCache.filter((w) => !search
    || w.title.toLowerCase().includes(search)
    || (w.member?.user?.name ?? '').toLowerCase().includes(search));

  els.workoutsBody.innerHTML = rows.length
    ? rows.map((w) => `
        <tr>
          <td><strong>${escapeHtml(w.title)}</strong></td>
          <td>${escapeHtml(w.member?.user?.name)}</td>
          <td>${escapeHtml(w.trainer?.name)}</td>
          <td>${Array.isArray(w.exercises) ? w.exercises.length : 0}</td>
          <td>${formatDate(w.createdAt)}</td>
          <td><div class="actions">
            <button class="btn btn-sm btn-outline" data-action="view-workout" data-id="${escapeHtml(w.id)}">Ver</button>
            ${canManage(w) ? `
              <button class="btn btn-sm btn-outline" data-action="edit-workout" data-id="${escapeHtml(w.id)}">Editar</button>
              <button class="btn btn-sm btn-danger" data-action="delete-workout" data-id="${escapeHtml(w.id)}">Excluir</button>` : ''}
          </div></td>
        </tr>`).join('')
    : '<tr><td colspan="6" class="empty">Nenhum treino encontrado.</td></tr>';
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
    ${field('description', 'Descrição', '<textarea name="description" rows="2" maxlength="2000"></textarea>')}
    ${exercisesEditor([])}
  `, async (data) => {
    await api<Workout>('/workouts', {
      method: 'POST',
      body: {
        title: str(data, 'title'),
        memberId: str(data, 'memberId'),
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
    ${field('description', 'Descrição', `<textarea name="description" rows="2" maxlength="2000">${escapeHtml(w.description)}</textarea>`)}
    ${exercisesEditor(w.exercises ?? [])}
  `, async (data) => {
    await api<Workout>(`/workouts/${id}`, {
      method: 'PATCH',
      body: { title: str(data, 'title'), description: str(data, 'description') || null, exercises: exercisesFrom(data) },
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

    openView('TREINO', w.title, `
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

els.workoutSearch.addEventListener('input', () => {
  if (token) renderWorkouts();
});
els.btnNewWorkout.addEventListener('click', () => {
  if (token && isStaff()) void openCreateWorkout();
});

/* ---------- check-ins ---------- */
async function loadCheckins(): Promise<void> {
  try {
    checkinsCache = (await api<CheckIn[]>('/check-ins?limit=100')).data;
    renderCheckins();
  } catch (err) {
    els.checkinsBody.innerHTML = `<tr><td colspan="3" class="empty">${escapeHtml(message(err))}</td></tr>`;
  }
}

function renderCheckins(): void {
  const search = els.checkinSearch.value.trim().toLowerCase();
  const rows = checkinsCache.filter((c) => !search || (c.member?.user?.name ?? '').toLowerCase().includes(search));

  els.checkinsBody.innerHTML = rows.length
    ? rows.map((c) => `
        <tr>
          <td><strong>${escapeHtml(c.member?.user?.name)}</strong></td>
          <td>${formatDate(c.createdAt)} <span class="muted">· ${relativeTime(c.createdAt)}</span></td>
          <td>${c.recordedBy
            ? `${escapeHtml(c.recordedBy.name)} <span class="badge role">${c.recordedBy.role ? ROLE_LABEL[c.recordedBy.role] : ''}</span>`
            : '<span class="muted">—</span>'}</td>
        </tr>`).join('')
    : '<tr><td colspan="3" class="empty">Nenhum check-in encontrado.</td></tr>';
}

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

els.checkinSearch.addEventListener('input', () => {
  if (token) renderCheckins();
});
els.btnNewCheckin.addEventListener('click', () => {
  if (token) openCheckin();
});

els.formCheckin.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideError(els.checkinError);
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
    await loadPage(currentPage);
  } catch (err) {
    showError(els.checkinError, message(err));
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
  return loadCheckins();
}

/* ---------- inicialização ---------- */
setAuthMode('login');
void restoreSession();
