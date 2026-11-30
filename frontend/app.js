"use strict";
const API_BASE_URL = 'http://localhost:8080'; // mude para http://localhost:3000 se necessário
/* ---------- Elementos do HTML ---------- */
function el(id) {
    const node = document.getElementById(id);
    if (!node)
        throw new Error(`Elemento não encontrado no HTML: #${id}`);
    return node;
}
const els = {
    sidebar: el('sidebar'),
    btnMenu: el('btnMenu'),
    btnLogout: el('btnLogout'),
    userCard: el('userCard'),
    userAvatar: el('userAvatar'),
    userName: el('userName'),
    userRole: el('userRole'),
    badgeRole: el('badgeRole'),
    btnCreate: el('btnCreate'),
    // auth
    authOverlay: el('authOverlay'),
    authTitle: el('authTitle'),
    authSubtitle: el('authSubtitle'),
    authForm: el('authForm'),
    authMode: el('authMode'),
    registerFields: el('registerFields'),
    authBtn: el('authBtn'),
    switchText: el('switchText'),
    switchLink: el('switchLink'),
    authError: el('authError'),
    // páginas
    pages: {
        dashboard: el('pageDashboard'),
        members: el('pageMembers'),
        workouts: el('pageWorkouts'),
        checkins: el('pageCheckins'),
    },
    pageTitle: el('pageTitle'),
    navItems: Array.from(document.querySelectorAll('.nav-item')),
    // stats
    statMembers: el('statMembers'),
    statWorkouts: el('statWorkouts'),
    statCheckins: el('statCheckins'),
    statInstance: el('statInstance'),
    // membros
    memberSearch: el('memberSearch'),
    memberStatus: el('memberStatus'),
    membersBody: el('membersBody'),
    btnNewMember: el('btnNewMember'),
    // treinos
    workoutSearch: el('workoutSearch'),
    workoutsBody: el('workoutsBody'),
    btnNewWorkout: el('btnNewWorkout'),
    // check-ins
    checkinSearch: el('checkinSearch'),
    checkinsBody: el('checkinsBody'),
    btnNewCheckin: el('btnNewCheckin'),
    // modais
    overlay: el('overlay'),
    modal: el('modalForm'),
    btnCloseModal: el('btnCloseModal'),
    modalTitle: el('modalTitle'),
    modalFields: el('modalFields'),
    formModal: el('formModal'),
    btnModalCancel: el('btnModalCancel'),
    modalError: el('modalError'),
    checkinModal: el('modalCheckin'),
    btnCloseCheckin: el('btnCloseCheckin'),
    formCheckin: el('formCheckin'),
    btnCheckinCancel: el('btnCheckinCancel'),
    checkinError: el('checkinError'),
};
/* ---------- Estado ---------- */
let token = localStorage.getItem('token') || '';
let role = null;
let currentPage = 'dashboard';
let modalSubmit = null;
let workoutsCache = [];
let checkinsCache = [];
/* ---------- Helpers ---------- */
function isStaff() {
    return role === 'ADMIN' || role === 'TRAINER';
}
function message(err) {
    if (err instanceof Error && err.message)
        return err.message;
    return err?.error?.message ?? 'Erro inesperado. Tente novamente.';
}
function showError(target, msg) {
    target.textContent = msg;
    target.style.display = 'block';
}
function hideError(target) {
    target.style.display = 'none';
    target.textContent = '';
}
function escapeHtml(value) {
    if (value == null)
        return '';
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
    };
    return String(value).replace(/[&<>"']/g, (c) => map[c] ?? c);
}
function formatStatus(status) {
    const map = {
        ACTIVE: 'Ativo',
        INACTIVE: 'Inativo',
        SUSPENDED: 'Suspenso',
    };
    return map[status ?? ''] || status || '—';
}
function formatDate(iso) {
    if (!iso)
        return '—';
    return new Date(iso).toLocaleString('pt-BR');
}
function formValues(form) {
    const result = {};
    new FormData(form).forEach((value, key) => {
        result[key] = String(value);
    });
    return result;
}
async function api(path, opts = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (token)
        headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${API_BASE_URL}/api/v1${path}`, {
        method: opts.method ?? 'GET',
        headers,
        body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
        const failure = payload;
        const err = new Error(failure?.error?.message ?? `Erro ${res.status}`);
        throw err;
    }
    return payload;
}
/* ---------- Autenticação ---------- */
function setAuthMode(mode) {
    els.authMode.value = mode;
    const register = mode === 'register';
    els.registerFields.style.display = register ? 'flex' : 'none';
    const nameInput = els.authForm.elements.namedItem('name');
    if (nameInput)
        nameInput.disabled = !register;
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
    const values = formValues(els.authForm);
    const mode = els.authMode.value === 'register' ? 'register' : 'login';
    const body = mode === 'register'
        ? { name: values.name ?? '', email: values.email ?? '', password: values.password ?? '' }
        : { email: values.email ?? '', password: values.password ?? '' };
    try {
        const res = await api(`/auth/${mode}`, {
            method: 'POST',
            body,
        });
        applyAuth(res.data.accessToken, res.data.user);
    }
    catch (err) {
        showError(els.authError, message(err));
    }
});
function applyAuth(newToken, currentUser) {
    token = newToken;
    role = currentUser.role;
    localStorage.setItem('token', token);
    els.authOverlay.style.display = 'none';
    els.userCard.style.display = 'block';
    els.userAvatar.textContent = (currentUser.name || currentUser.email || 'U').charAt(0).toUpperCase();
    els.userName.textContent = currentUser.name || currentUser.email;
    els.userRole.textContent = currentUser.role;
    els.badgeRole.textContent = currentUser.role;
    showPage('dashboard');
    void loadPage('dashboard');
}
function clearAuth() {
    token = '';
    role = null;
    localStorage.removeItem('token');
    els.userCard.style.display = 'none';
    els.authOverlay.style.display = 'flex';
    setAuthMode('login');
    updatePermissions();
}
els.btnLogout.addEventListener('click', () => clearAuth());
async function restoreSession() {
    if (!token) {
        clearAuth();
        return;
    }
    try {
        const res = await api('/auth/me');
        applyAuth(token, res.data);
    }
    catch {
        clearAuth();
    }
}
/* ---------- Navegação / permissões ---------- */
const titles = {
    dashboard: 'Dashboard',
    members: 'Membros',
    workouts: 'Treinos',
    checkins: 'Check-ins',
};
function updatePermissions() {
    const logged = !!token;
    els.btnLogout.style.display = logged ? 'block' : 'none';
    els.btnNewMember.style.display = logged && role === 'ADMIN' ? 'inline-block' : 'none';
    els.btnNewWorkout.style.display = logged && isStaff() ? 'inline-block' : 'none';
    els.btnNewCheckin.style.display = logged ? 'inline-block' : 'none';
    els.btnCreate.style.display = logged && currentPage !== 'dashboard'
        && (currentPage !== 'members' || role === 'ADMIN')
        && (currentPage !== 'workouts' || isStaff())
        ? 'inline-block'
        : 'none';
}
function showPage(page) {
    currentPage = page;
    Object.values(els.pages).forEach((section) => {
        section.style.display = 'none';
    });
    const target = els.pages[currentPage];
    if (target)
        target.style.display = 'block';
    els.pageTitle.textContent = titles[currentPage] ?? currentPage;
    els.navItems.forEach((item) => {
        item.classList.toggle('active', item.dataset.page === currentPage);
    });
    updatePermissions();
}
els.navItems.forEach((item) => {
    item.addEventListener('click', (e) => {
        e.preventDefault();
        if (!token)
            return;
        const page = item.dataset.page ?? 'dashboard';
        showPage(page);
        void loadPage(page);
    });
});
els.btnMenu.addEventListener('click', () => els.sidebar.classList.toggle('open'));
els.btnCreate.addEventListener('click', () => {
    if (currentPage === 'members' && role === 'ADMIN')
        openCreateMember();
    else if (currentPage === 'workouts' && isStaff())
        void openCreateWorkout();
    else if (currentPage === 'checkins')
        openCheckin();
});
/* ---------- Modais ---------- */
function openModal(title, fields, onSubmit) {
    els.modalTitle.textContent = title;
    els.modalFields.innerHTML = fields;
    modalSubmit = onSubmit;
    hideError(els.modalError);
    els.overlay.style.display = 'block';
    els.modal.style.display = 'block';
}
function openCheckin() {
    const memberField = els.formCheckin.querySelector('.field');
    if (memberField)
        memberField.style.display = isStaff() ? 'block' : 'none';
    els.formCheckin.reset();
    hideError(els.checkinError);
    els.overlay.style.display = 'block';
    els.checkinModal.style.display = 'block';
}
function closeModals() {
    els.overlay.style.display = 'none';
    els.modal.style.display = 'none';
    els.checkinModal.style.display = 'none';
    modalSubmit = null;
}
els.overlay.addEventListener('click', closeModals);
els.btnCloseModal.addEventListener('click', closeModals);
els.btnModalCancel.addEventListener('click', closeModals);
els.btnCloseCheckin.addEventListener('click', closeModals);
els.btnCheckinCancel.addEventListener('click', closeModals);
els.formModal.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideError(els.modalError);
    try {
        if (modalSubmit)
            await modalSubmit(formValues(els.formModal));
        closeModals();
    }
    catch (err) {
        showError(els.modalError, message(err));
    }
});
/* ---------- Dashboard ---------- */
async function loadDashboard() {
    const [membersRes, workoutsRes, checkinsRes, healthRes] = await Promise.allSettled([
        isStaff() ? api('/members?limit=1') : api('/members/me'),
        api('/workouts?limit=1'),
        api('/check-ins?limit=1'),
        fetch(`${API_BASE_URL}/health`).then((r) => r.json()),
    ]);
    if (membersRes.status === 'fulfilled') {
        const value = membersRes.value;
        els.statMembers.textContent = String(value.meta?.total ?? (Array.isArray(value.data) ? value.data.length : 1));
    }
    if (workoutsRes.status === 'fulfilled') {
        els.statWorkouts.textContent = String(workoutsRes.value.meta?.total ?? workoutsRes.value.data.length);
    }
    if (checkinsRes.status === 'fulfilled') {
        els.statCheckins.textContent = String(checkinsRes.value.meta?.total ?? checkinsRes.value.data.length);
    }
    if (healthRes.status === 'fulfilled') {
        els.statInstance.textContent = String(healthRes.value.instance ?? '—');
    }
}
/* ---------- Membros ---------- */
async function loadMembers() {
    try {
        let rows;
        if (isStaff()) {
            const params = new URLSearchParams({ page: '1', limit: '50' });
            const search = els.memberSearch.value.trim();
            const status = els.memberStatus.value;
            if (search)
                params.set('search', search);
            if (status)
                params.set('status', status);
            rows = (await api(`/members?${params}`)).data;
        }
        else {
            const mine = (await api('/members/me')).data;
            rows = [mine];
        }
        els.membersBody.innerHTML = rows.length
            ? rows.map((m) => {
                const canEdit = role === 'ADMIN' || !isStaff();
                const attrs = [
                    `data-id="${escapeHtml(m.id)}"`,
                    `data-phone="${escapeHtml(m.phone)}"`,
                    `data-birthdate="${escapeHtml(m.birthDate)}"`,
                    `data-status="${escapeHtml(m.status)}"`,
                ].join(' ');
                return `
          <tr>
            <td><strong>${escapeHtml(m.user.name)}</strong></td>
            <td>${escapeHtml(m.user.email)}</td>
            <td><span class="badge status-${escapeHtml(m.status?.toLowerCase())}">${formatStatus(m.status)}</span></td>
            <td>${escapeHtml(m.phone)}</td>
            <td>${canEdit ? `<button class="btn btn-sm btn-outline" data-action="edit-member" ${attrs}>Editar</button>` : '—'}</td>
          </tr>
        `;
            }).join('')
            : '<tr><td colspan="5">Nenhum membro encontrado.</td></tr>';
    }
    catch {
        els.membersBody.innerHTML = '<tr><td colspan="5">Erro ao carregar membros</td></tr>';
    }
}
function openCreateMember() {
    openModal('Novo membro', `
    <div class="field"><label>Nome completo</label><input name="name" required minlength="2" /></div>
    <div class="field"><label>E-mail</label><input name="email" type="email" required /></div>
    <div class="field"><label>Senha (mín. 8)</label><input name="password" type="password" required minlength="8" /></div>
    <div class="field"><label>Telefone</label><input name="phone" placeholder="(86) 99999-0000" /></div>
    <div class="field"><label>Data de nascimento</label><input name="birthDate" type="date" /></div>
  `, async (values) => {
        await api('/members', {
            method: 'POST',
            body: memberBody(values, true),
        });
        await loadMembers();
    });
}
function memberBody(values, create) {
    const body = {
        phone: values.phone?.trim() ? values.phone.trim() : null,
        birthDate: values.birthDate?.trim() ? values.birthDate.trim() : null,
    };
    if (create) {
        body.name = values.name ?? '';
        body.email = values.email ?? '';
        body.password = values.password ?? '';
    }
    else if (values.status) {
        body.status = values.status;
    }
    return body;
}
function openEditMember(dataset) {
    const statusSelect = role === 'ADMIN'
        ? `<div class="field"><label>Status</label><select name="status">
        <option value="ACTIVE" ${dataset.status === 'ACTIVE' ? 'selected' : ''}>Ativo</option>
        <option value="INACTIVE" ${dataset.status === 'INACTIVE' ? 'selected' : ''}>Inativo</option>
        <option value="SUSPENDED" ${dataset.status === 'SUSPENDED' ? 'selected' : ''}>Suspenso</option>
      </select></div>`
        : '';
    const id = dataset.id ?? '';
    openModal('Editar membro', `
    <div class="field"><label>Telefone</label><input name="phone" value="${escapeHtml(dataset.phone)}" /></div>
    <div class="field"><label>Data de nascimento</label><input name="birthDate" type="date" value="${escapeHtml(dataset.birthdate)}" /></div>
    ${statusSelect}
  `, async (values) => {
        await api(`/members/${id}`, { method: 'PATCH', body: memberBody(values, false) });
        await loadMembers();
    });
}
els.memberSearch.addEventListener('input', () => {
    if (token && isStaff())
        void loadMembers();
});
els.memberStatus.addEventListener('change', () => {
    if (token && isStaff())
        void loadMembers();
});
/* ---------- Treinos ---------- */
async function loadWorkouts() {
    try {
        workoutsCache = (await api('/workouts?limit=100')).data;
        renderWorkouts();
    }
    catch {
        els.workoutsBody.innerHTML = '<tr><td colspan="6">Erro ao carregar treinos</td></tr>';
    }
}
function renderWorkouts() {
    const search = els.workoutSearch.value.trim().toLowerCase();
    const rows = workoutsCache.filter((w) => !search || w.title.toLowerCase().includes(search));
    els.workoutsBody.innerHTML = rows.length
        ? rows.map((w) => `
        <tr>
          <td><strong>${escapeHtml(w.title)}</strong></td>
          <td>${escapeHtml(w.member?.user?.name)}</td>
          <td>${escapeHtml(w.trainer?.name)}</td>
          <td>${Array.isArray(w.exercises) ? w.exercises.length : 0}</td>
          <td>${formatDate(w.createdAt)}</td>
          <td>${isStaff()
            ? `<button class="btn btn-sm btn-outline" data-action="delete-workout" data-id="${escapeHtml(w.id)}">Excluir</button>`
            : '—'}</td>
        </tr>
      `).join('')
        : '<tr><td colspan="6">Nenhum treino encontrado.</td></tr>';
}
async function openCreateWorkout() {
    try {
        const members = (await api('/members?limit=100')).data;
        if (!members.length) {
            showError(els.modalError, 'Cadastre um membro antes de criar um treino.');
            return;
        }
        const options = members
            .map((m) => `<option value="${escapeHtml(m.id)}">${escapeHtml(m.user.name)} — ${escapeHtml(m.user.email)}</option>`)
            .join('');
        openModal('Novo treino', `
      <div class="field"><label>Título</label><input name="title" required minlength="2" /></div>
      <div class="field"><label>Membro</label><select name="memberId" required>${options}</select></div>
      <div class="field"><label>Descrição</label><textarea name="description"></textarea></div>
      <div class="field"><label>Exercício (opcional)</label><input name="exerciseName" placeholder="Agachamento" /></div>
      <div class="field"><label>Séries / Repetições / Carga</label>
        <div style="display:flex; gap:8px">
          <input name="sets" type="number" min="1" max="20" value="3" />
          <input name="reps" type="number" min="1" max="200" value="12" />
          <input name="load" type="number" min="0" max="1000" step="0.5" placeholder="Carga" />
        </div>
      </div>
    `, async (values) => {
            const exercises = values.exerciseName?.trim()
                ? [{
                        name: values.exerciseName.trim(),
                        sets: Number(values.sets || 1),
                        reps: Number(values.reps || 1),
                        ...(values.load ? { load: Number(values.load) } : {}),
                    }]
                : [];
            await api('/workouts', {
                method: 'POST',
                body: {
                    title: values.title,
                    memberId: values.memberId,
                    description: values.description?.trim() || null,
                    exercises,
                },
            });
            await loadWorkouts();
        });
    }
    catch (err) {
        showError(els.modalError, message(err));
    }
}
async function deleteWorkout(id) {
    if (!window.confirm('Excluir este treino?'))
        return;
    try {
        await api(`/workouts/${id}`, { method: 'DELETE' });
        await loadWorkouts();
    }
    catch (err) {
        window.alert(message(err));
    }
}
els.workoutSearch.addEventListener('input', () => {
    if (token)
        renderWorkouts();
});
els.btnNewWorkout.addEventListener('click', () => {
    if (token && isStaff())
        void openCreateWorkout();
});
/* ---------- Check-ins ---------- */
async function loadCheckins() {
    try {
        checkinsCache = (await api('/check-ins?limit=100')).data;
        renderCheckins();
    }
    catch {
        els.checkinsBody.innerHTML = '<tr><td colspan="3">Erro ao carregar check-ins</td></tr>';
    }
}
function renderCheckins() {
    const search = els.checkinSearch.value.trim().toLowerCase();
    const rows = checkinsCache.filter((c) => !search
        || c.member?.user?.name?.toLowerCase().includes(search));
    els.checkinsBody.innerHTML = rows.length
        ? rows.map((c) => `
        <tr>
          <td><strong>${escapeHtml(c.member?.user?.name)}</strong></td>
          <td>${formatDate(c.createdAt)}</td>
          <td>${escapeHtml(c.recordedBy?.name)}</td>
        </tr>
      `).join('')
        : '<tr><td colspan="3">Nenhum check-in encontrado.</td></tr>';
}
els.checkinSearch.addEventListener('input', () => {
    if (token)
        renderCheckins();
});
els.btnNewCheckin.addEventListener('click', () => {
    if (token)
        openCheckin();
});
els.formCheckin.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideError(els.checkinError);
    try {
        let body = {};
        if (isStaff()) {
            const email = String(formValues(els.formCheckin).memberEmail ?? '').trim();
            if (!email)
                throw new Error('Informe o e-mail do membro');
            const members = (await api(`/members?search=${encodeURIComponent(email)}&limit=50`)).data;
            const member = members.find((m) => m.user.email.toLowerCase() === email.toLowerCase());
            if (!member)
                throw new Error('Membro não encontrado para este e-mail');
            body = { memberId: member.id };
        }
        await api('/check-ins', { method: 'POST', body });
        closeModals();
        await loadCheckins();
    }
    catch (err) {
        showError(els.checkinError, message(err));
    }
});
/* ---------- Ações das tabelas ---------- */
function handleTableAction(event) {
    const button = event.target.closest('button[data-action]');
    if (!button)
        return;
    if (button.dataset.action === 'edit-member')
        openEditMember(button.dataset);
    if (button.dataset.action === 'delete-workout' && button.dataset.id)
        void deleteWorkout(button.dataset.id);
}
els.membersBody.addEventListener('click', handleTableAction);
els.workoutsBody.addEventListener('click', handleTableAction);
/* ---------- Carregamento por página ---------- */
async function loadPage(page) {
    if (!token)
        return;
    if (page === 'dashboard')
        return loadDashboard();
    if (page === 'members')
        return loadMembers();
    if (page === 'workouts')
        return loadWorkouts();
    if (page === 'checkins')
        return loadCheckins();
    return undefined;
}
/* ---------- Inicialização ---------- */
setAuthMode('login');
void restoreSession();
