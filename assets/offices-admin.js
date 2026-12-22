/* Раздел «Все офисы» — для системного администратора: сводка по офисам, кто за каким закреплён,
   новый офис, пароль офиса. Сервер — Access.gs, Offices.gs. */
(function () {
  const { el } = window.TMC;

  async function render(main, ctx) {
    const { api, toast, head, switchTo, session } = ctx;
    const myRole = session().role;
    const isAdmin = myRole === 'admin', seesAll = isAdmin || myRole === 'manager';
    // сводка — администратору и админ. менеджеру; список доступа — всем, кто может назначать (каждому — в его пределах)
    const [sum, acc] = await Promise.all([seesAll ? api('adminOverview') : Promise.resolve(null), api('accessList')]);
    const offices = acc.offices;
    const ROLES = acc.roles || { admin: 'Системный администратор', manager: 'Административный менеджер', om: 'Офис-менеджер', wh: 'Ответственный за склад' };
    const CAN = acc.grantable || [];
    const summary = seesAll ? summaryOf(sum, switchTo) : null;
    const removed = [];

    // ---------- Доступ: дерево ----------
    // Системные администраторы → административные менеджеры (все офисы) → офисы → офис-менеджеры / ответственные.
    const people = acc.people;
    const CODES = new Set(acc.codes || []);
    const RESP = acc.resp || {};
    const active = offices.filter(o => o.active);
    const openState = {};
    const STATUSES = ['На месте', 'В отпуске', 'На больничном'];
    const isAll = r => r === 'admin' || r === 'manager';
    const fmtD = iso => { if (!iso) return ''; const d = new Date(iso); return isNaN(d) ? String(iso) : d.toLocaleDateString('ru-RU'); };
    const toRu = v => { const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '.' + m[2] + '.' + m[1] : v; };
    const toIso = iso => { const d = iso ? new Date(iso) : null; return d && !isNaN(d) ? d.toISOString().slice(0, 10) : ''; };

    async function reload(openId) {
      const fresh = await api('accessList');
      people.splice(0, people.length, ...fresh.people);
      Object.keys(RESP).forEach(k => delete RESP[k]); Object.assign(RESP, fresh.resp || {});
      CODES.clear(); (fresh.codes || []).forEach(e => CODES.add(e));
      if (openId) openState[openId] = true;
      drawTree();
    }
    async function savePerson(p, extra) {
      return api('accessSave', { people: p ? [p] : [], removed: extra || [] });
    }

    // строка добавления
    const aEmail = el('input', { type: 'text', inputmode: 'email', autocomplete: 'off', placeholder: 'login@taxi.yandex.ru', 'aria-label': 'Почта' });
    const aName = el('input', { type: 'text', placeholder: 'Имя', 'aria-label': 'Имя' });
    const aRole = el('select', { 'aria-label': 'Роль' }, ...CAN.slice().reverse().map(k => el('option', { value: k, text: ROLES[k] })));
    const aOffice = el('select', { 'aria-label': 'Офис' }, ...active.map(o => el('option', { value: o.id, text: o.name })));
    const aTg = el('input', { type: 'text', placeholder: '@telegram', 'aria-label': 'Telegram' });
    const aErr = el('p', { class: 'err', role: 'alert' });
    const aBtn = el('button', { class: 'btn', type: 'button', text: 'Добавить' });
    const fOffice = el('label', { class: 'field' }, el('span', { text: 'Офис' }), aOffice);
    const fTg = el('label', { class: 'field' }, el('span', { text: 'Telegram' }), aTg);
    const syncAdd = () => { fOffice.classList.toggle('hidden', isAll(aRole.value)); fTg.classList.toggle('hidden', aRole.value !== 'wh'); };
    aRole.addEventListener('change', syncAdd); syncAdd();
    aBtn.addEventListener('click', async () => {
      aErr.textContent = '';
      const email = aEmail.value.trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { aErr.textContent = 'Введите корпоративную почту.'; return; }
      if (!aName.value.trim()) { aErr.textContent = 'Введите имя.'; return; }
      const old = people.find(x => x.email === email);
      if (old && old.role !== aRole.value) { aErr.textContent = email + ' уже есть: ' + ROLES[old.role] + '. Поменяйте роль через «Изменить».'; return; }
      const offs = isAll(aRole.value) ? [] : Array.from(new Set((old ? old.offices : []).concat([aOffice.value])));
      const tg = aRole.value === 'wh' ? (aTg.value.trim().replace(/^@/, '') || (old && old.tg) || '') : '';
      aBtn.disabled = true;
      try {
        toast((await savePerson({ email, name: aName.value.trim(), role: aRole.value, offices: offs, tg })).message);
        aEmail.value = aName.value = aTg.value = '';
        await reload(isAll(aRole.value) ? 'grp-' + aRole.value : 'off-' + aOffice.value);
        highlight = email;
        drawTree();
      } catch (e) { aErr.textContent = e.message; }
      finally { aBtn.disabled = false; }
    });
    const addRow = el('div', { class: 'acc-add' },
      el('label', { class: 'field' }, el('span', { text: 'Почта' }), aEmail),
      el('label', { class: 'field' }, el('span', { text: 'Имя' }), aName),
      el('label', { class: 'field' }, el('span', { text: 'Роль' }), aRole), fOffice, fTg,
      el('div', { class: 'field' }, el('span', { text: '\u00a0' }), aBtn));

    const search = el('input', { type: 'search', placeholder: 'Найти: имя, почта или Telegram', 'aria-label': 'Поиск по людям' });
    search.addEventListener('input', () => drawTree());
    let highlight = '';
    const tree = el('div');

    function botTag(p, code) {
      if (p.role !== 'wh') return null;
      if (!p.tg) return el('span', { class: 'tag-warn', text: 'нет Telegram' });
      const r = (RESP[p.email] || {})[code];
      if (!r) return el('span', { class: 'tag-warn', text: 'нет в «Ответственных»' });
      if (!r.chat) return el('span', { class: 'tag-warn', text: 'ждём /start в боте' });
      return el('span', { class: 'tag-ok', text: 'бот подключён' });
    }
    function awayTag(p, code) {
      const r = (RESP[p.email] || {})[code];
      return r && r.absent ? el('span', { class: 'tag-off', text: r.status.toLowerCase() + (r.until ? ' до ' + fmtD(r.until) : '') }) : null;
    }
    function personRow(p, code) {
      const editable = CAN.indexOf(p.role) >= 0;
      return el('div', { class: 'acc-person' + (highlight === p.email ? ' fresh' : '') },
        el('div', {}, el('b', { text: p.name || p.email.split('@')[0] })),
        el('div', { class: 'muted', text: p.email }),
        el('div', { class: 'acc-tags' }, CODES.has(p.email) ? el('span', { class: 'tag-ok', text: 'вход по коду' }) : null, p.role === 'wh' && p.tg ? el('span', { text: '@' + p.tg }) : null, code ? botTag(p, code) : null, code ? awayTag(p, code) : null,
          p.otherOffices ? el('span', { class: 'muted small', text: '+ ещё офисов: ' + p.otherOffices }) : null),
        el('div', { style: 'text-align:right' }, editable ? el('button', { class: 'link', type: 'button', text: 'Изменить', onclick: () => openPerson(p, code) }) : null));
    }
    function stat(label, n, warn) {
      return el('span', { class: 'room-stat' + (warn ? ' warn-text' : '') }, el('span', { class: 'muted small', text: label }), el('b', { text: n }));
    }
    function block(id, title, stats, body, sub) {
      const q = search.value.trim();
      const open = q ? true : !!openState[id];
      const box = el('section', { class: 'room-box acc-block' + (sub ? ' sub' : '') },
        el('button', { type: 'button', class: 'room-head acc-head', onclick: () => { openState[id] = !open; drawTree(); } },
          el('b', { class: 'room-title', text: title }), ...stats, el('span', { class: 'room-toggle', text: open ? 'Свернуть' : 'Раскрыть' })));
      if (open) body(box);
      return box;
    }
    function drawTree() {
      const q = search.value.trim().toLowerCase();
      const match = p => !q || [p.name, p.email, p.tg].some(v => String(v || '').toLowerCase().indexOf(q) >= 0);
      const list = people.filter(match);
      const out = [];
      ['admin', 'manager'].forEach(r => {
        const g = list.filter(p => p.role === r);
        // владелец скрипта — всегда системный администратор, в листе «Доступ» его может не быть
        if (r === 'admin' && acc.owner && !people.some(p => p.email === acc.owner) && (!q || acc.owner.indexOf(q) >= 0))
          g.unshift({ email: acc.owner, name: 'Владелец скрипта', role: 'owner', offices: [] });
        if (!g.length && (q || !seesAll)) return;
        out.push(block('grp-' + r, r === 'admin' ? 'Системные администраторы' : 'Административные менеджеры — все офисы',
          [stat('Человек', g.length), el('span'), el('span')],
          box => g.forEach(p => box.append(personRow(p, '')))));
      });
      if (seesAll || active.length) out.push(el('h3', { class: 'floor-title', text: 'По офисам' }));
      active.forEach(o => {
        const om = list.filter(p => p.role === 'om' && p.offices.indexOf(o.id) >= 0);
        const wh = list.filter(p => p.role === 'wh' && p.offices.indexOf(o.id) >= 0);
        if (q && !om.length && !wh.length) return;
        const ready = wh.filter(p => { const r = (RESP[p.email] || {})[o.id]; return r && r.chat && !r.absent; }).length;
        out.push(block('off-' + o.id, o.name,
          [stat('Офис-менеджеров', om.length), stat('Ответственных', wh.length, !wh.length), stat('Получают заявки', ready, !ready)],
          box => {
            box.append(el('div', { class: 'acc-group', text: 'Офис-менеджеры' }));
            om.length ? om.forEach(p => box.append(personRow(p, o.id))) : box.append(el('div', { class: 'acc-empty', text: 'Никого' }));
            box.append(el('div', { class: 'acc-group', text: 'Ответственные за склад — получают заявки в Telegram' }));
            wh.length ? wh.forEach(p => box.append(personRow(p, o.id)))
              : box.append(el('div', { class: 'acc-empty warn-text', text: 'Никого — заявки этого офиса некому отправлять' }));
          }));
      });
      tree.replaceChildren(...(out.length ? out : [el('p', { class: 'muted', text: 'Никого не нашли.' })]));
    }

    // карточка человека
    let dlg = null;
    function openPerson(p, code) {
      if (!dlg) { dlg = el('dialog', { class: 'sheet' }); document.body.append(dlg); }
      const name = el('input', { type: 'text', value: p.name || '' });
      const role = el('select', {}, ...CAN.slice().reverse().map(k => el('option', { value: k, text: ROLES[k] })));
      role.value = p.role;
      const tg = el('input', { type: 'text', value: p.tg ? '@' + p.tg : '', placeholder: '@telegram' });
      const checks = active.map(o => ({ o, c: el('input', { type: 'checkbox', checked: p.offices.indexOf(o.id) >= 0 }) }));
      const offBox = el('div', { class: 'field' }, el('span', { text: 'Офисы' }),
        el('div', { style: 'display:flex;flex-wrap:wrap;gap:12px' }, ...checks.map(x => el('label', { class: 'check', style: 'border:0;background:none;padding:0' }, x.c, el('span', { text: x.o.name })))));
      const tgBox = el('label', { class: 'field' }, el('span', { text: 'Telegram' }), tg);
      // статус по офисам — только у ответственных, которые уже в «Ответственных»
      const stRows = active.filter(o => (RESP[p.email] || {})[o.id]).map(o => {
        const r = RESP[p.email][o.id];
        const st = el('select', {}, ...STATUSES.map(v => el('option', { value: v, text: v })));
        st.value = r.status || STATUSES[0];
        const until = el('input', { type: 'date', value: toIso(r.until) });
        const sync = () => { until.disabled = st.value === STATUSES[0]; };
        st.addEventListener('change', sync); sync();
        const b = el('button', { class: 'btn ghost small', type: 'button', text: 'Сохранить статус' });
        b.addEventListener('click', async () => {
          b.disabled = true;
          try { toast((await api('respStatus', { email: p.email, office: o.id, status: st.value, until: toRu(until.value) })).message); await reload(); }
          catch (e) { err.textContent = e.message; }
          finally { b.disabled = false; }
        });
        return el('div', { class: 'acc-status' }, el('span', { text: o.name }), st, until, b);
      });
      const stBox = el('div', { class: 'field' }, el('span', { text: 'На месте ли — пока отсутствует, заявки идут заместителю' }), ...stRows);
      const sync = () => {
        offBox.classList.toggle('hidden', isAll(role.value));
        tgBox.classList.toggle('hidden', role.value !== 'wh');
        stBox.classList.toggle('hidden', role.value !== 'wh' || !stRows.length);
      };
      role.addEventListener('change', sync);
      const err = el('p', { class: 'err', role: 'alert' });
      // личный код входа — только системному администратору (для тех, кого Google не пускает по почте)
      let codeBox = null;
      if (isAdmin) {
        const out = el('div');
        const has = CODES.has(p.email);
        const mk = el('button', { class: 'btn ghost small', type: 'button', text: has ? 'Выдать новый код' : 'Выдать код' });
        const rv = has ? el('button', { class: 'btn ghost small danger-link', type: 'button', text: 'Отозвать код' }) : null;
        mk.addEventListener('click', async () => {
          if (has && !confirm('Старый код перестанет работать, а вход по нему закроется. Выдать новый?')) return;
          mk.disabled = true; err.textContent = '';
          try {
            const r = await api('accessCode', { email: p.email });
            const txt = el('input', { type: 'text', value: r.code, readonly: true, style: 'font-family:monospace;font-size:18px;letter-spacing:1px' });
            const cp = el('button', { class: 'btn small', type: 'button', text: 'Скопировать' });
            cp.addEventListener('click', () => { txt.select(); try { navigator.clipboard.writeText(r.code); } catch (e) { document.execCommand('copy'); } toast('Код скопирован'); });
            out.replaceChildren(el('div', { style: 'display:flex;gap:8px;align-items:center' }, txt, cp),
              el('p', { class: 'muted small', text: r.message + ' Вход: ссылка на сайт → «Войти по личному коду» → почта ' + p.email + ' и этот код.' }));
            CODES.add(p.email); mk.textContent = 'Выдать новый код';
          } catch (e) { err.textContent = e.message; }
          finally { mk.disabled = false; }
        });
        if (rv) rv.addEventListener('click', async () => {
          if (!confirm('Отозвать код ' + (p.name || p.email) + '? Войти по нему больше не получится.')) return;
          try { toast((await api('accessCodeRevoke', { email: p.email })).message); dlg.close(); await reload(); }
          catch (e) { err.textContent = e.message; }
        });
        codeBox = el('div', { class: 'field' },
          el('span', { text: 'Личный код входа — если Google не пускает по почте (аккаунт вне организации)' }),
          el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, mk, rv), out);
      }
      const save = el('button', { class: 'btn', type: 'submit', text: 'Сохранить' });
      const del = el('button', { class: 'btn ghost danger-link', type: 'button', text: code ? 'Убрать из офиса' : 'Убрать доступ' });
      del.addEventListener('click', async () => {
        const offName = code ? (active.find(o => o.id === code) || {}).name : '';
        if (!confirm(code ? 'Убрать ' + (p.name || p.email) + ' из офиса «' + offName + '»?' : 'Убрать доступ ' + (p.name || p.email) + '?')) return;
        try {
          const rest = code ? p.offices.filter(c => c !== code) : [];
          toast((code && rest.length ? await savePerson(Object.assign({}, p, { offices: rest })) : await savePerson(null, [p.email])).message);
          dlg.close(); await reload();
        } catch (e) { err.textContent = e.message; }
      });
      const form = el('form', { class: 'sheet-form' },
        el('header', { class: 'sheet-head' }, el('h2', { text: p.name || p.email }), el('button', { class: 'link', type: 'button', text: 'Закрыть', onclick: () => dlg.close() })),
        el('div', { class: 'sheet-body' },
          el('div', { class: 'muted', text: p.email }),
          el('label', { class: 'field' }, el('span', { text: 'Имя' }), name),
          el('label', { class: 'field' }, el('span', { text: 'Роль' }), role), offBox, tgBox, stBox, codeBox),
        el('footer', { class: 'sheet-foot' }, err, del, save));
      form.addEventListener('submit', async ev => {
        ev.preventDefault(); err.textContent = '';
        const offs = isAll(role.value) ? [] : checks.filter(x => x.c.checked).map(x => x.o.id);
        if (!isAll(role.value) && !offs.length) { err.textContent = 'Отметьте хотя бы один офис.'; return; }
        save.disabled = true;
        try {
          toast((await savePerson({ email: p.email, name: name.value.trim(), role: role.value, offices: offs,
            tg: role.value === 'wh' ? tg.value.trim().replace(/^@/, '') : '' })).message);
          dlg.close(); await reload();
        } catch (e) { err.textContent = e.message; }
        finally { save.disabled = false; }
      });
      dlg.replaceChildren(form); sync(); dlg.showModal();
    }

    drawTree();
    const access = el('section', { style: 'margin-top:28px' },
      el('h2', { text: 'Кто за каким офисом закреплён' }),
      el('p', { class: 'muted small', style: 'margin:0 0 10px', text: 'На сайт заходят только люди из этого списка, по корпоративной почте. Ответственные за склад с Telegram получают заявки своего офиса, когда напишут боту /start.' }),
      addRow, aErr,
      el('div', { class: 'toolbar', style: 'margin:14px 0 4px' }, search),
      tree);

    // ---------- Офисы: новый и пароли ----------
    const list = el('ul', { style: 'margin:0 0 12px;padding-left:18px' }, ...offices.map(o => el('li', {},
      el('b', { text: o.name }), ' — заявки ' + o.prefix + '-…, в Трекере: «' + (o.tracker || '—') + '»' + (o.active ? '' : ' (выключен)') + ' · ',
      el('a', { href: o.url, target: '_blank', rel: 'noopener', text: 'таблица' }))));
    const W = w => 'width:auto;flex:1 1 ' + w + 'px;min-width:0';
    const nName = el('input', { type: 'text', placeholder: 'Название, например: Silk Road', 'aria-label': 'Название офиса', style: W(220) });
    const nPref = el('input', { type: 'text', placeholder: 'Префикс: SR', 'aria-label': 'Префикс номеров заявок', style: 'width:120px;flex:0 0 120px' });
    const nTr = el('input', { type: 'text', placeholder: 'Как в Трекере: Silk Road', 'aria-label': 'Как офис назван в Трекере', style: W(220) });
    const nErr = el('p', { class: 'err', role: 'alert' });
    const nBtn = el('button', { class: 'btn', type: 'button', text: 'Создать офис' });
    nBtn.addEventListener('click', async () => {
      nErr.textContent = '';
      if (!nName.value.trim() || !nPref.value.trim()) { nErr.textContent = 'Укажите название и префикс.'; return; }
      nBtn.disabled = true; nBtn.textContent = 'Создаю таблицу…';
      try {
        const r = await api('officeCreate', { office: { name: nName.value.trim(), prefix: nPref.value.trim(), tracker: nTr.value.trim() } });
        alert(r.message);
        location.reload();
      } catch (e) { nErr.textContent = e.message; }
      finally { nBtn.disabled = false; nBtn.textContent = 'Создать офис'; }
    });
    const pOff = el('select', { 'aria-label': 'Офис', style: 'width:auto' }, ...offices.map(o => el('option', { value: o.id, text: o.name })));
    const pPass = el('input', { type: 'password', placeholder: 'не короче 6 символов', autocomplete: 'new-password', 'aria-label': 'Пароль офиса', style: W(200) + ';max-width:280px' });
    const pErr = el('p', { class: 'err', role: 'alert' });
    const pBtn = el('button', { class: 'btn ghost', type: 'button', text: 'Задать пароль' });
    pBtn.addEventListener('click', async () => {
      pErr.textContent = '';
      pBtn.disabled = true;
      try { toast((await api('officePassword', { target: pOff.value, password: pPass.value })).message); pPass.value = ''; }
      catch (e) { pErr.textContent = e.message; }
      finally { pBtn.disabled = false; }
    });
    const officesSec = el('section', { style: 'margin-top:28px' },
      el('h2', { text: 'Офисы' }), list,
      el('h3', { text: 'Новый офис' }),
      el('p', { class: 'muted small', text: 'Создастся отдельная таблица офиса со всеми листами. Потом добавьте его название в условие триггера склада в Трекере.' }),
      el('div', { class: 'toolbar', style: 'flex-wrap:wrap' }, nName, nPref, nTr, nBtn), nErr);

    main.replaceChildren(head(seesAll ? 'Все офисы' : 'Доступ к сайту', seesAll ? 'Сводка по офисам и доступ' : 'Кто может заходить на сайт в ваших офисах'),
      ...[summary, access, isAdmin ? officesSec : null].filter(Boolean));
  }

  function summaryOf(sum, switchTo) {
    const num = (v, warn) => el('td', { class: (warn && v ? 'warn-text' : ''), text: v == null ? '—' : String(v) });
    const rows = sum.offices.map(o => el('tr', {},
      el('td', { style: 'min-width:170px' }, el('button', { class: 'link', type: 'button', text: o.name, onclick: () => { switchTo(o.id); location.hash = 'overview'; } }),
        el('div', { class: 'muted small', text: 'заявки ' + o.prefix + '-…' })),
      num(o.new, true), num(o.queue), num(o.work),
      el('td', { text: o.oldestNewDays == null ? '—' : o.oldestNewDays + ' дн.' }),
      num(o.doneMonth), num(o.positions), num(o.inStock), num(o.toBuy, true),
      el('td', { text: o.demand ? o.demand + ' поз. / ' + o.demandQty + ' шт.' : '—' }),
      num(o.issued),
      el('td', { text: (o.people ? o.people + ' чел.' : 'никого') + (o.hasPassword ? ', пароль есть' : ', пароля нет') })));
    const tot = k => sum.offices.reduce((s, o) => s + (Number(o[k]) || 0), 0);
    return el('section', {},
      el('div', { class: 'figures' },
        fig(tot('new'), 'новых заявок'), fig(tot('queue'), 'в очереди'), fig(tot('work'), 'в работе'),
        fig(tot('toBuy'), 'позиций пора докупить'), fig(tot('issued'), 'выдано сотрудникам')),
      el('div', { class: 'table-wrap' }, el('table', {},
        el('thead', {}, el('tr', {}, ...['Офис', 'Новые', 'В очереди', 'В работе', 'Старейшая новая', 'Выдано за 30 дн.',
          'Позиций', 'Штук на складе', 'Докупить', 'Закупить по заявкам', 'Числится у сотрудников', 'Доступ'].map(h => el('th', { text: h })))),
        el('tbody', {}, ...rows))));

  }

  function fig(n, label) {
    return el('div', { class: 'figure' }, el('b', { text: String(n) }), el('span', { text: label }));
  }

  window.TMCAdmin = { render };
})();
