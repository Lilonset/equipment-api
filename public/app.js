// Простой клиент для API: вход, список оборудования, история перемещений.
// Страница отдаётся тем же сервером, поэтому адрес API относительный.
const API = '/api';

const STATUS = {
  IN_USE: 'В эксплуатации',
  IN_STORAGE: 'На хранении',
  REPAIR: 'В ремонте',
  WRITTEN_OFF: 'Списано',
};

const $ = (id) => document.getElementById(id);
let currentUser = null;
let editingId = null; // null — добавление, число — изменение
const isAdmin = () => currentUser && currentUser.role === 'admin';

function showMessage(text) {
  $('message').textContent = text || '';
}

// Токен хранится в sessionStorage (очищается при закрытии вкладки)
function getToken() {
  try { return sessionStorage.getItem('token'); } catch { return null; }
}
function setToken(token) {
  try {
    if (token) sessionStorage.setItem('token', token);
    else sessionStorage.removeItem('token');
  } catch { /* хранилище недоступно — работаем без него */ }
}

// Запрос к API с токеном; при ошибке бросает Error с текстом от сервера
async function api(path, method = 'GET', payload) {
  const headers = { Authorization: `Bearer ${getToken()}` };
  if (payload) headers['Content-Type'] = 'application/json';
  const res = await fetch(API + path, { method, headers, body: payload ? JSON.stringify(payload) : undefined });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) logout();
    const d = Array.isArray(body.error?.details) ? ' ' + body.error.details.map((x) => x.message).join('; ') : '';
    throw new Error(`${res.status}: ${body.error?.message || 'Ошибка запроса'}.${d}`);
  }
  return body;
}

function cell(tr, text) {
  const td = document.createElement('td');
  td.textContent = text;
  tr.appendChild(td);
  return td;
}

async function loadEquipment() {
  showMessage('');
  const params = new URLSearchParams({ limit: '100' });
  if ($('status').value) params.set('status', $('status').value);
  if ($('search').value.trim()) params.set('search', $('search').value.trim());

  try {
    const { data, meta } = await api(`/equipment?${params}`);
    $('count').textContent = meta.total;
    $('rows').replaceChildren();
    for (const item of data) {
      const tr = document.createElement('tr');
      cell(tr, item.id);
      cell(tr, item.name);
      cell(tr, item.inventoryNumber);
      cell(tr, STATUS[item.status] || item.status);
      cell(tr, item.location.name);
      cell(tr, item.createdBy.name);
      const td = document.createElement('td');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = 'История';
      btn.addEventListener('click', () => showHistory(item));
      td.appendChild(btn);
      if (isAdmin()) {
        const edit = document.createElement('button');
        edit.type = 'button';
        edit.textContent = 'Изменить';
        edit.addEventListener('click', () => openForm(item));
        const del = document.createElement('button');
        del.type = 'button';
        del.textContent = 'Удалить';
        del.addEventListener('click', () => removeItem(item));
        td.append(' ', edit, ' ', del);
      }
      tr.appendChild(td);
      $('rows').appendChild(tr);
    }
    if (data.length === 0) showMessage('Ничего не найдено');
  } catch (err) {
    showMessage(err.message);
  }
}

async function showHistory(item) {
  try {
    const { data } = await api(`/equipment/${item.id}/movements`);
    $('history-title').textContent = `${item.name} (${item.inventoryNumber})`;
    $('history-list').replaceChildren();
    for (const m of data) {
      const li = document.createElement('li');
      const date = new Date(m.movedAt).toLocaleString('ru-RU');
      const from = m.fromLocation ? m.fromLocation.name : '—';
      li.textContent = `${date}: ${from} → ${m.toLocation.name}, выполнил: ${m.movedBy.name}` +
        (m.comment ? ` (${m.comment})` : '');
      $('history-list').appendChild(li);
    }
    $('history').hidden = false;
  } catch (err) {
    showMessage(err.message);
  }
}

// ---- Администратор: добавление, изменение, удаление ----
async function openForm(item) {
  showMessage('');
  editingId = item ? item.id : null;
  $('equip-form-title').textContent = item ? `Изменение: ${item.name}` : 'Новое оборудование';
  $('f-name').value = item ? item.name : '';
  $('f-inv').value = item ? item.inventoryNumber : '';
  $('f-serial').value = item?.serialNumber || '';
  $('f-status').value = item ? item.status : 'IN_USE';
  $('f-date').value = item?.purchaseDate ? item.purchaseDate.slice(0, 10) : '';
  $('f-notes').value = item?.notes || '';
  // место выбирается только при добавлении: у существующего оно меняется перемещением
  $('f-location-label').hidden = !!item;
  $('f-hint').textContent = item ? 'Место размещения меняется через перемещение (POST /api/movements), здесь оно недоступно.' : '';
  if (!item) {
    try {
      const { data } = await api('/locations?limit=100');
      $('f-location').replaceChildren(...data.map((l) => new Option(l.name, l.id)));
    } catch (err) { showMessage(err.message); return; }
  }
  $('equip-form').hidden = false;
  $('f-name').focus();
}

async function removeItem(item) {
  if (!confirm(`Удалить «${item.name}» (${item.inventoryNumber})? История перемещений тоже будет удалена.`)) return;
  try {
    await api(`/equipment/${item.id}`, 'DELETE');
    await loadEquipment();
    showMessage(`Удалено: ${item.name}`);
  } catch (err) { showMessage(err.message); }
}

$('add-btn').addEventListener('click', () => openForm(null));
$('equip-cancel').addEventListener('click', () => { $('equip-form').hidden = true; });
$('equip-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    name: $('f-name').value,
    inventoryNumber: $('f-inv').value,
    serialNumber: $('f-serial').value || null,
    status: $('f-status').value,
    purchaseDate: $('f-date').value || null,
    notes: $('f-notes').value || null,
  };
  try {
    if (editingId) await api(`/equipment/${editingId}`, 'PATCH', payload);
    else await api('/equipment', 'POST', { ...payload, locationId: Number($('f-location').value) });
    $('equip-form').hidden = true;
    await loadEquipment();
    showMessage(editingId ? 'Изменения сохранены' : 'Оборудование добавлено');
  } catch (err) { showMessage(err.message); }
});

function showApp(user) {
  currentUser = user;
  $('admin-tools').hidden = !isAdmin();
  $('equip-form').hidden = true;
  $('who').textContent = `${user.name} (${user.role})`;
  $('login-box').hidden = true;
  $('app-box').hidden = false;
  loadEquipment();
}

function logout() {
  setToken(null);
  $('app-box').hidden = true;
  $('login-box').hidden = false;
  $('history').hidden = true;
  currentUser = null;
}

// Переключение между окнами входа и регистрации
function showTab(name) {
  const isLogin = name === 'login';
  $('login-form').hidden = !isLogin;
  $('register-form').hidden = isLogin;
  $('tab-login').classList.toggle('active', isLogin);
  $('tab-register').classList.toggle('active', !isLogin);
  showMessage('');
}
$('tab-login').addEventListener('click', () => showTab('login'));
$('tab-register').addEventListener('click', () => showTab('register'));
$('to-register').addEventListener('click', (e) => { e.preventDefault(); showTab('register'); });
$('to-login').addEventListener('click', (e) => { e.preventDefault(); showTab('login'); });

// Текст ошибки от сервера вместе с деталями валидации
function errorText(res, body, fallback) {
  const err = body.error || {};
  const details = Array.isArray(err.details) ? ' ' + err.details.map((d) => d.message).join('; ') : '';
  return `${res.status}: ${err.message || fallback}.${details}`;
}

// Регистрация: после успеха открываем окно входа с подставленным email
$('register-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  showMessage('');
  try {
    const res = await fetch(`${API}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: $('reg-name').value,
        email: $('reg-email').value,
        password: $('reg-password').value,
      }),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(errorText(res, body, 'Ошибка регистрации'));
    $('email').value = body.data.email;
    $('password').value = '';
    $('register-form').reset();
    showTab('login');
    showMessage('Регистрация выполнена (роль: ' + body.data.role + '). Теперь введите пароль и войдите.');
    $('password').focus();
  } catch (err) {
    showMessage(err.message);
  }
});

$('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  showMessage('');
  try {
    const res = await fetch(`${API}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: $('email').value, password: $('password').value }),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(errorText(res, body, 'Ошибка входа'));
    setToken(body.data.token);
    showApp(body.data.user);
  } catch (err) {
    showMessage(err.message);
  }
});

$('filter-form').addEventListener('submit', (e) => { e.preventDefault(); loadEquipment(); });
$('logout').addEventListener('click', logout);
$('history-close').addEventListener('click', () => { $('history').hidden = true; });

// Если токен уже есть (обновили страницу) — сразу показываем список
if (getToken()) {
  api('/auth/me').then((r) => showApp(r.data)).catch(() => logout());
}
