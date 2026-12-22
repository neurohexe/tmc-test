/* Сверка с инвентаризацией: «Выдано» (сотрудники) и «Мебель по местам» (зоны).
   Тип выбирает человек:
   • частичная (по умолчанию) — добавляем новое; если у сотрудника из файла пропала вещь или в зоне из файла
     стало меньше мебели — спрашиваем, куда делось;
   • полная — то же плюс сотрудники и зоны, которых в файле нет совсем: всё, что за ними числилось, — куда делось.
   Вызывается из загрузки (import.js), когда выбрано «Сверка: кто что числит». Сервер — Import.gs (reconcile*). */
(function () {
  const { el, fmtDate } = window.TMC;

  const FATES = [
    { value: 'stock', text: 'Вернули на склад' },
    { value: 'writeoff', text: 'Списали / сняли с учёта' },
    { value: 'desk', text: 'Осталось у стола (свободное место)' },
    { value: 'place', text: 'Перенесли в другое место…' }
  ];
  const FURN_FATES = [
    { value: '', text: '— выберите —' },
    { value: 'stock', text: 'Вернули на склад' },
    { value: 'writeoff', text: 'Списали / сняли с учёта' },
    { value: 'keep', text: 'Стоит на месте — не менять' }
  ];

  function render(box, res, ctx) {
    const { api, toast, done } = ctx;
    const check = () => el('input', { type: 'checkbox', checked: true });
    const placeText = (f, r, d) => [f ? 'этаж ' + f : '', r ? 'каб. ' + r : '', d ? 'стол ' + d : ''].filter(Boolean).join(', ') || '—';
    const zoneText = (f, r) => 'Этаж ' + f + (r ? ' · ' + r : '');
    let mode = 'partial';

    // ---------- Тип инвентаризации ----------
    const radio = (value, title, hint) => {
      const inp = el('input', { type: 'radio', name: 'reconMode', value, checked: value === mode });
      inp.addEventListener('change', () => { if (inp.checked) { mode = value; apply(); } });
      return el('label', { class: 'check', style: 'align-items:flex-start' }, inp,
        el('span', {}, el('b', { text: title }), el('div', { class: 'muted small', text: hint })));
    };
    const modeBox = el('div', { style: 'display:grid;gap:8px;margin:12px 0' },
      radio('partial', 'Частичная инвентаризация',
        'Добавляем новое. Если у сотрудника из файла пропала вещь или в зоне стало меньше мебели — спросим, куда делось. Остальных не трогаем.'),
      radio('full', 'Полная инвентаризация',
        'Пересматриваем всё: сотрудники и зоны, которых нет в файле, тоже попадут в «куда делось».'));

    // ---------- Сводка ----------
    const notes = [];
    notes.push('Файл: ' + res.kind + (res.floors.length ? ', этажи ' + res.floors.join(', ') : '') +
      ', сотрудников в файле: ' + res.people + ' (в системе: ' + (res.sysPeople || 0) + ').');
    notes.push('Совпадает и не меняется: ' + res.same + (res.furnSame ? ' у сотрудников, ' + res.furnSame + ' мест с мебелью' : '') + '.');
    if (res.dupes) notes.push('Повторяющиеся строки в файле: ' + res.dupes + ' — учтены один раз.');
    const warn = [];
    if (res.multiDesk.length) warn.push('За несколькими столами в файле: ' + res.multiDesk.map(m => m.login + ' (' + m.desks.join(', ') + ')').join('; ') + '. Проверьте, не дубль ли это.');
    if (res.unknown.length) warn.push('Нет в каталоге, будут заведены новыми позициями: ' + res.unknown.join(', ') + '.');

    // ---------- Сотрудники: добавить, сменили стол ----------
    const addRows = res.add.map(a => ({ a, c: check() }));
    const addSec = section('Добавить сотрудникам — есть в файле, нет в системе', addRows.length,
      table(['', 'Логин', 'Позиция', 'Где'], addRows.map(x => [x.c, x.a.login, el('b', { text: x.a.item }), placeText(x.a.floor, '', x.a.desk)])));
    const movRows = res.moved.map(m => ({ m, c: check() }));
    const movSec = section('Сменили стол — обновить этаж и стол', movRows.length,
      table(['', 'Логин', 'Позиция', 'Было', 'Стало'], movRows.map(x => [x.c, x.m.login, el('b', { text: x.m.item }),
        placeText(x.m.from.floor, '', x.m.from.desk), placeText(x.m.to.floor, '', x.m.to.desk)])));

    // ---------- Сотрудники: куда делось ----------
    const remRows = res.remove.map(r => {
      const opts = (r.suggest === 'handover' ? [{ value: 'handover', text: 'Передано ' + r.toLogin + ' (сидит за этим столом)' }] : []).concat(FATES);
      const fate = el('select', { style: 'min-width:240px' }, ...opts.map(o => el('option', { value: o.value, text: o.text })));
      fate.value = r.suggest === 'handover' ? 'handover' : 'stock';
      const toFloor = el('input', { type: 'text', placeholder: 'этаж', value: r.floor || '', style: 'width:70px' });
      const toRoom = el('input', { type: 'text', placeholder: 'помещение / зона', style: 'width:170px' });
      const where = el('div', { class: 'hidden', style: 'display:flex;gap:6px;margin-top:6px' }, toFloor, toRoom);
      fate.addEventListener('change', () => where.classList.toggle('hidden', fate.value !== 'place'));
      return { r, c: check(), fate, toFloor, toRoom, cell: el('div', {}, fate, where) };
    });
    const remTable = list => table(['', 'Логин', 'Позиция', 'Числилось', 'Выдано', 'Куда делось'],
      list.map(x => [x.c, x.r.login, el('b', { text: x.r.item }), placeText(x.r.floor, x.r.room, x.r.desk),
        x.r.date ? fmtDate(x.r.date) : '—', x.cell]));
    const lostRows = remRows.filter(x => x.r.inFile), goneRows = remRows.filter(x => !x.r.inFile);
    const lostSec = section('Пропало у сотрудника — в файле он есть, а этой вещи нет', lostRows.length,
      el('div', {}, bulkFor(lostRows, FATES), remTable(lostRows)));
    const goneLogins = new Set(goneRows.map(x => x.r.login));
    const goneSec = section('Сотрудника нет в файле (уволился, переехал?) — куда делось то, что за ним числилось',
      goneRows.length, el('div', {},
        el('p', { class: 'muted small', style: 'margin:0 0 8px', text: 'Сотрудников: ' + goneLogins.size + '. Только для полной инвентаризации.' }),
        bulkFor(goneRows, FATES), remTable(goneRows)));

    // ---------- Мебель по местам ----------
    const fAddRows = (res.furnAdd || []).map(a => ({ a, c: check() }));
    const fAddSec = section('Мебель на местах — добавить (в файле больше, чем в системе)', fAddRows.length,
      table(['', 'Где', 'Позиция', 'Добавить', 'Было в системе'], fAddRows.map(x => [x.c, zoneText(x.a.floor, x.a.room),
        el('b', { text: x.a.item }), String(x.a.qty), String(x.a.had || 0)])));
    const fGoneRows = (res.furnGone || []).map(g => {
      const fate = el('select', { style: 'min-width:220px' }, ...FURN_FATES.map(o => el('option', { value: o.value, text: o.text })));
      return { g, c: check(), fate };
    });
    const fTable = list => table(['', 'Где', 'Позиция', 'Не хватает', 'Было', 'Куда делось'],
      list.map(x => [x.c, zoneText(x.g.floor, x.g.room), el('b', { text: x.g.item }), String(x.g.qty), String(x.g.had), x.fate]));
    const fLost = fGoneRows.filter(x => x.g.inZone), fGone = fGoneRows.filter(x => !x.g.inZone);
    const fLostSec = section('Мебель: в зоне стало меньше — куда делось', fLost.length,
      el('div', {}, bulkFor(fLost, FURN_FATES.slice(1)), fTable(fLost)));
    const fGoneSec = section('Мебель: зоны нет в файле — куда делась мебель', fGone.length,
      el('div', {}, el('p', { class: 'muted small', style: 'margin:0 0 8px', text: 'Только для полной инвентаризации.' }),
        bulkFor(fGone, FURN_FATES.slice(1)), fTable(fGone)));

    // ---------- Запись ----------
    const err = el('p', { class: 'err', role: 'alert' });
    const save = el('button', { class: 'btn', type: 'button', text: 'Записать сверку' });
    const body = el('div');
    const fullWarn = el('div', { class: 'note warn hidden', style: 'margin-top:8px',
      text: 'В файле нет ни одного сотрудника: при полной сверке все, кто числится в «Выдано», попадут в «нет в файле». Если это файл только по мебели — выберите частичную.' });
    const empty = el('div', { class: 'empty', text: 'Всё совпадает — менять нечего.' });

    function apply() {
      const full = mode === 'full';
      const secs = [lostSec, full ? goneSec : null, addSec, movSec, fLostSec, full ? fGoneSec : null, fAddSec].filter(s => s && s.dataset.n !== '0');
      body.replaceChildren(...secs);
      const nothing = !secs.length;
      empty.classList.toggle('hidden', !nothing);
      fullWarn.classList.toggle('hidden', !(full && !res.people && remRows.length));
      save.parentElement && save.parentElement.classList.toggle('hidden', nothing);
    }

    save.addEventListener('click', async () => {
      err.textContent = '';
      const full = mode === 'full';
      const rem = (full ? remRows : lostRows).filter(x => x.c.checked);
      const fg = (full ? fGoneRows : fLost).filter(x => x.c.checked);
      const payload = {
        add: addRows.filter(x => x.c.checked).map(x => x.a),
        moved: movRows.filter(x => x.c.checked).map(x => x.m),
        remove: rem.map(x => Object.assign({}, x.r, { fate: x.fate.value, toFloor: x.toFloor.value.trim(), toRoom: x.toRoom.value.trim() })),
        furnAdd: fAddRows.filter(x => x.c.checked).map(x => x.a),
        furnGone: fg.map(x => Object.assign({}, x.g, { fate: x.fate.value }))
      };
      const badPlace = payload.remove.find(x => x.fate === 'place' && !x.toFloor);
      if (badPlace) { err.textContent = 'Укажите этаж, куда перенесли «' + badPlace.item + '» (' + badPlace.login + ').'; return; }
      const noFate = payload.furnGone.find(x => !x.fate);
      if (noFate) { err.textContent = 'Выберите, куда делась мебель: «' + noFate.item + '» (' + zoneText(noFate.floor, noFate.room) + ').'; return; }
      const n = payload.add.length + payload.moved.length + payload.remove.length + payload.furnAdd.length + payload.furnGone.length;
      if (!n) { err.textContent = 'Ничего не отмечено.'; return; }
      const fStock = payload.furnGone.filter(x => x.fate === 'stock').reduce((s, x) => s + Number(x.qty), 0);
      const fOff = payload.furnGone.filter(x => x.fate === 'writeoff').reduce((s, x) => s + Number(x.qty), 0);
      if (!confirm((full ? 'Полная' : 'Частичная') + ' инвентаризация. Записать:\n' +
        '• сотрудникам добавить ' + payload.add.length + ', сменить стол ' + payload.moved.length + ', снять ' + payload.remove.length + '\n' +
        '• мебели на местах добавить ' + payload.furnAdd.length + ' строк, на склад ' + fStock + ' шт., списать ' + fOff + ' шт.?')) return;
      save.disabled = true; save.textContent = 'Записываю…';
      try {
        const out = await api('reconcileApply', payload);
        toast(out.message);
        box.replaceChildren(el('div', { class: 'note ok', text: out.message }));
        if (done) done(out);
      } catch (e) { err.textContent = e.message; }
      finally { save.disabled = false; save.textContent = 'Записать сверку'; }
    });

    box.replaceChildren(
      el('h2', { style: 'margin-bottom:8px', text: 'Сверка с инвентаризацией' }),
      el('div', { class: 'note' }, ...notes.map(t => el('div', { text: t }))),
      ...warn.map(t => el('div', { class: 'note warn', style: 'margin-top:8px', text: t })),
      modeBox, fullWarn, body, empty,
      el('div', { class: 'toolbar', style: 'margin-top:16px' }, save, err));
    apply();
    box.classList.remove('hidden');
  }

  /** «Для всех отмеченных…» над таблицей. */
  function bulkFor(rows, fates) {
    if (rows.length < 2) return null;
    const bulk = el('select', { 'aria-label': 'Для всех отмеченных', style: 'width:auto;max-width:340px;margin-bottom:8px' },
      el('option', { value: '', text: 'Для всех отмеченных…' }),
      ...fates.filter(f => f.value && f.value !== 'place').map(o => el('option', { value: o.value, text: o.text })));
    bulk.addEventListener('change', () => {
      if (!bulk.value) return;
      rows.forEach(x => { if (x.c.checked) { x.fate.value = bulk.value; x.fate.dispatchEvent(new Event('change')); } });
      bulk.value = '';
    });
    return el('div', {}, bulk);
  }

  function section(title, n, content) {
    const d = el('details', { class: 'day', open: true, style: 'margin-top:16px' },
      el('summary', {}, el('b', { text: title }), el('span', { class: 'muted small', text: String(n) })), content);
    d.dataset.n = String(n);
    return d;
  }

  function table(head, rows) {
    return el('div', { class: 'table-wrap' }, el('table', {},
      el('thead', {}, el('tr', {}, ...head.map(h => el('th', { text: h })))),
      el('tbody', {}, ...rows.map(r => el('tr', {}, ...r.map(c => el('td', {}, typeof c === 'string' ? document.createTextNode(c) : c)))))));
  }

  window.TMCReconcile = { render };
})();
