/* Рабочее место ответственного: вход, разделы, действия. Данные — в таблице офиса (через шлюз Api.gs). */
(function () {
  const { offices, call, store, el, fmtDate, fmtDay, plural, norm } = window.TMC;
  const $ = id => document.getElementById(id);
  const SESSION_KEY = 'tmc_session';
  let session = store.get(SESSION_KEY);
  let meta = null, catalogCache = null;
  let metaReady = Promise.resolve();   // справочники (этажи, квартал очереди) — карточкам заявок нужны до отрисовки

  // ---------- Связь ----------

  async function api(action, body) {
    try {
      return await call(session.officeId, action, Object.assign({ token: session.token }, body || {}));
    } catch (e) {
      if (e.auth) { logout(e.message); throw new Error(e.message); }
      throw e;
    }
  }
  window.TMC.api = (a, b) => api(a, b);

  let toastTimer;
  function toast(text, bad) {
    let t = document.querySelector('.toast');
    if (!t) { t = el('div', { class: 'toast', role: 'status' }); document.body.append(t); }
    t.textContent = text;
    t.className = 'toast' + (bad ? ' bad' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.remove(), bad ? 7000 : 4000);
  }
  window.TMC.toast = toast;

  // ---------- Вход ----------

  function showLogin(msg) {
    $('appView').classList.add('hidden');
    $('loginView').classList.remove('hidden');
    $('loginOffice').replaceChildren(...offices.map(o => el('option', { value: o.id, text: o.name })));
    $('loginOfficeWrap').classList.toggle('hidden', offices.length < 2 || !!window.TMC_GAS);
    const last = store.get('tmc_last') || {};
    if ((window.TMC_GAS || TMC.hub) && !$('codeLoginWrap')) {
      // корпоративный Google: вход по почте; хаб на GitHub — по личному коду. Пароль офиса не показываем.
      const parts = [];
      if (window.TMC_GAS) {
        const b = el('button', { class: 'btn', type: 'button', id: 'emailLogin', text: 'Войти по корпоративной почте' });
        b.addEventListener('click', async () => {
          b.disabled = true; $('loginErr').textContent = '';
          try { begin(await call(null, 'emailLogin'), null); }
          catch (e) { $('loginErr').textContent = e.message; }
          finally { b.disabled = false; }
        });
        parts.push(b);
      }
      if (!window.TMC_GAS) parts.push(mailLoginBox());
      parts.push(el('p', { class: 'muted small', style: 'margin:0', text: 'Вход — только для тех, кого системный администратор добавил в список доступа.' }),
        codeLoginBox(false));
      $('loginForm').insertBefore(el('div', { id: 'codeLoginWrap', style: 'display:grid;gap:8px;margin-bottom:8px' }, ...parts), $('loginOfficeWrap'));
      [$('loginOfficeWrap'), $('loginName').closest('label'), $('loginPass').closest('label'), $('loginBtn')].forEach(x => x && (x.style.display = 'none'));
    }
    if (last.officeId && TMC.office(last.officeId)) $('loginOffice').value = last.officeId;
    if (last.name) $('loginName').value = last.name;
    $('loginErr').textContent = msg || '';
    (last.name ? $('loginPass') : $('loginName')).focus();
  }

  /** Вход по почте: код приходит письмом на почту из списка доступа (сайт на GitHub). */
  function mailLoginBox() {
    const mail = el('input', { type: 'text', inputmode: 'email', placeholder: 'name@yandex-team.ru', autocomplete: 'username' });
    const code = el('input', { type: 'text', inputmode: 'numeric', placeholder: '6 цифр из письма', autocomplete: 'one-time-code', maxlength: '7' });
    const ask = el('button', { class: 'btn', type: 'button', text: 'Получить код на почту' });
    const go = el('button', { class: 'btn', type: 'button', text: 'Войти' });
    const note = el('p', { class: 'muted small', style: 'margin:0' });
    const step2 = el('div', { class: 'hidden', style: 'display:grid;gap:8px' }, note,
      el('label', { class: 'field' }, el('span', { text: 'Код из письма' }), code), go);
    const last = store.get('tmc_mail');
    if (last) mail.value = last;
    ask.addEventListener('click', async () => {
      ask.disabled = true; $('loginErr').textContent = '';
      try {
        const r = await call(null, 'mailCodeSend', { email: mail.value });
        store.set('tmc_mail', mail.value.trim());
        note.textContent = r.message; step2.classList.remove('hidden'); ask.textContent = 'Отправить код ещё раз'; ask.className = 'btn ghost'; code.focus();
      } catch (e) { $('loginErr').textContent = e.message; }
      finally { ask.disabled = false; }
    });
    const send = async () => {
      go.disabled = true; $('loginErr').textContent = '';
      try { const r = await call(null, 'mailCodeLogin', { email: mail.value, code: code.value }); code.value = ''; begin(r, null); }
      catch (e) { $('loginErr').textContent = e.message; }
      finally { go.disabled = false; }
    };
    go.addEventListener('click', send);
    code.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); send(); } });
    mail.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); ask.click(); } });
    return el('div', { style: 'display:grid;gap:8px' }, el('label', { class: 'field' }, el('span', { text: 'Рабочая почта' }), mail), ask, step2);
  }

  /** Вход по личному коду — для тех, чей Google-аккаунт вне организации (код выдаёт системный администратор). */
  function codeLoginBox(openNow) {
    const mail = el('input', { type: 'text', inputmode: 'email', placeholder: 'почта из списка доступа', autocomplete: 'username' });
    const code = el('input', { type: 'password', placeholder: 'XXXX-XXXX-XXXX-XXXX', autocomplete: 'one-time-code' });
    const go = el('button', { class: 'btn ghost', type: 'button', text: 'Войти по коду' });
    const box = el('div', { class: 'hidden', style: 'display:grid;gap:8px' },
      el('label', { class: 'field' }, el('span', { text: 'Почта' }), mail),
      el('label', { class: 'field' }, el('span', { text: 'Личный код' }), code), go);
    const open = el('button', { class: 'link', type: 'button', style: 'justify-self:start', text: 'Войти по личному коду' });
    open.addEventListener('click', () => { open.classList.add('hidden'); box.classList.remove('hidden'); mail.focus(); });
    if (openNow) { open.classList.add('hidden'); box.classList.remove('hidden'); go.className = 'btn'; }
    const send = async () => {
      go.disabled = true; $('loginErr').textContent = '';
      try { const r = await call(null, 'codeLogin', { email: mail.value, code: code.value }); code.value = ''; begin(r, null); }
      catch (e) { $('loginErr').textContent = e.message; }
      finally { go.disabled = false; }
    };
    go.addEventListener('click', send);
    code.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); send(); } });
    return el('div', { style: 'display:grid;gap:8px' }, open, box);
  }

  $('loginForm').addEventListener('submit', async ev => {
    ev.preventDefault();
    const officeId = $('loginOffice').value || (offices[0] && offices[0].id);
    const name = $('loginName').value.trim();
    if (!name) { $('loginErr').textContent = 'Укажите своё имя — оно попадёт в журнал операций.'; return; }
    $('loginBtn').disabled = true; $('loginErr').textContent = '';
    try {
      const res = await call(officeId, 'login', { password: $('loginPass').value, name });
      store.set('tmc_last', { officeId, name });
      $('loginPass').value = '';
      begin(res, officeId);
    } catch (e) {
      $('loginErr').textContent = e.message;
    } finally { $('loginBtn').disabled = false; }
  });

  /** Вход состоялся: res — {token, name, role, offices:[{id,name}]}. */
  function begin(res, officeId) {
    const list = res.offices && res.offices.length ? res.offices : null;
    const last = store.get('tmc_last') || {};
    const pick = officeId || (list && list.some(o => o.id === last.officeId) ? last.officeId : list && list[0].id) || (offices[0] && offices[0].id);
    session = { officeId: pick, token: res.token, name: res.name, office: res.office, role: res.role || 'office', offices: list };
    store.set(SESSION_KEY, session);
    startApp();
  }

  /** Сменить офис без выхода (если доступно несколько). */
  function switchTo(id) {
    if (!session || id === session.officeId) return;
    session.officeId = id;
    const o = (session.offices || []).find(x => x.id === id);
    session.office = o ? o.name : '';
    store.set(SESSION_KEY, session);
    store.set('tmc_last', Object.assign(store.get('tmc_last') || {}, { officeId: id }));
    meta = null; catalogCache = null;
    startApp();
  }
  window.TMC.switchOffice = switchTo;

  function logout(msg) {
    store.del(SESSION_KEY);
    session = null; meta = null; catalogCache = null;
    showLogin(msg);
  }
  $('logout').addEventListener('click', () => logout());
  $('switchOffice').addEventListener('click', () => logout());

  async function startApp() {
    $('loginView').classList.add('hidden');
    $('appView').classList.remove('hidden');
    const o = TMC.office(session.officeId);
    const mine = session.offices || [];
    if (mine.length > 1) {
      // несколько офисов (администратор или ответственный за несколько) — переключатель вместо названия
      const sel = el('select', { 'aria-label': 'Офис', style: 'width:auto;font-weight:600' },
        ...mine.map(x => el('option', { value: x.id, text: x.name })));
      sel.value = session.officeId;
      sel.addEventListener('change', () => switchTo(sel.value));
      $('barOffice').replaceChildren(sel);
    } else {
      $('barOffice').textContent = session.office || (mine[0] && mine[0].name) || (o && o.name) || '';
    }
    const RL = { admin: 'системный администратор', manager: 'административный менеджер', om: 'офис-менеджер', wh: 'ответственный за склад' };
    $('barUser').textContent = session.name + (RL[session.role] ? ' · ' + RL[session.role] : '');
    $('switchOffice').classList.toggle('hidden', offices.length < 2 || mine.length > 1 || !!window.TMC_GAS);
    // раздел «Офисы» — только администратору
    let ab = document.querySelector('#tabs button[data-view="admin"]');
    // «Все офисы» — администратору и админ. менеджеру; офис-менеджеру — «Доступ» (назначать людей своего офиса)
    const seesAll = session.role === 'admin' || session.role === 'manager';
    const canGrant = seesAll || session.role === 'om';
    if (ab) ab.remove();
    if (canGrant) {
      ab = el('button', { type: 'button', 'data-view': 'admin', text: seesAll ? 'Все офисы' : 'Доступ' });
      seesAll ? $('tabs').prepend(ab) : $('tabs').append(ab);
    }
    metaReady = api('meta').then(m => { meta = m; }).catch(() => { /* покажется в разделе */ });
    route();
  }

  // ---------- Разделы ----------

  const VIEWS = { overview, requests, stock, issued, furniture, journal, import: importView, team,
    admin: main => window.TMCAdmin.render(main, { api, toast, head, session: () => session, switchTo }) };

  function route() {
    if (!session) return;
    const name = (location.hash || '#overview').slice(1);
    const view = VIEWS[name] && (name !== 'admin' || ['admin', 'manager', 'om'].indexOf(session.role) >= 0) ? name : 'overview';
    document.querySelectorAll('#tabs button').forEach(b => {
      if (b.dataset.view === view) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    const main = $('main');
    main.replaceChildren(el('div', { class: 'loading', text: 'Загружаю…' }));
    VIEWS[view](main).catch(e => main.replaceChildren(el('div', { class: 'note bad', text: e.message })));
  }
  window.addEventListener('hashchange', route);
  $('tabs').addEventListener('click', e => {
    const b = e.target.closest('button[data-view]');
    if (b) location.hash = b.dataset.view;
  });

  function head(title, sub, ...right) {
    return el('div', { class: 'view-head' },
      el('div', {}, el('h1', { text: title }), sub ? el('p', { class: 'muted', text: sub }) : null),
      right.length ? el('div', { class: 'toolbar', style: 'margin:0' }, ...right) : null);
  }
  const empty = text => el('div', { class: 'empty', text });
  function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

  function setOpenCount(n) { $('openCount').textContent = n ? String(n) : ''; }

  // ---------- Сводка ----------

  async function overview(main) {
    const [d] = await Promise.all([api('overview'), metaReady]);
    setOpenCount(d.open.length);
    const fig = (n, label, alert) => el('div', { class: 'figure' + (alert && n ? ' alert' : '') }, el('b', { text: String(n) }), el('span', { text: label }));
    main.replaceChildren(
      head('Сводка', d.office),
      el('div', { class: 'figures' },
        fig(d.counts.new, plural(d.counts.new, 'новая заявка', 'новые заявки', 'новых заявок')),
        fig(d.counts.queue || 0, 'в очереди'),
        fig(d.counts.work, 'в работе'),
        fig(d.counts.inStock, 'шт. на складе'),
        fig(d.counts.toBuy, 'пора докупить', true)),
      el('div', { class: 'two-col' },
        el('section', {}, el('h2', { text: 'Открытые заявки' }),
          d.open.length ? el('div', { class: 'reqs' }, ...d.open.map(reqCard)) : empty('Открытых заявок нет')),
        el('section', {}, el('h2', { text: 'Пора докупить' }),
          d.toBuy.length
            ? el('div', { class: 'table-wrap' }, el('table', {},
                el('thead', {}, el('tr', {}, el('th', { text: 'Позиция' }), el('th', { class: 'n', text: 'Доступно' }), el('th', { class: 'n', text: 'Минимум' }))),
                el('tbody', {}, ...d.toBuy.map(i => el('tr', {}, el('td', { text: i.name }),
                  el('td', { class: 'n' }, el('span', { class: 'tag low', text: String(i.available) })), el('td', { class: 'n', text: String(i.min) }))))))
            : empty('Всего хватает'))),
      demandBox
    );
    loadDemand();
  }

  // Нужно закупить по заявкам: открытые заявки (новые + в работе) против остатка склада
  const demandBox = el('section', { class: 'demand' });
  async function loadDemand() {
    demandBox.replaceChildren(el('h2', { text: 'Нужно закупить по заявкам' }), el('p', { class: 'muted small', text: 'Считаю…' }));
    let d;
    try { d = await api('demand'); }
    catch (e) { demandBox.replaceChildren(); return; }               // Demand.gs ещё не добавлен — блок просто не показываем
    const sub = 'Сколько просят в открытых заявках (новые и в работе, включая тикеты) минус остаток на складе' +
      ' плюс минимальный остаток, если он задан.' + (d.queue ? ' ' + d.queue : '');
    demandBox.replaceChildren(
      el('h2', { text: 'Нужно закупить по заявкам' + (d.total ? ' — ' + d.total + ' шт.' : '') }),
      el('p', { class: 'muted small', style: 'margin:-4px 0 10px', text: sub }),
      d.items.length
        ? el('div', { class: 'table-wrap' }, el('table', {},
            el('thead', {}, el('tr', {}, el('th', { text: 'Позиция' }), el('th', { class: 'n', text: 'В заявках' }),
              el('th', { class: 'n', text: 'На складе' }), el('th', { class: 'n', text: 'Мин.' }), el('th', { class: 'n', text: 'Докупить' }))),
            el('tbody', {}, ...d.items.map(i => el('tr', {},
              el('td', {}, el('b', { text: i.name }), i.unknown ? el('span', { class: 'muted small', text: ' · нет в каталоге' }) : null,
                i.category ? el('div', { class: 'muted small', text: i.category }) : null),
              el('td', { class: 'n', title: 'новые: ' + i.fresh + ', в работе: ' + i.work, text: String(i.requests) }),
              el('td', { class: 'n', text: String(i.inStock) }),
              el('td', { class: 'n muted', text: i.min ? String(i.min) : '—' }),
              el('td', { class: 'n' }, el('span', { class: 'tag low', text: String(i.need) })))))))
        : empty('По открытым заявкам всего хватает'));
  }

  // ---------- Заявки ----------

  const STATUS_CLASS = { 'Новая': 'new', 'В очереди': 'queue', 'В работе': 'work', 'Выдана': 'done', 'Принята на склад': 'done', 'Отклонена': 'off' };

  function reqCard(r) {
    const cls = STATUS_CLASS[r.status] || 'off';
    const card = el('article', { class: 'req ' + cls });
    const where = ['этаж ' + r.floor, r.room ? 'кабинет ' + r.room : '', r.desk ? 'стол ' + r.desk : ''].filter(Boolean).join(', ');
    const what = r.action === 'Сдать'
      ? 'Сдаёт' + (r.reason ? ': ' + String(r.reason).toLowerCase() : '') + (r.newFormat ? ' → ' + r.newFormat : '')
      : 'Заказ' + (r.format ? ', ' + String(r.format).toLowerCase() + ' формат' : '');
    card.append(...[
      el('div', { class: 'req-head' },
        el('span', { class: 'tag', text: r.id }),
        el('span', { class: 'who', text: r.login }),
        el('span', { class: 'where', text: where }),
        el('span', { class: 'when', text: fmtDate(r.date, true) }),
        el('span', { class: 'status ' + cls, text: r.status })),
      el('div', { class: 'req-meta', text: what }),
      el('div', { class: 'req-items' }, ...r.items.map(n => el('span', { text: n }))),
      r.checks.length ? el('ul', { class: 'req-checks' }, ...r.checks.map(c => el('li', { text: c }))) : null,
      r.by ? el('div', { class: 'req-meta', text: 'Ответственный: ' + r.by + (r.rejectReason ? '. Причина отклонения: ' + r.rejectReason : '') }) : null
    ].filter(Boolean));
    const actions = el('div', { class: 'req-actions' });
    const doAct = async (act, btn, reason, force) => {
      actions.querySelectorAll('button,select').forEach(b => b.disabled = true);
      btn.textContent = 'Выполняю…';
      try {
        const res = await api('requestAction', { id: r.id, act, reason, force: !!force });
        // квартал сбора заявок: выдачу нужно подтвердить
        if (res.confirm) {
          if (confirm(res.message)) return doAct(act, btn, reason, true);
          card.replaceWith(reqCard(r));
          return;
        }
        toast(res.message);
        if (res.request) card.replaceWith(reqCard(res.request));
        refreshCount();
      } catch (e) {
        toast(e.message, true);
        card.replaceWith(reqCard(r));
      }
    };
    const showReject = () => {
      const sel = el('select', { 'aria-label': 'Причина отклонения' },
        ...((meta && meta.rejectReasons) || ['Нет в наличии', 'Другое']).map(x => el('option', { value: x, text: x })));
      const go = el('button', { class: 'btn danger small', type: 'button', text: 'Отклонить заявку' });
      go.addEventListener('click', () => doAct('reject', go, sel.value));
      actions.replaceChildren(sel, go, el('button', { class: 'link', type: 'button', text: 'Отмена', onclick: () => card.replaceWith(reqCard(r)) }));
    };
    const btn = (text, cls2, fn) => { const b = el('button', { class: 'btn small ' + cls2, type: 'button', text }); b.addEventListener('click', () => fn(b)); return b; };
    const q = (meta && meta.queue) || {};
    if (r.status === 'Новая' && r.action !== 'Сдать' && q.active) {
      // 1 и 3 квартал: заявку на выдачу ставим в очередь, срочную можно взять сразу
      actions.append(btn('В очередь', '', b => doAct('queue', b)), btn('Взять сейчас, вне очереди', 'ghost', b => doAct('take', b)),
        btn('Отклонить', 'danger', showReject));
    } else if (r.status === 'Новая') {
      actions.append(btn('Взять в работу', '', b => doAct('take', b)), btn('Отклонить', 'danger', showReject));
    } else if (r.status === 'В очереди') {
      actions.append(btn(q.active ? 'Взять вне очереди' : 'Взять в работу', q.active ? 'ghost' : '', b => doAct('take', b)),
        btn('Отклонить', 'danger', showReject));
      if (q.active) actions.append(el('span', { class: 'muted small', text: 'Выдача с ' + q.from + ' — бот напомнит' }));
    } else if (r.status === 'В работе') {
      actions.append(r.action === 'Сдать'
        ? btn('Принято на склад', '', b => doAct('accept', b))
        : btn('Выдано', '', b => doAct('issue', b)), btn('Отклонить', 'danger', showReject));
    }
    if (actions.children.length) card.append(actions);
    return card;
  }

  async function refreshCount() {
    try { const list = await api('requests', { scope: 'open' }); setOpenCount(list.length); } catch (e) { /* не важно */ }
  }

  async function requests(main) {
    await metaReady;
    const scope = el('select', { 'aria-label': 'Какие заявки' },
      el('option', { value: 'open', text: 'Открытые' }), el('option', { value: 'all', text: 'Все (последние 300)' }));
    const q = el('input', { type: 'search', placeholder: 'Поиск: логин, №, позиция, стол' });
    const list = el('div', { class: 'reqs' });
    const load = async () => {
      list.replaceChildren(el('div', { class: 'loading', text: 'Загружаю…' }));
      try {
        const rows = await api('requests', { scope: scope.value, q: q.value });
        if (scope.value === 'open' && !q.value) setOpenCount(rows.length);
        list.replaceChildren(...(rows.length ? rows.map(reqCard) : [empty(scope.value === 'open' ? 'Открытых заявок нет' : 'Ничего не найдено')]));
      } catch (e) { list.replaceChildren(el('div', { class: 'note bad', text: e.message })); }
    };
    scope.addEventListener('change', load);
    q.addEventListener('input', debounce(load, 400));
    const formLink = el('a', { class: 'btn ghost', href: window.TMC_FORM_URL ? window.TMC_FORM_URL + '&office=' + encodeURIComponent(session.officeId) : 'zayavka.html?office=' + encodeURIComponent(session.officeId), target: '_blank', text: 'Форма для сотрудников' });
    main.replaceChildren(head('Заявки', 'Новые сверху. Действия здесь и кнопки в Telegram — одно и то же.', formLink),
      el('div', { class: 'toolbar' }, scope, q), list);
    await load();
  }

  // ---------- Склад ----------

  async function loadCatalog() {
    catalogCache = await api('catalog');
    return catalogCache;
  }

  const NO_CAT = 'Без категории';
  const collapsed = new Set(store.get('tmc_collapsed') || []);

  async function stock(main) {
    const c = await loadCatalog();
    const q = el('input', { type: 'search', placeholder: 'Поиск по позиции или категории' });
    const box = el('div', { class: 'cat-groups' });
    const COLS = ['Позиция', 'Категория', 'Сотрудникам', 'Кому', 'Мин.', 'На складе', 'В работе', 'Доступно', ''];

    const render = () => {
      const w = norm(q.value);
      const items = c.items.filter(i => !w || norm(i.name + ' ' + i.category).indexOf(w) >= 0);
      // Порядок групп — как в списке категорий; пустые категории тоже показываем (кроме поиска)
      const names = c.categories.slice();
      items.forEach(i => { if (i.category && names.indexOf(i.category) < 0) names.push(i.category); });
      names.push(NO_CAT);
      const groups = names.map(n => ({ name: n, items: items.filter(i => (i.category || NO_CAT) === n) }))
        .filter(g => g.items.length || (!w && g.name !== NO_CAT));
      if (!groups.length) { box.replaceChildren(empty('Ничего не найдено')); return; }
      box.replaceChildren(...groups.map(g => catGroup(g, !!w)));
    };

    function catGroup(g, searching) {
      const open = searching || !collapsed.has(g.name);
      const isReal = g.name !== NO_CAT;
      const toggle = el('button', { class: 'cat-toggle', type: 'button', 'aria-expanded': String(open) },
        el('span', { class: 'chev', 'aria-hidden': 'true', text: '▸' }),
        el('h2', { text: g.name }),
        el('span', { class: 'muted small', text: g.items.length + ' ' + plural(g.items.length, 'позиция', 'позиции', 'позиций') }));
      const tools = el('div', { class: 'cat-tools' },
        el('button', { class: 'link', type: 'button', text: '+ Позиция', onclick: () => openNewItem(isReal ? g.name : '') }),
        isReal ? el('button', { class: 'link', type: 'button', text: 'Переименовать', onclick: () => renameCategory(g.name) }) : null,
        isReal ? el('button', { class: 'link danger-link', type: 'button', text: 'Удалить категорию', onclick: () => deleteCategory(g.name, g.items.length) }) : null);
      const table = el('div', { class: 'table-wrap' }, el('table', { class: 'stock' },
        el('thead', {}, el('tr', {}, ...COLS.map((h, i) => el('th', { class: i >= 4 && i <= 7 ? 'n' : '', text: h })))),
        el('tbody', {}, ...(g.items.length ? g.items.map(stockRow)
          : [el('tr', {}, el('td', { colspan: COLS.length, class: 'muted', text: 'В этой категории пока нет позиций.' }))]))));
      const sec = el('section', { class: 'cat-group' + (open ? '' : ' closed') }, el('div', { class: 'cat-head' }, toggle, tools), table);
      toggle.addEventListener('click', () => {
        const nowOpen = sec.classList.toggle('closed') === false;
        toggle.setAttribute('aria-expanded', String(nowOpen));
        if (nowOpen) collapsed.delete(g.name); else collapsed.add(g.name);
        store.set('tmc_collapsed', [...collapsed]);
      });
      return sec;
    }

    q.addEventListener('input', render);
    const opBtn = el('button', { class: 'btn', type: 'button', text: 'Операция со складом', onclick: () => openOp() });
    const addBtn = el('button', { class: 'btn ghost', type: 'button', text: '+ Новая позиция', onclick: () => openNewItem('') });
    const catBtn = el('button', { class: 'btn ghost', type: 'button', text: '+ Категория', onclick: () => newCategory() });
    const nameBtn = el('button', { class: 'btn ghost', type: 'button', text: 'Привести названия в порядок', onclick: () => openRename() });
    main.replaceChildren(
      head('Склад', c.items.length + ' ' + plural(c.items.length, 'позиция', 'позиции', 'позиций') + ' по категориям. Категорию, выдачу и минимум можно менять прямо в строке.', opBtn),
      el('div', { class: 'toolbar' }, q, addBtn, catBtn, nameBtn),
      box);
    render();
  }

  // ---------- Простое окно с полями (новая позиция, категория) ----------

  let formDlg = null;
  function formDialog({ title, fields, submit, onSubmit }) {
    if (!formDlg) { formDlg = el('dialog', { class: 'sheet' }); document.body.append(formDlg); }
    const inputs = {};
    const err = el('p', { class: 'err', role: 'alert' });
    const btn = el('button', { class: 'btn', type: 'submit', text: submit });
    const body = el('div', { class: 'sheet-body' }, ...fields.map(f => {
      if (f.type === 'check') {
        const x = el('input', { type: 'checkbox', checked: !!f.value });
        inputs[f.key] = x;
        return el('label', { class: 'check' }, x, el('span', { text: f.label }));
      }
      const x = f.type === 'select'
        ? el('select', {}, ...f.options.map(o => el('option', { value: o.value != null ? o.value : o, text: o.text != null ? o.text : o })))
        : el('input', { type: f.type || 'text', placeholder: f.placeholder || '' });
      if (f.value != null) x.value = f.value;
      inputs[f.key] = x;
      const wrap = el('label', { class: 'field' + (f.hidden ? ' hidden' : ''), 'data-key': f.key }, el('span', { text: f.label }), x);
      return wrap;
    }), err);
    const form = el('form', { class: 'sheet-form' },
      el('header', { class: 'sheet-head' }, el('h2', { text: title }), el('button', { class: 'link', type: 'button', text: 'Закрыть', onclick: () => formDlg.close() })),
      body, el('footer', { class: 'sheet-foot' }, btn));
    form.addEventListener('change', () => fields.forEach(f => {
      if (f.showIf) body.querySelector('[data-key="' + f.key + '"]').classList.toggle('hidden', !f.showIf(inputs));
    }));
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      const v = {};
      Object.keys(inputs).forEach(k => { v[k] = inputs[k].type === 'checkbox' ? inputs[k].checked : inputs[k].value.trim(); });
      btn.disabled = true; err.textContent = '';
      try { await onSubmit(v); formDlg.close(); }
      catch (e) { err.textContent = e.message; }
      finally { btn.disabled = false; }
    });
    formDlg.replaceChildren(form);
    formDlg.showModal();
    form.dispatchEvent(new Event('change'));
    const first = body.querySelector('input,select'); if (first) first.focus();
  }

  async function reloadStock(msg) {
    if (msg) toast(msg);
    catalogCache = null;
    if (location.hash === '#stock') route();
  }

  function openNewItem(category) {
    const c = catalogCache;
    formDialog({
      title: 'Новая позиция', submit: 'Добавить позицию',
      fields: [
        { key: 'name', label: 'Название', placeholder: 'например, Настольная лампа' },
        { key: 'category', label: 'Категория', type: 'select', value: category || '',
          options: [{ value: '', text: NO_CAT }].concat(c.categories) },
        { key: 'forEmployees', label: 'Выдаётся сотрудникам по заявке', type: 'check', value: true },
        { key: 'audience', label: 'Кому выдаётся', type: 'select', options: c.audiences, showIf: i => i.forEmployees.checked },
        { key: 'min', label: 'Минимальный остаток (когда напомнить докупить)', type: 'number', value: '0' }
      ],
      onSubmit: async v => {
        if (!v.name) throw new Error('Введите название позиции.');
        const res = await api('addItem', { item: v });
        reloadStock(res.message + ' Чтобы поставить её на склад — «Операция со складом → Поступление».');
      }
    });
  }

  function newCategory() {
    formDialog({
      title: 'Новая категория', submit: 'Добавить категорию',
      fields: [{ key: 'name', label: 'Название', placeholder: 'например, Техника' }],
      onSubmit: async v => { const res = await api('addCategory', { name: v.name }); reloadStock(res.message); }
    });
  }

  function renameCategory(name) {
    formDialog({
      title: 'Переименовать категорию', submit: 'Сохранить',
      fields: [{ key: 'to', label: 'Новое название для «' + name + '»', value: name }],
      onSubmit: async v => {
        if (v.to === name) return;
        const res = await api('renameCategory', { from: name, to: v.to }); reloadStock(res.message);
      }
    });
  }

  async function deleteCategory(name, count) {
    const text = count
      ? 'Удалить категорию «' + name + '»? Её ' + count + ' ' + plural(count, 'позиция останется', 'позиции останутся', 'позиций останутся') + ' на складе, но без категории.'
      : 'Удалить пустую категорию «' + name + '»?';
    if (!confirm(text)) return;
    try { const res = await api('deleteCategory', { name }); reloadStock(res.message); }
    catch (e) { toast(e.message, true); }
  }

  async function deleteItem(i) {
    if (!confirm('Удалить позицию «' + i.name + '» со склада?')) return;
    try {
      let res = await api('deleteItem', { id: i.id });
      if (res.needConfirm) {
        const u = res.usage, parts = [];
        if (u.inStock) parts.push('на складе ' + u.inStock + ' шт. — они будут списаны');
        if (u.issuedTotal) parts.push('записей в «Выдано»: ' + u.issuedTotal + (u.issuedActive ? ' (числится за сотрудниками: ' + u.issuedActive + ')' : '') + ' — они удалятся');
        if (u.furniture) parts.push('в «Мебели по местам»: ' + u.furniture + ' шт. — строки удалятся');
        if (!confirm('Позиция «' + res.name + '» используется:\n• ' + parts.join('\n• ') + '\n\nИстория в журнале сохранится. Удалить?')) return;
        res = await api('deleteItem', { id: i.id, force: true });
      }
      reloadStock(res.message);
    } catch (e) { toast(e.message, true); }
  }

  function stockRow(i) {
    const tr = el('tr');
    const save = async (field, value) => {
      tr.classList.add('saving');
      try {
        const it = await api('updateItem', { id: i.id, field, value });
        Object.assign(i, it);
        // склад могли уже перезагрузить после предыдущего изменения (catalogCache = null) — тогда список обновится сам
        if (field === 'Категория' && value && catalogCache && catalogCache.categories.indexOf(it.category) < 0) catalogCache.categories.push(it.category);
        if (field === 'Категория') { reloadStock('«' + i.name + '» → ' + (it.category || NO_CAT)); return; }   // позиция переехала в другую группу
        tr.replaceWith(stockRow(i));
        toast('Сохранено: ' + i.name);
      } catch (e) { toast(e.message, true); tr.classList.remove('saving'); }
    };
    const cat = el('select', { 'aria-label': 'Категория' },
      el('option', { value: '', text: '—' }), ...catalogCache.categories.map(x => el('option', { value: x, text: x })),
      el('option', { value: '__new__', text: '+ Новая категория…' }));
    cat.value = i.category || '';
    cat.addEventListener('change', () => {
      if (cat.value === '__new__') {
        const n = prompt('Название новой категории');
        if (!n) { cat.value = i.category || ''; return; }
        save('Категория', n.trim());
      } else save('Категория', cat.value);
    });
    const emp = el('select', { 'aria-label': 'Выдаётся сотрудникам' }, el('option', { value: 'да', text: 'да' }), el('option', { value: 'нет', text: 'нет' }));
    emp.value = i.forEmployees ? 'да' : 'нет';
    emp.addEventListener('change', () => save('Выдаётся сотрудникам', emp.value));
    const aud = el('select', { 'aria-label': 'Кому выдаётся', disabled: !i.forEmployees },
      el('option', { value: '', text: '—' }), ...catalogCache.audiences.map(x => el('option', { value: x, text: x })));
    aud.value = i.audience || '';
    aud.addEventListener('change', () => save('Кому выдаётся', aud.value));
    const min = el('input', { type: 'number', min: '0', value: String(i.min), 'aria-label': 'Минимальный остаток' });
    min.addEventListener('change', () => save('Мин. остаток', min.value));
    const tagCls = i.inStock <= 0 ? 'tag zero' : (i.status === 'Докупить' ? 'tag low' : 'tag');
    const op = el('span', { class: 'row-actions' },
      el('button', { class: 'link', type: 'button', text: 'Операция', onclick: () => openOp(i.name) }),
      el('button', { class: 'link danger-link', type: 'button', text: 'Удалить', onclick: () => deleteItem(i) }));
    tr.append(
      el('td', {}, el('b', { text: i.name }), el('span', { class: 'sub', text: i.id })),
      el('td', {}, cat), el('td', {}, emp), el('td', {}, aud), el('td', { class: 'n' }, min),
      el('td', { class: 'n' }, el('span', { class: tagCls, text: String(i.inStock) })),
      el('td', { class: 'n', text: String(i.reserved) }),
      el('td', { class: 'n', text: String(i.available) }),
      el('td', {}, op));
    return tr;
  }

  // ---------- Названия позиций: переименовать и объединить ----------

  let renameDlg = null;
  async function openRename() {
    if (!renameDlg) {
      renameDlg = el('dialog', { class: 'sheet wide' });
      document.body.append(renameDlg);
    }
    const body = el('div', { class: 'sheet-body' }, el('div', { class: 'loading', text: 'Загружаю позиции…' }));
    const apply = el('button', { class: 'btn', type: 'button', text: 'Применить', disabled: true });
    const err = el('p', { class: 'err', role: 'alert' });
    renameDlg.replaceChildren(el('div', { class: 'sheet-form' },
      el('header', { class: 'sheet-head' }, el('h2', { text: 'Названия позиций' }),
        el('button', { class: 'link', type: 'button', text: 'Закрыть', onclick: () => renameDlg.close() })),
      body,
      el('footer', { class: 'sheet-foot' }, err, apply)));
    renameDlg.showModal();

    let data;
    try { data = await api('suggestNames'); } catch (e) { body.replaceChildren(el('div', { class: 'note bad', text: e.message })); return; }

    const rows = data.items.map(i => {
      const input = el('input', { type: 'text', value: i.suggestion, 'aria-label': 'Новое название для «' + i.name + '»' });
      const note = el('td', { class: 'small' });
      return { i, input, note, tr: el('tr', {}, el('td', {}, el('b', { text: i.name }), el('span', { class: 'sub', text: (i.category || 'без категории') + ', на складе ' + i.inStock })), el('td', {}, input), note) };
    });
    const refresh = () => {
      const byName = {};
      rows.forEach(r => { const k = norm(r.input.value); (byName[k] = byName[k] || []).push(r); });
      let n = 0;
      rows.forEach(r => {
        const to = r.input.value.trim();
        const same = byName[norm(to)].filter(x => x !== r);
        r.tr.classList.toggle('changed', to !== r.i.name);
        if (!to) { r.note.textContent = 'пустое — останется как есть'; r.note.className = 'small muted'; return; }
        if (same.length) { r.note.textContent = 'объединится с «' + same.map(x => x.i.name).join('», «') + '»'; r.note.className = 'small warn-text'; n++; return; }
        if (to !== r.i.name) { r.note.textContent = 'переименуется'; r.note.className = 'small ok-text'; n++; return; }
        r.note.textContent = 'без изменений'; r.note.className = 'small muted';
      });
      apply.disabled = !n;
      apply.textContent = n ? 'Применить (' + n + ')' : 'Применить';
    };
    rows.forEach(r => r.input.addEventListener('input', refresh));

    // Строка состояния ИИ: таблица уже работает, предложения ИИ подставятся, когда придут
    const aiLine = el('div', { class: 'note ai-line' });
    const askAi = async () => {
      aiLine.className = 'note ai-line';
      aiLine.replaceChildren(el('span', { text: 'ИИ подбирает названия: единственное число, без капса, понятные слова… Обычно это до минуты. Пока можно править вручную.' }));
      try {
        const res = await api('aiNames');
        let n = 0;
        rows.forEach(r => {
          const s = res.names[r.i.name];
          if (!s || r.input.dataset.edited) return;            // то, что вы уже поправили, не трогаем
          r.input.value = s; n++;
        });
        refresh();
        aiLine.className = 'note ok ai-line';
        aiLine.replaceChildren(el('span', { text: 'ИИ предложил названия. Проверьте и поправьте, где нужно.' }));
      } catch (e) {
        aiLine.className = 'note warn ai-line';
        const again = el('button', { class: 'btn ghost small', type: 'button', text: 'Спросить ИИ ещё раз' });
        again.addEventListener('click', askAi);
        aiLine.replaceChildren(el('span', { text: 'ИИ не ответил вовремя (обычно это перегрузка у Google на пару минут). Предложен только аккуратный регистр — можно поправить вручную или спросить ещё раз.' }), again);
      }
    };
    rows.forEach(r => r.input.addEventListener('input', () => { r.input.dataset.edited = '1'; }));

    body.replaceChildren(
      data.aiReady ? aiLine : el('div', { class: 'note ai-line', text: 'ИИ не настроен — предложен только аккуратный регистр.' }),
      el('p', { class: 'muted small', text: 'Название поменяется везде: на складе, в журнале, в «Выдано», в мебели по местам и в заявках. ' +
        'Если у двух позиций одинаковое название — они объединятся в одну. Старые названия система запомнит для следующих загрузок из файла.' }),
      el('div', { class: 'table-wrap' }, el('table', {},
        el('thead', {}, el('tr', {}, el('th', { text: 'Сейчас' }), el('th', { text: 'Станет' }), el('th', { text: '' }))),
        el('tbody', {}, ...rows.map(r => r.tr)))));
    refresh();
    if (data.aiReady) askAi();

    apply.onclick = async () => {
      const changes = rows.filter(r => r.input.value.trim() && r.input.value.trim() !== r.i.name).map(r => ({ id: r.i.id, to: r.input.value.trim() }));
      const merges = rows.filter(r => /объединится/.test(r.note.textContent)).length;
      if (merges && !confirm('Некоторые позиции объединятся в одну: их остатки и история сложатся. Отменить это потом нельзя. Продолжить?')) return;
      apply.disabled = true; apply.textContent = 'Применяю…'; err.textContent = '';
      try {
        const res = await api('renameItems', { changes });
        toast(res.message);
        renameDlg.close();
        catalogCache = null;
        if (location.hash === '#stock') route();
      } catch (e) { err.textContent = e.message; apply.disabled = false; apply.textContent = 'Применить'; }
    };
  }

  // ---------- Операция со складом ----------

  const OP_HINT = {
    in: 'Пришло от поставщика — количество на складе увеличится.',
    install: 'По этажам офиса: со склада или то, что уже стоит на местах. Появится в «Мебели по местам».',
    writeoff: 'Сломано или утеряно — уйдёт со склада.',
    adjust: 'После пересчёта: поправить количество на складе.'
  };

  async function openOp(itemName) {
    const c = catalogCache || await loadCatalog();
    $('opItem').replaceChildren(...c.items.map(i => el('option', { value: i.name, text: i.name })),
      el('option', { value: '__new__', text: '+ Новая позиция' }));
    if (itemName) $('opItem').value = itemName;
    $('opCats').replaceChildren(...c.categories.map(x => el('option', { value: x })));
    $('opNewAud').replaceChildren(...c.audiences.map(x => el('option', { value: x, text: x })));
    $('opFloors').replaceChildren(...Array.from({ length: c.floors }, (_, k) => el('tr', {},
      el('td', { text: 'Этаж ' + (k + 1) }),
      el('td', {}, el('input', { type: 'number', min: '0', value: '', placeholder: '0', 'data-floor': String(k + 1), 'aria-label': 'Количество на этаж ' + (k + 1) })),
      el('td', {}, el('input', { type: 'text', 'data-room': String(k + 1), placeholder: 'например, кухня', 'aria-label': 'Зона на этаже ' + (k + 1) })))));
    $('opInPlace').checked = false;
    $('opErr').textContent = '';
    updateOp();
    $('opDialog').showModal();
  }

  function updateOp() {
    const t = document.querySelector('input[name=opType]:checked').value;
    const isNew = $('opItem').value === '__new__';
    $('opHint').textContent = OP_HINT[t];
    $('opNew').classList.toggle('hidden', !isNew);
    $('opNewAudWrap').classList.toggle('hidden', !$('opNewEmp').checked);
    $('opSignWrap').classList.toggle('hidden', t !== 'adjust');
    $('opPlace').classList.toggle('hidden', t !== 'install');
    $('opQtyWrap').classList.toggle('hidden', t === 'install');
    if (t === 'install') {
      const total = opPlaces().reduce((s, p) => s + p.qty, 0);
      const it0 = catalogCache && catalogCache.items.find(i => i.name === $('opItem').value);
      $('opTotal').textContent = 'Всего: ' + total + ' шт.' + (!$('opInPlace').checked && it0 ? ' Со склада спишется столько же (на складе ' + it0.inStock + ').' : '');
      $('opTotal').className = 'small ' + (!$('opInPlace').checked && it0 && total > it0.inStock ? 'err' : 'muted');
    }
    const it = catalogCache && catalogCache.items.find(i => i.name === $('opItem').value);
    $('opStock').textContent = it ? 'На складе: ' + it.inStock + ' шт., доступно для выдачи: ' + it.available : '';
  }
  $('opForm').addEventListener('change', updateOp);
  $('opForm').addEventListener('input', e => { if (e.target.closest('#opFloors')) updateOp(); });
  function opPlaces() {
    return [...document.querySelectorAll('#opFloors input[data-floor]')].map(x => ({
      floor: x.dataset.floor, qty: Math.max(0, parseInt(x.value, 10) || 0),
      room: document.querySelector('#opFloors input[data-room="' + x.dataset.floor + '"]').value.trim()
    })).filter(p => p.qty > 0);
  }
  $('opAllFloors').addEventListener('click', () => { document.querySelectorAll('#opFloors input[data-floor]').forEach(x => { x.value = '1'; }); updateOp(); });
  $('opClearFloors').addEventListener('click', () => { document.querySelectorAll('#opFloors input').forEach(x => { x.value = ''; }); updateOp(); });
  $('opDialog').querySelector('[data-close]').addEventListener('click', () => $('opDialog').close());

  $('opForm').addEventListener('submit', async ev => {
    ev.preventDefault();
    const isNew = $('opItem').value === '__new__';
    const op = {
      type: document.querySelector('input[name=opType]:checked').value,
      item: isNew ? '' : $('opItem').value, qty: $('opQty').value, sign: $('opSign').value,
      places: opPlaces(), inPlace: $('opInPlace').checked, comment: $('opComment').value.trim(),
      newItem: isNew ? { name: $('opNewName').value.trim(), category: $('opNewCat').value.trim(),
        forEmployees: $('opNewEmp').checked, audience: $('opNewEmp').checked ? $('opNewAud').value : '' } : null
    };
    if (isNew && !op.newItem.name) { $('opErr').textContent = 'Введите название новой позиции.'; return; }
    if (op.type === 'install' && !op.places.length) { $('opErr').textContent = 'Укажите количество хотя бы для одного этажа.'; return; }
    $('opSend').disabled = true; $('opSend').textContent = 'Провожу…';
    try {
      const res = await api('operation', { op });
      toast(res.message);
      $('opDialog').close();
      $('opNewName').value = ''; $('opComment').value = ''; $('opQty').value = '1';
      catalogCache = null;
      if (/^#(stock|overview|furniture)?$/.test(location.hash)) route();
    } catch (e) {
      $('opErr').textContent = e.message;
    } finally { $('opSend').disabled = false; $('opSend').textContent = 'Провести'; }
  });

  // ---------- Выдано ----------

  // ---------- Сверка рассадки с картой ----------
  const BOOKMARKLET = "javascript:(async()=%3E%7Bconst%20B='https://office-maps.yandex-team.ru/api/',j=async%20u=%3E%7Bconst%20r=await%20fetch(B+u,%7Bcredentials:'include'%7D);if(!r.ok)throw%20new%20Error(r.status+'%20'+u);return%20r.json()%7D;try%7Blet%20m=location.pathname.match(/%5C/(level%7Cworkplace)%5C/(%5Cd+)/),b=new%20URLSearchParams(location.search).get('buildingIdToRedirect');const%20all=(await%20j('buildings?page%5Bsize%5D=10000')).data;if(m&&m%5B1%5D==='workplace')%7Blet%20w=null;try%7Bw=await%20j('workplaces/'+m%5B2%5D+'?include=building%252Clevel')%7Dcatch(e)%7B%7Dconst%20lvl=w&&(w.included%7C%7C%5B%5D).find(x=%3Ex.type==='level');if(lvl)m=%5B'','level',lvl.id%5D;else%20m=null%7Dif(m)%7Bconst%20l=await%20j('levels/'+m%5B2%5D);b=l.data.relationships.building.data.id%7Dif(!b)%7Bconst%20q=(prompt('%D0%9A%D0%B0%D0%BA%D0%BE%D0%B9%20%D0%BE%D1%84%D0%B8%D1%81%20%D0%B2%D1%8B%D0%B3%D1%80%D1%83%D0%B7%D0%B8%D1%82%D1%8C?%20%D0%9D%D0%B0%D0%BF%D0%B8%D1%88%D0%B8%D1%82%D0%B5%20%D1%87%D0%B0%D1%81%D1%82%D1%8C%20%D0%BD%D0%B0%D0%B7%D0%B2%D0%B0%D0%BD%D0%B8%D1%8F,%20%D0%BD%D0%B0%D0%BF%D1%80%D0%B8%D0%BC%D0%B5%D1%80%20%C2%AB%D0%93%D1%80%D0%B0%D0%BD%D0%B0%D1%82%C2%BB%20%D0%B8%D0%BB%D0%B8%20%C2%ABSilk%C2%BB')%7C%7C'').toLowerCase();if(!q)return;const%20f=all.filter(x=%3EString(x.attributes.name%7C%7C'').toLowerCase().includes(q));if(f.length!==1)%7Balert(f.length?'%D0%9F%D0%BE%D0%B4%D1%85%D0%BE%D0%B4%D0%B8%D1%82%20%D0%BD%D0%B5%D1%81%D0%BA%D0%BE%D0%BB%D1%8C%D0%BA%D0%BE:%20'+f.map(x=%3Ex.attributes.name).join(',%20')+'.%20%D0%A3%D1%82%D0%BE%D1%87%D0%BD%D0%B8%D1%82%D0%B5%20%D0%BD%D0%B0%D0%B7%D0%B2%D0%B0%D0%BD%D0%B8%D0%B5.':'%D0%9E%D1%84%D0%B8%D1%81%20%D0%BD%D0%B5%20%D0%BD%D0%B0%D0%B9%D0%B4%D0%B5%D0%BD.');return%7Db=f%5B0%5D.id%7Dconst%20bb=all.find(x=%3Ex.id==b),name=bb&&bb.attributes.name%7C%7C('office-'+b);const%20lv=(await%20j('levels?filter%5Bbuilding%5D='+b+'&page%5Bsize%5D=100')).data;const%20out=%5B%5B'%D0%AD%D1%82%D0%B0%D0%B6','%D0%9A%D0%B0%D0%B1%D0%B8%D0%BD%D0%B5%D1%82','%D0%A1%D1%82%D0%BE%D0%BB','%D0%9B%D0%BE%D0%B3%D0%B8%D0%BD','%D0%A4%D0%98%D0%9E'%5D%5D;for(const%20l%20of%20lv)%7Bconst%20fl=l.attributes.number,rs=await%20j('rooms?filter%5Bobject.levelId%5D='+l.id+'&page%5Bsize%5D=10000'),rn=%7B%7D;(rs.data%7C%7C%5B%5D).forEach(r=%3Ern%5Br.id%5D=r.attributes.number%7C%7C'');const%20ws=await%20j('workplaces?include=employee&filter%5Blevel.id%5D='+l.id+'&page%5Bsize%5D=10000'),em=%7B%7D;(ws.included%7C%7C%5B%5D).filter(x=%3Ex.type==='employee').forEach(e=%3Eem%5Be.id%5D=e.attributes);ws.data.forEach(d=%3E%7Bconst%20rm=d.relationships.room&&d.relationships.room.data?rn%5Bd.relationships.room.data.id%5D%7C%7C'':'';(d.relationships.employee&&d.relationships.employee.data%7C%7C%5B%5D).forEach(e=%3E%7Bconst%20a=em%5Be.id%5D;if(a&&!a.dismissed)out.push(%5Bfl,rm,d.attributes.ordinalNumber,a.login,a.lastName+'%20'+a.firstName%5D)%7D)%7D)%7Dconst%20csv='%EF%BB%BF'+out.map(r=%3Er.map(v=%3E'%22'+String(v).replace(/%22/g,'%22%22')+'%22').join(';')).join('%5Cr%5Cn');const%20a=document.createElement('a');a.href=URL.createObjectURL(new%20Blob(%5Bcsv%5D,%7Btype:'text/csv'%7D));a.download='%D0%A0%D0%B0%D1%81%D1%81%D0%B0%D0%B4%D0%BA%D0%B0%20'+name+'%20'+new%20Date().toLocaleDateString('ru-RU')+'.csv';document.body.appendChild(a);a.click();a.remove();alert('%D0%93%D0%BE%D1%82%D0%BE%D0%B2%D0%BE:%20'+(out.length-1)+'%20%D1%81%D0%BE%D1%82%D1%80%D1%83%D0%B4%D0%BD%D0%B8%D0%BA%D0%BE%D0%B2.%20%D0%A4%D0%B0%D0%B9%D0%BB%20%C2%AB'+a.download+'%C2%BB%20%D1%81%D0%BA%D0%B0%D1%87%D0%B0%D0%BD%20%E2%80%94%20%D0%B7%D0%B0%D0%B3%D1%80%D1%83%D0%B7%D0%B8%D1%82%D0%B5%20%D0%B5%D0%B3%D0%BE%20%D0%BD%D0%B0%20%D1%81%D0%B0%D0%B9%D1%82%D0%B5%20%D0%A2%D0%9C%D0%A6:%20%D0%92%D1%8B%D0%B4%D0%B0%D0%BD%D0%BE%20%E2%86%92%20%D0%A1%D0%B2%D0%B5%D1%80%D0%B8%D1%82%D1%8C%20%D1%81%20%D0%BA%D0%B0%D1%80%D1%82%D0%BE%D0%B9.')%7Dcatch(e)%7Balert('%D0%9D%D0%B5%20%D0%BF%D0%BE%D0%BB%D1%83%D1%87%D0%B8%D0%BB%D0%BE%D1%81%D1%8C:%20'+e.message)%7D%7D)();";
  function parseCsv_(text) {
    text = text.replace(/^﻿/, '');
    const sep = (text.split('\n')[0].match(/;/g) || []).length >= (text.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === sep) { row.push(cur); cur = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
      else cur += ch;
    }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(r => r.some(v => String(v).trim()));
  }
  let syncDlg = null;
  function openSeatSync(reload) {
    if (!syncDlg) { syncDlg = el('dialog', { class: 'sheet wide' }); document.body.append(syncDlg); }
    const body = el('div', { class: 'sheet-body' });
    const close = () => syncDlg.close();
    const placeTxt = p => !p ? '—' : [p.desk ? 'стол ' + p.desk : '', p.room && !p.desk ? 'каб. ' + p.room : '', p.floor ? p.floor + ' эт.' : ''].filter(Boolean).join(', ') || '—';
    const copyBtn = el('button', { class: 'btn ghost small', type: 'button', text: 'Скопировать код закладки' });
    copyBtn.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(BOOKMARKLET); toast('Код скопирован'); }
      catch (e) { const t = el('textarea', { readonly: true, style: 'width:100%;height:80px' }); t.value = BOOKMARKLET; copyBtn.replaceWith(t); t.select(); }
    });
    const file = el('input', { type: 'file', accept: '.csv,.xlsx,.xls' });
    const out = el('div');
    body.append(
      el('ol', { class: 'steps-list' },
        el('li', {}, 'Один раз: создайте в браузере закладку и вставьте в её адрес код. ', copyBtn),
        el('li', {}, 'Откройте office-maps на нужном офисе (любой этаж) и нажмите закладку — скачается файл «Рассадка …csv».'),
        el('li', {}, 'Выберите этот файл здесь: ', file)),
      out);
    file.addEventListener('change', async () => {
      const f = file.files[0]; if (!f) return;
      out.replaceChildren(el('div', { class: 'loading', text: 'Сравниваю…' }));
      try {
        let rows;
        if (/\.csv$/i.test(f.name)) rows = parseCsv_(await f.text());
        else { const wb = XLSX.read(new Uint8Array(await f.arrayBuffer()), { type: 'array' }); rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: '' }); }
        const res = await api('seatSyncPreview', { rows });
        showDiff(res);
      } catch (e) { out.replaceChildren(el('div', { class: 'note bad', text: e.message })); }
    });
    function showDiff(res) {
      const parts = [];
      const sec = (title, n, ...kids) => el('section', { class: 'sync-sec' }, el('h3', {}, title + ' ', el('span', { class: 'muted', text: n })), ...kids);
      // «для всех в разделе»: один выбор — во все строки раздела (потом любую строку можно поменять отдельно)
      const allFor = (sels, opts) => {
        const list = sels.filter(Boolean);
        if (list.length < 2) return null;
        const a = el('select', { 'aria-label': 'Для всех в разделе' }, el('option', { value: '', text: 'Выбрать для всех (' + list.length + ')…' }),
          ...opts.map(([v, t]) => el('option', { value: v, text: t })));
        a.addEventListener('change', () => { if (a.value) list.forEach(s => { s.value = a.value; }); });
        return el('div', { class: 'sync-all' }, el('span', { class: 'muted small', text: 'Всем в разделе:' }), a);
      };
      parts.push(el('p', { class: 'muted small', text: 'Без изменений: ' + res.same + '.' }));
      const MV = [['with', 'Вещи едут с ним'], ['stay', 'Вещи остаются у старого стола'], ['stock', 'Вещи сданы на склад']];
      const mvSel = res.moved.map(m => el('select', {}, ...MV.map(([v, t]) => el('option', { value: v, text: t }))));
      if (res.moved.length) parts.push(sec('Переехали', res.moved.length, allFor(res.moved.map((m, i) => m.items ? mvSel[i] : null), MV), el('table', {}, el('tbody', {}, ...res.moved.map((m, i) => el('tr', {},
        el('td', {}, el('b', { text: m.fio || m.login }), el('div', { class: 'muted small', text: m.login })),
        el('td', { text: placeTxt(m.from) + ' → ' + placeTxt(m.to) }),
        el('td', { text: m.items ? 'вещей: ' + m.items : 'вещей нет' }),
        el('td', {}, m.items ? mvSel[i] : null)))))));
      const loud = res.added.filter(a => !a.quiet);
      if (loud.length) parts.push(sec('Новые на карте — закрепим за местом', loud.length, el('p', { class: 'muted small', text: loud.map(a => (a.fio || a.login) + ' — ' + placeTxt(a.to)).join('; ') })));
      const GONE = [['keep', 'Не трогать'], ['free', 'Освободить место, вещи оставить за ним'],
        ['desk', 'Вещи оставить у стола (свободное место)'], ['stock', 'Вещи сданы — вернуть на склад']];
      const goneSel = res.gone.map(g => el('select', {}, ...GONE.map(([v, t]) => el('option', { value: v, text: t }))));
      if (res.gone.length) parts.push(sec('Нет на карте офиса', res.gone.length,
        el('p', { class: 'muted small', text: 'Уволился, ушёл в декрет, переехал в другой офис или работает удалённо. Проверьте и выберите, что сделать.' }),
        allFor(goneSel, GONE),
        el('table', {}, el('tbody', {}, ...res.gone.map((g, i) => el('tr', {},
          el('td', {}, el('b', { text: g.login })), el('td', { text: placeTxt(g.place) }),
          el('td', { text: g.items ? 'вещей: ' + g.items : 'вещей нет' }), el('td', {}, goneSel[i])))))));
      if (res.renamed.length) parts.push(sec('Заменим ФИО на логин', res.renamed.length, el('p', { class: 'muted small', text: res.renamed.map(r => r.from + ' → ' + r.to).join('; ') })));
      const go = el('button', { class: 'btn', type: 'button', text: 'Записать' });
      go.addEventListener('click', async () => {
        go.disabled = true;
        try {
          const r = await api('seatSyncApply', {
            renamed: res.renamed,
            moved: res.moved.map((m, i) => ({ login: m.login, to: m.to, items: m.items ? mvSel[i].value : 'with' })),
            added: res.added.map(a => ({ login: a.login, to: a.to })),
            gone: res.gone.map((g, i) => ({ login: g.login, act: goneSel[i].value }))
          });
          toast(r.message); close(); reload();
        } catch (e) { toast(e.message, true); go.disabled = false; }
      });
      if (!res.moved.length && !loud.length && !res.gone.length && !res.renamed.length) parts.push(el('p', { text: 'Всё совпадает с картой.' }));
      else parts.push(el('div', { style: 'margin-top:12px' }, go));
      out.replaceChildren(...parts);
    }
    syncDlg.replaceChildren(el('div', { class: 'sheet-form' },
      el('header', { class: 'sheet-head' }, el('h2', { text: 'Сверка рассадки с картой' }), el('button', { class: 'link', type: 'button', text: 'Закрыть', onclick: close })),
      body));
    syncDlg.showModal();
  }

  async function issued(main) {
    const q = el('input', { type: 'search', placeholder: 'Логин, стол или позиция' });
    const all = el('select', { 'aria-label': 'Что показать' },
      el('option', { value: 'active', text: 'Числится сейчас' }), el('option', { value: 'all', text: 'Вся история' }));
    const multiOnly = el('input', { type: 'checkbox' });
    const box = el('div');
    let lastRows = [], lastSeats = [];
    const placeKey = r => [r['Этаж'], r['Кабинет'], r['Стол']].map(v => String(v == null ? '' : v).trim().toLowerCase()).join('|');
    const placeLabel = r => r['Стол'] ? 'Стол ' + r['Стол'] : r['Кабинет'] ? 'Кабинет ' + r['Кабинет'] : 'Место не указано';
    const placeSub = r => [r['Этаж'] !== '' && r['Этаж'] != null ? r['Этаж'] + ' этаж' : '', r['Стол'] && r['Кабинет'] ? r['Кабинет'] : ''].filter(Boolean).join(' · ');
    const isFree = r => !r['Логин'] || r['Логин'] === '-';

    // Этаж → кабинет → стол → сотрудник → вещи. Кабинет стола берём с карты (_mapRoom), если в строке его нет.
    let floorSel = (() => { try { return localStorage.getItem('tmc_issued_floor') || 'all'; } catch (e) { return 'all'; } })();
    let roomSel = 'all';
    const openState = {};
    const S = v => String(v == null ? '' : v).trim();
    const roomOf = r => S(r['Кабинет']) || S(r._mapRoom);
    const deskWord = n => n + (n % 10 === 1 && n % 100 !== 11 ? ' стол' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? ' стола' : ' столов');
    const byNum = (x, y) => (x === '') - (y === '') || (Number(x) - Number(y)) || x.localeCompare(y, 'ru', { numeric: true });

    function personGroup(login) {
      const L = S(login).toLowerCase();
      return { login, free: false, rows: lastRows.filter(r => S(r['Логин']).toLowerCase() === L) };
    }

    function render() {
      // сколько разных мест у сотрудника (по вещам, что числятся)
      const places = {};
      lastRows.forEach(r => {
        if (isFree(r) || r['Статус'] !== 'Числится' || !(r['Стол'] || r['Кабинет'])) return;
        const L = S(r['Логин']).toLowerCase();
        (places[L] = places[L] || new Set()).add(placeKey(r));
      });
      const multi = L => places[L] && places[L].size > 1 ? places[L].size : 0;
      let rows = lastRows;
      if (multiOnly.checked) rows = rows.filter(r => !isFree(r) && multi(S(r['Логин']).toLowerCase()));

      // дерево
      const tree = {};
      rows.forEach(r => {
        const f = S(r['Этаж']), rm = roomOf(r), d = S(r['Стол']);
        const F = tree[f] = tree[f] || {};
        const R = F[rm] = F[rm] || {};
        const who = isFree(r) ? '-' : S(r['Логин']);
        const key = d + '|' + who.toLowerCase();
        (R[key] = R[key] || { desk: d, login: who, items: [] }).items.push(r);
      });
      // «Рабочие места»: сотрудник за столом без вещей — тоже показываем
      if (!multiOnly.checked) {
        const hasRows = new Set(lastRows.filter(r => !isFree(r)).map(r => S(r['Логин']).toLowerCase()));
        const qq = q.value.trim().toLowerCase();
        lastSeats.forEach(x => {
          const L = S(x.login).toLowerCase();
          if (!L || hasRows.has(L)) return;
          if (qq && [x.login, x.desk, x.room].every(v => S(v).toLowerCase().indexOf(qq) < 0)) return;
          const f = S(x.floor), rm = S(x.room) || S(x._mapRoom), d = S(x.desk);
          const F = tree[f] = tree[f] || {};
          const R = F[rm] = F[rm] || {};
          R[d + '|' + L] = { desk: d, login: S(x.login), items: [], seat: x };
        });
      }
      const floors = Object.keys(tree).sort(byNum);
      if (floorSel !== 'all' && !tree[floorSel]) floorSel = 'all';
      const countItems = list => list.filter(r => r['Статус'] === 'Числится').length;
      const rowsOfFloor = f => rows.filter(r => S(r['Этаж']) === f);

      const pill = (text, on, n, fn) => el('button', { type: 'button', class: 'pill' + (on ? ' on' : ''), onclick: fn },
        text, n != null ? el('small', { text: ' ' + n }) : null);
      const floorBar = el('div', { class: 'pill-bar' }, el('span', { class: 'pill-label', text: 'Этаж' }),
        pill('Все', floorSel === 'all', countItems(rows), () => { floorSel = 'all'; roomSel = 'all'; save(); render(); }),
        ...floors.map(f => pill(f === '' ? 'Не указан' : f + ' этаж', floorSel === f, countItems(rowsOfFloor(f)),
          () => { floorSel = f; roomSel = 'all'; save(); render(); })));
      const shownFloors = floorSel === 'all' ? floors : [floorSel];
      const roomList = floorSel === 'all' ? [] : Object.keys(tree[floorSel]).sort(byNum);
      if (roomSel !== 'all' && roomList.indexOf(roomSel) < 0) roomSel = 'all';
      const roomBar = floorSel === 'all' ? null : el('div', { class: 'pill-bar' }, el('span', { class: 'pill-label', text: 'Кабинет' }),
        pill('Все', roomSel === 'all', null, () => { roomSel = 'all'; render(); }),
        ...roomList.map(rm => pill(rm || 'Коворкинг', roomSel === rm, null, () => { roomSel = rm; render(); })));

      const out = [floorBar, roomBar];
      let nRooms = 0, nItems = 0; const people = new Set();
      const body = [];
      shownFloors.forEach(f => {
        const rooms = Object.keys(tree[f]).sort(byNum).filter(rm => roomSel === 'all' || rm === roomSel);
        if (!rooms.length) return;
        body.push(el('h3', { class: 'floor-title', text: f === '' ? 'Этаж не указан' : f + ' этаж' }));
        rooms.forEach(rm => {
          nRooms++;
          const groups = Object.values(tree[f][rm]).sort((x, y) => byNum(x.desk, y.desk) || x.login.localeCompare(y.login, 'ru'));
          const desks = new Set(groups.filter(g => g.desk).map(g => g.desk)).size;
          const items = groups.reduce((a, g) => a + countItems(g.items), 0);
          nItems += items;
          groups.forEach(g => { if (g.login !== '-') people.add(g.login.toLowerCase()); });
          const id = f + '|' + rm;
          const open = id in openState ? openState[id] : (floorSel !== 'all' || roomSel !== 'all' || !!q.value.trim());
          const title = rm ? 'Кабинет ' + rm : 'Коворкинг';   // столы без кабинета — открытая зона
          const nPeople = groups.filter(g => g.login !== '-').length;
          const stat = (label, n) => el('span', { class: 'room-stat' }, el('span', { class: 'muted small', text: label }), el('b', { text: n }));
          const box = el('section', { class: 'room-box' + (open ? ' open' : '') },
            el('button', { type: 'button', class: 'room-head', onclick: () => { openState[id] = !open; render(); } },
              el('b', { class: 'room-title', text: title }),
              stat('Столов', desks || '—'), stat('Сотрудников', nPeople), stat('Вещей', items),
              el('span', { class: 'room-toggle', text: open ? 'Свернуть' : 'Развернуть' })));
          if (open) {
            const tbody = el('tbody');
            groups.forEach((g, gi) => {
              const L = g.login.toLowerCase();
              const m = g.login !== '-' ? multi(L) : 0;
              const active = g.items.filter(r => r['Статус'] === 'Числится');
              // стол объединяем на все строки этого стола (сотрудники за ним идут подряд)
              const firstOfDesk = !g.desk || gi === 0 || groups[gi - 1].desk !== g.desk;
              const span = x => Math.max(x.items.length, 1);
              const deskSpan = g.desk ? groups.filter(x => x.desk === g.desk).reduce((n, x) => n + span(x), 0) : span(g);
              if (!g.items.length) {          // за столом сидит, вещей нет
                const tr = el('tr', { class: firstOfDesk ? 'grp-start' : '' });
                if (firstOfDesk) tr.append(el('td', { class: 'grp' + (g.desk ? '' : ' muted'), rowspan: deskSpan, text: g.desk ? 'Стол ' + g.desk : '—' }));
                tr.append(el('td', { class: 'grp' }, el('div', { style: 'font-weight:600', text: g.login })),
                  el('td', { class: 'muted', colspan: 5, text: 'Вещей нет — закреплён за местом' }),
                  el('td', {}, el('button', { class: 'link', type: 'button', text: 'Изменить…', onclick: () => openSeat(g.seat) })));
                tbody.append(tr);
                return;
              }
              g.items.forEach((r, i) => {
                const tr = el('tr', { class: (i === 0 && firstOfDesk ? 'grp-start' : '') });
                if (i === 0 && firstOfDesk) tr.append(el('td', { class: 'grp' + (g.desk ? '' : ' muted'), rowspan: deskSpan, text: g.desk ? 'Стол ' + g.desk : '—' }));
                if (i === 0) tr.append(el('td', { class: 'grp' + (m ? ' grp-warn' : ''), rowspan: span(g) },
                  el('div', { class: g.login === '-' ? 'muted' : '', style: 'font-weight:600', text: g.login === '-' ? 'Свободное место' : g.login }),
                  m ? el('span', { class: 'tag-warn', text: deskWord(m) }) : null,
                  null));
                tr.append(el('td', {}, el('b', { text: r['Позиция'] })), el('td', { text: r['Формат работы'] || '' }),
                  el('td', { text: fmtDate(r['Дата выдачи']) }), el('td', { text: r['№ заявки'] }),
                  el('td', {}, el('span', { class: 'status ' + (r['Статус'] === 'Числится' ? 'done' : 'off'), text: r['Статус'] + (r['Дата сдачи'] ? ' ' + fmtDate(r['Дата сдачи']) : '') })),
                  el('td', {}, r['Статус'] === 'Числится'
                    ? el('button', { class: 'link', type: 'button', text: 'Изменить…',
                        onclick: () => openChange(g.login === '-' ? { login: '-', rows: g.items, title: 'Свободное место, ' + (g.desk ? 'стол ' + g.desk : 'кабинет ' + rm) } : personGroup(g.login), r) })
                    : el('button', { class: 'link danger-link', type: 'button', text: 'Удалить', onclick: () => delIssued(r) })));
                tbody.append(tr);
              });
            });
            box.append(el('div', { class: 'table-wrap flat' }, el('table', { class: 'issued-grp' },
              el('thead', {}, el('tr', {}, ...['Стол', 'Сотрудник', 'Позиция', 'Формат', 'Выдано', '№ заявки', 'Статус', ''].map(h => el('th', { text: h })))),
              tbody)));
          }
          body.push(box);
        });
      });
      out.push(el('div', { class: 'sum-row' }, ...[['Кабинетов', nRooms], ['Сотрудников', people.size], ['Вещей числится', nItems]]
        .map(([l, n]) => el('span', { class: 'room-stat' }, el('span', { class: 'muted small', text: l }), el('b', { text: n })))));
      out.push(...(body.length ? body : [empty('Ничего не найдено')]));
      box.replaceChildren(...out.filter(Boolean));
    }
    function save() { try { localStorage.setItem('tmc_issued_floor', floorSel); } catch (e) {} }

    const load = async () => {
      box.replaceChildren(el('div', { class: 'loading', text: 'Загружаю…' }));
      try {
        [lastRows, lastSeats] = await Promise.all([api('issued', { q: q.value, active: all.value === 'active' }),
          api('seats').catch(() => [])]);
        render();
      } catch (e) { box.replaceChildren(el('div', { class: 'note bad', text: e.message })); }
    };
    multiOnly.addEventListener('change', render);

    // Уволился / декрет / переезд / передать другому
    const REASONS = [
      { v: '— выберите —', fate: 'keep' }, { v: 'Удалить ошибочную запись', fate: 'delete', only: true },
      { v: 'Уволился', fate: 'stock' }, { v: 'Ушёл в декрет', fate: 'desk' },
      { v: 'Переезд на другой стол', fate: 'move' }, { v: 'Передать другому сотруднику', fate: 'handover' },
      { v: 'Другое', fate: 'keep' }];
    const FATES = [['keep', 'Оставить как есть'], ['stock', 'Вернуть на склад'], ['desk', 'Оставить на месте (место свободно)'],
      ['move', 'Переезжает с сотрудником'], ['handover', 'Передать другому'], ['writeoff', 'Списать'], ['delete', 'Удалить запись (ошибка)']];
    // Сотрудник без вещей: пересадить на другое место или освободить место
    function openSeat(x) {
      formDialog({
        title: x.login, submit: 'Сохранить',
        fields: [
          { key: 'act', label: 'Что сделать', type: 'select', value: 'move', options: [
            { value: 'move', text: 'Пересадить на другое место' }, { value: 'free', text: 'Освободить место (уволился, декрет)' }] },
          { key: 'floor', label: 'Новый этаж', value: x.floor, showIf: i => i.act.value === 'move' },
          { key: 'room', label: 'Кабинет (если сидит в кабинете)', value: x.room, showIf: i => i.act.value === 'move' },
          { key: 'desk', label: 'Стол', value: x.desk, showIf: i => i.act.value === 'move' },
          { key: 'comment', label: 'Комментарий (необязательно)' }
        ],
        onSubmit: async v => {
          const res = await api('seatChange', { login: x.login, act: v.act, to: { floor: v.floor, room: v.room, desk: v.desk }, comment: v.comment });
          toast(res.message); load();
        }
      });
    }
    let chDlg = null;
    function openChange(g, focusRow) {
      if (!chDlg) { chDlg = el('dialog', { class: 'sheet wide' }); document.body.append(chDlg); }
      const act = g.rows.filter(r => r['Статус'] === 'Числится');
      const reason = el('select', {}, ...REASONS.map(x => el('option', { value: x.v, text: x.v })));
      const note = el('input', { type: 'text', placeholder: 'Комментарий, например дата ухода' });
      const fF = el('input', { type: 'text', placeholder: 'Этаж' }), fR = el('input', { type: 'text', placeholder: 'Кабинет' }),
            fD = el('input', { type: 'text', placeholder: 'Стол' });
      const toLogin = el('input', { type: 'text', placeholder: 'Логин или ФИО' });
      const placeBox = el('div', { class: 'field' }, el('span', { text: 'Новое место' }), el('div', { class: 'row3' }, fF, fR, fD));
      const whoBox = el('label', { class: 'field' }, el('span', { text: 'Кому передать' }), toLogin);
      const sels = act.map(r => el('select', { 'aria-label': 'Что делать: ' + r['Позиция'] },
        ...FATES.map(([v, t]) => el('option', { value: v, text: t }))));
      const sync = () => {
        placeBox.classList.toggle('hidden', !sels.some(s => s.value === 'move'));
        whoBox.classList.toggle('hidden', !sels.some(s => s.value === 'handover'));
      };
      // «Удалить ошибочную запись» — только строка, с которой открыли окно
      const applyReason = () => {
        const R = REASONS.find(x => x.v === reason.value);
        sels.forEach((s, i) => { s.value = R.only && focusRow && act[i]._row !== focusRow._row ? 'keep' : R.fate; });
        sync();
      };
      reason.addEventListener('change', applyReason);
      sels.forEach(s => s.addEventListener('change', sync));
      const err = el('p', { class: 'err', role: 'alert' });
      const btn = el('button', { class: 'btn', type: 'submit', text: 'Записать' });
      const form = el('form', { class: 'sheet-form' },
        el('header', { class: 'sheet-head' }, el('h2', { text: g.title || g.login }), el('button', { class: 'link', type: 'button', text: 'Закрыть', onclick: () => chDlg.close() })),
        el('div', { class: 'sheet-body' },
          el('label', { class: 'field' }, el('span', { text: 'Что случилось' }), reason),
          el('label', { class: 'field' }, el('span', { text: 'Комментарий' }), note),
          placeBox, whoBox,
          el('table', {}, el('thead', {}, el('tr', {}, ...['Позиция', 'Где сейчас', 'Что сделать'].map(h => el('th', { text: h })))),
            el('tbody', {}, ...act.map((r, i) => el('tr', { class: focusRow && r._row === focusRow._row ? 'focus-row' : '' }, el('td', {}, el('b', { text: r['Позиция'] })),
              el('td', { text: placeLabel(r) + (placeSub(r) ? ' · ' + placeSub(r) : '') }), el('td', {}, sels[i]))))),
          el('p', { class: 'muted small', text: '«На склад» — вещь вернётся в остатки. «Оставить на месте» — останется у стола как свободное место. «Удалить запись» — если запись внесли по ошибке: склад не меняется.' }),
          err),
        el('footer', { class: 'sheet-foot' }, btn));
      form.addEventListener('submit', async ev => {
        ev.preventDefault(); err.textContent = '';
        const items = act.map((r, i) => ({ row: r._row, item: r['Позиция'], fate: sels[i].value })).filter(x => x.fate !== 'keep');
        if (!items.length) { err.textContent = 'Выберите, что сделать хотя бы с одной вещью.'; return; }
        const nDel = items.filter(x => x.fate === 'delete').length;
        if (nDel && !confirm('Удалить записей: ' + nDel + '? Отменить нельзя.')) return;
        if (items.some(x => x.fate === 'move') && !fF.value.trim() && !fR.value.trim() && !fD.value.trim()) { err.textContent = 'Укажите новое место.'; return; }
        if (items.some(x => x.fate === 'handover') && !toLogin.value.trim()) { err.textContent = 'Укажите, кому передать.'; return; }
        btn.disabled = true;
        try {
          const res = await api('issuedChange', { login: g.login, freeSeat: /Уволился|декрет/i.test(reason.value), reason: (reason.selectedIndex ? reason.value : 'Изменение') + (note.value.trim() ? ': ' + note.value.trim() : ''),
            to: { floor: fF.value.trim(), room: fR.value.trim(), desk: fD.value.trim() }, toLogin: toLogin.value.trim(), items });
          chDlg.close(); toast(res.message); load();
        } catch (e) { err.textContent = e.message; }
        finally { btn.disabled = false; }
      });
      chDlg.replaceChildren(form);
      applyReason();
      chDlg.showModal();
    }
    q.addEventListener('input', debounce(load, 400));
    all.addEventListener('change', load);

    async function delIssued(r) {
      const who = (r['Логин'] && r['Логин'] !== '-' ? r['Логин'] : r['Кабинет'] ? 'кабинет ' + r['Кабинет'] : 'стол ' + r['Стол']);
      if (!confirm('Удалить запись «' + r['Позиция'] + '» — ' + who + '?\n\nСклад не изменится. Если вещь вернули — лучше оформить заявку «Сдать».')) return;
      try { const res = await api('deleteIssued', { row: r._row }); toast(res.message); load(); }
      catch (e) { toast(e.message, true); }
    }
    const clearBtn = el('button', { class: 'btn danger', type: 'button', text: 'Очистить…' });
    clearBtn.addEventListener('click', () => formDialog({
      title: 'Очистить «Выдано»', submit: 'Удалить записи',
      fields: [{ key: 'scope', label: 'Что удалить', type: 'select', value: 'import', options: [
        { value: 'import', text: 'Только загруженное из файла («импорт»)' },
        { value: 'all', text: 'Все записи о выдаче — и по заявкам тоже' }] }],
      onSubmit: async v => {
        const text = v.scope === 'all'
          ? 'Удалить ВСЕ сведения о том, что за кем числится?\n\nОстатки склада и журнал выдач по заявкам сохранятся. Отменить нельзя.'
          : 'Удалить все записи, загруженные из файла?\n\nОстатки склада не изменятся. Отменить нельзя.';
        if (!confirm(text)) throw new Error('Отменено.');
        const res = await api('clearIssued', { scope: v.scope });
        toast(res.message); load();
      }
    }));

    const fixBtn = el('button', { class: 'btn', type: 'button', text: 'Заполнить этажи и кабинеты по карте' });
    fixBtn.addEventListener('click', async () => {
      fixBtn.disabled = true;
      try { const res = await api('issuedFillPlaces', {}); toast(res.message); load(); }
      catch (e) { toast(e.message, true); }
      finally { fixBtn.disabled = false; }
    });
    const syncBtn = el('button', { class: 'btn', type: 'button', text: 'Сверить с картой…', onclick: () => openSeatSync(load) });
    main.replaceChildren(head('Выдано сотрудникам', 'Что за кем числится. Появляется после «Выдано» по заявке или при загрузке из файла.', syncBtn, fixBtn, clearBtn),
      el('div', { class: 'toolbar' }, q, all, el('label', { class: 'check' }, multiOnly, el('span', { text: 'Только с несколькими столами' }))), box);
    await load();
  }

  // ---------- Мебель по местам ----------

  async function furniture(main) {
    const rows = await api('furniture');
    const byFloor = {};
    rows.forEach(r => { (byFloor[r['Этаж']] = byFloor[r['Этаж']] || []).push(r); });
    const nFloors = Math.max((meta && meta.floors) || 0, ...rows.map(r => Number(r['Этаж']) || 0));
    const floorList = Array.from({ length: nFloors }, (_, k) => k + 1);
    const opBtn = el('button', { class: 'btn', type: 'button', text: 'Расставить по этажам' });
    opBtn.addEventListener('click', async () => { await openOp(); document.querySelector('input[name=opType][value=install]').checked = true; updateOp(); });

    // Сводка по офису: позиция × этаж
    const totals = {};
    rows.forEach(r => {
      const t = totals[r['Позиция']] = totals[r['Позиция']] || { all: 0 };
      const q = Number(r['Количество']) || 0;
      t[r['Этаж']] = (t[r['Этаж']] || 0) + q; t.all += q;
    });
    const names = Object.keys(totals).sort((x, y) => x.localeCompare(y, 'ru'));
    const summary = el('div', { class: 'table-wrap', style: 'margin-bottom:24px' }, el('table', { class: 'matrix' },
      el('thead', {}, el('tr', {}, el('th', { text: 'Позиция' }), ...floorList.map(f => el('th', { class: 'n', text: f + ' эт.' })), el('th', { class: 'n', text: 'Всего' }))),
      el('tbody', {}, ...names.map(n => el('tr', {}, el('td', {}, el('b', { text: n })),
        ...floorList.map(f => el('td', { class: 'n' + (totals[n][f] ? '' : ' muted'), text: totals[n][f] ? String(totals[n][f]) : '—' })),
        el('td', { class: 'n' }, el('span', { class: 'tag', text: String(totals[n].all) })))))));

    const floors = Object.keys(byFloor).sort((x, y) => Number(x) - Number(y));

    // Перемещение между местами — без возврата на склад
    const placeName = r => 'Этаж ' + r['Этаж'] + (r['Помещение / зона'] ? ' · ' + r['Помещение / зона'] : '');
    // Окно по шагам: категория → этаж → место → позиция (вместо одного длинного списка)
    const openMove = async pre => {
      const c = catalogCache || await loadCatalog().catch(() => null);
      const catOf = {};
      ((c && c.items) || []).forEach(i => { catOf[norm(i.name)] = i.category || NO_CAT; });
      const cat = r => catOf[norm(r['Позиция'])] || NO_CAT;
      const nat = (a, b) => String(a).localeCompare(String(b), 'ru', { numeric: true });
      const uniq = a => [...new Set(a)].sort(nat);
      const preRow = pre != null ? rows[pre] : null;
      const cats = uniq(rows.map(cat));
      formDialog({
        title: 'Переместить', submit: 'Перенести',
        fields: [
          { key: 'cat', label: '1. Категория', type: 'select', options: cats },
          { key: 'floor', label: '2. С какого этажа', type: 'select', options: [] },
          { key: 'place', label: '3. Откуда (место / зона)', type: 'select', options: [] },
          { key: 'src', label: '4. Что переносим', type: 'select', options: [] },
          { key: 'qty', label: 'Сколько, шт.', type: 'number', value: 1 },
          { key: 'toFloor', label: 'Куда: этаж', type: 'select', options: floorList.map(f => ({ value: String(f), text: 'Этаж ' + f }))
              .concat([{ value: '__stock', text: 'Вернуть на склад' }, { value: '__writeoff', text: 'Списать (сломано, утеряно)' }]) },
          { key: 'toRoom', label: 'Куда: помещение / зона', placeholder: 'например, Холл (можно оставить пустым)' },
          { key: 'comment', label: 'Комментарий (необязательно)' }
        ],
        onSubmit: async v => {
          if (v.src === '') throw new Error('Выберите, что переносите.');
          const r = rows[Number(v.src)];
          const res = await api('moveFurniture', { floor: r['Этаж'], room: r['Помещение / зона'], item: r['Позиция'],
            qty: v.qty, toFloor: v.toFloor, toRoom: v.toRoom, comment: v.comment });
          toast(res.message); route();
        }
      });
      const sel = k => formDlg.querySelector('[data-key="' + k + '"] select');
      const fill = (k, opts, want) => {
        const x = sel(k);
        x.replaceChildren(...(opts.length ? opts : [{ value: '', text: '—' }]).map(o => el('option', { value: o.value, text: o.text })));
        if (want != null && opts.some(o => o.value === want)) x.value = want;
      };
      const placeOf = r => r['Помещение / зона'] || 'Без зоны';
      const refill = (from, want) => {
        want = want || {};
        const inCat = rows.filter(r => cat(r) === sel('cat').value);
        if (from <= 1) fill('floor', uniq(inCat.map(r => String(r['Этаж']))).map(f => ({ value: f, text: 'Этаж ' + f })), want.floor);
        const onFloor = inCat.filter(r => String(r['Этаж']) === sel('floor').value);
        if (from <= 2) fill('place', uniq(onFloor.map(placeOf)).map(p => ({ value: p, text: p })), want.place);
        const here = onFloor.filter(r => placeOf(r) === sel('place').value);
        fill('src', here.map(r => ({ value: String(rows.indexOf(r)), text: r['Позиция'] + ' — ' + r['Количество'] + ' шт.' })), want.src);
        sel('toFloor').value = sel('toFloor').value || sel('floor').value;
      };
      sel('cat').addEventListener('change', () => refill(1));
      sel('floor').addEventListener('change', () => refill(2));
      sel('place').addEventListener('change', () => refill(3));
      if (preRow) sel('cat').value = cat(preRow);
      refill(1, preRow ? { floor: String(preRow['Этаж']), place: placeOf(preRow), src: String(pre) } : {});
      if (preRow) sel('toFloor').value = String(preRow['Этаж']);
      // склад / списание — помещение «куда» не нужно
      const roomField = formDlg.querySelector('[data-key="toRoom"]');
      const syncTo = () => { if (roomField) roomField.classList.toggle('hidden', /^__/.test(sel('toFloor').value)); };
      sel('toFloor').addEventListener('change', syncTo); syncTo();
    };
    const moveBtn = el('button', { class: 'btn ghost', type: 'button', text: 'Переместить' });
    moveBtn.addEventListener('click', () => openMove());
    if (!rows.length) moveBtn.classList.add('hidden');

    const clearBtn = el('button', { class: 'btn danger', type: 'button', text: 'Очистить…' });
    clearBtn.addEventListener('click', () => formDialog({
      title: 'Очистить «Мебель по местам»', submit: 'Удалить строки',
      fields: [{ key: 'scope', label: 'Что удалить', type: 'select', value: 'import', options: [
        { value: 'import', text: 'Только загруженное из файла' },
        { value: 'all', text: 'Все строки — и расставленное с сайта тоже' }] }],
      onSubmit: async v => {
        if (!confirm(v.scope === 'all' ? 'Удалить ВСЕ строки «Мебели по местам»? Склад не изменится. Отменить нельзя.'
                                       : 'Удалить все строки, загруженные из файла? Склад не изменится. Отменить нельзя.')) throw new Error('Отменено.');
        const res = await api('clearFurniture', { scope: v.scope });
        toast(res.message); route();
      }
    }));
    // По зонам: этажи раскрываются; внутри — зона (стол/помещение) одной ячейкой на все её позиции
    const FKEY = 'tmc_furn_floor';
    let fSel = store.get(FKEY);
    if (fSel == null || (fSel !== 'all' && floors.indexOf(fSel) < 0)) fSel = 'all';
    const openFl = {};
    const zonesBox = el('div');
    const qtyOf = list => list.reduce((a, r) => a + (Number(r['Количество']) || 0), 0);
    const zoneCmp = (a, b) => String(a).localeCompare(String(b), 'ru', { numeric: true });
    const fPill = (text, on, n, fn) => el('button', { type: 'button', class: 'pill' + (on ? ' on' : ''), onclick: fn },
      text, n != null ? el('small', { text: ' ' + n }) : null);
    const fStat = (label, n) => el('span', { class: 'room-stat' }, el('span', { class: 'muted small', text: label }), el('b', { text: n }));
    function drawZones() {
      const bar = el('div', { class: 'pill-bar' }, el('span', { class: 'pill-label', text: 'Этаж' }),
        fPill('Все', fSel === 'all', qtyOf(rows), () => { fSel = 'all'; store.set(FKEY, fSel); drawZones(); }),
        ...floors.map(f => fPill(f + ' этаж', fSel === f, qtyOf(byFloor[f]), () => { fSel = f; store.set(FKEY, fSel); drawZones(); })));
      const blocks = floors.filter(f => fSel === 'all' || f === fSel).map(f => {
        const list = byFloor[f];
        const zones = {};
        list.forEach(r => { const z = r['Помещение / зона'] || '—'; (zones[z] = zones[z] || []).push(r); });
        const names = Object.keys(zones).sort(zoneCmp);
        const open = fSel !== 'all' || !!openFl[f];
        const box = el('section', { class: 'room-box' + (open ? ' open' : '') },
          el('button', { type: 'button', class: 'room-head', onclick: () => { openFl[f] = !open; drawZones(); } },
            el('b', { class: 'room-title', text: f + ' этаж' }),
            fStat('Мест', names.length), fStat('Позиций', list.length), fStat('Штук', qtyOf(list)),
            el('span', { class: 'room-toggle', text: open ? 'Свернуть' : 'Раскрыть' })));
        if (open) {
          const tb = el('tbody');
          names.forEach(z => zones[z].forEach((r, i) => {
            const tr = el('tr', { class: i === 0 ? 'grp-start' : '' });
            if (i === 0) tr.append(el('td', { class: 'grp', rowspan: zones[z].length, text: z }));
            tr.append(el('td', {}, el('b', { text: r['Позиция'] })), el('td', { class: 'n', text: String(r['Количество']) }),
              el('td', { class: 'muted furn-c', title: r['Комментарий'] || '', text: r['Комментарий'] }),
              el('td', {}, el('button', { class: 'link', type: 'button', text: 'Переместить', onclick: () => openMove(rows.indexOf(r)) })));
            tb.append(tr);
          }));
          box.append(el('div', { class: 'table-wrap', style: 'border:0;border-top:1px solid var(--line);border-radius:0' }, el('table', { class: 'issued-grp furn-grp' },
            el('thead', {}, el('tr', {}, el('th', { text: 'Помещение / зона' }), el('th', { text: 'Позиция' }), el('th', { class: 'n', text: 'Кол-во' }), el('th', { text: 'Комментарий' }), el('th', {}))),
            tb)));
        }
        return box;
      });
      zonesBox.replaceChildren(bar, ...blocks);
    }
    drawZones();

    main.replaceChildren(
      head('Мебель по местам', 'Что стоит на этажах и в общих зонах офиса и ни за кем не числится.', clearBtn, moveBtn, opBtn),
      rows.length ? el('div', {},
        el('h2', { style: 'margin-bottom:10px', text: 'По офису' }), summary,
        el('h2', { style: 'margin-bottom:10px', text: 'По зонам' }), zonesBox)
        : empty('Пока ничего не расставлено. Нажмите «Расставить по этажам».'));
  }

  // ---------- Журнал ----------

  function opClass(op) {
    if (/^(Поступление|Начальный)/.test(op)) return 'in';
    if (/^(Выдача|Установка|Выдано ранее)/.test(op)) return 'out';
    if (/^Возврат/.test(op)) return 'ret';
    if (/^Списание/.test(op)) return 'off';
    if (/^Перемещение/.test(op)) return 'ret';
    return '';
  }

  async function journal(main) {
    const iso = d => d.toISOString().slice(0, 10);
    const from = el('input', { type: 'date', 'aria-label': 'С даты' });
    const to = el('input', { type: 'date', 'aria-label': 'По дату' });
    const d30 = new Date(); d30.setDate(d30.getDate() - 29);
    from.value = iso(d30); to.value = iso(new Date());
    const q = el('input', { type: 'search', placeholder: 'Позиция, логин, № заявки, комментарий' });
    const op = el('select', { 'aria-label': 'Операция' }, el('option', { value: '', text: 'Все операции' }));
    const box = el('div');
    const more = el('button', { class: 'btn ghost hidden', type: 'button', text: 'Показать ещё' });
    let rows = [], total = 0;
    const draw = () => {
      const days = [];
      rows.forEach(r => { const last = days[days.length - 1]; if (last && last.day === r.day) last.rows.push(r); else days.push({ day: r.day, rows: [r] }); });
      box.replaceChildren(el('p', { class: 'muted small', style: 'margin-bottom:8px', text: 'Найдено записей: ' + total }),
        ...(days.length ? days.map(g => el('details', { class: 'day', open: true },
          el('summary', {}, el('b', { text: fmtDay(g.day) }), el('span', { class: 'muted small', text: g.rows.length + ' ' + plural(g.rows.length, 'запись', 'записи', 'записей') })),
          el('div', { class: 'table-wrap' }, el('table', {}, el('tbody', {}, ...g.rows.map(r => el('tr', {},
            el('td', { class: 'muted', text: r.time }),
            el('td', {}, el('span', { class: 'op ' + opClass(r['Операция']), text: r['Операция'] })),
            el('td', {}, el('b', { text: r['Позиция'] })),
            el('td', { class: 'n', text: r['Кол-во'] + ' шт.' }),
            el('td', { class: 'muted', text: [r['Откуда'], r['Куда']].filter(Boolean).join(' → ') }),
            el('td', { text: [r['Логин'], r['Этаж'] ? 'этаж ' + r['Этаж'] : '', r['Стол'] ? (/^каб\./i.test(r['Стол']) ? r['Стол'] : 'стол ' + r['Стол']) : ''].filter(Boolean).join(', ') }),
            el('td', { text: r['№ заявки'] }),
            el('td', { class: 'muted small', text: [r['Кто провёл'], r['Комментарий']].filter(Boolean).join('. ') }))))))))
          : [empty('Ничего не найдено. Измените поиск или период.')]));
      more.classList.toggle('hidden', rows.length >= total);
    };
    const load = async append => {
      if (!append) box.replaceChildren(el('div', { class: 'loading', text: 'Загружаю…' }));
      try {
        const res = await api('journal', { filter: { q: q.value, op: op.value, from: from.value, to: to.value, offset: append ? rows.length : 0 } });
        rows = append ? rows.concat(res.rows) : res.rows;
        total = res.total;
        if (op.options.length === 1) res.ops.forEach(o => op.append(el('option', { value: o, text: o })));
        draw();
      } catch (e) { box.replaceChildren(el('div', { class: 'note bad', text: e.message })); }
    };
    q.addEventListener('input', debounce(() => load(false), 400));
    [op, from, to].forEach(x => x.addEventListener('change', () => load(false)));
    more.addEventListener('click', () => load(true));
    main.replaceChildren(head('Журнал операций', 'Каждое движение по складу: поступления, выдачи, возвраты, списания.'),
      el('div', { class: 'toolbar' }, q, op, from, to), box, more);
    await load(false);
  }

  // ---------- Ответственные ----------

  async function team(main) {
    let info = await api('responsibles');
    const receivers = el('p', { class: 'receivers' });
    const tbody = el('tbody');
    const showReceivers = () => {
      receivers.replaceChildren(el('span', { class: 'muted', text: 'Сейчас уведомления о заявках получает: ' }),
        el('b', { text: info.receivers.length ? info.receivers.join(', ') : 'никто — проверьте Telegram и «Уведомления»' }));
    };

    // Куда слать: общий чат или лично
    const mode = el('select', { 'aria-label': 'Куда слать уведомления' }, ...info.modes.map(m => el('option', { value: m, text: m })));
    mode.value = info.mode;
    const group = el('input', { type: 'text', value: info.group, placeholder: 'chat_id общего чата, например -1001234567890' });
    const groupWrap = el('label', { class: 'field' }, el('span', { text: 'chat_id общего чата' }), group,
      el('span', { class: 'small muted', text: 'Добавьте бота в рабочий чат и напишите там /chatid — бот пришлёт номер.' }));
    const saveMode = async () => {
      try { info = await api('saveNotifyMode', { mode: mode.value, group: group.value }); showReceivers(); toast('Сохранено'); }
      catch (e) { toast(e.message, true); }
    };
    const syncMode = () => groupWrap.classList.toggle('hidden', mode.value !== 'Общий чат');
    mode.addEventListener('change', () => { syncMode(); saveMode(); });
    group.addEventListener('change', saveMode);
    syncMode();

    const iso = v => { if (!v) return ''; const d = new Date(v); return isNaN(d) ? '' : d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

    function personRow(p) {
      const tr = el('tr');
      const name = el('input', { type: 'text', value: p.name || '', placeholder: 'Имя Фамилия', 'aria-label': 'ФИО' });
      const role = el('select', { 'aria-label': 'Роль' }, ...info.roles.map(r => el('option', { value: r, text: r }))); role.value = p.role || info.roles[0];
      const login = el('input', { type: 'text', value: p.login || '', placeholder: 'логин', 'aria-label': 'Логин' });
      const tg = el('input', { type: 'text', value: p.username ? '@' + p.username : '', placeholder: '@username', 'aria-label': 'Telegram' });
      const notify = el('select', { 'aria-label': 'Получает уведомления' }, el('option', { value: 'да', text: 'да' }), el('option', { value: 'нет', text: 'нет' }));
      notify.value = p.row && !p.notify ? 'нет' : 'да';
      const status = el('select', { 'aria-label': 'Статус' }, ...info.statuses.map(s => el('option', { value: s, text: s }))); status.value = p.status || info.statuses[0];
      const until = el('input', { type: 'date', value: iso(p.until), 'aria-label': 'Отсутствует до' });
      const linked = el('span', { class: 'small ' + (p.chatId ? 'ok-text' : 'muted'), text: p.chatId ? 'подключён' : (p.username ? 'нужно написать боту /start' : '—') });
      const away = el('span', { class: 'status ' + (p.absent ? 'off' : 'done'), text: p.absent ? 'отсутствует' : 'на месте' });
      const syncUntil = () => { until.disabled = status.value === info.statuses[0]; if (until.disabled) until.value = ''; };
      syncUntil();
      const save = async () => {
        if (!name.value.trim() && !tg.value.trim()) return;      // пустую строку не сохраняем
        tr.classList.add('saving');
        try {
          info = await api('saveResponsible', { person: { row: p.row || null, name: name.value, role: role.value, login: login.value,
            username: tg.value, notify: notify.value === 'да', status: status.value, until: until.value } });
          showReceivers();
          if (!p.row) { drawRows(); toast('Добавлено: ' + (name.value || tg.value)); return; }
          const fresh = info.list.find(x => x.row === p.row) || p;
          Object.assign(p, fresh);
          tr.replaceWith(personRow(p));
          toast('Сохранено: ' + (p.name || '@' + p.username));
        } catch (e) { toast(e.message, true); tr.classList.remove('saving'); }
      };
      status.addEventListener('change', syncUntil);
      [name, role, login, tg, notify, status, until].forEach(x => x.addEventListener('change', save));
      const del = el('button', { class: 'link danger-link', type: 'button', text: p.row ? 'Удалить' : 'Убрать' });
      del.addEventListener('click', async () => {
        if (!p.row) { tr.remove(); return; }
        if (!confirm('Удалить «' + (p.name || p.username) + '» из ответственных?')) return;
        try { info = await api('deleteResponsible', { row: p.row }); showReceivers(); drawRows(); toast('Удалено'); }
        catch (e) { toast(e.message, true); }
      });
      tr.append(el('td', {}, name), el('td', {}, role), el('td', {}, login), el('td', {}, tg, el('div', {}, linked)),
        el('td', {}, notify), el('td', {}, status, el('div', { style: 'margin-top:4px' }, away)), el('td', {}, until), el('td', {}, del));
      return tr;
    }
    const drawRows = () => tbody.replaceChildren(...info.list.map(personRow));

    const add = el('button', { class: 'btn ghost', type: 'button', text: '+ Добавить человека' });
    add.addEventListener('click', () => {
      const tr = personRow({ row: null, role: info.list.some(x => x.role === 'Ответственный') ? 'Заместитель' : 'Ответственный', notify: true });
      tbody.append(tr);
      tr.querySelector('input').focus();
    });

    main.replaceChildren(
      head('Ответственные', 'Кто ведёт склад офиса и получает уведомления о заявках.'),
      el('div', { class: 'panel team-settings' },
        el('label', { class: 'field' }, el('span', { text: 'Куда слать уведомления' }), mode), groupWrap),
      el('div', { class: 'note', style: 'margin:14px 0' },
        el('p', { text: 'Когда основной ответственный в отпуске или на больничном, уведомления получают заместители. После даты «до» он снова считается на месте — менять статус обратно не нужно.' }),
        el('p', { class: 'small muted', style: 'margin-top:6px', text: 'Чтобы получать уведомления лично, человек пишет боту в Telegram /start — тогда появится «подключён». Работает при способе «Лично ответственным».' })),
      receivers,
      el('div', { class: 'table-wrap' }, el('table', { class: 'team' },
        el('thead', {}, el('tr', {}, ...['ФИО', 'Роль', 'Логин', 'Telegram', 'Уведомления', 'Статус', 'Отсутствует до', ''].map(h => el('th', { text: h })))),
        tbody)),
      el('div', { class: 'toolbar', style: 'margin-top:12px' }, add));
    showReceivers();
    drawRows();
  }

  // ---------- Загрузка из файла ----------

  async function importView(main) {
    if (!window.TMCImport) throw new Error('Модуль загрузки не подключён');
    await window.TMCImport.render(main, { api, toast, head });
  }

  // ---------- Старт ----------

  function boot() {
    if (!offices.length) {
      document.body.replaceChildren(el('div', { class: 'login' }, el('div', { class: 'note bad', text: 'Не настроен ни один офис.' })));
    } else if (session && session.token && TMC.office(session.officeId)) {
      startApp();
    } else {
      showLogin();
    }
  }
  if (window.TMC_GAS) {
    // офисы — с сервера (лист «Офисы»); массив offices общий с api.js — меняем его содержимое
    call(null, 'offices').then(list => { offices.splice(0, offices.length, ...list); boot(); })
      .catch(e => document.body.replaceChildren(el('div', { class: 'login' }, el('div', { class: 'note bad', text: e.message }))));
  } else boot();
})();
