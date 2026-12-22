/* Учёт ТМЦ — ТЕСТОВЫЙ стенд (личный Google). Все файлы скрипта одним файлом. Собрано 22.12.2026. */

// ===================== Config.gs =====================
/**
 * Учёт ТМЦ офиса — конфигурация.
 * Здесь все названия листов, колонок, статусов и текстов формы.
 * Меняйте тексты здесь, а не в коде остальных файлов.
 */

const SHEETS = {
  OFFICE: 'Офис',
  CATALOG: 'Склад',
  REQUESTS: 'Заявки',
  ISSUED: 'Выдано',
  FURNITURE: 'Мебель по местам',
  SEATS: 'Рабочие места',
  JOURNAL: 'Журнал',
  DASHBOARD: 'Дашборд'
};

const HEADERS = {
  OFFICE: ['Параметр', 'Значение'],
  RESP: ['ФИО', 'Роль', 'Логин', 'Telegram (@username)', 'Telegram chat_id', 'Получает уведомления', 'Статус', 'Отсутствует до'],
  CATALOG: ['ID', 'Позиция', 'Категория', 'Выдаётся сотрудникам', 'Кому выдаётся', 'Мин. остаток',
            'Поступило', 'Выдано', 'Возвращено', 'Списано', 'Установлено в офис',
            'На складе', 'В работе', 'Доступно', 'Статус'],
  REQUESTS: ['№', 'Дата', 'Логин', 'Этаж', 'Кабинет', 'Стол', 'Действие', 'Формат работы', 'Позиции',
             'Причина сдачи', 'Новый формат', 'Проверки', 'Статус', 'Ответственный',
             'Взята в работу', 'Закрыта', 'Причина отклонения', 'Действие ▼', 'TG'],
  ISSUED: ['Логин', 'Этаж', 'Кабинет', 'Стол', 'Формат работы', 'Позиция', 'Дата выдачи', '№ заявки', 'Статус', 'Дата сдачи'],
  FURNITURE: ['Этаж', 'Помещение / зона', 'Позиция', 'Количество', 'Комментарий'],
  // Кто где сидит: номер стола — это место на карте, сотрудник закреплён за ним даже без выданных вещей
  SEATS: ['Этаж', 'Кабинет', 'Стол', 'Сотрудник', 'Обновлено', 'Откуда'],
  JOURNAL: ['Дата', 'Операция', 'ID позиции', 'Позиция', 'Кол-во', 'Откуда', 'Куда',
            'Логин', 'Этаж', 'Стол', '№ заявки', 'Кто провёл', 'Комментарий']
};

/**
 * Таблицы, которые живут не на своём листе, а внутри другого.
 * «Ответственные» — на листе «Офис» под параметрами: строка-заголовок с этим title,
 * под ней шапка таблицы, ниже — данные.
 */
const TABLE_AT = { RESP: { sheet: 'OFFICE', title: 'Ответственные' } };
const LEGACY_RESP_SHEET = 'Ответственные'; // старый отдельный лист — только для переноса

/** Параметры листа «Офис» и значения по умолчанию. */
const OFFICE_FIELDS = [
  ['Название офиса', ''],
  ['Адрес', ''],
  ['Количество этажей', 1],
  ['Категории', 'Мебель, Аксессуары для рабочего места, Растения, Техника'],
  ['Куда слать уведомления', 'Общий чат'],
  ['chat_id общего чата', ''],
  ['Ссылка на профиль (шаблон)', 'https://staff.yandex-team.ru/{login}'],
  ['URL веб-приложения', ''],
  ['ID формы', ''],
  ['Ссылка на форму', '']
];

/** Категории хранятся строкой в «Офис», отдельного листа нет. */
const CATEGORIES_SETTING = 'Категории';
const LEGACY_CATEGORIES_SHEET = 'Категории'; // старый лист — только для переноса

/** Сезонные позиции: категория доступна в форме только в эти даты (ММ-ДД, включительно). */
const SEASON = { category: 'Растения', from: '03-01', to: '10-31' };

/**
 * Кварталы сбора заявок: в 1 и 3 квартале заявки на выдачу только встают в очередь,
 * выдача — со следующего квартала (с апреля / с октября). Во 2 и 4 — выдаём сразу при наличии.
 */
const QUEUE_QUARTERS = [1, 3];
const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
                    'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

const NOTIFY_MODES = ['Общий чат', 'Лично ответственным'];

/** Роли и статусы ответственных. Пока все основные отсутствуют — уведомления получают заместители. */
const RESP_ROLES = ['Ответственный', 'Заместитель'];
const RESP_STATUS = ['На месте', 'В отпуске', 'На больничном'];

const STATUS = {
  NEW: 'Новая',
  QUEUE: 'В очереди',      // 1 и 3 квартал: принята, ждёт квартала выдачи (остаток не резервируется)
  WORK: 'В работе',
  REJECTED: 'Отклонена',
  ISSUED: 'Выдана',
  RETURNED: 'Принята на склад'
};

/** Открытые заявки: ещё не выданы, не приняты и не отклонены. */
const OPEN_STATUSES = [STATUS.NEW, STATUS.QUEUE, STATUS.WORK];

const ACTION = { ORDER: 'Заказать', RETURN: 'Сдать' };

const FORMAT = { OFFICE: 'Офисный', HYBRID: 'Гибридный', REMOTE: 'Удалённый' };

/** Кому выдаётся позиция (колонка «Кому выдаётся» на складе). */
const AUDIENCE = { OFFICE: 'Офисный', BOTH: 'Офисный + гибридный' };

const EMP_CATEGORY = { STAFF: 'Штат', CONSULTANT: 'Консультант', KPB: 'КПБ' };

const RETURN_REASONS = ['Увольнение', 'Смена формата работы', 'Больше не нужно'];

const REJECT_REASONS = ['Нет в наличии', 'Уже выдано ранее', 'Не положено по формату работы', 'Другое'];

/** Действия в колонке «Действие ▼» листа «Заявки». */
const SHEET_ACTIONS = {
  'В очередь': 'queue',
  'Взять в работу': 'take',
  'Отклонить': 'reject',
  'Выдано': 'issue',
  'Принято на склад': 'accept'
};

const OPS = {
  IN: 'Поступление',
  INIT: 'Начальный остаток',
  ISSUE: 'Выдача',
  RETURN: 'Возврат',
  WRITEOFF: 'Списание',
  ADJ: 'Корректировка',
  INSTALL: 'Установка в офис',
  PLACED: 'Учёт мебели на месте',   // уже стояла в офисе — склад не меняется
  MOVE: 'Перемещение',              // между местами офиса или от сотрудника на место — склад не меняется
  INIT_ISSUED: 'Выдано ранее (импорт)'
};

const PLACE = {
  STOCK: 'Склад',
  EMPLOYEE: 'Сотрудник',
  SUPPLIER: 'Поставщик',
  WRITEOFF: 'Списано',
  INVENTORY: 'Инвентаризация',
  OFFICE: 'Офис',
  IMPORT: 'Импорт'
};

const ISSUED_STATUS = { ACTIVE: 'Числится', RETURNED: 'Сдано' };

const FORM_TITLES = {
  LOGIN: 'Ваш логин',
  CATEGORY: 'Вы',
  FLOOR: 'Этаж',
  DESK: 'Номер рабочего стола',
  ACTION: 'Что хотите сделать',
  FORMAT: 'Формат работы',
  ITEMS_OFFICE: 'Что заказать (офисный формат, по 1 шт.)',
  ITEMS_HYBRID: 'Что заказать (гибридный формат, по 1 шт.)',
  ITEMS_RETURN: 'Что сдаёте',
  REASON: 'Причина сдачи',
  NEW_FORMAT: 'Новый формат работы (если меняется)'
};

/** Постоянное название формы (к нему добавляется название офиса). */
const FORM_TITLE = 'Заявка на выдачу / сдачу ТМЦ';

/** Разделитель между названием позиции и наличием в списке формы. */
const AVAIL_SEP = ' — ';
const EMPTY_CHOICE = 'Пока нет доступных позиций';
const REQ_PREFIX = 'ТМЦ-';


// ===================== Data.gs =====================
/**
 * Слой данных. Все чтения и записи таблицы — только через эти функции.
 * При переезде на сайт с базой данных заменяется именно этот файл.
 */

// ---------- Базовые помощники ----------

function ss_() {
  const id = officeSsId_() || PropertiesService.getScriptProperties().getProperty('SS_ID');   // офис — Offices.gs
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}

function getOrCreateSheet_(name) {
  const ss = ss_();
  return ss.getSheetByName(name) || ss.insertSheet(name);
}

function sheet_(key) {
  if (TABLE_AT[key]) key = TABLE_AT[key].sheet;
  const name = SHEETS[key];
  let sh = ss_().getSheetByName(name);
  if (!sh && key === 'SEATS') {                    // лист появился позже — в старых таблицах создаём сами
    sh = ss_().insertSheet(name);
    sh.getRange(1, 1, 1, HEADERS.SEATS.length).setValues([HEADERS.SEATS]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  if (!sh) throw new Error('Нет листа «' + name + '». Запустите «Первичная настройка».');
  if (key === 'REQUESTS' || key === 'ISSUED') ensureRoomColumn_();
  return sh;
}

/** Сдвиг таблицы по колонкам на её листе (0 — с колонки A). */
function colOffset_(key) {
  return TABLE_AT[key] && TABLE_AT[key].col ? TABLE_AT[key].col - 1 : 0;
}

/** Строка заголовка вложенной таблицы (например, «Ответственные» на «Офисе»); 0 — нет. */
function sectionRow_(key) {
  const t = TABLE_AT[key];
  if (!t || !t.title) return 0;
  const sh = sheet_(key);
  const last = sh.getLastRow();
  if (!last) return 0;
  const i = sh.getRange(1, 1, last, 1).getValues().findIndex(r => r[0] === t.title);
  return i < 0 ? 0 : i + 1;
}

/** Первая строка данных таблицы: 2 для обычных листов, под шапкой — для вложенных. 0 — таблицы нет. */
function tableStartRow_(key) {
  if (!TABLE_AT[key] || !TABLE_AT[key].title) return 2;
  const s = sectionRow_(key);
  return s ? s + 2 : 0;
}

/** Индекс колонки (с нуля) по названию. */
function ci_(key, name) {
  const i = HEADERS[key].indexOf(name);
  if (i < 0) throw new Error('Нет колонки «' + name + '» в ' + key);
  return i;
}

function colLetter_(key, name) {
  return columnToLetter_(ci_(key, name) + 1);
}

function columnToLetter_(n) {
  let s = '';
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/**
 * Колонка «Кабинет» (между «Этаж» и «Стол») на листах «Заявки» и «Выдано».
 * В старых таблицах её нет — вставляем один раз, «каб. 3.36» из «Стол» переносим в «Кабинет».
 */
let roomColumnChecked_ = false;
function ensureRoomColumn_() {
  if (roomColumnChecked_) return;
  roomColumnChecked_ = true;
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty(officeProp_('ROOM_COLUMN')) === '1') return;
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    if (props.getProperty(officeProp_('ROOM_COLUMN')) === '1') return;
    let changed = false;
    ['REQUESTS', 'ISSUED'].forEach(key => {
      const sh = ss_().getSheetByName(SHEETS[key]);
      if (!sh || !sh.getLastColumn()) return;
      const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(h => String(h).trim());
      const iF = head.indexOf('Этаж');
      if (iF < 0 || head.indexOf('Кабинет') >= 0) return;
      sh.insertColumnAfter(iF + 1);
      const cR = iF + 2, cD = iF + 3, n = Math.max(sh.getMaxRows() - 1, 1);
      sh.getRange(1, cR).setValue('Кабинет');
      sh.getRange(2, cR, n, 1).setNumberFormat('@');
      const last = sh.getLastRow();
      if (last >= 2) {
        const desks = sh.getRange(2, cD, last - 1, 1).getValues();
        const rooms = desks.map(r => { const m = String(r[0]).match(/^каб\.\s*(.+)$/i); return [m ? m[1] : '']; });
        if (rooms.some(r => r[0])) {
          sh.getRange(2, cR, rooms.length, 1).setValues(rooms);
          sh.getRange(2, cD, desks.length, 1).setValues(desks.map((r, k) => [rooms[k][0] ? '' : r[0]]));
        }
      }
      changed = true;
    });
    props.setProperty(officeProp_('ROOM_COLUMN'), '1');
    if (changed) { try { buildDashboard_(); } catch (e) { console.warn(e); } }
  } finally {
    lock.releaseLock();
  }
}

function readRows_(key) {
  const sh = sheet_(key);
  const start = tableStartRow_(key);
  const last = sh.getLastRow();
  if (!start || last < start) return { sh, rows: [], start };
  return { sh, start, rows: sh.getRange(start, 1 + colOffset_(key), last - start + 1, HEADERS[key].length).getValues() };
}

function normalize_(s) {
  return String(s == null ? '' : s).trim().toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ');
}

function isOpenStatus_(s) {
  return OPEN_STATUSES.indexOf(String(s || '').trim()) >= 0;
}

function isYes_(v) {
  return /^(да|yes|true|1|\+|выда)/i.test(String(v || '').trim());
}

function isNo_(v) {
  return /^(нет|no|false|0|-)/i.test(String(v || '').trim());
}

function parseDate_(v) {
  if (v instanceof Date) return v;
  const s = String(v || '').trim();
  if (!s) return new Date();
  const m = s.match(/^(\d{1,2})[.\/](\d{1,2})[.\/](\d{2,4})/);
  if (m) {
    const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    return new Date(y, Number(m[2]) - 1, Number(m[1]));
  }
  const d = new Date(s);
  return isNaN(d.getTime()) ? new Date() : d;
}

// ---------- Настройки офиса ----------

/** Параметры офиса — строки выше блока «Ответственные». */
function findOfficeRow_(name) {
  const sh = sheet_('OFFICE');
  const end = sectionRow_('RESP');
  const vals = sh.getRange(1, 1, Math.max((end ? end - 1 : sh.getLastRow()), 1), 1).getValues();
  const i = vals.findIndex(r => r[0] === name);
  return i < 0 ? 0 : i + 1;
}

function getSetting_(name) {
  const row = findOfficeRow_(name);
  return row ? sheet_('OFFICE').getRange(row, 2).getValue() : '';
}

function setSetting_(name, value) {
  const row = findOfficeRow_(name);
  if (row) sheet_('OFFICE').getRange(row, 2).setValue(value);
  else addOfficeSetting_(name, value);
}

/** Новый параметр — в конец блока параметров (над пустой строкой и блоком «Ответственные»). */
function addOfficeSetting_(name, value) {
  const sh = sheet_('OFFICE');
  const sec = sectionRow_('RESP');
  if (!sec) { sh.appendRow([name, value]); return; }
  const blank = sec > 2 && !String(sh.getRange(sec - 1, 1).getValue()).trim();
  const at = blank ? sec - 1 : sec;
  sh.insertRowBefore(at);
  sh.getRange(at, 1, 1, 2).setValues([[name, value]]);
}

function getFloorsCount_() {
  return Math.max(1, Math.min(200, parseInt(getSetting_('Количество этажей'), 10) || 1));
}

// ---------- Категории ----------
// Отдельного листа нет: список — в «Офис» → «Категории» (через запятую)
// плюс всё, что уже стоит в колонке «Категория» на «Складе».

function splitCategories_(s) {
  return String(s || '').split(/[,;\n]/).map(x => x.trim()).filter(String);
}

/** Только то, что записано в «Офис» → «Категории». */
function getSavedCategories_() {
  return splitCategories_(getSetting_(CATEGORIES_SETTING));
}

/** Полный список: сохранённые + уже проставленные на «Складе». */
function getCategories_() {
  const list = getSavedCategories_();
  const has = new Set(list.map(normalize_));
  const iCat = ci_('CATALOG', 'Категория');
  readRows_('CATALOG').rows.forEach(r => {
    const c = String(r[iCat] || '').trim();
    if (c && !has.has(normalize_(c))) { has.add(normalize_(c)); list.push(c); }
  });
  return list;
}

function saveCategories_(list) {
  setSetting_(CATEGORIES_SETTING, list.join(', '));
  try { applyCategoryValidation_(); } catch (e) { console.warn(e); }
}

function ensureCategory_(name, cache) {
  // запятая — разделитель списка, поэтому в названии её не держим
  const n = String(name || '').replace(/[,;]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!n) return '';
  const list = cache || getCategories_();
  const found = list.find(c => normalize_(c) === normalize_(n));
  if (found) return found;
  list.push(n);
  saveCategories_(getSavedCategories_().concat(n));
  return n;
}

// ---------- Каталог (склад) ----------

function getCatalog_() {
  const { rows } = readRows_('CATALOG');
  const g = (r, n) => r[ci_('CATALOG', n)];
  return rows.map((r, i) => ({
    row: i + 2,
    id: String(g(r, 'ID')),
    name: String(g(r, 'Позиция')).trim(),
    category: g(r, 'Категория'),
    forEmployees: isYes_(g(r, 'Выдаётся сотрудникам')),
    audience: g(r, 'Кому выдаётся'),
    min: Number(g(r, 'Мин. остаток')) || 0,
    inStock: Number(g(r, 'На складе')) || 0,
    reserved: Number(g(r, 'В работе')) || 0,
    available: Number(g(r, 'Доступно')) || 0,
    status: g(r, 'Статус')
  })).filter(x => x.id && x.name);
}

function findItemByName_(catalog, name) {
  const n = normalize_(name);
  return catalog.find(i => normalize_(i.name) === n) || null;
}

/**
 * Пакетное добавление позиций в каталог.
 * const w = catalogWriter_(); w.ensure({name, ...}); ... w.flush();
 */
function catalogWriter_() {
  const catalog = getCatalog_();
  let max = 0;
  catalog.forEach(i => { const m = i.id.match(/^P(\d+)$/); if (m) max = Math.max(max, Number(m[1])); });
  const pending = [];
  const width = HEADERS.CATALOG.length;
  return {
    catalog,
    ensure(d) {
      const found = findItemByName_(catalog, d.name);
      if (found) return found;
      max += 1;
      const id = 'P' + String(max).padStart(4, '0');
      const row = new Array(width).fill('');
      row[ci_('CATALOG', 'ID')] = id;
      row[ci_('CATALOG', 'Позиция')] = String(d.name).trim();
      row[ci_('CATALOG', 'Категория')] = d.category || '';
      row[ci_('CATALOG', 'Выдаётся сотрудникам')] = d.forEmployees ? 'да' : 'нет';
      row[ci_('CATALOG', 'Кому выдаётся')] = d.forEmployees ? (d.audience || AUDIENCE.OFFICE) : '';
      row[ci_('CATALOG', 'Мин. остаток')] = Number(d.min) || 0;
      pending.push(row);
      const item = { row: 0, id, name: String(d.name).trim(), category: d.category || '', forEmployees: !!d.forEmployees,
                     audience: row[ci_('CATALOG', 'Кому выдаётся')], min: Number(d.min) || 0,
                     inStock: 0, reserved: 0, available: 0, isNew: true };
      catalog.push(item);
      return item;
    },
    flush() {
      if (!pending.length) return;
      const sh = sheet_('CATALOG');
      sh.getRange(sh.getLastRow() + 1, 1, pending.length, width).setValues(pending);
      pending.length = 0;
    }
  };
}

function updateCatalogField_(item, field, value) {
  if (!item.row) return;
  sheet_('CATALOG').getRange(item.row, ci_('CATALOG', field) + 1).setValue(value);
}

// ---------- Журнал ----------

/** entries: [{op, id, name, qty, from, to, login, floor, desk, req, by, comment, date}] */
function appendJournal_(entries) {
  if (!entries.length) return;
  const sh = sheet_('JOURNAL');
  const rows = entries.map(e => [
    e.date || new Date(), e.op, e.id, e.name, e.qty, e.from, e.to,
    e.login || '', e.floor || '', e.desk || (e.room ? 'каб. ' + e.room : ''), e.req || '', e.by || '', e.comment || ''
  ]);
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
}

// ---------- Пересчёт остатков ----------

/** Сколько единиц каждой позиции взято в работу по заявкам на выдачу. */
function reservedByName_() {
  const res = {};
  const iSt = ci_('REQUESTS', 'Статус'), iAct = ci_('REQUESTS', 'Действие'), iIt = ci_('REQUESTS', 'Позиции');
  readRows_('REQUESTS').rows.forEach(r => {
    if (r[iSt] !== STATUS.WORK || r[iAct] !== ACTION.ORDER) return;
    String(r[iIt] || '').split('\n').filter(String).forEach(n => {
      const k = normalize_(n);
      res[k] = (res[k] || 0) + 1;
    });
  });
  return res;
}

/** Все остатки считаются из журнала. Ручной ввод в расчётные колонки не нужен. */
function recalcStock_() {
  const { sh, rows } = readRows_('CATALOG');
  if (!rows.length) return;
  const J = readRows_('JOURNAL').rows;
  const iId = ci_('JOURNAL', 'ID позиции'), iOp = ci_('JOURNAL', 'Операция'), iQ = ci_('JOURNAL', 'Кол-во');
  const iFrom = ci_('JOURNAL', 'Откуда'), iTo = ci_('JOURNAL', 'Куда');
  const agg = {};
  J.forEach(r => {
    const id = String(r[iId] || '');
    if (!id) return;
    const q = Number(r[iQ]) || 0;
    const a = agg[id] || (agg[id] = { in: 0, issued: 0, ret: 0, off: 0, inst: 0, stock: 0 });
    const op = r[iOp];
    if (op === OPS.IN || op === OPS.INIT) a.in += q;
    if (op === OPS.ISSUE || op === OPS.INIT_ISSUED) a.issued += q; // выдано по заявкам + выданное ранее из импорта
    if (op === OPS.RETURN) a.ret += q;
    if (op === OPS.WRITEOFF) a.off += q;
    if (op === OPS.INSTALL) a.inst += q;
    if (r[iTo] === PLACE.STOCK) a.stock += q;
    if (r[iFrom] === PLACE.STOCK) a.stock -= q;
  });
  const reserved = reservedByName_();
  const iCatId = ci_('CATALOG', 'ID'), iName = ci_('CATALOG', 'Позиция'), iMin = ci_('CATALOG', 'Мин. остаток');
  const out = rows.map(r => {
    const a = agg[String(r[iCatId])] || { in: 0, issued: 0, ret: 0, off: 0, inst: 0, stock: 0 };
    if (!r[iName]) return ['', '', '', '', '', '', '', '', ''];
    const res = reserved[normalize_(r[iName])] || 0;
    const avail = a.stock - res;
    const min = Number(r[iMin]) || 0;
    const status = (min > 0 && avail < min) ? 'Докупить' : (avail <= 0 ? 'Нет в наличии' : 'ОК');
    return [a.in, a.issued, a.ret, a.off, a.inst, a.stock, res, avail, status];
  });
  sh.getRange(2, ci_('CATALOG', 'Поступило') + 1, out.length, out[0].length).setValues(out);
  SpreadsheetApp.flush();
}

// ---------- Выдано сотрудникам ----------

function getIssuedForLogin_(login) {
  const L = normalize_(login);
  return readRows_('ISSUED').rows.map((r, i) => ({
    row: i + 2,
    login: r[ci_('ISSUED', 'Логин')],
    format: r[ci_('ISSUED', 'Формат работы')],
    item: r[ci_('ISSUED', 'Позиция')],
    status: r[ci_('ISSUED', 'Статус')]
  })).filter(x => normalize_(x.login) === L && x.status === ISSUED_STATUS.ACTIVE);
}

/** list: [{login, floor, desk, format, item, date, req}] */
function addIssued_(list) {
  if (!list.length) return;
  const sh = sheet_('ISSUED');
  list.forEach(x => { try { normalizePlace_(x); } catch (e) {} });
  const rows = list.map(x => [x.login, x.floor || '', x.room || '', x.desk || '', x.format || '', x.item,
                              x.date || new Date(), x.req || '', ISSUED_STATUS.ACTIVE, '']);
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
  // у кого ещё нет рабочего места — закрепляем по месту из выдачи
  try {
    const have = {}, busy = {};
    readSeats_().forEach(s => { if (s.login) { have[normalize_(s.login)] = true; busy[seatKey_(s)] = true; } });
    const add = [];
    list.forEach(x => {
      const L = normalize_(x.login);
      if (!L || L === '-' || have[L] || !(String(x.desk || '').trim() || String(x.room || '').trim())) return;
      if (String(x.desk || '').trim() && busy[seatKey_(x)]) return;   // стол уже за другим — не вытесняем
      have[L] = true; add.push({ login: x.login, floor: x.floor, room: x.room, desk: x.desk });
    });
    if (add.length) setSeatsMany_(add, x0src_(list));
  } catch (e) { console.warn('Рабочие места: ' + e.message); }
}

function markReturned_(login, items, date) {
  const issued = getIssuedForLogin_(login);
  const sh = sheet_('ISSUED');
  const col = ci_('ISSUED', 'Статус') + 1;
  items.forEach(n => {
    const x = issued.find(i => !i.done && normalize_(i.item) === normalize_(n));
    if (!x) return;
    x.done = true;
    sh.getRange(x.row, col, 1, 2).setValues([[ISSUED_STATUS.RETURNED, date || new Date()]]);
  });
}

// ---------- Мебель по местам ----------

/**
 * То же для многих строк сразу: одно чтение листа и одна запись.
 * list: [{floor, room, item, qty, mode: 'add'|'set', comment}]. Сотни строк из файла пишутся за секунды.
 */
function upsertFurnitureMany_(list) {
  if (!list || !list.length) return;
  const { sh, rows, start } = readRows_('FURNITURE');
  const s0 = start || 2;
  const iF = ci_('FURNITURE', 'Этаж'), iR = ci_('FURNITURE', 'Помещение / зона');
  const iI = ci_('FURNITURE', 'Позиция'), iQ = ci_('FURNITURE', 'Количество');
  const key = (f, r, i) => String(f) + '|' + normalize_(r) + '|' + normalize_(i);
  const index = {};
  rows.forEach((r, k) => { if (String(r[iI]).trim()) index[key(r[iF], r[iR], r[iI])] = k; });
  const qtys = rows.map(r => [r[iQ]]);
  let changed = false;
  const added = [];
  list.forEach(x => {
    const k = key(x.floor, x.room, x.item);
    const qty = Number(x.qty) || 0;
    if (index[k] !== undefined) {
      const at = index[k];
      if (at >= 0) { qtys[at][0] = x.mode === 'set' ? qty : (Number(qtys[at][0]) || 0) + qty; changed = true; }
      else { const a = added[-at - 1]; a[3] = x.mode === 'set' ? qty : (Number(a[3]) || 0) + qty; }
    } else {
      added.push([x.floor, x.room || '', x.item, qty, x.comment || '']);
      index[k] = -added.length;
    }
  });
  if (changed) sh.getRange(s0, iQ + 1, qtys.length, 1).setValues(qtys);
  if (added.length) sh.getRange(Math.max(sh.getLastRow() + 1, s0), 1, added.length, added[0].length).setValues(added);
}

/** Добавить количество (mode='add') или задать его (mode='set') для этаж+помещение+позиция. */
function upsertFurniture_(floor, room, item, qty, mode, comment) {
  const { sh, rows } = readRows_('FURNITURE');
  const iF = ci_('FURNITURE', 'Этаж'), iR = ci_('FURNITURE', 'Помещение / зона');
  const iI = ci_('FURNITURE', 'Позиция'), iQ = ci_('FURNITURE', 'Количество');
  const idx = rows.findIndex(r => String(r[iF]) === String(floor) &&
    normalize_(r[iR]) === normalize_(room) && normalize_(r[iI]) === normalize_(item));
  if (idx >= 0) {
    const cur = Number(rows[idx][iQ]) || 0;
    sh.getRange(idx + 2, iQ + 1).setValue(mode === 'set' ? qty : cur + qty);
  } else {
    sh.appendRow([floor, room || '', item, qty, comment || '']);
  }
}

function x0src_(list) { const r = String((list[0] || {}).req || ''); return r && r !== 'импорт' ? 'заявка ' + r : 'выдача'; }


// ===================== Setup.gs =====================
/**
 * Меню, первичная настройка, дашборд, триггеры, секреты (токены).
 */

function onOpen() {
  const ui = SpreadsheetApp.getUi();
  ui.createMenu('📦 Учёт ТМЦ')
    .addItem('1. Первичная настройка', 'setupSystem')
    .addItem('2. Создать / пересоздать форму заявок', 'buildForm')
    .addSeparator()
    .addItem('Операция со складом…', 'showOperationDialog')
    .addItem('Добавить категорию…', 'promptAddCategory')
    .addItem('Загрузить данные из файла…', 'showImportDialog')
    .addItem('Журнал: поиск', 'openJournalPage')
    .addItem('Пересчитать остатки и обновить форму', 'refreshAll')
    .addItem('Отправить открытые заявки в Telegram', 'resendOpenRequests')
    .addItem('Оформить листы заново', 'restyleSheets')
    .addSeparator()
    .addSubMenu(ui.createMenu('Настройки')
      .addItem('Токен Telegram-бота', 'promptTelegramToken')
      .addItem('Подключить бота (без веб-приложения)', 'connectTelegramPolling')
      .addItem('Подключить бота (через веб-приложение)', 'connectTelegram')
      .addItem('Проверить бота', 'checkTelegram')
      .addItem('Пароль сайта ТМЦ', 'promptSitePassword')
      .addItem('Код входа на сайт для меня', 'issueOwnerCode')
      .addItem('Связка с Трекером: адрес и ключ', 'trackerSetup')
      .addItem('Мост: почтовый ящик (личный скрипт)', 'bridgeSetupInbox')
      .addItem('Мост: приёмник (корпоративный скрипт)', 'bridgeSetupReceiver')
      .addItem('Мост: остановить приёмник', 'bridgeStopReceiver')
      .addItem('Мост: выключить почтовый ящик', 'bridgeDisableInbox')
      .addItem('Журнал: сменить ссылку', 'resetJournalKey')
      .addItem('Очередь: начать выдачу сейчас', 'releaseQueueNow')
      .addItem('Настройки ИИ', 'promptAiSettings')
      .addItem('Сбросить запомненные сопоставления', 'resetItemAliases'))
    .addSubMenu(ui.createMenu('Офисы')
      .addItem('Список офисов', 'showOffices')
      .addItem('Добавить офис…', 'addOfficePrompt'))
    .addToUi();
}

function setupSystem() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  PropertiesService.getScriptProperties().setProperty('SS_ID', ss.getId());
  const info = setupSheets_(ss);
  installEditTrigger_();
  try { officesSheet_(); } catch (e) { console.warn(e); }   // лист «Офисы» (Offices.gs)
  setupSystemFinish_(ss, info);
}

/** Все листы, параметры, оформление и сводка в таблице ss (главной или офиса — см. Offices.gs). */
function setupSheets_(ss) {
  ensureRoomColumn_();   // старые «Заявки»/«Выдано» — сначала вставить «Кабинет», потом писать шапки

  Object.keys(SHEETS).forEach(key => {
    if (key === 'DASHBOARD') return;
    const sh = getOrCreateSheet_(SHEETS[key]);
    const h = HEADERS[key];
    sh.getRange(1, 1, 1, h.length).setValues([h]);
  });
  // «Ответственные» — блок под параметрами на «Офисе» (с переносом из старых мест)
  const respMoved = ensureRespSection_();

  // Параметры офиса (категории со старого листа — в строку «Категории»)
  const legacy = readLegacyCategories_();
  OFFICE_FIELDS.forEach(([k, v]) => {
    if (findOfficeRow_(k)) return;
    if (k === CATEGORIES_SETTING && legacy && legacy.names.length) v = legacy.names.join(', ');
    addOfficeSetting_(k, v);
  });
  if (legacy && !legacy.kept) ss.deleteSheet(legacy.sheet);

  applyValidations_();
  applyFormatting_();
  buildDashboard_();

  const def = ss.getSheetByName('Лист1') || ss.getSheetByName('Sheet1');
  if (def && def.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(def);
  return { legacy, respMoved };
}

function setupSystemFinish_(ss, info) {
  const legacy = info.legacy, respMoved = info.respMoved;
  ss.setActiveSheet(sheet_('OFFICE'));
  SpreadsheetApp.getUi().alert(
    'Готово',
    'Листы созданы. Дальше:\n' +
    '1) заполните «Офис»: параметры сверху (особенно этажи и категории), ответственные — в блоке ниже;\n' +
    '2) заведите позиции: вручную на листе «Склад» или через «Загрузить данные из файла»;\n' +
    '3) создайте форму: меню → «2. Создать форму заявок»;\n' +
    '4) подключите Telegram: меню → Настройки.' +
    (legacy && legacy.kept
      ? '\n\nЛист «Категории» оставлен: в нём есть комментарии. Категории уже перенесены в «Офис», лист можно удалить.'
      : '') +
    (respMoved === 'kept'
      ? '\n\nЛист «Ответственные» оставлен: таблица на «Офисе» уже заполнена. Сверьте и удалите лист вручную.'
      : ''),
    SpreadsheetApp.getUi().ButtonSet.OK);
}

/**
 * Блок «Ответственные» под параметрами на листе «Офис».
 * Собирает ответственных из прежних мест: отдельного листа «Ответственные»
 * и таблицы справа на «Офисе» (колонки D–I, прошлая версия), затем убирает их.
 * Возвращает 'kept', если старый лист пришлось оставить.
 */
function ensureRespSection_() {
  const ss = ss_();
  const office = sheet_('OFFICE');
  const w = HEADERS.RESP.length;
  const meaningful = r => [0, 2, 3].some(i => String(r[i] || '').trim()); // ФИО, логин или Telegram
  let found = [];
  let result = '';

  // 1) Прошлая версия: таблица справа (шапка «ФИО» в D1)
  if (office.getMaxColumns() >= 4 && office.getRange(1, 4).getValue() === HEADERS.RESP[0]) {
    const last = office.getLastRow();
    const cols = Math.min(w, office.getMaxColumns() - 3);
    if (last > 1) found = office.getRange(2, 4, last - 1, cols).getValues().filter(meaningful);
    // чистим всё правее колонки B: значения, выпадающие списки, оформление
    const side = office.getRange(1, 3, office.getMaxRows(), office.getMaxColumns() - 2);
    side.clearContent(); side.clearDataValidations(); side.clearFormat();
  }

  // 2) Блок под параметрами
  let sec = sectionRow_('RESP');
  if (!sec) {
    let lastParam = 1;
    const colA = office.getRange(1, 1, Math.max(office.getLastRow(), 1), 2).getValues();
    colA.forEach((r, i) => { if (String(r[0]).trim() || String(r[1]).trim()) lastParam = i + 1; });
    sec = lastParam + 2;                                   // одна пустая строка-отступ
    const need = w;
    if (office.getMaxColumns() < need) office.insertColumnsAfter(office.getMaxColumns(), need - office.getMaxColumns());
    office.getRange(sec, 1).setValue(TABLE_AT.RESP.title);
  }
  office.getRange(sec + 1, 1, 1, w).setValues([HEADERS.RESP]);

  // 3) Старый отдельный лист
  const old = ss.getSheetByName(LEGACY_RESP_SHEET);
  if (old) {
    const last = old.getLastRow();
    const rows = last > 1 ? old.getRange(2, 1, last - 1, w).getValues().filter(meaningful) : [];
    found = found.concat(rows);
  }

  // 4) Записываем, только если блок пустой
  const hasData = readRows_('RESP').rows.some(meaningful);
  if (found.length && hasData) result = 'kept';
  else if (found.length) {
    office.getRange(sec + 2, 1, found.length, w).setNumberFormat('@').setValues(
      found.map(r => Array.from({ length: w }, (_, i) => r[i] == null ? '' : r[i])));
  }
  if (old && result !== 'kept') ss.deleteSheet(old);
  return result;
}

/** Старый лист «Категории»: читаем названия; удаляем лист, только если в нём нет комментариев. */
function readLegacyCategories_() {
  const sh = ss_().getSheetByName(LEGACY_CATEGORIES_SHEET);
  if (!sh) return null;
  const last = sh.getLastRow();
  const rows = last > 1 ? sh.getRange(2, 1, last - 1, Math.min(2, sh.getMaxColumns())).getValues() : [];
  return {
    sheet: sh,
    names: rows.map(r => String(r[0]).trim()).filter(String),
    kept: rows.some(r => String(r[1] || '').trim())
  };
}

/** Выпадающий список на «Складе». Вписать новое значение можно — оно попадёт в список (onCatalogEdit_). */
function applyCategoryValidation_() {
  const range = sheet_('CATALOG').getRange(2, ci_('CATALOG', 'Категория') + 1, 999, 1);
  const list = getCategories_().slice(0, 500);
  if (!list.length) { range.clearDataValidations(); return; }
  range.setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(list, true).setAllowInvalid(true).build());
}

function applyValidations_() {
  const yesNo = SpreadsheetApp.newDataValidation().requireValueInList(['да', 'нет'], true).build();
  const N = 999;

  const cat = sheet_('CATALOG');
  applyCategoryValidation_();
  cat.getRange(2, ci_('CATALOG', 'Выдаётся сотрудникам') + 1, N, 1).setDataValidation(yesNo);
  cat.getRange(2, ci_('CATALOG', 'Кому выдаётся') + 1, N, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList([AUDIENCE.OFFICE, AUDIENCE.BOTH], true).build());

  const respStart = tableStartRow_('RESP');
  if (respStart) sheet_('RESP').getRange(respStart, ci_('RESP', 'Получает уведомления') + 1 + colOffset_('RESP'), 200, 1)
    .setDataValidation(yesNo);

  const req = sheet_('REQUESTS');
  req.getRange(2, ci_('REQUESTS', 'Действие ▼') + 1, N, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(Object.keys(SHEET_ACTIONS), true).build());
  req.getRange(2, ci_('REQUESTS', '№') + 1, N, 1).setNumberFormat('@');
  req.getRange(2, ci_('REQUESTS', 'Стол') + 1, N, 1).setNumberFormat('@');
  sheet_('ISSUED').getRange(2, ci_('ISSUED', 'Стол') + 1, N, 1).setNumberFormat('@');
  req.getRange(2, ci_('REQUESTS', 'Кабинет') + 1, N, 1).setNumberFormat('@');
  sheet_('ISSUED').getRange(2, ci_('ISSUED', 'Кабинет') + 1, N, 1).setNumberFormat('@');

  const office = sheet_('OFFICE');
  const row = findOfficeRow_('Куда слать уведомления');
  if (row) office.getRange(row, 2).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(NOTIFY_MODES, true).build());
}

// ---------- Оформление ----------

const STYLE = {
  font: 'Roboto',
  head: '#2f4858',      // шапка листа
  headCalc: '#5f7a8a',  // шапка расчётных колонок
  headText: '#ffffff',
  band1: '#ffffff',
  band2: '#f4f7f9',
  muted: '#6b7a87',
  tile: '#eef3f6',
  tabs: { OFFICE: '#8d99a6', CATALOG: '#2f6f8f',
          REQUESTS: '#c27c0e', ISSUED: '#3d8b5a', FURNITURE: '#3d8b5a', JOURNAL: '#8d99a6', DASHBOARD: '#2f4858' }
};

/** Ширины колонок по листам (в пикселях). */
const WIDTHS = {
  OFFICE: [240, 320, 130, 180, 140, 150], // A–B параметры; под ними блок «Ответственные» в A–F
  CATALOG: [70, 240, 180, 110, 160, 90, 90, 80, 90, 80, 110, 90, 80, 90, 110],
  REQUESTS: [90, 130, 120, 60, 70, 90, 100, 220, 140, 110, 280, 120, 150, 130, 130, 160, 140, 40],
  ISSUED: [120, 60, 70, 100, 220, 110, 100, 90, 110],
  FURNITURE: [60, 220, 240, 100, 260],
  JOURNAL: [130, 150, 80, 220, 70, 110, 110, 110, 60, 60, 90, 160, 240]
};

/** Колонки с датами и форматы. */
const DATE_COLS = {
  REQUESTS: { 'Дата': 'dd.mm.yyyy hh:mm', 'Взята в работу': 'dd.mm.yyyy hh:mm', 'Закрыта': 'dd.mm.yyyy hh:mm' },
  ISSUED: { 'Дата выдачи': 'dd.mm.yyyy', 'Дата сдачи': 'dd.mm.yyyy' },
  JOURNAL: { 'Дата': 'dd.mm.yyyy hh:mm' }
};

/** Колонки, которые выравниваются по центру. */
const CENTER_COLS = {
  CATALOG: ['ID', 'Выдаётся сотрудникам', 'Мин. остаток', 'Поступило', 'Выдано', 'Возвращено', 'Списано',
            'Установлено в офис', 'На складе', 'В работе', 'Доступно', 'Статус'],
  REQUESTS: ['№', 'Этаж', 'Кабинет', 'Стол', 'Статус'],
  ISSUED: ['Этаж', 'Кабинет', 'Стол', 'Статус'],
  FURNITURE: ['Этаж', 'Количество'],
  JOURNAL: ['ID позиции', 'Кол-во', 'Этаж', 'Стол']
};

function restyleSheets() {
  applyFormatting_();
  buildDashboard_();
  SpreadsheetApp.getActiveSpreadsheet().toast('Оформление обновлено');
}

/** Ширина листа с учётом таблиц, вложенных в него (TABLE_AT). */
function sheetWidth_(key) {
  let n = HEADERS[key].length;
  Object.keys(TABLE_AT).forEach(t => {
    if (TABLE_AT[t].sheet === key) n = Math.max(n, colOffset_(t) + HEADERS[t].length);
  });
  return n;
}

function styleSheet_(key) {
  const sh = sheet_(key);
  const n = sheetWidth_(key);
  const rows = 1000;
  if (sh.getMaxRows() < rows) sh.insertRowsAfter(sh.getMaxRows(), rows - sh.getMaxRows());

  sh.setHiddenGridlines(true);
  sh.setTabColor(STYLE.tabs[key] || null);
  sh.getRange(1, 1, rows, n).setFontFamily(STYLE.font).setFontSize(10).setVerticalAlignment('middle');

  // Чередование строк
  sh.getBandings().forEach(b => b.remove());
  sh.getRange(1, 1, rows, n).applyRowBanding()
    .setHeaderRowColor(STYLE.head).setFirstRowColor(STYLE.band1).setSecondRowColor(STYLE.band2);

  // Шапка
  sh.getRange(1, 1, 1, n).setFontColor(STYLE.headText).setFontWeight('bold')
    .setWrap(true).setVerticalAlignment('middle');
  sh.setRowHeight(1, 38);
  sh.setFrozenRows(1);

  (WIDTHS[key] || []).forEach((w, i) => { if (i < n) sh.setColumnWidth(i + 1, w); });
  Object.entries(DATE_COLS[key] || {}).forEach(([name, fmt]) =>
    sh.getRange(2, ci_(key, name) + 1, rows - 1, 1).setNumberFormat(fmt));
  (CENTER_COLS[key] || []).forEach(name =>
    sh.getRange(1, ci_(key, name) + 1, rows, 1).setHorizontalAlignment('center'));

  // Лишние пустые колонки справа убираем
  if (sh.getMaxColumns() > n) sh.deleteColumns(n + 1, sh.getMaxColumns() - n);
  return sh;
}

function applyFormatting_() {
  ['OFFICE', 'CATALOG', 'REQUESTS', 'ISSUED', 'FURNITURE', 'JOURNAL'].forEach(styleSheet_);

  styleOffice_();

  // Склад: расчётные колонки выделены другой шапкой
  const cat = sheet_('CATALOG');
  const first = ci_('CATALOG', 'Поступило') + 1;
  const calcCount = HEADERS.CATALOG.length - first + 1;
  cat.getRange(1, first, 1, calcCount).setBackground(STYLE.headCalc);
  cat.getRange(2, ci_('CATALOG', 'Позиция') + 1, 999, 1).setFontWeight('bold');
  cat.setFrozenColumns(2);
  const st = cat.getRange(2, ci_('CATALOG', 'Статус') + 1, 999, 1);
  cat.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('Докупить')
      .setBackground('#fbe1df').setFontColor('#a1322a').setBold(true).setRanges([st]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('Нет в наличии')
      .setBackground('#fff1cc').setFontColor('#8a5a00').setRanges([st]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('ОК')
      .setFontColor('#3d8b5a').setRanges([st]).build()
  ]);

  // Заявки: цвет статуса, перенос текста, скрытая служебная колонка
  const req = sheet_('REQUESTS');
  const stRange = req.getRange(2, ci_('REQUESTS', 'Статус') + 1, 999, 1);
  const colors = [
    [STATUS.NEW, '#fff1cc', '#8a5a00'], [STATUS.QUEUE, '#efe7fb', '#5b3f8a'], [STATUS.WORK, '#dbe9f6', '#245b7a'],
    [STATUS.ISSUED, '#dcf0e2', '#2f6b3f'], [STATUS.RETURNED, '#dcf0e2', '#2f6b3f'],
    [STATUS.REJECTED, '#ececec', '#6b7a87']
  ];
  req.setConditionalFormatRules(colors.map(([t, bg, fg]) =>
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(t).setBackground(bg).setFontColor(fg)
      .setBold(true).setRanges([stRange]).build()));
  ['Позиции', 'Проверки', 'Причина отклонения'].forEach(n =>
    req.getRange(2, ci_('REQUESTS', n) + 1, 999, 1).setWrap(true).setVerticalAlignment('top'));
  req.getRange(1, ci_('REQUESTS', 'Действие ▼') + 1).setBackground('#c27c0e');
  req.setFrozenColumns(1);
  req.hideColumns(ci_('REQUESTS', 'TG') + 1);

  // Выдано: сданное приглушаем
  const iss = sheet_('ISSUED');
  const issSt = iss.getRange(2, ci_('ISSUED', 'Статус') + 1, 999, 1);
  iss.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(ISSUED_STATUS.RETURNED)
      .setFontColor('#9aa5b0').setRanges([iss.getRange(2, 1, 999, HEADERS.ISSUED.length)]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(ISSUED_STATUS.ACTIVE)
      .setFontColor('#2f6b3f').setBold(true).setRanges([issSt]).build()
  ]);

  // Журнал: мелкий серый текст, это служебный лист
  sheet_('JOURNAL').getRange(2, 1, 999, HEADERS.JOURNAL.length).setFontColor('#44525e');

  protectWarning_(sheet_('JOURNAL'), 'Журнал заполняется системой. Правки вручную ломают остатки.');
  protectWarning_(cat.getRange(1, first, 1000, calcCount), 'Эти колонки считает система.');
}

/** «Офис»: параметры сверху (с переносом строк), ниже — блок «Ответственные». */
function styleOffice_() {
  const sh = sheet_('OFFICE');
  const w = HEADERS.RESP.length;
  const rows = sh.getMaxRows();
  const sec = sectionRow_('RESP') || rows + 1;

  sh.getRange(1, 1, rows, w).setWrap(true).setVerticalAlignment('top');
  sh.getRange(1, 1, 1, w).setVerticalAlignment('middle');
  sh.getRange(1, 3, 1, w - 2).setBackground('#ffffff');                 // шапка параметров — только A–B
  if (sec > 2) {
    sh.getRange(2, 1, sec - 2, 1).setFontColor(STYLE.muted);            // подписи параметров
    sh.getRange(2, 3, sec - 2, w - 2).setBackground('#ffffff');         // справа от параметров пусто
    sh.getRange(sec - 1, 1, 1, w).setBackground('#ffffff');             // строка-отступ
  }
  if (sec > rows) return;

  sh.getRange(sec, 1, 1, w).setBackground('#ffffff');
  sh.getRange(sec, 1).setFontSize(13).setFontWeight('bold').setFontColor(STYLE.head).setVerticalAlignment('bottom');
  sh.setRowHeight(sec, 34);
  sh.getRange(sec + 1, 1, 1, w).setBackground(STYLE.head).setFontColor(STYLE.headText).setFontWeight('bold')
    .setVerticalAlignment('middle');
  sh.setRowHeight(sec + 1, 34);
  const data = rows - sec - 1;
  if (data > 0) {
    sh.getRange(sec + 2, 1, data, w).setFontColor(STYLE.ink || '#1d2733').setFontWeight('normal');
    sh.getRange(sec + 2, ci_('RESP', 'Telegram chat_id') + 1, data, 1).setNumberFormat('@');
    sh.getRange(sec + 1, ci_('RESP', 'Получает уведомления') + 1, data + 1, 1).setHorizontalAlignment('center');
  }
}

function protectWarning_(target, description) {
  const isRange = typeof target.getA1Notation === 'function';
  const sh = isRange ? target.getSheet() : target;
  const type = isRange ? SpreadsheetApp.ProtectionType.RANGE : SpreadsheetApp.ProtectionType.SHEET;
  if (sh.getProtections(type).some(p => p.getDescription() === description)) return;
  target.protect().setDescription(description).setWarningOnly(true);
}

/**
 * Формула с учётом региональных настроек таблицы.
 * Пишем с запятыми; если таблица ждёт «;» и показывает #ERROR!, переписываем
 * разделители (запятые внутри "строк" не трогаем — они нужны QUERY).
 */
function setFormulaSafe_(range, f) {
  range.setFormula(f);
  SpreadsheetApp.flush();
  if (String(range.getDisplayValue()).indexOf('#ERROR') !== 0) return range;
  let out = '', inStr = false;
  for (const ch of f) {
    if (ch === '"') inStr = !inStr;
    out += (ch === ',' && !inStr) ? ';' : ch;
  }
  range.setFormula(out);
  return range;
}

function buildDashboard_() {
  const sh = getOrCreateSheet_(SHEETS.DASHBOARD);
  sh.clear();
  sh.clearConditionalFormatRules();
  sh.getBandings().forEach(b => b.remove());
  sh.setHiddenGridlines(true).setTabColor(STYLE.tabs.DASHBOARD);
  sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).setFontFamily(STYLE.font).setFontSize(10);

  const R = `'${SHEETS.REQUESTS}'!`;
  const C = `'${SHEETS.CATALOG}'!`;
  const st = colLetter_('REQUESTS', 'Статус');
  const catStatus = colLetter_('CATALOG', 'Статус');
  const sumCol = name => { const l = colLetter_('CATALOG', name); return `=SUM(${C}${l}2:${l})`; };

  // Заголовок
  sh.getRange('A1').setValue('Учёт ТМЦ').setFontSize(20).setFontWeight('bold').setFontColor(STYLE.head);
  setFormulaSafe_(sh.getRange('A2'), `=IFERROR(VLOOKUP("Название офиса",'${SHEETS.OFFICE}'!A:B,2,0),"")`)
    .setFontSize(11).setFontColor(STYLE.muted);
  sh.setRowHeight(1, 40);

  // Плитки показателей: подпись над крупным числом
  const tiles = [
    [['Новые заявки', `=COUNTIF(${R}${st}2:${st},"${STATUS.NEW}")`],
     ['В работе', `=COUNTIF(${R}${st}2:${st},"${STATUS.WORK}")`],
     ['Ожидает выдачи, шт.', sumCol('В работе')],
     ['К докупке, позиций', `=COUNTIF(${C}${catStatus}2:${catStatus},"Докупить")`]],
    [['На складе, шт.', sumCol('На складе')],
     ['Всего поступило', sumCol('Поступило')],
     ['Всего выдано', sumCol('Выдано')],
     ['Возвращено', sumCol('Возвращено')]]
  ];
  tiles.forEach((row, ri) => {
    const labelRow = 4 + ri * 3, valueRow = labelRow + 1;
    row.forEach(([label, f], ci) => {
      const col = 1 + ci;
      sh.getRange(labelRow, col).setValue(label).setFontColor(STYLE.muted).setBackground(STYLE.tile)
        .setVerticalAlignment('bottom');
      setFormulaSafe_(sh.getRange(valueRow, col), f).setFontSize(22).setFontWeight('bold').setFontColor(STYLE.head)
        .setBackground(STYLE.tile).setHorizontalAlignment('left').setVerticalAlignment('top');
    });
    sh.setRowHeight(labelRow, 26).setRowHeight(valueRow, 40).setRowHeight(valueRow + 1, 10);
  });
  // Красим плитку «К докупке», если там не ноль
  const buy = sh.getRange(5, 4);
  sh.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule().whenNumberGreaterThan(0).setFontColor('#a1322a')
      .setRanges([buy]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenNumberGreaterThan(0).setFontColor('#8a5a00')
      .setRanges([sh.getRange(5, 1)]).build()
  ]);

  // Открытые заявки
  sh.getRange('A11').setValue('Открытые заявки').setFontSize(13).setFontWeight('bold').setFontColor(STYLE.head);
  const cols = ['№', 'Дата', 'Логин', 'Этаж', 'Стол', 'Действие', 'Позиции', 'Статус', 'Ответственный', 'Проверки']
    .map(n => colLetter_('REQUESTS', n)).join(',');
  const last = columnToLetter_(HEADERS.REQUESTS.length);
  const dateCol = colLetter_('REQUESTS', 'Дата');
  setFormulaSafe_(sh.getRange('A12'),
    `=IFERROR(QUERY(${R}A1:${last},"select ${cols} where ${st}='${STATUS.NEW}' or ${st}='${STATUS.QUEUE}' or ${st}='${STATUS.WORK}' order by ${dateCol} desc",1),"Открытых заявок нет")`);
  sh.getRange('A12:J12').setFontWeight('bold').setFontColor(STYLE.headText).setBackground(STYLE.head);
  sh.getRange('B13:B200').setNumberFormat('dd.mm.yyyy hh:mm');
  sh.getRange('G13:G200').setWrap(true);
  sh.getRange('J13:J200').setWrap(true).setFontColor('#8a5a00');

  // К докупке — справа
  sh.getRange('L11').setValue('К докупке').setFontSize(13).setFontWeight('bold').setFontColor(STYLE.head);
  const cc = ['Позиция', 'Категория', 'На складе', 'В работе', 'Доступно', 'Мин. остаток']
    .map(n => colLetter_('CATALOG', n)).join(',');
  const lastC = columnToLetter_(HEADERS.CATALOG.length);
  setFormulaSafe_(sh.getRange('L12'),
    `=IFERROR(QUERY(${C}A1:${lastC},"select ${cc} where ${catStatus}='Докупить'",1),"Докупать ничего не нужно")`);
  sh.getRange('L12:Q12').setFontWeight('bold').setFontColor(STYLE.headText).setBackground('#a1322a');

  [170, 150, 150, 160, 70, 90, 240, 110, 150, 260, 24, 200, 150, 90, 80, 80, 100]
    .forEach((w, i) => sh.setColumnWidth(i + 1, w));

  sh.getParent().setActiveSheet(sh);
  sh.getParent().moveActiveSheet(1);
}

function installEditTrigger_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  // только триггер этой таблицы: у таблиц других офисов свои (Offices.gs)
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'handleSheetEdit' && t.getTriggerSourceId() === ss.getId())
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('handleSheetEdit').forSpreadsheet(ss).onEdit().create();
}

function refreshAll() {
  recalcStock_();
  syncFormCatalog_();
  applyCategoryValidation_();
  const removed = cleanupFormResponseSheets_();
  SpreadsheetApp.getActiveSpreadsheet().toast('Остатки пересчитаны, списки в форме обновлены' +
    (removed ? '. Убраны лишние листы ответов: ' + removed : ''));
}

// ---------- Секреты ----------

function promptTelegramToken() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Токен Telegram-бота', 'Вставьте токен от @BotFather. Он хранится в настройках скрипта, не в таблице.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  PropertiesService.getScriptProperties().setProperty('TG_TOKEN', r.getResponseText().trim());
  ui.alert('Токен сохранён. Теперь выберите: меню → Настройки → «Подключить бота (без веб-приложения)».');
}

function promptAiSettings() {
  const ui = SpreadsheetApp.getUi();
  const p = PropertiesService.getScriptProperties();
  const ask = (title, text, key) => {
    const r = ui.prompt(title, text + (p.getProperty(key) ? '\n(сейчас задано; оставьте пустым, чтобы не менять)' : ''), ui.ButtonSet.OK_CANCEL);
    if (r.getSelectedButton() !== ui.Button.OK) throw new Error('cancel');
    const v = r.getResponseText().trim();
    if (v) p.setProperty(key, v);
  };
  try {
    ask('ИИ: провайдер', 'Введите gemini, anthropic или yandex. Пусто — gemini.', 'AI_PROVIDER');
    if (!p.getProperty('AI_PROVIDER')) p.setProperty('AI_PROVIDER', 'gemini');
    ask('ИИ: ключ API', 'Для Gemini — ключ из Google AI Studio (aistudio.google.com → Get API key).', 'AI_API_KEY');
    ask('ИИ: модель', 'Пусто — по умолчанию (для Gemini: gemini-flash-latest).', 'AI_MODEL');
    if ((p.getProperty('AI_PROVIDER') || '').toLowerCase() === 'yandex') {
      ask('ИИ: folder_id', 'ID каталога Yandex Cloud', 'YANDEX_FOLDER_ID');
    }
    ui.alert('Настройки ИИ сохранены. Провайдер: ' + p.getProperty('AI_PROVIDER'));
  } catch (e) {
    if (e.message !== 'cancel') throw e;
  }
}


// ===================== Form.gs =====================
/**
 * Google Форма заявок: создание с разделами и переходами,
 * обновление списков позиций со склада, обработка ответов.
 */

function buildForm() {
  const ui = SpreadsheetApp.getUi();
  const ss = ss_();
  const T = FORM_TITLES;
  const officeName = getSetting_('Название офиса') || ss.getName();

  // Пересобираем ту же форму: ссылка для сотрудников не меняется.
  // Новую создаём, только если формы ещё нет (или её удалили).
  const title = FORM_TITLE + (officeName ? ' — ' + officeName : '');
  let form = null;
  const oldId = getSetting_('ID формы');
  if (oldId) {
    try { form = FormApp.openById(oldId); } catch (e) { form = null; /* формы уже нет */ }
  }
  const rebuilt = !!form;
  cleanupFormResponseSheets_();                       // сначала отцепляем и удаляем лист ответов
  if (form) form.getItems().forEach(it => form.deleteItem(it));
  else form = FormApp.create(title);
  try { DriveApp.getFileById(form.getId()).setName(title); } catch (e) { console.warn(e); }

  form.setTitle(title)
    .setAcceptingResponses(true)
    .setDescription('Выдача мебели и аксессуаров для рабочего места. Каждая позиция выдаётся не больше 1 шт. на сотрудника.')
    .setConfirmationMessage('Заявка отправлена. Ответственный получил уведомление.')
    .setCollectEmail(false)
    .setProgressBar(true);
  // Ответы в таблицу не пишем: заявки попадают в «Заявки» через onFormSubmitHandler,
  // а все ответы и так хранятся в самой форме.

  // Раздел 1. Кто вы
  form.addTextItem().setTitle(T.LOGIN).setRequired(true)
    .setHelpText('Рабочий логин латиницей, без @')
    .setValidation(FormApp.createTextValidation()
      .setHelpText('Только латинские буквы, цифры, точка и дефис')
      .requireTextMatchesPattern('^[A-Za-z0-9.\\-]+$').build());
  const qCategory = form.addMultipleChoiceItem().setTitle(T.CATEGORY).setRequired(true);

  // Раздел 2. Где вы и что нужно
  const pWhere = form.addPageBreakItem().setTitle('Где вы сидите');
  const floorItem = form.addListItem().setTitle(T.FLOOR).setRequired(true)
    .setChoiceValues(floorChoices_());
  form.addTextItem().setTitle(T.DESK).setRequired(true)
    .setValidation(FormApp.createTextValidation()
      .setHelpText('Например: 12 или 12А')
      .requireTextMatchesPattern('^[0-9A-Za-zА-Яа-яЁё.\\-/]{1,10}$').build());
  const qAction = form.addMultipleChoiceItem().setTitle(T.ACTION).setRequired(true);

  // Раздел 3. Формат работы
  const pFormat = form.addPageBreakItem().setTitle('Формат работы');
  const qFormat = form.addMultipleChoiceItem().setTitle(T.FORMAT).setRequired(true);

  // Раздел 4. Заказ — офисный
  const pOffice = form.addPageBreakItem().setTitle('Заказ — офисный формат')
    .setHelpText('Отметьте нужное. Каждая позиция — 1 шт.');
  const itOffice = form.addCheckboxItem().setTitle(T.ITEMS_OFFICE).setRequired(true);

  // Раздел 5. Заказ — гибридный
  const pHybrid = form.addPageBreakItem().setTitle('Заказ — гибридный формат')
    .setHelpText('Для гибридного формата доступны не все позиции. Каждая позиция — 1 шт.');
  const itHybrid = form.addCheckboxItem().setTitle(T.ITEMS_HYBRID).setRequired(true);

  // Раздел 6. Удалённый — выдачи нет
  const pRemote = form.addPageBreakItem().setTitle('Выдача недоступна')
    .setHelpText('Для удалённого формата выдача не предусмотрена. Если нужно сдать вещи — вернитесь назад и выберите «Сдать». Эту заявку отправлять не нужно.');

  // Раздел 7. Сдача
  const pReturn = form.addPageBreakItem().setTitle('Сдача');
  const itReturn = form.addCheckboxItem().setTitle(T.ITEMS_RETURN).setRequired(true);
  form.addMultipleChoiceItem().setTitle(T.REASON).setRequired(true).setChoiceValues(RETURN_REASONS);
  form.addMultipleChoiceItem().setTitle(T.NEW_FORMAT).setRequired(false)
    .setHelpText('Заполните, если причина — смена формата работы')
    .setChoiceValues([FORMAT.OFFICE, FORMAT.HYBRID, FORMAT.REMOTE]);

  // Раздел 8. Недоступно для консультантов и КПБ
  const pBlocked = form.addPageBreakItem().setTitle('Заявки через форму недоступны')
    .setHelpText('Для консультантов и сотрудников КПБ выдача через форму не предусмотрена. По вопросам обратитесь к ответственному в офисе. Эту заявку отправлять не нужно.');

  // Переходы. setGoToPage на разрыве = куда идти после раздела ПЕРЕД ним.
  pHybrid.setGoToPage(FormApp.PageNavigationType.SUBMIT);  // после «офисный» — отправка
  pRemote.setGoToPage(FormApp.PageNavigationType.SUBMIT);  // после «гибридный» — отправка
  pReturn.setGoToPage(FormApp.PageNavigationType.SUBMIT);  // после «удалённый» — отправка
  pBlocked.setGoToPage(FormApp.PageNavigationType.SUBMIT); // после «сдача» — отправка

  qCategory.setChoices([
    qCategory.createChoice(EMP_CATEGORY.STAFF, pWhere),
    qCategory.createChoice(EMP_CATEGORY.CONSULTANT, pBlocked),
    qCategory.createChoice(EMP_CATEGORY.KPB, pBlocked)
  ]);
  qAction.setChoices([
    qAction.createChoice(ACTION.ORDER, pFormat),
    qAction.createChoice(ACTION.RETURN, pReturn)
  ]);
  qFormat.setChoices([
    qFormat.createChoice(FORMAT.OFFICE, pOffice),
    qFormat.createChoice(FORMAT.HYBRID, pHybrid),
    qFormat.createChoice(FORMAT.REMOTE, pRemote)
  ]);

  PropertiesService.getScriptProperties().setProperty('FORM_ITEMS', JSON.stringify({
    office: itOffice.getId(), hybrid: itHybrid.getId(), ret: itReturn.getId(), floor: floorItem.getId()
  }));
  setSetting_('ID формы', form.getId());
  setSetting_('Ссылка на форму', form.getPublishedUrl());

  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'onFormSubmitHandler')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('onFormSubmitHandler').forForm(form).onFormSubmit().create();

  recalcStock_();
  syncFormCatalog_();

  ui.alert(rebuilt ? 'Форма обновлена' : 'Форма создана',
    (rebuilt ? 'Вопросы собраны заново, ссылка для сотрудников прежняя:\n' : 'Ссылка для сотрудников:\n') +
    form.getPublishedUrl() + '\n\nСсылка сохранена на листе «Офис».',
    ui.ButtonSet.OK);
}

function floorChoices_() {
  const n = getFloorsCount_();
  return Array.from({ length: n }, (_, i) => String(i + 1));
}

/**
 * Что можно заказать и сдать: для Google Формы и для формы на сайте.
 * office — офисный формат, hybrid — гибридный, ret — что можно сдать. Растения — только в сезон.
 */
function formItemLists_() {
  const catalog = getCatalog_().filter(i => i.forEmployees);
  const now = new Date();
  const orderable = catalog.filter(i => inSeason_(i, now));
  return {
    office: orderable.filter(i => i.audience === AUDIENCE.OFFICE || i.audience === AUDIENCE.BOTH).map(i => i.name),
    hybrid: orderable.filter(i => i.audience === AUDIENCE.BOTH).map(i => i.name),
    ret: catalog.map(i => i.name),
    seasonal: catalog.filter(isSeasonal_).map(i => i.name)   // растения: не встают в квартальную очередь
  };
}

/** Обновляет в Google Форме списки позиций и этажей по данным склада. */
function syncFormCatalog_() {
  const formId = getSetting_('ID формы');
  const ids = JSON.parse(PropertiesService.getScriptProperties().getProperty('FORM_ITEMS') || 'null');
  if (!formId || !ids) return;
  let form;
  try { form = FormApp.openById(formId); } catch (e) { return; }

  const orEmpty = arr => arr.length ? arr : [EMPTY_CHOICE];
  const { office, hybrid, ret } = formItemLists_();

  form.getItemById(ids.office).asCheckboxItem().setChoiceValues(orEmpty(office));
  form.getItemById(ids.hybrid).asCheckboxItem().setChoiceValues(orEmpty(hybrid));
  form.getItemById(ids.ret).asCheckboxItem().setChoiceValues(orEmpty(ret));
  form.getItemById(ids.floor).asListItem().setChoiceValues(floorChoices_());
  ensureDailyFormSync_();
}

/**
 * Убирает листы «Ответы на форму (N)»: отвязывает форму от таблицы и удаляет лист.
 * Ответы при этом не теряются — они остаются в самой форме (вкладка «Ответы»).
 */
function cleanupFormResponseSheets_() {
  const ss = ss_();
  let removed = 0;
  ss.getSheets().forEach(sh => {
    const url = sh.getFormUrl();
    if (!url) return;
    try { FormApp.openByUrl(url).removeDestination(); } catch (e) { console.warn(e); }
    SpreadsheetApp.flush();
    try { ss.deleteSheet(sh); removed++; } catch (e) { console.warn(e); }
  });
  return removed;
}

// ---------- Сезонные позиции ----------

/** Сезонная позиция: категория «Растения» или само название — цветок/растение (категорию могли не проставить). */
function isSeasonal_(item) {
  if (!item) return false;
  if (normalize_(item.category) === normalize_(SEASON.category)) return true;
  return /растени|цветок|цветы|цветов|флорариум|plant|flower/.test(normalize_(item.name));
}

/** Подъёмный стол: выдаётся только по справке от врача, согласованной в helpy. */
function isLiftDesk_(name) {
  return /под[ъь]?[её]мн/.test(normalize_(name)) && /стол/.test(normalize_(name));
}

/** false — сезонная позиция, а сегодня не сезон. */
function inSeason_(item, date) {
  if (!isSeasonal_(item)) return true;
  const md = Utilities.formatDate(date || new Date(), Session.getScriptTimeZone(), 'MM-dd');
  return md >= SEASON.from && md <= SEASON.to;
}

/**
 * Период сбора заявок (1 и 3 квартал): {active, quarter, from: 'апреля' | 'октября'}.
 * Во 2 и 4 квартале — {active: false}.
 */
function queueInfo_(date) {
  const m = Number(Utilities.formatDate(date || new Date(), Session.getScriptTimeZone(), 'M'));
  const q = Math.ceil(m / 3);
  if (QUEUE_QUARTERS.indexOf(q) < 0) return { active: false, quarter: q };
  return { active: true, quarter: q, from: MONTHS_GEN[q * 3] };   // первый месяц следующего квартала
}

function seasonText_() {
  const f = s => { const [m, d] = s.split('-').map(Number); return d + ' ' + MONTHS_GEN[m - 1]; };
  return 'с ' + f(SEASON.from) + ' по ' + f(SEASON.to);
}

/** Для формы: сезон растений сейчас открыт? */
function seasonInfo_(date) {
  const md = Utilities.formatDate(date || new Date(), Session.getScriptTimeZone(), 'MM-dd');
  return { active: md >= SEASON.from && md <= SEASON.to, text: seasonText_() };
}

/** Ежедневное обновление формы (ночью): сезон открывается и закрывается сам. */
function dailyFormSync() {
  recalcStock_();
  syncFormCatalog_();
}

function ensureDailyFormSync_() {
  const p = PropertiesService.getScriptProperties();
  if (p.getProperty('DAILY_SYNC')) return;
  const has = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'dailyFormSync');
  if (!has) ScriptApp.newTrigger('dailyFormSync').timeBased().everyDays(1).atHour(0).nearMinute(15).create();
  p.setProperty('DAILY_SYNC', '1');
}

function stripAvail_(s) {
  const str = String(s || '');
  const i = str.lastIndexOf(AVAIL_SEP);
  return (i > 0 ? str.slice(0, i) : str).trim();
}

/** Триггер «при отправке формы». */
function onFormSubmitHandler(e) {
  const T = FORM_TITLES;
  const a = {};
  e.response.getItemResponses().forEach(r => { a[r.getItem().getTitle()] = r.getResponse(); });

  if (a[T.CATEGORY] !== EMP_CATEGORY.STAFF) return;          // консультанты и КПБ
  const action = a[T.ACTION];
  const format = a[T.FORMAT] || '';
  let items = [];
  if (action === ACTION.ORDER) {
    if (format === FORMAT.OFFICE) items = a[T.ITEMS_OFFICE] || [];
    else if (format === FORMAT.HYBRID) items = a[T.ITEMS_HYBRID] || [];
    else return;                                              // удалённый — выдачи нет
  } else if (action === ACTION.RETURN) {
    items = a[T.ITEMS_RETURN] || [];
  } else return;

  items = items.map(stripAvail_).filter(n => n && n !== EMPTY_CHOICE);
  if (!items.length) return;

  createRequest_({
    date: e.response.getTimestamp() || new Date(),
    login: String(a[T.LOGIN] || '').trim().toLowerCase(),
    floor: a[T.FLOOR] || '',
    desk: String(a[T.DESK] || '').trim(),
    action,
    format: action === ACTION.ORDER ? format : '',
    items,
    reason: action === ACTION.RETURN ? (a[T.REASON] || '') : '',
    newFormat: action === ACTION.RETURN ? (a[T.NEW_FORMAT] || '') : ''
  });
}


// ===================== Request.gs =====================
/**
 * Заявки: создание, автопроверки, смена статусов.
 * Одна функция processRequestAction_ обслуживает и кнопки Telegram, и колонку «Действие ▼» в таблице.
 */

function createRequest_(req) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  let id;
  try {
    const props = PropertiesService.getScriptProperties();
    const seqKey = officeProp_('REQ_SEQ');                 // у каждого офиса своя нумерация и префикс
    const seq = Number(props.getProperty(seqKey) || 0) + 1;
    props.setProperty(seqKey, String(seq));
    id = officePrefix_() + String(seq).padStart(4, '0');

    const checks = (req.notes || []).concat(runChecks_(req, id));   // notes — пометки источника (тикет Трекера)
    const row = new Array(HEADERS.REQUESTS.length).fill('');
    const set = (n, v) => { row[ci_('REQUESTS', n)] = v; };
    set('№', id);
    set('Дата', req.date || new Date());
    set('Логин', req.login);
    set('Этаж', req.floor);
    set('Кабинет', req.room || '');
    set('Стол', req.desk);
    set('Действие', req.action);
    set('Формат работы', req.format);
    set('Позиции', req.items.join('\n'));
    set('Причина сдачи', req.reason);
    set('Новый формат', req.newFormat);
    set('Проверки', checks.join('\n'));
    set('Статус', STATUS.NEW);
    set('TG', '[]');
    const sh = sheet_('REQUESTS');
    sh.getRange(sh.getLastRow() + 1, 1, 1, row.length).setValues([row]);
  } finally {
    lock.releaseLock();
  }
  // Заявка уже записана: ошибка отправки в Telegram не должна её «потерять» — её можно переотправить из меню
  try { sendRequestMessage_(id); } catch (e) { console.error('Telegram: ' + id + ': ' + e); }
  try { ensureQueueTrigger_(); } catch (e) { console.warn(e); }
  return id;
}

/** Автопроверки заявки. Ничего не блокируют, а подсказывают ответственному. */
function runChecks_(req, selfId) {
  const flags = [];
  const catalog = getCatalog_();
  const issued = getIssuedForLogin_(req.login);
  const issuedSet = new Set(issued.map(x => normalize_(x.item)));
  const reqSet = new Set(req.items.map(normalize_));

  if (req.action === ACTION.ORDER) {
    const queue = queueInfo_(req.date ? new Date(req.date) : new Date());
    if (queue.active) flags.push(`🕒 Очередь: заявка подана в ${queue.quarter} квартале, выдача не раньше ${queue.from}`);
    req.items.forEach(n => {
      const it = findItemByName_(catalog, n);
      if (!it) flags.push(`⚠️ ${n}: нет в каталоге`);
      else {
        if (it.available <= 0) flags.push(`❌ ${n}: нет в наличии (на складе ${it.inStock}, в работе ${it.reserved})`);
        if (req.format === FORMAT.HYBRID && it.audience !== AUDIENCE.BOTH) flags.push(`⛔ ${n}: не положено для гибридного формата`);
        if (!inSeason_(it, req.date)) flags.push(`🌱 ${n}: выдаётся только ${seasonText_()}`);
        if (isLiftDesk_(n)) flags.push(`📄 ${n}: сотрудник подтвердил справку и согласование в helpy — проверьте`);
      }
      if (issuedSet.has(normalize_(n))) flags.push(`🔁 ${n}: уже выдано ранее`);
    });
  } else {
    req.items.forEach(n => {
      if (!issuedSet.has(normalize_(n))) flags.push(`❓ ${n}: не числится за сотрудником`);
    });
    if (req.reason === 'Увольнение' || (req.reason === 'Смена формата работы' && req.newFormat === FORMAT.REMOTE)) {
      const rest = issued.filter(x => !reqSet.has(normalize_(x.item))).map(x => x.item);
      if (rest.length) flags.push(`📋 Ещё числится за сотрудником: ${rest.join(', ')}`);
    }
  }

  // Формат в заявке отличается от того, с которым ранее выдавали
  const known = issued.find(x => x.format);
  const claimed = req.action === ACTION.ORDER ? req.format : req.newFormat;
  if (known && claimed && known.format !== claimed) flags.push(`🔄 Формат: ранее ${known.format}, в заявке ${claimed}`);

  // Уже есть открытая заявка на ту же позицию
  const iL = ci_('REQUESTS', 'Логин'), iSt = ci_('REQUESTS', 'Статус'), iIt = ci_('REQUESTS', 'Позиции');
  const iId = ci_('REQUESTS', '№'), iAct = ci_('REQUESTS', 'Действие');
  readRows_('REQUESTS').rows.forEach(r => {
    if (r[iId] === selfId || normalize_(r[iL]) !== normalize_(req.login)) return;
    if (!isOpenStatus_(r[iSt])) return;
    if (r[iAct] !== req.action) return;
    const same = String(r[iIt]).split('\n').filter(n => reqSet.has(normalize_(n)));
    if (same.length) flags.push(`📎 Уже есть открытая заявка ${r[iId]}: ${same.join(', ')}`);
  });

  return flags;
}

function getRequest_(id) {
  const { rows } = readRows_('REQUESTS');
  const i = rows.findIndex(r => String(r[ci_('REQUESTS', '№')]) === String(id));
  if (i < 0) return null;
  const r = rows[i];
  const g = n => r[ci_('REQUESTS', n)];
  return {
    row: i + 2, id: String(g('№')), date: g('Дата'), login: g('Логин'), floor: g('Этаж'), room: g('Кабинет'), desk: g('Стол'),
    action: g('Действие'), format: g('Формат работы'),
    items: String(g('Позиции') || '').split('\n').map(s => s.trim()).filter(String),
    reason: g('Причина сдачи'), newFormat: g('Новый формат'), checks: g('Проверки'), status: g('Статус'),
    by: g('Ответственный'), rejectReason: g('Причина отклонения'), tg: g('TG')
  };
}

function updateRequest_(row, fields) {
  const sh = sheet_('REQUESTS');
  Object.keys(fields).forEach(k => sh.getRange(row, ci_('REQUESTS', k) + 1).setValue(fields[k]));
}

/**
 * action: queue | take | reject | issue | accept
 * force — выдать в квартал сбора заявок (человек подтвердил).
 * Возвращает {ok, message} или {ok:false, confirm:true, message} — нужно подтверждение.
 */
function processRequestAction_(id, action, by, reason, force) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  let result;
  try {
    result = applyAction_(id, action, by, reason, force);
  } finally {
    lock.releaseLock();
  }
  if (result.ok) {
    try { refreshRequestMessages_(id); } catch (e) { console.warn(e); }
    try { syncFormCatalog_(); } catch (e) { console.warn(e); }
    if (action === 'issue') {
      const r = getRequest_(id);
      try { alertLowStock_(r ? r.items : []); } catch (e) { console.warn(e); }
    }
  }
  return result;
}

function applyAction_(id, action, by, reason, force) {
  const r = getRequest_(id);
  if (!r) return { ok: false, message: 'Заявка ' + id + ' не найдена' };
  const now = new Date();
  const fail = m => ({ ok: false, message: m });

  if (action === 'queue') {
    if (r.status !== STATUS.NEW) return fail('Заявка уже в статусе «' + r.status + '»');
    if (r.action !== ACTION.ORDER) return fail('В очередь ставятся только заявки на выдачу');
    const q = queueInfo_(now);
    updateRequest_(r.row, { 'Статус': STATUS.QUEUE, 'Ответственный': by });
    return { ok: true, message: id + ' в очереди' + (q.active ? ', выдача с ' + q.from : '') };
  }

  if (action === 'take') {
    if (r.status !== STATUS.NEW && r.status !== STATUS.QUEUE) return fail('Заявка уже в статусе «' + r.status + '»');
    updateRequest_(r.row, { 'Статус': STATUS.WORK, 'Ответственный': by, 'Взята в работу': now });
    recalcStock_();
    return { ok: true, message: id + ' взята в работу' };
  }

  if (action === 'reject') {
    if (!isOpenStatus_(r.status)) return fail('Заявка уже закрыта: «' + r.status + '»');
    updateRequest_(r.row, { 'Статус': STATUS.REJECTED, 'Ответственный': by, 'Закрыта': now,
                            'Причина отклонения': reason || 'Без причины' });
    recalcStock_();
    return { ok: true, message: id + ' отклонена' };
  }

  if (action === 'issue') {
    if (r.action !== ACTION.ORDER) return fail('Это заявка на сдачу — используйте «Принято на склад»');
    if (r.status !== STATUS.WORK) return fail('Сначала возьмите заявку в работу (сейчас «' + r.status + '»)');
    const q = queueInfo_(now);
    if (q.active && !force) {
      return { ok: false, confirm: true,
               message: 'Сейчас ' + q.quarter + ' квартал — сбор заявок, выдача с ' + q.from + '. Выдать вне очереди?' };
    }
    const catalog = getCatalog_();
    const missing = r.items.filter(n => { const it = findItemByName_(catalog, n); return !it || it.inStock < 1; });
    if (missing.length) return fail('На складе нет: ' + missing.join(', ') + '. Оформите поступление или отклоните заявку.');
    const fmt = r.format;
    appendJournal_(r.items.map(n => {
      const it = findItemByName_(catalog, n);
      return { op: OPS.ISSUE, id: it.id, name: it.name, qty: 1, from: PLACE.STOCK, to: PLACE.EMPLOYEE,
               login: r.login, floor: r.floor, room: r.room, desk: r.desk, req: id, by };
    }));
    addIssued_(r.items.map(n => ({ login: r.login, floor: r.floor, room: r.room, desk: r.desk, format: fmt,
                                   item: findItemByName_(catalog, n).name, date: now, req: id })));
    updateRequest_(r.row, { 'Статус': STATUS.ISSUED, 'Ответственный': by, 'Закрыта': now });
    recalcStock_();
    return { ok: true, message: id + ': выдано, остатки обновлены' };
  }

  if (action === 'accept') {
    if (r.action !== ACTION.RETURN) return fail('Это заявка на выдачу — используйте «Выдано»');
    if (r.status !== STATUS.WORK) return fail('Сначала возьмите заявку в работу (сейчас «' + r.status + '»)');
    const w = catalogWriter_();
    const entries = r.items.map(n => {
      const it = w.ensure({ name: n, forEmployees: true });
      return { op: OPS.RETURN, id: it.id, name: it.name, qty: 1, from: PLACE.EMPLOYEE, to: PLACE.STOCK,
               login: r.login, floor: r.floor, room: r.room, desk: r.desk, req: id, by,
               comment: r.reason + (r.newFormat ? ' → ' + r.newFormat : '') };
    });
    w.flush();
    appendJournal_(entries);
    markReturned_(r.login, r.items, now);
    updateRequest_(r.row, { 'Статус': STATUS.RETURNED, 'Ответственный': by, 'Закрыта': now });
    recalcStock_();
    return { ok: true, message: id + ': принято на склад, остатки обновлены' };
  }

  return fail('Неизвестное действие');
}

// ---------- Очередь (1 и 3 квартал) ----------

/**
 * Каждый день утром (триггер). В квартал выдачи (2 и 4) все заявки «В очереди» становятся «Новыми»:
 * у них появляются обычные кнопки, а ответственным приходит одно сообщение со списком.
 */
function releaseQueue() {
  if (queueInfo_(new Date()).active) return;
  forEachOffice_(() => releaseQueue_());          // у каждого офиса своя очередь
}

/** Меню → «Очередь: начать выдачу сейчас» — не дожидаясь начала квартала. */
function releaseQueueNow() {
  const n = releaseQueue_();
  ss_().toast(n ? 'Из очереди в «Новые»: ' + n : 'В очереди нет заявок');
}

function releaseQueue_() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  const ids = [];
  try {
    const { sh, rows, start } = readRows_('REQUESTS');
    const iSt = ci_('REQUESTS', 'Статус'), iId = ci_('REQUESTS', '№');
    const st = rows.map(r => [r[iSt]]);
    rows.forEach((r, k) => { if (r[iSt] === STATUS.QUEUE) { st[k][0] = STATUS.NEW; ids.push(String(r[iId])); } });
    if (ids.length) sh.getRange(start, iSt + 1, st.length, 1).setValues(st);
  } finally { lock.releaseLock(); }
  if (!ids.length) return 0;
  ids.forEach(id => { try { refreshRequestMessages_(id); } catch (e) { console.warn(e); } });
  try { sendQueueSummary_(ids); } catch (e) { console.warn(e); }
  return ids.length;
}

/** Одно сообщение ответственным: что вышло из очереди и сколько нужно докупить. */
function sendQueueSummary_(ids) {
  const list = ids.map(getRequest_).filter(Boolean);
  const lines = ['📦 <b>Начинается выдача</b>', 'Из очереди: ' + list.length + ' ' + plural_(list.length, 'заявка', 'заявки', 'заявок') + '. Кнопки снова активны в сообщениях выше.', ''];
  list.slice(0, 30).forEach(r => lines.push('• ' + esc_(r.id) + ' — ' + esc_(r.login) + ': ' + esc_(r.items.join(', '))));
  if (list.length > 30) lines.push('…и ещё ' + (list.length - 30));
  try {
    const d = purchaseDemand_();
    if (d.items.length) {
      lines.push('', '<b>Не хватает на складе:</b>');
      d.items.slice(0, 15).forEach(i => lines.push('• ' + esc_(i.name) + ': докупить ' + i.need));
    }
  } catch (e) { console.warn(e); }
  const text = lines.join('\n');
  notifyTargets_().forEach(chat => tg_('sendMessage', { chat_id: chat, text, parse_mode: 'HTML', disable_web_page_preview: true }));
}

function plural_(n, one, few, many) {
  const a = n % 10, b = n % 100;
  return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many;
}

/** Ежедневный триггер releaseQueue — создаётся сам при первой заявке. */
function ensureQueueTrigger_() {
  const p = PropertiesService.getScriptProperties();
  if (p.getProperty('QUEUE_TRIGGER')) return;
  const has = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'releaseQueue');
  if (!has) ScriptApp.newTrigger('releaseQueue').timeBased().everyDays(1).atHour(9).nearMinute(5).create();
  p.setProperty('QUEUE_TRIGGER', '1');
}

/**
 * Установленный триггер «при изменении»:
 * - «Склад» → новая категория попадает в список;
 * - «Офис» → правка строки «Категории» обновляет выпадающий список;
 * - «Заявки» → колонка «Действие ▼».
 */
function handleSheetEdit(e) {
  if (!e || !e.range) return;
  try { useOffice_(officeBySsId_(e.source.getId())); } catch (err) { /* листа «Офисы» ещё нет */ }
  const sh = e.range.getSheet();
  const name = sh.getName();
  if (name === SHEETS.REQUESTS) ensureRoomColumn_();
  if (name === SHEETS.CATALOG) {
    onCatalogEdit_(e.range);
    // ручная правка позиции, категории или «кому выдаётся» — сразу обновляем форму
    if (e.range.getColumn() <= ci_('CATALOG', 'Кому выдаётся') + 1) {
      try { syncFormCatalog_(); } catch (err) { console.warn(err); }
    }
    return;
  }
  if (name === SHEETS.OFFICE) {
    const row = findOfficeRow_(CATEGORIES_SETTING);
    if (row && row >= e.range.getRow() && row <= e.range.getLastRow()) applyCategoryValidation_();
    return;
  }
  if (name !== SHEETS.REQUESTS) return;
  if (e.range.getColumn() !== ci_('REQUESTS', 'Действие ▼') + 1 || e.range.getNumRows() !== 1) return;
  const value = e.range.getValue();
  const action = SHEET_ACTIONS[value];
  if (!action) return;
  const row = e.range.getRow();
  const id = sh.getRange(row, ci_('REQUESTS', '№') + 1).getValue();
  const reason = sh.getRange(row, ci_('REQUESTS', 'Причина отклонения') + 1).getValue() || 'Отклонено в таблице';
  const by = (e.user && e.user.getEmail && e.user.getEmail()) || Session.getActiveUser().getEmail() || 'таблица';
  // в таблице выбор «Выдано» уже осознанный — подтверждение для квартала сбора не спрашиваем
  const res = processRequestAction_(id, action, by, reason, true);
  e.range.clearContent();
  ss_().toast(res.message, res.ok ? 'Готово' : 'Не выполнено', 6);
}


// ===================== Telegram.gs =====================
/**
 * Telegram: уведомления о заявках, кнопки действий, приём нажатий.
 * Два способа получать сообщения от бота:
 *  - без веб-приложения (рекомендуется): скрипт сам забирает их раз в минуту (pollTelegram);
 *  - через веб-приложение (webhook): мгновенно, но нужна правильная ссылка развёртывания.
 * Один бот = один офис.
 */

function tg_(method, payload) {
  const token = PropertiesService.getScriptProperties().getProperty('TG_TOKEN');
  if (!token) return null;
  const res = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/' + method, {
    method: 'post', contentType: 'application/json',
    payload: JSON.stringify(payload), muteHttpExceptions: true
  });
  let j = null;
  try { j = JSON.parse(res.getContentText()); } catch (e) { /* не JSON */ }
  if (!j || !j.ok) console.warn('Telegram ' + method + ': ' + res.getContentText());
  return j;
}

const TG_UPDATES = ['message', 'callback_query'];

function hasTgToken_() {
  return !!PropertiesService.getScriptProperties().getProperty('TG_TOKEN');
}

function removePollTrigger_() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'pollTelegram')
    .forEach(t => ScriptApp.deleteTrigger(t));
}

/** Меню → Настройки → «Подключить бота (без веб-приложения)». Рекомендуемый способ. */
function connectTelegramPolling() {
  const ui = SpreadsheetApp.getUi();
  if (!hasTgToken_()) { ui.alert('Сначала вставьте токен: меню → Настройки → Токен Telegram-бота.'); return; }
  const me = tg_('getMe', {});
  if (!me || !me.ok) { ui.alert('Telegram не принял токен. Проверьте его у @BotFather и вставьте заново.'); return; }
  tg_('deleteWebhook', { drop_pending_updates: false });   // webhook и опрос не работают одновременно
  removePollTrigger_();
  ScriptApp.newTrigger('pollTelegram').timeBased().everyMinutes(1).create();
  PropertiesService.getScriptProperties().setProperty('TG_MODE', 'poll');
  pollTelegram();                                           // забираем то, что уже написали боту
  ui.alert('Бот @' + me.result.username + ' подключён',
    'Ссылка на веб-приложение не нужна. Бот проверяет сообщения раз в минуту, поэтому ответ на /start и кнопки ' +
    'приходит с задержкой до минуты.\n\nОтветственные: напишите боту /start (если уже писали — ответ придёт сейчас или в течение минуты).',
    ui.ButtonSet.OK);
}

/** Раз в минуту (триггер): забираем новые сообщения и нажатия кнопок. */
function pollTelegram() {
  if (!hasTgToken_()) return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;                          // прошлый запуск ещё идёт
  try {
    const p = PropertiesService.getScriptProperties();
    const offset = Number(p.getProperty('TG_OFFSET') || 0);
    const j = tg_('getUpdates', { offset, timeout: 0, limit: 50, allowed_updates: TG_UPDATES });
    if (!j || !j.ok || !j.result.length) return;
    j.result.forEach(upd => {
      p.setProperty('TG_OFFSET', String(upd.update_id + 1)); // сначала сдвигаем, чтобы ошибка не зациклила
      try { handleUpdate_(upd); } catch (err) { console.error(err); }
    });
  } finally {
    lock.releaseLock();
  }
}

/** Меню → Настройки → «Подключить бота (через веб-приложение)». Мгновенно, но нужна ссылка развёртывания. */
function connectTelegram() {
  const ui = SpreadsheetApp.getUi();
  if (!hasTgToken_()) { ui.alert('Сначала вставьте токен: меню → Настройки → Токен Telegram-бота.'); return; }
  const url = String(getSetting_('URL веб-приложения') || '').trim();
  if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url)) {
    ui.alert('Нужна ссылка развёртывания',
      'Вставьте в «Офис» → «URL веб-приложения» ссылку из «Развёртывание → Управление развёртываниями» — она заканчивается на /exec.\n\n' +
      'Проще: меню → Настройки → «Подключить бота (без веб-приложения)» — ссылка не нужна.', ui.ButtonSet.OK);
    return;
  }
  removePollTrigger_();
  const j = tg_('setWebhook', { url, drop_pending_updates: false, allowed_updates: TG_UPDATES });
  PropertiesService.getScriptProperties().setProperty('TG_MODE', 'webhook');
  ui.alert(j && j.ok ? 'Бот подключён через веб-приложение. Ответственные должны написать боту /start.\n' +
                       'Если ответа нет — меню → Настройки → «Проверить бота».'
                     : 'Не получилось подключить. Проверьте токен и ссылку веб-приложения.');
}

/** Меню → Настройки → «Проверить бота». Понятным языком: что не так. */
function checkTelegram() {
  const ui = SpreadsheetApp.getUi();
  if (!hasTgToken_()) { ui.alert('Токен бота не задан: меню → Настройки → Токен Telegram-бота.'); return; }
  const me = tg_('getMe', {});
  if (!me || !me.ok) { ui.alert('Telegram не принимает токен. Проверьте его у @BotFather.'); return; }
  const info = (tg_('getWebhookInfo', {}) || {}).result || {};
  const polling = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'pollTelegram');
  const resp = getResponsibles_();
  const linked = resp.filter(x => x.chatId).map(x => x.name || x.username);
  const lines = ['Бот: @' + me.result.username];

  if (info.url) {
    lines.push('Способ: через веб-приложение', 'Адрес: ' + info.url);
    if (/\/dev$/.test(info.url)) lines.push('⚠️ Это тестовый адрес (/dev) — Telegram до него не достучится.');
    // Google всегда отвечает Telegram переадресацией (302): сообщения при этом обрабатываются, повторы отсекаются
    const is302 = /302|moved/i.test(info.last_error_message || '');
    if (is302) {
      lines.push('ℹ️ Telegram пишет «302» — для Google это нормально, бот работает.');
    } else if (info.last_error_message) {
      lines.push('⚠️ Последняя ошибка: ' + info.last_error_message +
        (info.last_error_date ? ' (' + Utilities.formatDate(new Date(info.last_error_date * 1000), Session.getScriptTimeZone(), 'dd.MM HH:mm') + ')' : ''));
    }
    if (info.pending_update_count > (is302 ? 20 : 0)) lines.push('⚠️ Не доставлено сообщений: ' + info.pending_update_count);
    lines.push('', 'Если есть ⚠️ — выберите «Подключить бота (без веб-приложения)».');
  } else if (polling) {
    lines.push('Способ: без веб-приложения, проверка раз в минуту ✅');
  } else {
    lines.push('⚠️ Бот не подключён: выберите «Подключить бота (без веб-приложения)».');
  }

  lines.push('', 'Ответственных в списке: ' + resp.length + ', из них написали /start: ' + linked.length +
    (linked.length ? ' (' + linked.join(', ') + ')' : ''));
  const noTg = resp.filter(x => !x.username).map(x => x.name);
  if (noTg.length) lines.push('⚠️ Без Telegram (@username): ' + noTg.join(', '));
  const mode = getSetting_('Куда слать уведомления');
  const group = String(getSetting_('chat_id общего чата') || '').trim();
  if (mode !== 'Лично ответственным' && !group) {
    lines.push('⚠️ Уведомления настроены в «Общий чат», но chat_id чата не указан. ' +
      'Добавьте бота в чат и напишите там /chatid — или выберите «Лично ответственным».');
  }
  ui.alert('Проверка бота', lines.join('\n'), ui.ButtonSet.OK);
}

// ---------- Кому слать ----------

function getResponsibles_() {
  const { rows, start } = readRows_('RESP');
  const g = (r, n) => r[ci_('RESP', n)];
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return rows.map((r, i) => {
    const status = String(g(r, 'Статус') || '').trim() || RESP_STATUS[0];
    const untilRaw = g(r, 'Отсутствует до');
    const until = untilRaw ? parseDate_(untilRaw) : null;
    if (until) until.setHours(0, 0, 0, 0);
    return {
      row: start + i,
      name: String(g(r, 'ФИО') || '').trim(),
      role: String(g(r, 'Роль') || '').trim() === 'Заместитель' ? 'Заместитель' : 'Ответственный',
      login: String(g(r, 'Логин') || '').trim(),
      username: String(g(r, 'Telegram (@username)') || '').replace(/^@/, '').trim().toLowerCase(),
      chatId: String(g(r, 'Telegram chat_id') || '').trim(),
      notify: isYes_(g(r, 'Получает уведомления')),
      status, until: until ? until.toISOString() : '',
      // отсутствует, если статус не «На месте» и дата возврата ещё не прошла (или не указана)
      absent: status !== RESP_STATUS[0] && (!until || until >= today)
    };
  }).filter(x => x.name || x.username || x.login);
}

/**
 * Кому писать лично: основные ответственные, которые на месте.
 * Если все основные в отпуске / на больничном — заместители, которые на месте.
 * Отсутствующим (отпуск, больничный) не пишем никогда: если на месте никого — заявка ждёт на сайте
 * (её видно в «Заявках» офиса и в сводке «Все офисы»).
 */
function personalTargets_() {
  const present = getResponsibles_().filter(x => x.notify && x.chatId && !x.absent);
  const mains = present.filter(x => x.role !== 'Заместитель');
  return mains.length ? mains : present.filter(x => x.role === 'Заместитель');
}

function notifyTargets_() {
  const mode = getSetting_('Куда слать уведомления');
  const group = String(getSetting_('chat_id общего чата') || '').trim();
  if (mode !== 'Лично ответственным' && group) return [group];
  return personalTargets_().map(x => x.chatId);
}

function isAuthorized_(from) {
  const list = getResponsibles_();
  if (!list.length) return true; // пока никого не завели — не блокируем
  const u = String(from.username || '').toLowerCase();
  return list.some(x => (x.chatId && x.chatId === String(from.id)) || (u && x.username === u));
}

function displayName_(from) {
  const me = getResponsibles_().find(x => x.chatId === String(from.id) ||
    (from.username && x.username === String(from.username).toLowerCase()));
  if (me && me.name) return me.name;
  return [from.first_name, from.last_name].filter(Boolean).join(' ') || ('@' + from.username);
}

// ---------- Сообщение о заявке ----------

function esc_(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function buildRequestText_(r) {
  const icons = {};
  icons[STATUS.NEW] = '🆕'; icons[STATUS.QUEUE] = '🕒'; icons[STATUS.WORK] = '🛠'; icons[STATUS.REJECTED] = '❌';
  icons[STATUS.ISSUED] = '✅'; icons[STATUS.RETURNED] = '📥';
  const tpl = String(getSetting_('Ссылка на профиль (шаблон)') || '');
  const who = tpl
    ? '<a href="' + esc_(tpl.replace('{login}', encodeURIComponent(r.login))) + '">' + esc_(r.login) + '</a>'
    : esc_(r.login);
  const open = isOpenStatus_(r.status);
  const catalog = (r.action === ACTION.ORDER && open) ? getCatalog_() : [];

  const lines = [
    (icons[r.status] || '•') + ' <b>' + esc_(r.id) + '</b> · ' + esc_(r.action),
    '👤 ' + who + (r.format ? ' · ' + esc_(r.format) : ''),
    '📍 Этаж ' + esc_(r.floor || '?') + (r.room ? ', кабинет ' + esc_(r.room) : '') +
      (r.desk || !r.room ? ', стол ' + esc_(r.desk || '?') : ''),
    '',
    '<b>Позиции:</b>'
  ];
  r.items.forEach(n => {
    let s = '• ' + esc_(n);
    if (catalog.length) {
      const it = findItemByName_(catalog, n);
      if (!it) s += ' — нет в каталоге';
      else if (r.status !== STATUS.WORK) s += ' — на складе ' + it.inStock + ', доступно ' + it.available;
      else s += ' — на складе ' + it.inStock;
    }
    lines.push(s);
  });
  if (r.reason) lines.push('', 'Причина сдачи: ' + esc_(r.reason) + (r.newFormat ? ' → ' + esc_(r.newFormat) : ''));
  if (r.checks) lines.push('', '<b>Проверки:</b>', esc_(r.checks));
  lines.push('', 'Статус: <b>' + esc_(r.status) + '</b>' + (r.by ? ' · ' + esc_(r.by) : ''));
  if (r.status === STATUS.REJECTED && r.rejectReason) lines.push('Причина отклонения: ' + esc_(r.rejectReason));
  if (r.status === STATUS.QUEUE) {
    const q = queueInfo_(new Date());
    lines.push(q.active ? 'Выдача начнётся с ' + q.from + ' — бот напомнит.' : 'Квартал выдачи уже начался.');
  }
  return lines.join('\n');
}

function keyboard_(r) {
  const kb = baseKeyboard_(r);
  if (isOpenStatus_(r.status)) kb.inline_keyboard = kb.inline_keyboard.concat(placeKeyboardRows_(r));
  return kb;
}

function baseKeyboard_(r) {
  const b = (text, act) => ({ text, callback_data: r.id + '|' + act });
  // 1 и 3 квартал: заявку на выдачу ставим в очередь; срочную можно взять сразу
  if (r.status === STATUS.NEW && r.action === ACTION.ORDER && queueInfo_(new Date()).active) {
    return { inline_keyboard: [[b('🕒 В очередь', 'queue'), b('❌ Отклонить', 'rej')], [b('⚡ Взять сейчас, вне очереди', 'take')]] };
  }
  if (r.status === STATUS.NEW) return { inline_keyboard: [[b('✅ Взять в работу', 'take'), b('❌ Отклонить', 'rej')]] };
  if (r.status === STATUS.QUEUE) {
    const early = queueInfo_(new Date()).active;
    return { inline_keyboard: [[b(early ? '⚡ Взять вне очереди' : '✅ Взять в работу', 'take'), b('❌ Отклонить', 'rej')]] };
  }
  if (r.status === STATUS.WORK) {
    const main = r.action === ACTION.ORDER ? b('📦 Выдано', 'issue') : b('📥 Принято на склад', 'accept');
    return { inline_keyboard: [[main, b('❌ Отклонить', 'rej')]] };
  }
  return { inline_keyboard: [] };
}

function rejectKeyboard_(r) {
  const rows = REJECT_REASONS.map((t, i) => [{ text: t, callback_data: r.id + '|rr|' + i }]);
  rows.push([{ text: '« Назад', callback_data: r.id + '|back' }]);
  return { inline_keyboard: rows };
}

function sendRequestMessage_(id) {
  const r = getRequest_(id);
  if (!r) return;
  const text = buildRequestText_(r);
  const sent = [];
  notifyTargets_().forEach(chat => {
    const j = tg_('sendMessage', { chat_id: chat, text, parse_mode: 'HTML',
                                   reply_markup: keyboard_(r), disable_web_page_preview: true });
    if (j && j.ok) sent.push({ c: chat, m: j.result.message_id });
  });
  updateRequest_(r.row, { 'TG': JSON.stringify(sent) });
}

/** Меню → «Отправить открытые заявки в Telegram»: те, что не дошли (бот был не подключён). */
function resendOpenRequests() {
  const ui = SpreadsheetApp.getUi();
  if (!hasTgToken_()) { ui.alert('Бот не настроен: меню → Настройки → Токен Telegram-бота.'); return; }
  if (!notifyTargets_().length) {
    ui.alert('Некому отправлять',
      'Выберите в «Офисе» → «Куда слать уведомления»:\n' +
      '• «Лично ответственным» — тогда каждый ответственный должен написать боту /start;\n' +
      '• или «Общий чат» — и укажите chat_id чата (добавьте бота в чат и напишите там /chatid).',
      ui.ButtonSet.OK);
    return;
  }
  const iId = ci_('REQUESTS', '№'), iSt = ci_('REQUESTS', 'Статус'), iTg = ci_('REQUESTS', 'TG');
  const ids = readRows_('REQUESTS').rows.filter(r => {
    if (!isOpenStatus_(r[iSt])) return false;
    let list = [];
    try { list = JSON.parse(r[iTg] || '[]'); } catch (e) { list = []; }
    return !list.length;
  }).map(r => String(r[iId]));
  ids.forEach(sendRequestMessage_);
  ss_().toast(ids.length ? 'Отправлено в Telegram: ' + ids.join(', ') : 'Все открытые заявки уже есть в Telegram');
}

function refreshRequestMessages_(id) {
  const r = getRequest_(id);
  if (!r) return;
  let list = [];
  try { list = JSON.parse(r.tg || '[]'); } catch (e) { list = []; }
  const text = buildRequestText_(r);
  list.forEach(x => tg_('editMessageText', { chat_id: x.c, message_id: x.m, text, parse_mode: 'HTML',
                                             reply_markup: keyboard_(r), disable_web_page_preview: true }));
}

function alertLowStock_(names) {
  const cache = CacheService.getScriptCache();
  const catalog = getCatalog_();
  const low = names.map(n => findItemByName_(catalog, n))
    .filter(it => it && it.status === 'Докупить' && !cache.get('low_' + it.id));
  if (!low.length) return;
  low.forEach(it => cache.put('low_' + it.id, '1', 21600));
  const text = '⚠️ <b>Пора докупить</b>\n' +
    low.map(it => '• ' + esc_(it.name) + ': доступно ' + it.available + ', минимум ' + it.min).join('\n');
  notifyTargets_().forEach(chat => tg_('sendMessage', { chat_id: chat, text, parse_mode: 'HTML' }));
}

// ---------- Webhook ----------

function doPost(e) {
  let body = null;
  try { body = JSON.parse(e && e.postData ? e.postData.contents : ''); } catch (err) { console.error(err); }

  if (body && body.action === 'tracker') {
    let msg = 'ok';
    try { msg = JSON.stringify(trackerWebhook_(body)); } catch (err) { msg = 'error: ' + err.message; }
    return HtmlService.createHtmlOutput(msg);
  }

  if (body && body.action) return apiResponse_(body);      // запрос с сайта ТМЦ (Api.gs)

  try {
    if (body) handleUpdate_(body);                          // обновление от Telegram (webhook)
  } catch (err) {
    console.error(err);
  }
  return ContentService.createTextOutput('ok');
}

/** Одно обновление от Telegram — одинаково для webhook и для опроса раз в минуту. */
function handleUpdate_(upd) {
  // Telegram может прислать то же обновление повторно — отсекаем дубли
  const cache = CacheService.getScriptCache();
  if (upd.update_id) {
    if (cache.get('u' + upd.update_id)) return;
    cache.put('u' + upd.update_id, '1', 21600);
  }
  if (upd.callback_query) handleCallback_(upd.callback_query);
  else if (upd.message) handleMessage_(upd.message);
}

function doGet(e) {
  const page = e && e.parameter ? e.parameter.page : '';
  if (page === 'journal') return journalPage_(e);
  if (page === 'ping') return ContentService.createTextOutput('Учёт ТМЦ: веб-приложение работает');
  return sitePage_(page === 'zayavka' ? 'SiteForm' : 'SiteAdmin', e);   // сайт прямо из Apps Script (Site.gs)
}

function handleMessage_(msg) {
  const text = String(msg.text || '').trim();
  const chatId = msg.chat.id;
  if (/^\/chatid/.test(text)) {
    tg_('sendMessage', { chat_id: chatId, text: 'chat_id этого чата: ' + chatId + '\nВставьте его в «Офис» → «chat_id общего чата».' });
    return;
  }
  if (/^\/start/.test(text) && msg.chat.type === 'private') {
    // человек может быть ответственным в нескольких офисах — запоминаем chat_id в каждом (Offices.gs)
    const u = String(msg.from.username || '').toLowerCase();
    const found = [];
    forEachOffice_(o => {
      const sh = sheet_('RESP');
      const { rows, start } = readRows_('RESP');
      const iU = ci_('RESP', 'Telegram (@username)'), iC = ci_('RESP', 'Telegram chat_id');
      rows.forEach((r, i) => {
        if (u && String(r[iU] || '').replace(/^@/, '').trim().toLowerCase() === u) {
          sh.getRange(start + i, iC + 1 + colOffset_('RESP')).setValue(String(chatId));
          if (found.indexOf(o.name) < 0) found.push(o.name);
        }
      });
    });
    tg_('sendMessage', { chat_id: chatId, text: found.length
      ? 'Готово, заявки будут приходить сюда. Офисы: ' + found.join(', ') + '.'
      : 'Вас нет в списке ответственных ни одного офиса. Попросите администратора склада добавить ваш @username, затем снова отправьте /start.\nВаш chat_id: ' + chatId });
  }
}

function handleCallback_(cq) {
  const answer = (text, alert) => tg_('answerCallbackQuery', { callback_query_id: cq.id, text, show_alert: !!alert });
  const parts = String(cq.data || '').split('|');
  useOffice_(officeByRequestId_(parts[0]));                  // офис — по префиксу номера заявки (Offices.gs)
  if (!isAuthorized_(cq.from)) { answer('Нет прав на обработку заявок этого офиса', true); return; }

  const id = parts[0], act = parts[1], arg = parts[2];
  const r = getRequest_(id);
  if (!r) { answer('Заявка не найдена', true); return; }
  const here = { chat_id: cq.message.chat.id, message_id: cq.message.message_id };

  if (act === 'rej') {
    tg_('editMessageReplyMarkup', Object.assign({ reply_markup: rejectKeyboard_(r) }, here));
    answer('Выберите причину');
    return;
  }
  if (act === 'back') {
    tg_('editMessageReplyMarkup', Object.assign({ reply_markup: keyboard_(r) }, here));
    answer('');
    return;
  }

  if (act === 'place' || act === 'placeno' || act === 'addp') {
    const res = placeAction_(id, act, arg, displayName_(cq.from));
    if (res.keyboard) tg_('editMessageReplyMarkup', Object.assign({ reply_markup: res.keyboard }, here));
    else refreshRequestMessages_(id);
    answer(res.message);
    return;
  }

  let action = act, reason = '', force = false;
  if (act === 'rr') { action = 'reject'; reason = REJECT_REASONS[Number(arg)] || 'Другое'; }
  if (act === 'issue!') { action = 'issue'; force = true; }       // подтвердили выдачу в квартал сбора
  const res = processRequestAction_(id, action, displayName_(cq.from), reason, force);
  if (res.confirm) {
    tg_('editMessageReplyMarkup', Object.assign({ reply_markup: { inline_keyboard: [
      [{ text: '📦 Да, выдать сейчас', callback_data: r.id + '|issue!' }],
      [{ text: '« Назад', callback_data: r.id + '|back' }]] } }, here));
    answer(res.message, true);
    return;
  }
  answer(res.message, !res.ok);
}


// ===================== Import.gs =====================
/**
 * Загрузка данных из файла: прямое сопоставление колонок или через ИИ.
 * Порядок всегда такой: предпросмотр → проверка человеком → запись.
 */

const IMPORT_TARGETS = {
  stock: {
    title: 'Склад: позиции и остатки',
    hint: 'Новые позиции попадут в каталог, количество — в журнал как начальный остаток.',
    fields: [
      { key: 'name', label: 'Позиция', required: true, syn: ['позиция', 'наименование', 'название', 'товар', 'предмет', 'item', 'name'] },
      { key: 'category', label: 'Категория', syn: ['категория', 'группа', 'category'] },
      { key: 'qty', label: 'Количество на складе', num: true, syn: ['количество', 'кол-во', 'колво', 'остаток', 'qty', 'шт'] },
      { key: 'forEmployees', label: 'Выдаётся сотрудникам', syn: ['выдается сотрудникам', 'для сотрудников', 'выдается'] },
      { key: 'audience', label: 'Кому выдаётся', syn: ['кому выдается', 'кому', 'формат'] },
      { key: 'min', label: 'Мин. остаток', num: true, syn: ['мин. остаток', 'минимальный остаток', 'неснижаемый', 'минимум', 'мин'] }
    ]
  },
  issued: {
    title: 'Выдано сотрудникам',
    hint: 'Попадёт на лист «Выдано». Складские остатки не меняет.',
    fields: [
      { key: 'login', label: 'Логин', required: true, syn: ['логин', 'login', 'сотрудник', 'кому'] },
      { key: 'item', label: 'Позиция', required: true, syn: ['позиция', 'что выдано', 'наименование', 'предмет', 'товар', 'item'] },
      { key: 'floor', label: 'Этаж', num: true, syn: ['этаж', 'floor'] },
      { key: 'room', label: 'Кабинет', syn: ['кабинет', 'помещение', 'room'] },
      { key: 'desk', label: 'Стол', syn: ['стол', 'номер стола', 'рабочее место', 'desk'] },
      { key: 'format', label: 'Формат работы', syn: ['формат работы', 'формат', 'format'] },
      { key: 'date', label: 'Дата выдачи', syn: ['дата выдачи', 'дата', 'date'] },
      { key: 'req', label: '№ заявки / тикет', syn: ['№ заявки', 'номер заявки', 'заявка', 'тикет', 'ticket'] }
    ]
  },
  seats: {
    title: 'Рабочие места (кто где сидит)',
    hint: 'Сотрудник закрепляется за столом или кабинетом на листе «Рабочие места». Вещи не трогает.',
    fields: [
      { key: 'login', label: 'Сотрудник', required: true, syn: ['логин', 'login', 'сотрудник', 'фио', 'кто сидит'] },
      { key: 'floor', label: 'Этаж', num: true, syn: ['этаж', 'floor'] },
      { key: 'room', label: 'Кабинет', syn: ['кабинет', 'помещение', 'room'] },
      { key: 'desk', label: 'Стол', syn: ['стол', 'номер стола', 'рабочее место', 'desk'] }
    ]
  },
  furniture: {
    title: 'Мебель по местам',
    hint: 'Для совпадающих «этаж + помещение + позиция» количество заменится на значение из файла.',
    fields: [
      { key: 'floor', label: 'Этаж', required: true, num: true, syn: ['этаж', 'floor'] },
      { key: 'room', label: 'Помещение / зона', syn: ['помещение', 'кабинет', 'зона', 'комната', 'room'] },
      { key: 'item', label: 'Позиция', required: true, syn: ['позиция', 'мебель', 'наименование', 'предмет', 'item'] },
      { key: 'qty', label: 'Количество', required: true, num: true, syn: ['количество', 'кол-во', 'колво', 'шт', 'qty'] }
    ]
  }
};

function showImportDialog() {
  const html = HtmlService.createHtmlOutputFromFile('ImportDialog').setWidth(1000).setHeight(680);
  SpreadsheetApp.getUi().showModalDialog(html, 'Загрузка данных');
}

/** Для диалога: какие есть цели загрузки и настроен ли ИИ. */
function getImportMeta() {
  const targets = {};
  Object.keys(IMPORT_TARGETS).forEach(k => {
    const t = IMPORT_TARGETS[k];
    targets[k] = { title: t.title, hint: t.hint, fields: t.fields.map(f => ({ key: f.key, label: f.label, required: !!f.required })) };
  });
  return { targets, aiReady: !!PropertiesService.getScriptProperties().getProperty('AI_API_KEY') };
}

/**
 * target: 'auto' (ИИ сам раскладывает по разделам) или stock | issued | furniture.
 * rows: строки из таблицы/CSV (первая — заголовки). file: {mimeType, data(base64), name} для PDF и фото.
 * Возвращает {sections: {stock:[...], issued:[...], furniture:[...]}} — только непустые разделы.
 */
function importPreview(target, mode, rows, file) {
  if (target !== 'auto' && !IMPORT_TARGETS[target]) throw new Error('Неизвестный раздел загрузки');
  const hasFile = file && file.data;
  if (!hasFile) {
    rows = (rows || []).filter(r => r && r.some(c => String(c).trim() !== ''));
    if (!rows.length) throw new Error('В файле нет данных');
  }

  let raw;
  const grid = !hasFile ? desksGrid_(rows) : null;     // колонки-предметы с «+» — разбираем без ИИ
  if (grid) {
    raw = grid;
  } else if (!hasFile && mode !== 'ai' && target !== 'auto') {
    if (rows.length < 2) throw new Error('Нужна строка заголовков и хотя бы одна строка данных');
    raw = {}; raw[target] = directMap_(IMPORT_TARGETS[target], rows);
  } else {
    raw = aiExtract_(target, hasFile ? null : rows, hasFile ? file : null, hasFile ? file.pages : 0);
  }

  routeFreeDesks_(raw);
  const sections = {};
  Object.keys(IMPORT_TARGETS).forEach(k => {
    const list = (raw[k] || []).filter(r => r && typeof r === 'object');
    if (list.length) sections[k] = normalizeRecords_(k, list);
  });
  if (!Object.keys(sections).length) {
    throw new Error('ИИ не вернул ни одной строки. Ответ ИИ: ' + String(raw._raw || '').slice(0, 300));
  }
  return Object.assign({ sections }, collectUnknown_(sections));
}

/**
 * Одна часть файла = один короткий запуск скрипта (лимит Google — 6 минут на запуск).
 * Окно загрузки само режет файл на части и вызывает это по очереди.
 * rows — часть строк (первая — заголовки); file+range — страницы скана/фото.
 */
function importChunk(target, rows, file, range) {
  if (target !== 'auto' && !IMPORT_TARGETS[target]) throw new Error('Неизвестный раздел загрузки');
  const raw = file && file.data
    ? aiExtract_(target, null, file, file.pages, range)
    : aiExtract_(target, rows, null, 0);
  const out = {};
  Object.keys(IMPORT_TARGETS).forEach(k => { if (raw[k] && raw[k].length) out[k] = raw[k]; });
  return out;
}

/** Собранные из всех частей строки → проверенные записи для предпросмотра/записи. */
function importFinalize(raw) {
  routeFreeDesks_(raw);
  const sections = {};
  Object.keys(IMPORT_TARGETS).forEach(k => {
    const list = (raw[k] || []).filter(r => r && typeof r === 'object');
    if (list.length) sections[k] = normalizeRecords_(k, list);
  });
  if (!Object.keys(sections).length) throw new Error('ИИ не нашёл в файле ни одной строки с предметами.');
  return Object.assign({ sections }, collectUnknown_(sections));
}

/** Для окна загрузки: если файл — таблица рабочих мест, разбираем её сразу, без ИИ. Иначе null. */
function importDetect(rows) {
  rows = (rows || []).filter(r => r && r.some(c => String(c).trim() !== ''));
  const raw = desksGrid_(rows);
  return raw ? importFinalize(raw) : null;
}

/**
 * Тип стола → позиция склада: «обычный» (или пусто) — «Стол рабочий»;
 * «подъемный» в любом написании (подьемный, подъёмный) — «Стол подъемный»; другой тип — «Стол <тип>».
 */
function deskItemName_(type) {
  const t = String(type == null ? '' : type).trim().toLowerCase().replace(/ё/g, 'е');
  if (/^(нет|без стола|—|-)$/.test(t)) return '';            // места на карте нет — стол не записываем
  if (!t || /^обычн|^стандарт/.test(t)) return 'Стол рабочий';
  if (/^под[ъь]?емн/.test(t)) return 'Стол подъемный';
  return 'Стол ' + t;
}

/**
 * «Таблица рабочих мест»: колонки login / этаж / № стола, а дальше колонки-предметы (МОНИТОР, КРЕСЛО, ЦВЕТОК…),
 * в ячейках «+». Каждая «+» — отдельная запись. Обычный стол — в «Мебель по местам» на своё место, подъёмный — за сотрудником.
 * Возвращает {issued: [...]} или null, если таблица не такая.
 */
function desksGrid_(rows) {
  if (!rows || rows.length < 2) return null;
  // Файл может состоять из нескольких блоков (например, по этажам), у каждого — своя строка заголовков
  // и свой порядок колонок. Каждая строка заголовков начинает новый блок.
  const blocks = [];
  let cur = null;
  rows.forEach(r => {
    const m = gridHeader_(r);
    if (m) { cur = { m, hdr: r, body: [] }; blocks.push(cur); }
    else if (cur) cur.body.push(r);
  });
  if (!blocks.length) return null;

  const mark = v => /^(\+|x|х|v|✓|✔|да|1|есть)$/i.test(String(v == null ? '' : v).trim());
  const cell = (r, i) => i >= 0 ? String(r[i] == null ? '' : r[i]).trim() : '';
  const titleCase = s => { const t = String(s).trim(); return t.charAt(0).toUpperCase() + t.slice(1).toLowerCase(); };
  const out = [], seats = [], deskSeen = {};
  let grids = 0;
  blocks.forEach(b => {
    const { iLogin, iFloor, iDesk, iType, skip } = b.m;
    // колонки-предметы этого блока: в них встречаются «+», а других значений почти нет
    const itemCols = b.hdr.map((h, i) => i).filter(i => {
      if (skip.has(i)) return false;
      const vals = b.body.map(r => cell(r, i)).filter(String);
      return vals.length && vals.filter(mark).length >= vals.length * 0.8;
    });
    if (itemCols.length < 2) return;
    grids++;
    b.body.forEach(r => {
      const desk = cell(r, iDesk);
      if (!/\d/.test(desk)) return;                   // «Итого», пустые и служебные строки — не рабочие места
      const floor = cell(r, iFloor);
      const login = cell(r, iLogin);
      if (login && login !== '-') seats.push({ login, floor, room: '', desk });
      const add = item => out.push({ login, item, floor, desk, format: '', date: '' });
      // Обычный стол принадлежит месту, а не сотруднику — в «Мебель по местам» («Рабочее место N»).
      // Подъёмный выдают человеку по справке — за сотрудником в «Выдано» (у свободного места — тоже в «Мебель по местам»).
      const deskItem = deskItemName_(cell(r, iType));
      if (deskItem === 'Стол рабочий') {
        if (!deskSeen[desk]) out.push({ login: '', item: deskItem, floor, desk, format: '', date: '' });   // стол на месте один, даже если строк несколько
        deskSeen[desk] = true;
      }
      else if (deskItem) add(deskItem);
      itemCols.forEach(i => { if (mark(r[i])) add(titleCase(b.hdr[i])); });
    });
  });
  return grids && (out.length || seats.length) ? { issued: out, seats } : null;
}

/** Строка заголовков таблицы рабочих мест: есть «этаж» и «№ стола». Возвращает номера колонок или null. */
function gridHeader_(row) {
  if (!row) return null;
  const hdr = row.map(s => normalize_(s).replace(/[«»"']/g, ''));
  const find = tests => hdr.findIndex(h => tests.some(t => t.test(h)));
  const iFloor = find([/^этаж/, /^floor/]);
  const iDesk = find([/^№ ?стола/, /номер стола/, /^стол$/, /рабочее место/, /^desk/]);
  if (iFloor < 0 || iDesk < 0) return null;
  const iLogin = find([/^login$/, /^логин/, /сотрудник/, /^фио/]);
  const iType = find([/тип стола/, /^тип$/]);
  const skip = new Set([iLogin, iFloor, iDesk, iType]);
  hdr.forEach((h, i) => { if (/тип|комментар|примечан|дата|формат|^№$|^#$/.test(h) || !h) skip.add(i); });
  return { iLogin, iFloor, iDesk, iType, skip };
}

/**
 * Рабочее место без сотрудника: всё, что на нём стоит, — в «Мебель по местам» («Рабочее место 73644»),
 * а не в «Выдано». С логином — остаётся в «Выдано».
 */
function routeFreeDesks_(raw) {
  if (!raw || !Array.isArray(raw.issued)) return raw;
  const keep = [], free = [];
  raw.issued.forEach(r => {
    const login = String(r && r.login || '').trim();
    const desk = String(r && r.desk || '').trim();
    if ((!login || login === '-') && desk) free.push({ floor: r.floor, room: 'Рабочее место ' + desk, item: r.item, qty: 1 });
    else keep.push(r);
  });
  raw.issued = keep;
  if (free.length) raw.furniture = (raw.furniture || []).concat(free);
  return raw;
}

function directMap_(t, rows) {
  const headers = rows[0].map(normalize_);
  const used = new Set();
  const map = {};
  // Сначала точные совпадения, потом частичные — по самому длинному синониму
  t.fields.forEach(f => {
    const i = headers.findIndex((h, idx) => !used.has(idx) && (h === normalize_(f.label) || f.syn.indexOf(h) >= 0));
    if (i >= 0) { map[f.key] = i; used.add(i); }
  });
  t.fields.forEach(f => {
    if (map[f.key] !== undefined) return;
    let best = -1, bestLen = 0;
    headers.forEach((h, idx) => {
      if (used.has(idx)) return;
      f.syn.forEach(s => { if (h.indexOf(s) >= 0 && s.length > bestLen) { best = idx; bestLen = s.length; } });
    });
    if (best >= 0) { map[f.key] = best; used.add(best); }
  });
  const missing = t.fields.filter(f => f.required && map[f.key] === undefined).map(f => f.label);
  if (missing.length) {
    throw new Error('Не нашла колонки: ' + missing.join(', ') + '. Переименуйте заголовки в файле или используйте режим «Через ИИ».');
  }
  return rows.slice(1).map(r => {
    const o = {};
    t.fields.forEach(f => { o[f.key] = map[f.key] === undefined ? '' : r[map[f.key]]; });
    return o;
  });
}

function normAudience_(v) {
  const s = normalize_(v);
  if (/гибрид|hybrid/.test(s)) return AUDIENCE.BOTH;
  if (/офис|office/.test(s)) return AUDIENCE.OFFICE;
  return '';
}

function normFormat_(v) {
  const s = normalize_(v);
  if (/гибрид|hybrid/.test(s)) return FORMAT.HYBRID;
  if (/удал|remote/.test(s)) return FORMAT.REMOTE;
  if (/офис|office/.test(s)) return FORMAT.OFFICE;
  return '';
}

function normalizeRecords_(target, recs) {
  const t = IMPORT_TARGETS[target];
  const catalog = getCatalog_();
  const cats = getCategories_().map(normalize_);
  const aliases = getItemAliases_();
  const seen = {};
  return recs.map(r => {
    const o = {};
    const flags = [];
    let ok = true, unknown = false;
    t.fields.forEach(f => {
      let v = r[f.key];
      v = v == null ? '' : String(v).trim();
      if (f.num && v !== '') {
        const n = parseFloat(v.replace(',', '.').replace(/[^\d.\-]/g, ''));
        v = isNaN(n) ? '' : n;
      }
      o[f.key] = v;
      if (f.required && v === '') flags.push('нет «' + f.label + '»');
    });

    if (target === 'seats') {
      if ('login' in o) o.login = String(o.login).toLowerCase().replace(/^@/, '').trim();
      Object.assign(o, normalizePlace_({ floor: o.floor, room: o.room, desk: o.desk }));
      if (!o.login || (!o.desk && !o.room)) ok = false;
      const k = normalize_(o.login);
      if (seen['s|' + k]) flags.push('этот сотрудник уже есть выше — останется последнее место');
      seen['s|' + k] = true;
      return { data: o, flags, ok, unknown: false };
    }
    const itemKey = 'name' in o ? 'name' : 'item';
    if (!o[itemKey]) ok = false;
    // Стол без логина — свободное рабочее место: учитываем под логином «-», как в исходных файлах
    if (target === 'issued' && !o.login && String(o.desk || '').trim()) {
      o.login = '-';
      flags.splice(0, flags.length, ...flags.filter(f => f !== 'нет «Логин»'), 'свободное место');
    }
    if (target === 'issued' && !o.login) ok = false;
    if (target === 'furniture' && o.floor === '') ok = false;
    // Позиция-число («5», «73645») — это сдвинутый этаж или стол, а не предмет
    if (o[itemKey] && /^[\d\s.,\-\/№]+$/.test(String(o[itemKey]))) {
      flags.push('вместо позиции число «' + o[itemKey] + '» — проверьте строку');
      ok = false;
    } else if (o[itemKey]) {
      const it = findItemByName_(catalog, o[itemKey]);
      const al = it ? null : findItemByName_(catalog, aliases[normalize_(o[itemKey])] || '');
      if (it) o[itemKey] = it.name;
      else if (al) { flags.push('сопоставлено: ' + o[itemKey] + ' → ' + al.name); o[itemKey] = al.name; }
      else { flags.push('новая позиция'); unknown = true; }
    }
    if (o.category && cats.indexOf(normalize_(o.category)) < 0) flags.push('новая категория');
    if ('forEmployees' in o) o.forEmployees = o.forEmployees === '' ? '' : (isYes_(o.forEmployees) ? 'да' : (isNo_(o.forEmployees) ? 'нет' : ''));
    if ('audience' in o) o.audience = normAudience_(o.audience);
    if ('format' in o) o.format = normFormat_(o.format);
    if ('login' in o) o.login = String(o.login).toLowerCase().replace(/^@/, '').trim();
    if (target === 'issued' && o.format === FORMAT.REMOTE) flags.push('удалённый формат');
    if (target === 'furniture' && o.floor !== '' && o.floor > getFloorsCount_()) flags.push('этаж больше, чем в настройках офиса');

    const key = target === 'stock' ? normalize_(o.name)
      : target === 'issued' ? normalize_(o.login) + '|' + normalize_(o.desk) + '|' + normalize_(o.item) + '|' + normalize_(o.req)
      : o.floor + '|' + normalize_(o.room) + '|' + normalize_(o.item);
    if (seen[key]) flags.push('дубль в файле');
    seen[key] = true;

    return { data: o, flags, ok, unknown };
  });
}

/** records: [{data:{...}}] — уже проверенные человеком строки из диалога. */
function importCommit(target, records, who) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  const by = who || Session.getActiveUser().getEmail() || 'импорт';
  let summary = '';
  try {
    const cats = getCategories_();
    const w = catalogWriter_();
    const journal = [];
    const rows = (records || []).map(r => r.data);

    if (target === 'stock') {
      let created = 0, updated = 0, qtyTotal = 0;
      rows.forEach(d => {
        if (!d.name) return;
        const category = d.category ? ensureCategory_(d.category, cats) : '';
        const fe = d.forEmployees ? d.forEmployees === 'да' : !!d.audience;
        const before = findItemByName_(w.catalog, d.name);
        const it = w.ensure({ name: d.name, category, forEmployees: fe, audience: d.audience, min: d.min });
        if (before) {
          if (category) updateCatalogField_(it, 'Категория', category);
          if (d.forEmployees) updateCatalogField_(it, 'Выдаётся сотрудникам', d.forEmployees);
          if (d.audience) updateCatalogField_(it, 'Кому выдаётся', d.audience);
          if (d.min !== '' && d.min != null) updateCatalogField_(it, 'Мин. остаток', d.min);
          updated++;
        } else created++;
        const q = Number(d.qty) || 0;
        if (q > 0) {
          journal.push({ op: OPS.INIT, id: it.id, name: it.name, qty: q, from: PLACE.IMPORT, to: PLACE.STOCK, by, comment: 'Загрузка из файла' });
          qtyTotal += q;
        }
      });
      summary = `Новых позиций: ${created}, обновлено: ${updated}, поставлено на склад: ${qtyTotal} шт.`;
    }

    if (target === 'issued') {
      const list = [];
      rows.forEach(d => {
        if (!d.login || !d.item) return;
        const it = w.ensure({ name: d.item, forEmployees: true });
        const date = parseDate_(d.date);
        list.push({ login: d.login, floor: d.floor, room: d.room || '', desk: d.desk, format: d.format, item: it.name, date, req: d.req || 'импорт' });
        journal.push({ op: OPS.INIT_ISSUED, id: it.id, name: it.name, qty: 1, from: PLACE.IMPORT, to: PLACE.EMPLOYEE,
                       login: d.login, floor: d.floor, room: d.room || '', desk: d.desk, by, date, comment: 'Загрузка из файла' + (d.req ? ', ' + d.req : '') });
      });
      w.flush();
      addIssued_(list);
      summary = `Записей о выдаче: ${list.length}`;
    }

    if (target === 'seats') {
      const n = setSeatsMany_(rows.filter(d => d.login && (d.desk || d.room)), 'импорт');
      summary = `Рабочих мест закреплено: ${n}`;
    }

    if (target === 'furniture') {
      const list = [];
      rows.forEach(d => {
        if (d.floor === '' || !d.item) return;
        const it = w.ensure({ name: d.item, category: ensureCategory_('Мебель', cats), forEmployees: false });
        list.push({ floor: d.floor, room: d.room, item: it.name, qty: Number(d.qty) || 0, mode: 'set', comment: 'Загрузка из файла' });
      });
      w.flush();
      upsertFurnitureMany_(list);            // одним блоком: сотни строк по одной не успевали за лимит Google
      summary = `Строк мебели по местам: ${list.length}`;
    }

    w.flush();
    appendJournal_(journal);
    recalcStock_();
  } finally {
    lock.releaseLock();
  }
  try { syncFormCatalog_(); } catch (e) { console.warn(e); }
  return summary;
}

// ---------- Сверка «Выдано» с инвентаризацией ----------
// Файл (PDF / Excel / то, что разобрал ИИ) сравнивается с тем, что сейчас числится за сотрудниками:
//   есть в файле, нет в системе → добавить; есть в системе, нет в файле → снять (куда делась вещь — выбирает человек:
//   передано / осталось у стола / склад / другое место / списание); совпадает → не трогать (сменился стол — поправить).
// Сверяются только этажи и сотрудники из файла. Названия сопоставляются через matchStockItem_ (Tracker.gs).

// Действия сайта reconcilePreview / reconcileApply — в Api.gs.

const RECON_COMMENT = 'Сверка с инвентаризацией';

// ---------- Разбор файла ----------

/** Строки файла → [{login, floor, desk, item}] + сведения о файле. */
function parseInventory_(rows) {
  let recs = [], kind = '';
  const grid = desksGrid_(rows);
  if (grid && grid.issued && grid.issued.length) { recs = grid.issued; kind = 'сетка столов'; }
  else { recs = inventoryList_(rows); kind = 'список'; }
  if (!recs.length) {
    throw new Error('Не нашла в файле ни таблицы столов (логин / этаж / № стола / «+»), ни списка с колонками «Логин» и «Позиция».');
  }
  const norm = s => String(s == null ? '' : s).trim();
  const free = recs.filter(r => !norm(r.login) || norm(r.login) === '-');
  const out = recs.filter(r => norm(r.login) && norm(r.login) !== '-').map(r => {
    const raw = norm(r.item);
    const matched = matchStockItem_(raw);
    return { login: norm(r.login).toLowerCase().replace(/^@/, ''), floor: norm(r.floor), desk: norm(r.desk),
             item: matched || raw, raw, fromQty: !!r.fromQty };
  }).filter(r => r.item && !/^\d+$/.test(r.item));
  return { recs: out, kind, free: free.length };
}

/** Простой список: заголовки «Логин», «Позиция» (+ «Этаж», «Стол», «Кол-во»). */
function inventoryList_(rows) {
  const hi = rows.findIndex(r => {
    const h = (r || []).map(normalize_);
    return h.some(x => /^(login|логин|сотрудник)/.test(x)) && h.some(x => /^(позиция|предмет|что|наименование|item)/.test(x));
  });
  if (hi < 0) return [];
  const h = rows[hi].map(normalize_);
  const col = re => h.findIndex(x => re.test(x));
  const iL = col(/^(login|логин|сотрудник)/), iI = col(/^(позиция|предмет|что|наименование|item)/);
  const iF = col(/^этаж|^floor/), iD = col(/стол|рабочее место|desk/), iQ = col(/кол-?во|количество|qty|шт/);
  const out = [];
  rows.slice(hi + 1).forEach(r => {
    const g = i => i >= 0 ? String(r[i] == null ? '' : r[i]).trim() : '';
    if (!g(iL) || !g(iI)) return;
    const n = Math.max(1, Math.min(50, parseInt(g(iQ), 10) || 1));
    for (let k = 0; k < n; k++) out.push({ login: g(iL), item: g(iI), floor: g(iF), desk: g(iD), fromQty: k > 0 });
  });
  return out;
}

// ---------- Предпросмотр ----------

/**
 * rows — сырые строки файла (сетка столов или список);
 * records — уже разобранные сайтом строки [{login,item,floor,desk}] (сетка, колонки или ИИ + «Уточните позиции»).
 */
function reconcilePreview_(rows, records, furniture) {
  let parsed;
  if (Array.isArray(records) && (records.length || (furniture && furniture.length))) {
    const norm = s => String(s == null ? '' : s).trim();
    const recs = records.filter(r => norm(r.login) && norm(r.login) !== '-' && norm(r.item)).map(r => ({
      login: norm(r.login).toLowerCase().replace(/^@/, ''), floor: norm(r.floor), desk: norm(r.desk),
      item: matchStockItem_(norm(r.item)) || norm(r.item), raw: norm(r.item)
    }));
    parsed = { recs, kind: 'разобранный файл', free: records.length - recs.length };
  } else {
    if (!Array.isArray(rows) || rows.length < 2) throw new Error('Файл пустой.');
    parsed = parseInventory_(rows);
  }

  // Точные повторы (тот же логин, стол и позиция встречаются дважды) — считаем один раз
  const seen = {};
  let dupes = 0;
  const file = [];
  parsed.recs.forEach(r => {
    try { normalizePlace_(r); } catch (e) {}
    const k = [r.login, r.floor, normalize_(r.desk), normalize_(r.item)].join('|');
    if (seen[k] && !r.fromQty) { dupes++; return; }
    seen[k] = 1;
    file.push(r);
  });

  // Один логин за несколькими столами — предупреждаем
  const desksOf = {};
  file.forEach(r => { if (r.desk) (desksOf[r.login] = desksOf[r.login] || {})[r.desk] = 1; });
  const multiDesk = Object.keys(desksOf).filter(l => Object.keys(desksOf[l]).length > 1)
    .map(l => ({ login: l, desks: Object.keys(desksOf[l]) }));

  const floors = {}, logins = {};
  file.forEach(r => { if (r.floor) floors[r.floor] = 1; logins[r.login] = 1; });

  // Что сейчас числится — всё «Выдано». Что показывать, решает сайт по типу инвентаризации:
  // частичная — только пропавшее у сотрудников из файла (inFile), полная — ещё и тех, кого в файле нет.
  const { rows: iss, start } = readRows_('ISSUED');
  const c = n => ci_('ISSUED', n);
  const sys = [];
  iss.forEach((r, i) => {
    if (String(r[c('Статус')]).trim() !== ISSUED_STATUS.ACTIVE) return;
    const login = String(r[c('Логин')] || '').trim().toLowerCase();
    if (!login || login === '-') return;
    const floor = String(r[c('Этаж')] == null ? '' : r[c('Этаж')]).trim();
    sys.push({ row: (start || 2) + i, login, floor, room: String(r[c('Кабинет')] || '').trim(),
               desk: String(r[c('Стол')] || '').trim(), item: String(r[c('Позиция')] || '').trim(),
               date: r[c('Дата выдачи')] instanceof Date ? r[c('Дата выдачи')].toISOString() : String(r[c('Дата выдачи')] || ''),
               inFile: !!logins[login] });
  });

  // Сопоставляем по «логин + позиция», сначала с тем же столом
  const key = r => r.login + '|' + normalize_(r.item);
  const pool = {};
  sys.forEach(s => (pool[key(s)] = pool[key(s)] || []).push(s));
  const add = [], moved = [];
  let same = 0;
  const pending = [];
  file.forEach(f => {
    const list = pool[key(f)] || [];
    const k = list.findIndex(s => normalize_(s.desk) === normalize_(f.desk));
    if (k >= 0) { list.splice(k, 1); same++; } else pending.push(f);
  });
  pending.forEach(f => {
    const list = pool[key(f)] || [];
    if (list.length) {
      const s = list.shift();
      if ((f.desk && f.desk !== s.desk) || (f.floor && f.floor !== s.floor)) {
        moved.push({ row: s.row, login: s.login, item: s.item, from: { floor: s.floor, desk: s.desk }, to: { floor: f.floor || s.floor, desk: f.desk || s.desk } });
      } else same++;
    } else add.push({ login: f.login, item: f.item, floor: f.floor, desk: f.desk, raw: f.raw });
  });
  const remove = [];
  Object.keys(pool).forEach(k => pool[k].forEach(s => remove.push(s)));

  // Подсказка, куда делась вещь: стол занял другой сотрудник с той же позицией — значит передали ему;
  // иначе — осталась у стола (свободное место); без стола — на склад
  remove.forEach(r => {
    const a = r.desk && add.find(x => !x.taken && normalize_(x.desk) === normalize_(r.desk) && normalize_(x.item) === normalize_(r.item));
    if (a) { a.taken = true; r.suggest = 'handover'; r.toLogin = a.login; }
    else r.suggest = r.desk ? 'desk' : 'stock';
  });
  add.forEach(a => delete a.taken);

  const catalog = getCatalog_();
  const unknown = {};
  add.forEach(a => { if (!findItemByName_(catalog, a.item)) unknown[a.item] = 1; });
  const byLogin = (a, b) => a.login.localeCompare(b.login) || a.item.localeCompare(b.item, 'ru');

  const furn = reconcileFurniture_(furniture);
  furn.add.forEach(a => { if (!findItemByName_(catalog, a.item)) unknown[a.item] = 1; });
  const sysPeople = {};
  sys.forEach(s => { sysPeople[s.login] = 1; });

  return {
    kind: parsed.kind, free: parsed.free, dupes, multiDesk,
    floors: Object.keys(floors).sort((a, b) => Number(a) - Number(b)), people: Object.keys(logins).length,
    sysPeople: Object.keys(sysPeople).length,
    same, add: add.sort(byLogin), remove: remove.sort(byLogin), moved: moved.sort(byLogin),
    furnAdd: furn.add, furnGone: furn.gone, furnSame: furn.same,
    unknown: Object.keys(unknown)
  };
}

/**
 * Мебель по местам: файл [{floor, room, item, qty}] против листа «Мебель по местам».
 * add — в файле больше / нет в системе; gone — в системе больше, чем в файле:
 * inZone — зона есть в файле (частичная инвентаризация тоже спрашивает), иначе зоны в файле нет (только полная).
 */
function reconcileFurniture_(list) {
  const key = (f, r, i) => String(f).trim() + '|' + normalize_(r) + '|' + normalize_(i);
  const zone = (f, r) => String(f).trim() + '|' + normalize_(r);
  const file = {}, zones = {};
  (list || []).forEach(x => {
    const floor = String(x.floor == null ? '' : x.floor).trim(), item = String(x.item || '').trim();
    if (!floor || !item) return;
    const name = matchStockItem_(item) || item, room = String(x.room || '').trim();
    const k = key(floor, room, name);
    if (!file[k]) file[k] = { floor, room, item: name, qty: 0 };
    file[k].qty += Number(x.qty) || 1;
    zones[zone(floor, room)] = 1;
  });
  const { rows } = readRows_('FURNITURE');
  const iF = ci_('FURNITURE', 'Этаж'), iR = ci_('FURNITURE', 'Помещение / зона');
  const iI = ci_('FURNITURE', 'Позиция'), iQ = ci_('FURNITURE', 'Количество');
  const sys = {};
  rows.forEach(r => {
    const item = String(r[iI] || '').trim(), qty = Number(r[iQ]) || 0;
    if (!item || qty <= 0) return;
    const floor = String(r[iF] == null ? '' : r[iF]).trim(), room = String(r[iR] || '').trim();
    const k = key(floor, room, item);
    if (!sys[k]) sys[k] = { floor, room, item, qty: 0 };
    sys[k].qty += qty;
  });
  const add = [], gone = [];
  let same = 0;
  Object.keys(file).forEach(k => {
    const f = file[k], s = sys[k];
    const have = s ? s.qty : 0;
    if (f.qty > have) add.push({ floor: f.floor, room: f.room, item: f.item, qty: f.qty - have, had: have });
    else same++;
  });
  Object.keys(sys).forEach(k => {
    const s = sys[k], f = file[k];
    const left = f ? f.qty : 0;
    if (s.qty > left) gone.push({ floor: s.floor, room: s.room, item: s.item, qty: s.qty - left, had: s.qty,
                                  inZone: !!zones[zone(s.floor, s.room)] });
  });
  const byPlace = (a, b) => (Number(a.floor) - Number(b.floor)) || a.room.localeCompare(b.room, 'ru') || a.item.localeCompare(b.item, 'ru');
  return { add: add.sort(byPlace), gone: gone.sort(byPlace), same };
}

// ---------- Запись ----------

/**
 * b: {add: [{login,item,floor,desk}], moved: [{row,login,item,to:{floor,desk}}],
 *     remove: [{row,login,item,floor,desk,fate:'stock'|'desk'|'place'|'writeoff'|'handover',toFloor,toRoom,toLogin}]}
 */
function reconcileApply_(b, by) {
  const add = b.add || [], moved = b.moved || [], remove = b.remove || [];
  const furnAdd = b.furnAdd || [], furnGone = (b.furnGone || []).filter(x => x.fate && x.fate !== 'keep');
  if (!add.length && !moved.length && !remove.length && !furnAdd.length && !furnGone.length) {
    throw new Error('Нечего записывать — ничего не отмечено.');
  }
  const placeName = (f, r) => 'Этаж ' + f + (r ? ' · ' + r : '');
  const done = { add: 0, moved: 0, stock: 0, place: 0, writeoff: 0, skipped: 0 };
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const catalog = getCatalog_();
    const idOf = name => (findItemByName_(catalog, name) || {}).id || '';
    const { sh, rows: iss, start } = readRows_('ISSUED');
    const s0 = start || 2;
    const c = n => ci_('ISSUED', n);
    const journal = [];
    const now = new Date();
    const st = iss.map(r => [r[c('Статус')]]), dt = iss.map(r => [r[c('Дата сдачи')]]);
    const fl = iss.map(r => [r[c('Этаж')]]), dk = iss.map(r => [r[c('Стол')]]);
    let touchedStatus = false, touchedPlace = false;
    // Строка ещё та же (никто не поменял таблицу, пока смотрели предпросмотр)?
    const rowOk = x => {
      const r = iss[x.row - s0];
      return r && String(r[c('Логин')]).trim().toLowerCase() === String(x.login).toLowerCase() &&
        normalize_(r[c('Позиция')]) === normalize_(x.item) && String(r[c('Статус')]).trim() === ISSUED_STATUS.ACTIVE;
    };

    remove.forEach(x => {
      if (!rowOk(x)) { done.skipped++; return; }
      const i = x.row - s0;
      st[i][0] = ISSUED_STATUS.RETURNED; dt[i][0] = now; touchedStatus = true;
      const base = { id: idOf(x.item), name: x.item, qty: 1, login: x.login, floor: x.floor, desk: x.desk, by, comment: RECON_COMMENT };
      if (x.fate === 'handover') {
        // стол и вещь достались другому сотруднику (его строка добавится в «Добавить»)
        journal.push(Object.assign({}, base, { op: OPS.MOVE, from: PLACE.EMPLOYEE, to: 'Сотрудник ' + (x.toLogin || '') }));
        done.handover = (done.handover || 0) + 1;
      } else if (x.fate === 'stock') {
        journal.push(Object.assign({}, base, { op: OPS.RETURN, from: PLACE.EMPLOYEE, to: PLACE.STOCK }));
        done.stock++;
      } else if (x.fate === 'writeoff') {
        journal.push(Object.assign({}, base, { op: OPS.WRITEOFF, from: PLACE.EMPLOYEE, to: 'Снято с учёта' }));
        done.writeoff++;
      } else {
        // 'desk' — осталось у стола (свободное рабочее место); 'place' — перенесли в указанное место
        const floor = String(x.fate === 'place' ? x.toFloor : x.floor || '').trim();
        const room = x.fate === 'place' ? String(x.toRoom || '').trim() : (x.desk ? 'Рабочее место ' + x.desk : '');
        if (!floor) { st[i][0] = ISSUED_STATUS.ACTIVE; dt[i][0] = ''; done.skipped++; return; }
        upsertFurniture_(floor, room, x.item, 1, 'add', RECON_COMMENT);
        journal.push(Object.assign({}, base, { op: OPS.MOVE, from: PLACE.EMPLOYEE, to: placeName(floor, room) }));
        done.place++;
      }
    });

    moved.forEach(x => {
      if (!rowOk(x)) { done.skipped++; return; }
      const i = x.row - s0;
      fl[i][0] = x.to.floor; dk[i][0] = x.to.desk; touchedPlace = true; done.moved++;
    });

    if (touchedStatus) {
      sh.getRange(s0, c('Статус') + 1 + colOffset_('ISSUED'), st.length, 1).setValues(st);
      sh.getRange(s0, c('Дата сдачи') + 1 + colOffset_('ISSUED'), dt.length, 1).setValues(dt);
    }
    if (touchedPlace) {
      sh.getRange(s0, c('Этаж') + 1 + colOffset_('ISSUED'), fl.length, 1).setValues(fl);
      sh.getRange(s0, c('Стол') + 1 + colOffset_('ISSUED'), dk.length, 1).setValues(dk);
    }

    if (add.length) {
      const w = catalogWriter_();
      const list = add.filter(a => a.login && a.item).map(a => {
        const it = w.ensure({ name: a.item, forEmployees: true });
        journal.push({ op: OPS.INIT_ISSUED, id: it.id, name: it.name, qty: 1, from: PLACE.IMPORT,
                       to: PLACE.EMPLOYEE, login: a.login, floor: a.floor, desk: a.desk, by, comment: RECON_COMMENT });
        return { login: a.login, floor: a.floor, desk: a.desk, format: '', item: it.name, date: now, req: 'сверка' };
      });
      w.flush();
      addIssued_(list);
      done.add = list.length;
    }

    // Мебель по местам: новое — учитываем на месте (склад не меняется); пропавшее — на склад или списать
    if (furnAdd.length || furnGone.length) {
      const w = catalogWriter_();
      const ups = [];
      furnAdd.forEach(x => {
        const qty = Math.floor(Number(x.qty)) || 0;
        if (!(qty > 0) || !String(x.floor).trim()) return;
        const it = w.ensure({ name: x.item });
        ups.push({ floor: String(x.floor).trim(), room: x.room || '', item: it.name, qty, comment: RECON_COMMENT });
        journal.push({ op: OPS.PLACED, id: it.id, name: it.name, qty, from: PLACE.IMPORT,
                       to: placeName(x.floor, x.room), floor: x.floor, by, comment: RECON_COMMENT });
        done.furnAdd = (done.furnAdd || 0) + qty;
      });
      w.flush();
      furnGone.forEach(x => {
        const qty = Math.floor(Number(x.qty)) || 0;
        if (!(qty > 0)) return;
        ups.push({ floor: String(x.floor).trim(), room: x.room || '', item: x.item, qty: -qty });
        const base = { id: idOf(x.item), name: x.item, qty, from: placeName(x.floor, x.room), floor: x.floor, by, comment: RECON_COMMENT };
        if (x.fate === 'stock') { journal.push(Object.assign(base, { op: OPS.RETURN, to: PLACE.STOCK })); done.stock += qty; }
        else { journal.push(Object.assign(base, { op: OPS.WRITEOFF, to: 'Снято с учёта' })); done.writeoff += qty; }
      });
      upsertFurnitureMany_(ups);
      const iQ = ci_('FURNITURE', 'Количество'), iI = ci_('FURNITURE', 'Позиция');
      deleteRowsWhere_('FURNITURE', r => String(r[iI]).trim() && (Number(r[iQ]) || 0) <= 0);
    }

    appendJournal_(journal);
    recalcStock_();
  } finally {
    lock.releaseLock();
  }
  const parts = [];
  if (done.furnAdd) parts.push('мебели на местах учтено ' + done.furnAdd);
  if (done.add) parts.push('добавлено ' + done.add);
  if (done.moved) parts.push('сменили стол ' + done.moved);
  if (done.handover) parts.push('передано другим сотрудникам ' + done.handover);
  if (done.stock) parts.push('вернули на склад ' + done.stock);
  if (done.place) parts.push('оставлено / перенесено на места ' + done.place);
  if (done.writeoff) parts.push('снято с учёта ' + done.writeoff);
  if (done.skipped) parts.push('пропущено ' + done.skipped + ' (строки успели измениться — обновите сверку)');
  return { message: 'Сверка записана: ' + (parts.join(', ') || 'без изменений') + '.' };
}

// ---------- Сопоставление названий ----------
// Если в файле «КРЕСЛО», а на складе «Стулья рабочие», система не заводит новую позицию молча:
// ИИ предлагает соответствие, человек подтверждает в окне загрузки, выбор запоминается.

/** Память сопоставлений: {«название из файла» (нормализованное): «позиция склада»}. */
function getItemAliases_() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('ITEM_ALIASES') || '{}'); }
  catch (e) { return {}; }
}

/** Из окна загрузки: map {«название из файла»: «позиция склада»}. */
function saveItemAliases(map) {
  const all = getItemAliases_();
  Object.keys(map || {}).forEach(k => {
    const v = String(map[k] || '').trim();
    if (k && v) all[normalize_(k)] = v;
  });
  PropertiesService.getScriptProperties().setProperty('ITEM_ALIASES', JSON.stringify(all));
  return Object.keys(all).length;
}

/** Меню → Настройки → «Сбросить запомненные сопоставления». */
function resetItemAliases() {
  const ui = SpreadsheetApp.getUi();
  const all = getItemAliases_();
  const list = Object.keys(all).map(k => k + ' → ' + all[k]);
  if (!list.length) { ui.alert('Запомненных сопоставлений нет.'); return; }
  const r = ui.alert('Сбросить сопоставления?', 'Сейчас запомнено:\n' + list.slice(0, 30).join('\n') +
    (list.length > 30 ? '\n…и ещё ' + (list.length - 30) : '') + '\n\nПосле сброса система снова будет спрашивать.', ui.ButtonSet.YES_NO);
  if (r !== ui.Button.YES) return;
  PropertiesService.getScriptProperties().deleteProperty('ITEM_ALIASES');
  ss_().toast('Сопоставления сброшены');
}

/**
 * Незнакомые названия из предпросмотра + подсказка ИИ, чему они соответствуют.
 * Возвращает {unknown: [{name, count, suggestion}], catalog: [названия склада]}.
 */
function collectUnknown_(sections) {
  const map = {};
  Object.keys(sections).forEach(k => sections[k].forEach(r => {
    if (!r.unknown || !r.ok) return;
    const n = String(r.data['name' in r.data ? 'name' : 'item']);
    const nk = normalize_(n);
    (map[nk] = map[nk] || { name: n, count: 0, suggestion: '' }).count++;
  }));
  const list = Object.keys(map).map(k => map[k]).sort((a, b) => b.count - a.count);
  if (!list.length) return { unknown: [], catalog: [] };
  const catalog = getCatalog_().map(i => i.name);
  if (catalog.length && PropertiesService.getScriptProperties().getProperty('AI_API_KEY')) {
    try {
      const sugg = aiSuggestMatches_(list.map(x => x.name), catalog);
      list.forEach(x => {
        const s = sugg[x.name];
        x.suggestion = (s && catalog.find(c => normalize_(c) === normalize_(s))) || '';
      });
    } catch (e) { console.warn('Подсказки ИИ не получены: ' + e.message); }
  }
  return { unknown: list, catalog };
}

/** Спрашиваем ИИ: какой позиции склада соответствует каждое название. Только подсказка — решает человек. */
function aiSuggestMatches_(names, catalog) {
  const prompt =
    'Ты помогаешь вести учёт мебели и аксессуаров в офисе.\n' +
    'Позиции склада: ' + JSON.stringify(catalog) + '\n' +
    'Названия из загружаемого файла: ' + JSON.stringify(names.slice(0, 100)) + '\n\n' +
    'Для каждого названия из файла укажи позицию склада, которая обозначает ТОТ ЖЕ предмет: ' +
    'синоним, другое написание, сокращение, число (ед./мн.), регистр. Например, «кресло» и «стулья рабочие» — ' +
    'это одно и то же, если речь о рабочем месте. Если уверенного соответствия нет — пустая строка.\n' +
    'Ответ — только JSON-объект {"название из файла": "позиция склада или пусто"}, без пояснений.';
  const text = callAI_(prompt, null);
  const clean = String(text || '').replace(/```(?:json)?/gi, '').trim();
  const s = clean.indexOf('{'), e = clean.lastIndexOf('}');
  if (s < 0 || e <= s) return {};
  try { return JSON.parse(clean.slice(s, e + 1)); } catch (err) { return {}; }
}

// ---------- ИИ ----------

const AI_FIELD_HINTS = {
  stock: '"name" — название предмета; "category" — категория; "qty" — количество числом; ' +
         '"forEmployees" — "да"/"нет", выдаётся ли сотрудникам; "audience" — "Офисный" или "Офисный + гибридный"; "min" — минимальный остаток.',
  issued: '"login" — логин или ФИО сотрудника, как в файле; "item" — что выдано; "floor" — этаж числом; "desk" — номер стола; ' +
          '"format" — "Офисный"/"Гибридный"/"Удалённый"; "date" — дата ДД.ММ.ГГГГ. Один предмет — один объект.',
  furniture: '"floor" — этаж числом; "room" — помещение/зона/кабинет; "item" — вид мебели; "qty" — количество числом.'
};

const TRUNCATED = '<<TRUNCATED>>';

/** Порядок значений в компактном ответе ИИ: [значение1, значение2, ...] вместо объектов. */
function aiColumns_(key) { return IMPORT_TARGETS[key].fields.map(f => f.key); }

/**
 * Просим ИИ перенести ВСЁ из файла, без отбрасывания строк.
 * target='auto' — ИИ сам решает, в какой раздел класть строку.
 * rows — строки таблицы (в т.ч. текст PDF, разобранный в браузере); file — скан/фото, pages — число страниц.
 */
function aiExtract_(target, rows, file, pages, range) {
  const keys = target === 'auto' ? Object.keys(IMPORT_TARGETS) : [target];
  const catalog = getCatalog_().map(i => i.name);
  const intro =
    'Перенеси данные из файла учёта офиса (мебель, аксессуары, кому что выдано) в JSON.\n\n' +
    'Разделы и порядок значений в строке:\n' +
    keys.map(k => '- "' + k + '" (' + IMPORT_TARGETS[k].title + '): [' + aiColumns_(k).join(', ') + ']\n  ' + AI_FIELD_HINTS[k]).join('\n') + '\n\n' +
    (keys.length > 1
      ? 'Куда класть строку:\n' +
        '- есть логин/ФИО сотрудника ИЛИ номер рабочего стола (число вроде 73645, 12А) — "issued". ' +
        'Номер стола пиши в поле "desk", а НЕ в "room". Если логина нет — "login" оставь "" (это свободное рабочее место);\n' +
        '- "furniture" — только общие зоны без сотрудника и без номера стола: кухня, лаунж, переговорная, ресепшен, коридор;\n' +
        '- иначе (просто перечень предметов с количеством) — "stock".\n'
      : '') +
    'Правила:\n' +
    '- Каждая строка — МАССИВ значений РОВНО в указанном порядке и РОВНО той длины, сколько полей у раздела (не объект). ' +
    'Нет значения — пиши "" на его месте, не пропускай и не сдвигай поля.\n' +
    '- Поле предмета ("item"/"name") — всегда название вещи словами (Стол, Монитор), никогда не число: этаж и номер стола — в своих полях.\n' +
    '- Если в одной строке файла у человека несколько предметов (например, колонки «Стол», «Кресло», «Монитор») — сделай отдельную строку на каждый предмет.\n' +
    '- Таблица рабочих мест: колонки login / этаж / № стола, дальше колонки-предметы с «+» в ячейках. Каждая «+» — отдельная строка "issued" ' +
    'с предметом из заголовка колонки; плюс строка «Стол рабочий» или «Стол подъемный» по типу стола; у обычного стола login оставь пустым "" — он принадлежит месту. Пустой login — оставь "" (свободное место), строку не пропускай.\n' +
    '- Перенеси ВСЕ строки с предметами. НЕ пропускай строку из-за того, что каких-то полей нет.\n' +
    '- Пропускай только пустые строки, заголовки и строки «Итого».\n' +
    '- Значения бери как в файле, ничего не выдумывай. Пиши коротко, без пояснений.\n' +
    (catalog.length ? '- Если предмет явно совпадает с позицией каталога, пиши название как в каталоге: ' + JSON.stringify(catalog) + '\n' : '') +
    '- Ответ — только JSON-объект вида {' + keys.map(k => '"' + k + '": [[...], ...]').join(', ') + '}.\n\n';

  const out = {};
  const merge = obj => keys.forEach(k => { if (obj[k] && obj[k].length) out[k] = (out[k] || []).concat(obj[k]); });
  const started = Date.now();
  const timeCheck = () => {
    if (Date.now() - started > 300000) throw new Error('Файл слишком большой для одного раза (больше 5 минут обработки). Разбейте его на части.');
  };

  if (file) {
    // Скан/фото: читаем по диапазонам страниц; если ответ оборвался — делим диапазон пополам
    const run = (from, to) => {
      timeCheck();
      const scope = pages > 1 ? ' Обработай ТОЛЬКО страницы с ' + from + ' по ' + to + '.' : '';
      const text = callAI_(intro + 'Данные — во вложенном файле «' + (file.name || 'файл') + '».' + scope, file);
      if (text.indexOf(TRUNCATED) === 0) {
        if (to > from) { const mid = Math.floor((from + to) / 2); run(from, mid); run(mid + 1, to); return; }
        merge(parseAiJson_(text.slice(TRUNCATED.length), keys, true)); // спасаем, что успело прийти
        return;
      }
      out._raw = text;
      merge(parseAiJson_(text, keys));
    };
    if (range) { run(range.from, range.to); return out; }
    const n = Math.max(1, Number(pages) || 1);
    for (let p = 1; p <= n; p += 5) run(p, Math.min(n, p + 4));
    return out;
  }

  const header = rows[0];
  const toTsv = list => list.map(r => r.map(c => String(c).replace(/\t|\n/g, ' ')).join('\t')).join('\n');
  const run = part => {
    timeCheck();
    const text = callAI_(intro + 'Первая строка может быть заголовками: ' + header.join('\t') + '\nДанные (TSV):\n' + toTsv(part), null);
    if (text.indexOf(TRUNCATED) === 0) {
      if (part.length > 5) { const mid = Math.ceil(part.length / 2); run(part.slice(0, mid)); run(part.slice(mid)); return; }
      merge(parseAiJson_(text.slice(TRUNCATED.length), keys, true));
      return;
    }
    out._raw = text;
    merge(parseAiJson_(text, keys));
  };
  const CHUNK = 60;
  for (let i = 0; i < rows.length; i += CHUNK) run(rows.slice(i, i + CHUNK));
  return out;
}

/**
 * Разбирает ответ ИИ. Строки могут быть массивами (компактно) или объектами.
 * partial=true — ответ оборван: берём все целые строки, что успели прийти.
 */
function parseAiJson_(text, keys, partial) {
  let clean = String(text || '').replace(/```(?:json)?/gi, '').trim();
  let val = null;
  try { val = JSON.parse(clean); } catch (e) {
    const s = clean.search(/[\[{]/), e2 = Math.max(clean.lastIndexOf('}'), clean.lastIndexOf(']'));
    if (s >= 0 && e2 > s) { try { val = JSON.parse(clean.slice(s, e2 + 1)); } catch (e3) { val = null; } }
  }
  if (val === null) {
    if (!partial) throw new Error('ИИ ответил не в формате JSON: ' + clean.slice(0, 200));
    val = salvage_(clean, keys);
  }

  let o = {};
  if (Array.isArray(val)) o[keys[0]] = val;
  else {
    keys.forEach(k => { if (Array.isArray(val[k])) o[k] = val[k]; });
    if (!Object.keys(o).length && keys.length === 1) {
      const arr = Object.values(val).find(Array.isArray);
      if (arr) o[keys[0]] = arr;
    }
  }
  Object.keys(o).forEach(k => {
    const cols = aiColumns_(k);
    o[k] = o[k].map(r => {
      if (!Array.isArray(r)) return r;
      const obj = {};
      cols.forEach((c, i) => { obj[c] = r[i] == null ? '' : r[i]; });
      return obj;
    });
  });
  return o;
}

/** Достаёт целые строки-массивы из оборванного ответа по каждому разделу. */
function salvage_(text, keys) {
  const res = {};
  keys.forEach(k => {
    const at = text.indexOf('"' + k + '"');
    if (at < 0) return;
    const nextKey = keys.map(x => text.indexOf('"' + x + '"', at + 1)).filter(i => i > at);
    const chunk = text.slice(at, nextKey.length ? Math.min.apply(null, nextKey) : text.length);
    const rows = chunk.match(/\[(?:"(?:[^"\\]|\\.)*"|[^\[\]"])*\]/g) || [];
    res[k] = rows.map(r => { try { return JSON.parse(r); } catch (e) { return null; } }).filter(Array.isArray);
  });
  return res;
}

/**
 * Вызов ИИ. file: {mimeType, data(base64)} — необязательно.
 * Провайдер: свойство AI_PROVIDER = gemini (по умолчанию) | anthropic | yandex.
 */
function callAI_(prompt, file, opts) {
  const p = PropertiesService.getScriptProperties();
  const provider = (p.getProperty('AI_PROVIDER') || 'gemini').toLowerCase().trim();
  const key = p.getProperty('AI_API_KEY');
  if (!key) throw new Error('ИИ не настроен: меню → Настройки → Настройки ИИ');
  const post = (url, headers, body) => UrlFetchApp.fetch(url, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers, payload: JSON.stringify(body)
  });
  const parse = (res, name) => {
    let j = null;
    try { j = JSON.parse(res.getContentText()); } catch (e) { /* не JSON */ }
    if (res.getResponseCode() !== 200) {
      const m = j && j.error ? (j.error.message || JSON.stringify(j.error)) : res.getContentText().slice(0, 300);
      throw new Error(name + ' (' + res.getResponseCode() + '): ' + m);
    }
    return j;
  };

  if (provider === 'gemini' || provider === 'google') {
    const model = p.getProperty('AI_MODEL') || 'gemini-flash-latest';
    const parts = [{ text: prompt }];
    if (file) parts.push({ inline_data: { mime_type: file.mimeType, data: file.data } });
    const models = [model].concat(String(p.getProperty('AI_FALLBACK_MODEL') || 'gemini-flash-lite-latest')
      .split(',').map(x => x.trim()).filter(x => x && x !== model));
    const body = cfg => ({ contents: [{ role: 'user', parts }],
      generationConfig: Object.assign({ temperature: 0.1, responseMimeType: 'application/json', maxOutputTokens: 65536 }, cfg) });
    const BUSY = [429, 500, 502, 503, 504];
    let res = null;
    // Перегрузка у Google обычно на секунды: пробуем ещё раз с паузой, потом переходим на запасную модель
    outer:
    for (const m of models) {
      const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(m) + ':generateContent';
      for (const wait of (opts && opts.quick ? [0, 2000] : [0, 3000, 8000, 15000])) {
        if (wait) Utilities.sleep(wait);
        // «Размышления» модели съедают лимит ответа — для переноса данных они не нужны
        res = post(url, { 'x-goog-api-key': key }, body({ thinkingConfig: { thinkingBudget: 0 } }));
        if (res.getResponseCode() === 400) res = post(url, { 'x-goog-api-key': key }, body({ thinkingConfig: { thinkingLevel: 'low' } }));
        if (res.getResponseCode() === 400) res = post(url, { 'x-goog-api-key': key }, body({}));
        if (BUSY.indexOf(res.getResponseCode()) < 0) break outer;
      }
    }
    if (BUSY.indexOf(res.getResponseCode()) >= 0) {
      throw new Error('Gemini сейчас перегружен (' + res.getResponseCode() + '), повторные попытки не помогли. Попробуйте через несколько минут.');
    }
    const j = parse(res, 'Gemini');
    const cand = j.candidates && j.candidates[0];
    if (!cand || !cand.content || !cand.content.parts) {
      const why = (cand && cand.finishReason) || (j.promptFeedback && j.promptFeedback.blockReason) || 'пустой ответ';
      throw new Error('Gemini не вернул данные: ' + why);
    }
    const text = cand.content.parts.filter(x => !x.thought).map(x => x.text || '').join('');
    return cand.finishReason === 'MAX_TOKENS' ? TRUNCATED + text : text;
  }

  if (provider === 'yandex') {
    if (file) throw new Error('YandexGPT не читает PDF и картинки. Используйте Gemini или загрузите таблицу.');
    const folder = p.getProperty('YANDEX_FOLDER_ID');
    const model = p.getProperty('AI_MODEL') || 'yandexgpt/latest';
    const j = parse(post('https://llm.api.cloud.yandex.net/foundationModels/v1/completion',
      { Authorization: 'Api-Key ' + key, 'x-folder-id': folder },
      { modelUri: 'gpt://' + folder + '/' + model,
        completionOptions: { stream: false, temperature: 0.1, maxTokens: '8000' },
        messages: [{ role: 'user', text: prompt }] }), 'YandexGPT');
    return j.result.alternatives[0].message.text;
  }

  if (provider === 'anthropic' || provider === 'claude') {
    const content = [];
    if (file) {
      content.push(file.mimeType === 'application/pdf'
        ? { type: 'document', source: { type: 'base64', media_type: file.mimeType, data: file.data } }
        : { type: 'image', source: { type: 'base64', media_type: file.mimeType, data: file.data } });
    }
    content.push({ type: 'text', text: prompt });
    const j = parse(post('https://api.anthropic.com/v1/messages',
      { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      { model: p.getProperty('AI_MODEL') || 'claude-sonnet-5-5', max_tokens: 8000,
        messages: [{ role: 'user', content }] }), 'Claude API');
    const text = j.content.map(c => c.text || '').join('');
    return j.stop_reason === 'max_tokens' ? TRUNCATED + text : text;
  }

  throw new Error('Неизвестный провайдер ИИ «' + provider + '». Укажите gemini, anthropic или yandex.');
}

// ===================== Operations.gs =====================
/**
 * Ручные операции со складом (поступление, списание, корректировка, установка в офис)
 * и работа с категориями.
 */

function showOperationDialog() {
  const html = HtmlService.createHtmlOutputFromFile('OperationDialog').setWidth(460).setHeight(560);
  SpreadsheetApp.getUi().showModalDialog(html, 'Операция со складом');
}

function getOperationMeta() {
  return {
    items: getCatalog_().map(i => ({ name: i.name, stock: i.inStock, available: i.available })),
    categories: getCategories_(),
    floors: getFloorsCount_()
  };
}

/**
 * o: {type, item, newItem:{name, category, forEmployees, audience}, qty, sign, comment, by,
 *     places: [{floor, room, qty}]  — установка сразу на несколько этажей (сайт),
 *     floor, room                   — установка на один этаж (окно в таблице),
 *     inPlace                       — мебель уже стоит в офисе: занести в учёт, со склада не списывать}
 * type: in | writeoff | adjust | install
 */
function manualOperation(o) {
  const qty = Math.floor(Number(o.qty));
  // для установки количество задаётся по этажам (places), для остальных — общее
  let places = (Array.isArray(o.places) ? o.places : []).map(p => ({
    floor: String(p.floor == null ? '' : p.floor).trim(), room: String(p.room || '').trim(), qty: Math.floor(Number(p.qty))
  })).filter(p => p.floor && p.qty > 0);
  if (o.type === 'install' && !places.length) {
    if (!o.floor) throw new Error('Укажите этаж и количество');
    places = [{ floor: String(o.floor), room: String(o.room || '').trim(), qty }];
  }
  const total = o.type === 'install' ? places.reduce((s, p) => s + p.qty, 0) : qty;
  if (!(total > 0)) throw new Error('Укажите количество больше нуля');
  const by = o.by || Session.getActiveUser().getEmail() || 'таблица';
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  let msg, itemName;
  try {
    recalcStock_();
    const w = catalogWriter_();
    let it;
    if (o.newItem && o.newItem.name) {
      if (findItemByName_(w.catalog, o.newItem.name)) throw new Error('Такая позиция уже есть — выберите её из списка');
      const category = o.newItem.category ? ensureCategory_(o.newItem.category) : '';
      it = w.ensure({ name: o.newItem.name, category, forEmployees: !!o.newItem.forEmployees, audience: o.newItem.audience });
      w.flush();
    } else {
      it = findItemByName_(w.catalog, o.item);
      if (!it) throw new Error('Выберите позицию');
    }
    itemName = it.name;
    const base = { id: it.id, name: it.name, qty, by, comment: o.comment || '' };
    const needStock = () => {
      if (it.inStock < total) throw new Error(`На складе только ${it.inStock} шт. позиции «${it.name}»`);
    };

    if (o.type === 'in') {
      appendJournal_([Object.assign({ op: OPS.IN, from: PLACE.SUPPLIER, to: PLACE.STOCK }, base)]);
      msg = `Поступление: ${it.name}, +${qty} шт.`;
    } else if (o.type === 'writeoff') {
      needStock();
      appendJournal_([Object.assign({ op: OPS.WRITEOFF, from: PLACE.STOCK, to: PLACE.WRITEOFF }, base)]);
      msg = `Списано: ${it.name}, ${qty} шт.`;
    } else if (o.type === 'adjust') {
      if (o.sign === '-') {
        needStock();
        appendJournal_([Object.assign({ op: OPS.ADJ, from: PLACE.STOCK, to: PLACE.INVENTORY }, base)]);
      } else {
        appendJournal_([Object.assign({ op: OPS.ADJ, from: PLACE.INVENTORY, to: PLACE.STOCK }, base)]);
      }
      msg = `Корректировка: ${it.name}, ${o.sign === '-' ? '−' : '+'}${qty} шт.`;
    } else if (o.type === 'install') {
      const inPlace = !!o.inPlace;
      if (!inPlace) needStock();
      appendJournal_(places.map(p => Object.assign({}, base, {
        op: inPlace ? OPS.PLACED : OPS.INSTALL, from: inPlace ? PLACE.INVENTORY : PLACE.STOCK, to: PLACE.OFFICE,
        qty: p.qty, floor: p.floor, comment: [p.room, o.comment].filter(Boolean).join('; ')
      })));
      upsertFurnitureMany_(places.map(p => ({ floor: p.floor, room: p.room, item: it.name, qty: p.qty, mode: 'add', comment: '' })));
      msg = (inPlace ? 'Учтено на местах: ' : 'Установлено: ') + it.name + ', ' + total + ' шт. → ' +
        places.map(p => 'этаж ' + p.floor + (p.room ? ' (' + p.room + ')' : '') + ': ' + p.qty).join(', ');
    } else {
      throw new Error('Неизвестная операция');
    }
    recalcStock_();
  } finally {
    lock.releaseLock();
  }
  try { syncFormCatalog_(); } catch (e) { console.warn(e); }
  try { if (o.type !== 'in') alertLowStock_([itemName]); } catch (e) { console.warn(e); }
  return msg;
}

function promptAddCategory() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Новая категория', 'Название категории:', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const name = r.getResponseText().trim();
  if (!name) return;
  const before = getCategories_();
  const exists = before.some(c => normalize_(c) === normalize_(name));
  const saved = ensureCategory_(name, before);
  ss_().toast(exists ? 'Такая категория уже есть' : 'Категория «' + saved + '» добавлена');
}

/** Категория, вписанная прямо на «Складе», сама добавляется в список. */
function onCatalogEdit_(range) {
  const col = ci_('CATALOG', 'Категория') + 1;
  if (range.getRow() < 2 || col < range.getColumn() || col > range.getLastColumn()) return;
  const typed = range.getSheet().getRange(range.getRow(), col, range.getNumRows(), 1).getValues()
    .map(r => String(r[0]).trim()).filter(String);
  const saved = getSavedCategories_();
  const known = new Set(saved.map(normalize_));
  const added = [];
  typed.forEach(c => { if (!known.has(normalize_(c))) { known.add(normalize_(c)); added.push(c); } });
  if (added.length) saveCategories_(saved.concat(added));
}


// ===================== Journal.gs =====================
/**
 * Веб-страница «Журнал»: поиск по журналу операций, группировка по дням.
 * Данные остаются на листе «Журнал» — страница только читает их.
 * Открывается из меню таблицы. Дополнительно доступна по секретной ссылке веб-приложения (необязательно).
 */

const JOURNAL_PAGE_SIZE = 300;

/** Меню → «Журнал: поиск». Открывает журнал большим окном прямо в таблице. */
function openJournalPage() {
  const t = HtmlService.createTemplateFromFile('JournalPage');
  t.key = journalKey_();
  t.office = String(getSetting_('Название офиса') || '');
  SpreadsheetApp.getUi().showModelessDialog(t.evaluate().setWidth(1200).setHeight(800), 'Журнал операций');
}

/** Меню → «Журнал: сменить ссылку». Старая ссылка перестаёт работать. */
function resetJournalKey() {
  PropertiesService.getScriptProperties().deleteProperty('JOURNAL_KEY');
  journalKey_();
  ss_().toast('Старая ссылка на журнал больше не работает');
}

function journalKey_() {
  const p = PropertiesService.getScriptProperties();
  let k = p.getProperty('JOURNAL_KEY');
  if (!k) {
    k = Utilities.getUuid().replace(/-/g, '');
    p.setProperty('JOURNAL_KEY', k);
  }
  return k;
}

function checkJournalKey_(key) {
  const k = PropertiesService.getScriptProperties().getProperty('JOURNAL_KEY');
  if (!k || String(key) !== k) throw new Error('Ссылка недействительна. Получите новую в таблице: меню → «Журнал: поиск».');
}

/** Вызывается из doGet при ?page=journal. */
function journalPage_(e) {
  try { checkJournalKey_(e.parameter.key); } catch (err) {
    return ContentService.createTextOutput(err.message);
  }
  const t = HtmlService.createTemplateFromFile('JournalPage');
  t.key = e.parameter.key;
  t.office = String(getSetting_('Название офиса') || '');
  return t.evaluate().setTitle('Журнал ТМЦ').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * f: {q, op, from, to, offset}  (from/to — 'yyyy-mm-dd')
 * Возвращает {rows, total, offset, ops, sums}. Новые записи сверху.
 */
function searchJournal(key, f) {
  checkJournalKey_(key);
  return searchJournal_(f);
}

/** Сам поиск — для окна в таблице и для сайта ТМЦ. */
function searchJournal_(f) {
  f = f || {};
  const tz = Session.getScriptTimeZone();
  const H = HEADERS.JOURNAL;
  const iDate = ci_('JOURNAL', 'Дата'), iOp = ci_('JOURNAL', 'Операция'), iQ = ci_('JOURNAL', 'Кол-во');
  const words = normalize_(f.q).split(' ').filter(String);
  const from = f.from || '', to = f.to || '';
  const ops = {};
  const found = [];

  readRows_('JOURNAL').rows.forEach(r => {
    if (!r[iOp] && !r[iDate]) return;
    ops[r[iOp]] = true;
    const d = r[iDate] instanceof Date ? r[iDate] : parseDate_(r[iDate]);
    const day = Utilities.formatDate(d, tz, 'yyyy-MM-dd');
    if (from && day < from) return;
    if (to && day > to) return;
    if (f.op && r[iOp] !== f.op) return;
    if (words.length) {
      const text = normalize_(r.join(' '));
      if (!words.every(w => text.indexOf(w) >= 0)) return;
    }
    const o = { ts: d.getTime(), day, time: Utilities.formatDate(d, tz, 'HH:mm') };
    H.forEach((h, i) => { if (i !== iDate) o[h] = r[i] instanceof Date ? Utilities.formatDate(r[i], tz, 'dd.MM.yyyy') : r[i]; });
    found.push(o);
  });

  found.sort((a, b) => b.ts - a.ts);
  const sums = {};
  found.forEach(o => { sums[o['Операция']] = (sums[o['Операция']] || 0) + (Number(o['Кол-во']) || 0); });
  const offset = Math.max(0, Number(f.offset) || 0);
  return {
    rows: found.slice(offset, offset + JOURNAL_PAGE_SIZE),
    total: found.length,
    offset,
    ops: Object.keys(ops).filter(String).sort(),
    sums
  };
}


// ===================== Api.gs =====================
/**
 * Шлюз для сайта ТМЦ (GitHub Pages) и для триггера Трекера.
 * Сайт шлёт POST с телом {action, token?, ...}; ответ — JSON {ok, data} или {ok:false, error}.
 *
 * Открытые действия — для формы сотрудников: ping, formMeta, submitRequest, login.
 * Остальные — только с токеном, который выдаётся после входа по паролю офиса.
 * Таблица остаётся базой данных: шлюз вызывает те же функции, что меню и Telegram.
 */

const API_TOKEN_HOURS = 12;

// ---------- Вход и ответ ----------

function apiResponse_(body) {
  let out;
  try {
    if (!PropertiesService.getScriptProperties().getProperty('SS_ID')) {
      throw new Error('Скрипт ещё не настроен: откройте таблицу и запустите «1. Первичная настройка».');
    }
    const pub = API_PUBLIC[body.action];
    const adm = API_ADMIN[body.action];
    if (!pub && !adm) throw new Error('Неизвестное действие: ' + body.action);
    let user = null;
    if (adm) {
      user = checkToken_(body.token);
      const need = ROLE_NEEDED[body.action];
      if (need && need.indexOf(user.role) < 0) throw new Error('Нет прав на это действие.');
      useOffice_(pickOffice_(user, body.office));          // офис запроса — Access.gs
    } else if (body.office) {
      const o = officeByCode_(body.office);
      if (!o) throw new Error('Офис не найден. Обновите страницу.');
      useOffice_(o);
    }
    out = { ok: true, data: (pub || adm)(body, user) };
  } catch (e) {
    out = { ok: false, error: e.message, auth: !!e.auth };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function authError_(msg) {
  const e = new Error(msg);
  e.auth = true;
  return e;
}

// ---------- Пароль офиса и токены ----------

function sha256_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)
    .map(b => ('0' + (b & 0xff).toString(16)).slice(-2)).join('');
}

/** Меню → Настройки → «Пароль сайта ТМЦ». Хранится только хеш; смена пароля выкидывает всех с сайта. */
function promptSitePassword() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Пароль сайта ТМЦ',
    'Придумайте пароль для входа ответственных на сайт (не короче 6 символов).\n' +
    'После смены пароля все, кто вошёл раньше, должны будут войти заново.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const pass = r.getResponseText().trim();
  if (pass.length < 6) { ui.alert('Пароль слишком короткий — нужно хотя бы 6 символов.'); return; }
  setOfficePassword_(pass);
  ui.alert('Пароль сохранён. Передайте его ответственным этого офиса.');
}

/** extra: {o: коды офисов или '*', r: 'admin'|'office', m: почта} — Access.gs. */
function makeToken_(name, extra) {
  const secret = siteSecret_();
  const payload = Utilities.base64EncodeWebSafe(JSON.stringify(Object.assign({ n: name, e: Date.now() + API_TOKEN_HOURS * 3600e3 }, extra || {})),
    Utilities.Charset.UTF_8);
  const sig = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(payload, secret));
  return payload + '.' + sig;
}

function checkToken_(token) {
  const secret = PropertiesService.getScriptProperties().getProperty('SITE_SECRET');
  const parts = String(token || '').split('.');
  if (!secret || parts.length !== 2) throw authError_('Войдите на сайт заново.');
  const sig = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(parts[0], secret));
  if (sig !== parts[1]) throw authError_('Войдите на сайт заново.');
  let data;
  try { data = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString('UTF-8')); }
  catch (e) { throw authError_('Войдите на сайт заново.'); }
  if (!data.e || data.e < Date.now()) throw authError_('Сессия истекла — войдите заново.');
  if (data.k) {   // вход по личному коду: код не отозван и не заменён
    const info = codeInfo_(data.m);
    if (!info || info.id !== data.k) throw authError_('Код входа отозван — войдите заново.');
  }
  return { name: String(data.n || 'сайт'), role: ['admin', 'manager', 'om', 'wh'].indexOf(data.r) >= 0 ? data.r : 'wh',
           offices: data.o === '*' ? '*' : (Array.isArray(data.o) ? data.o : null), email: data.m || '' };
}

// ---------- Открытые действия ----------

const API_PUBLIC = {
  ping: () => ({ office: String(getSetting_('Название офиса') || '') }),

  /** Всё, что нужно форме заявки: этажи и списки позиций. */
  formMeta: () => {
    const lists = formItemLists_();
    return {
      office: String(getSetting_('Название офиса') || ''),
      floors: getFloorsCount_(),
      items: lists,
      reasons: RETURN_REASONS,
      formats: [FORMAT.OFFICE, FORMAT.HYBRID, FORMAT.REMOTE],
      categories: [EMP_CATEGORY.STAFF, EMP_CATEGORY.CONSULTANT, EMP_CATEGORY.KPB],
      queue: queueInfo_(new Date()),
      season: seasonInfo_(new Date())
    };
  },

  /** Заявка от сотрудника. Те же правила, что были в Google Форме. */
  submitRequest: (b) => {
    const d = b.request || {};
    if (d.website) throw new Error('Заявка не принята.');                 // скрытое поле-ловушка для ботов
    const login = String(d.login || '').trim().toLowerCase().replace(/^@/, '');
    if (!/^[a-z0-9.\-]{2,40}$/.test(login)) throw new Error('Логин — латинские буквы, цифры, точка и дефис, без @.');
    if (d.category !== EMP_CATEGORY.STAFF) {
      throw new Error('Для консультантов и сотрудников КПБ выдача через форму не предусмотрена. Обратитесь к ответственному в офисе.');
    }
    const floor = parseInt(d.floor, 10);
    if (!(floor >= 1 && floor <= getFloorsCount_())) throw new Error('Выберите этаж.');
    const desk = String(d.desk || '').trim();
    if (!/^[0-9A-Za-zА-Яа-яЁё.\-\/]{1,10}$/.test(desk)) throw new Error('Номер стола — до 10 символов, например 12 или 12А.');

    const lists = formItemLists_();
    let allowed, format = '', reason = '', newFormat = '';
    if (d.action === ACTION.ORDER) {
      format = d.format;
      if (format === FORMAT.REMOTE) throw new Error('Для удалённого формата выдача не предусмотрена.');
      if (format === FORMAT.OFFICE) allowed = lists.office;
      else if (format === FORMAT.HYBRID) allowed = lists.hybrid;
      else throw new Error('Выберите формат работы.');
    } else if (d.action === ACTION.RETURN) {
      allowed = lists.ret;
      reason = d.reason;
      if (RETURN_REASONS.indexOf(reason) < 0) throw new Error('Выберите причину сдачи.');
      newFormat = [FORMAT.OFFICE, FORMAT.HYBRID, FORMAT.REMOTE].indexOf(d.newFormat) >= 0 ? d.newFormat : '';
    } else {
      throw new Error('Выберите, что хотите сделать: заказать или сдать.');
    }
    const ok = new Set(allowed.map(normalize_));
    const items = (Array.isArray(d.items) ? d.items : []).map(s => String(s).trim()).filter(s => ok.has(normalize_(s)));
    if (!items.length) throw new Error('Отметьте хотя бы одну позицию.');
    if (d.action === ACTION.ORDER && items.some(isLiftDesk_) && !d.liftAck) {
      throw new Error('Подъёмный стол выдаётся только по справке: отметьте «Да, у меня есть справка и согласование в helpy».');
    }
    // 1 и 3 квартал: заявки на всё, кроме растений, — только в очередь, сотрудник должен это подтвердить
    if (d.action === ACTION.ORDER && queueInfo_(new Date()).active && !d.queueAck) {
      const seasonal = new Set(lists.seasonal.map(normalize_));
      if (items.some(n => !seasonal.has(normalize_(n)))) {
        throw new Error('Отметьте «Да, я прочитал(а) и хочу встать в очередь».');
      }
    }

    // Не больше одной заявки с одного логина за минуту — защита от двойного нажатия
    const cache = CacheService.getScriptCache();
    if (cache.get('req_' + login)) throw new Error('Заявка с этим логином только что отправлена. Подождите минуту.');
    cache.put('req_' + login, '1', 60);

    const id = createRequest_({ date: new Date(), login, floor, desk, action: d.action, format, items, reason, newFormat });
    return { id };
  },

  /** Вход ответственного: пароль офиса + имя (чтобы в журнале было видно, кто провёл). */
  /** Вход по паролю офиса (у каждого офиса свой — officeProp_). */
  login: (b) => {
    const p = PropertiesService.getScriptProperties();
    const hash = p.getProperty(officeProp_('SITE_PASS_HASH'));
    if (!hash) throw new Error('Пароль этого офиса ещё не задан — его задаёт системный администратор.');
    const cache = CacheService.getScriptCache();
    const failKey = officeProp_('login_fails');
    const fails = Number(cache.get(failKey) || 0);
    if (fails >= 10) throw new Error('Слишком много неверных попыток. Попробуйте через 10 минут.');
    if (sha256_(p.getProperty(officeProp_('SITE_PASS_SALT')) + String(b.password || '')) !== hash) {
      cache.put(failKey, String(fails + 1), 600);
      throw new Error('Неверный пароль.');
    }
    const name = String(b.name || '').trim().slice(0, 60);
    if (!name) throw new Error('Укажите своё имя — оно попадёт в журнал операций.');
    const code = currentOfficeCode_();
    return { token: makeToken_(name, { o: [code], r: 'wh' }), name, role: 'wh',
             offices: officesInfo_([code]), office: String(getSetting_('Название офиса') || '') };
  },

  /** Список офисов для входа (только названия). */
  offices: () => listOffices_().filter(o => o.active).map(o => ({ id: o.code, name: o.name })),

  /** Вход по корпоративной почте (сайт открыт из Apps Script) — Access.gs. */
  emailLogin: () => emailLogin_(),

  /** Вход по личному коду (Google-аккаунт вне организации) — Access.gs. */
  codeLogin: (b) => codeLogin_(b),

  /** Вход по почте с кодом из письма (MailLogin.gs — только на внешнем стенде). */
  mailCodeSend: (b) => { if (typeof mailCodeSend_ !== 'function') throw new Error('Вход по почте здесь не включён.'); return mailCodeSend_(b); },
  mailCodeLogin: (b) => { if (typeof mailCodeLogin_ !== 'function') throw new Error('Вход по почте здесь не включён.'); return mailCodeLogin_(b); },

  /** Триггер очереди Трекера (Tracker.gs). Защищён ключом TRACKER_SECRET. */
  tracker: (b) => trackerWebhook_(b),

  /** Мост (Bridge.gs): корпоративный скрипт забирает тикеты из личного. Защищено ключом BRIDGE_SECRET. */
  bridgePull: (b) => bridgePull_(b),
  bridgeAck: (b) => bridgeAck_(b)
};

// ---------- Действия ответственных ----------

function requestFromRow_(r) {
  const g = n => r[ci_('REQUESTS', n)];
  return {
    id: String(g('№')), date: g('Дата'), login: g('Логин'), floor: g('Этаж'), room: String(g('Кабинет') || ''), desk: String(g('Стол')),
    action: g('Действие'), format: g('Формат работы'),
    items: String(g('Позиции') || '').split('\n').map(s => s.trim()).filter(String),
    reason: g('Причина сдачи'), newFormat: g('Новый формат'),
    checks: String(g('Проверки') || '').split('\n').filter(String),
    status: g('Статус'), by: g('Ответственный'), taken: g('Взята в работу'), closed: g('Закрыта'),
    rejectReason: g('Причина отклонения')
  };
}

const API_ADMIN = {
  // ---- Системный администратор (Access.gs; проверка роли — ADMIN_ONLY в apiResponse_) ----
  adminOverview: () => adminOverview_(),
  accessList: (b, user) => {
    const mine = actorOffices_(user);
    return { people: accessListFor_(user), codes: user.role === 'admin' ? codeEmails_() : [], roles: ROLE_LABELS, grantable: grantableRoles_(user.role), resp: respByPerson_(user),
      owner: seesAll_(user.role) ? (() => { try { return String(Session.getEffectiveUser().getEmail() || '').toLowerCase(); } catch (e) { return ''; } })() : '',
      offices: listOffices_().filter(o => mine === '*' || mine.indexOf(o.code) >= 0).map(o => ({ id: o.code, name: o.name, prefix: o.prefix,
        tracker: o.tracker, active: o.active, master: o.master,
        url: user.role === 'admin' ? 'https://docs.google.com/spreadsheets/d/' + o.ssId : '' })) };
  },
  accessSave: (b, user) => accessSave_(b.people, b.removed, user),
  accessCode: (b, user) => accessCodeIssue_(b.email, user),
  accessCodeRevoke: (b) => accessCodeRevoke_(b.email),
  respStatus: (b, user) => respStatus_(b, user),
  officeCreate: (b) => { const r = addOffice_(b.office || {}); return { message: r.message, id: r.code }; },
  officePassword: (b) => {
    useOffice_(pickOffice_({ role: 'admin' }, b.target));
    setOfficePassword_(b.password);
    return { message: 'Пароль офиса «' + CUR_OFFICE_.name + '» сохранён.' };
  },
  /** Офисы, доступные вошедшему (для переключателя на сайте). */
  myOffices: (b, user) => ({ role: user.role, offices: officesInfo_(seesAll_(user.role) ? '*' : (user.offices || [currentOfficeCode_()])) }),

  /** Справочники для сайта. */
  meta: () => ({
    office: String(getSetting_('Название офиса') || ''),
    floors: getFloorsCount_(),
    rejectReasons: REJECT_REASONS,
    status: STATUS,
    action: ACTION,
    queue: queueInfo_(new Date())
  }),

  /** Сводка: счётчики, открытые заявки, что докупить. */
  overview: () => {
    const reqs = readRows_('REQUESTS').rows.map(requestFromRow_).filter(r => r.id);
    const cat = getCatalog_();
    const open = reqs.filter(r => isOpenStatus_(r.status))
      .sort((a, b) => new Date(b.date) - new Date(a.date));
    return {
      office: String(getSetting_('Название офиса') || ''),
      counts: {
        new: reqs.filter(r => r.status === STATUS.NEW).length,
        queue: reqs.filter(r => r.status === STATUS.QUEUE).length,
        work: reqs.filter(r => r.status === STATUS.WORK).length,
        reserved: cat.reduce((s, i) => s + i.reserved, 0),
        inStock: cat.reduce((s, i) => s + i.inStock, 0),
        toBuy: cat.filter(i => i.status === 'Докупить').length
      },
      open,
      toBuy: cat.filter(i => i.status === 'Докупить')
    };
  },

  /** Заявки: open — только открытые, иначе последние 300. */
  requests: (b) => {
    let reqs = readRows_('REQUESTS').rows.map(requestFromRow_).filter(r => r.id);
    if (b.scope === 'open') reqs = reqs.filter(r => isOpenStatus_(r.status));
    const words = normalize_(b.q).split(' ').filter(String);
    if (words.length) {
      reqs = reqs.filter(r => {
        const t = normalize_([r.id, r.login, r.room, r.desk, r.items.join(' '), r.status, r.by].join(' '));
        return words.every(w => t.indexOf(w) >= 0);
      });
    }
    return reqs.sort((a, b2) => new Date(b2.date) - new Date(a.date)).slice(0, 300);
  },

  /** queue | take | reject | issue | accept — та же логика, что кнопки Telegram и колонка «Действие ▼». */
  requestAction: (b, user) => {
    if (['queue', 'take', 'reject', 'issue', 'accept'].indexOf(b.act) < 0) throw new Error('Неизвестное действие');
    const res = processRequestAction_(String(b.id), b.act, user.name + ' (сайт)', b.reason, !!b.force);
    if (res.confirm) return { confirm: true, message: res.message };
    if (!res.ok) throw new Error(res.message);
    const row = readRows_('REQUESTS').rows.find(r => String(r[ci_('REQUESTS', '№')]) === String(b.id));
    return { message: res.message, request: row ? requestFromRow_(row) : null };
  },

  /** Склад: позиции, категории, этажи. */
  catalog: () => ({
    items: getCatalog_(),
    categories: getCategories_(),
    floors: getFloorsCount_(),
    audiences: [AUDIENCE.OFFICE, AUDIENCE.BOTH]
  }),

  /** Правка позиции на складе (без переименования — название связано с журналом). */
  updateItem: (b) => {
    const allowed = ['Категория', 'Выдаётся сотрудникам', 'Кому выдаётся', 'Мин. остаток'];
    if (allowed.indexOf(b.field) < 0) throw new Error('Это поле нельзя менять с сайта');
    const it = getCatalog_().find(i => i.id === String(b.id));
    if (!it) throw new Error('Позиция не найдена');
    let v = b.value;
    if (b.field === 'Категория') v = v ? ensureCategory_(v) : '';
    if (b.field === 'Мин. остаток') v = Math.max(0, parseInt(v, 10) || 0);
    if (b.field === 'Выдаётся сотрудникам') v = isYes_(v) ? 'да' : 'нет';
    if (b.field === 'Кому выдаётся' && v && [AUDIENCE.OFFICE, AUDIENCE.BOTH].indexOf(v) < 0) throw new Error('Неверное значение');
    updateCatalogField_(it, b.field, v);
    recalcStock_();
    try { syncFormCatalog_(); } catch (e) { console.warn(e); }
    return getCatalog_().find(i => i.id === it.id);
  },

  /** Предложения аккуратных названий для всех позиций (ИИ, без ИИ — только регистр). */
  suggestNames: () => suggestItemNames_(),
  aiNames: () => aiItemNames_(),

  /** Переименовать / объединить позиции: changes = [{id, to}]. */
  renameItems: (b) => renameItems_(b.changes || []),

  // Позиции и категории
  addItem: (b) => addItem_(b.item || {}),
  deleteItem: (b) => deleteItem_(b.id, !!b.force),
  addCategory: (b) => addCategory_(b.name),
  renameCategory: (b) => renameCategory_(b.from, b.to),
  deleteCategory: (b) => deleteCategory_(b.name),

  // Ответственные
  responsibles: () => respInfo_(),
  saveResponsible: (b) => saveResponsible_(b.person || {}),
  deleteResponsible: (b) => deleteResponsible_(b.row),
  saveNotifyMode: (b) => saveNotifyMode_(b.mode, b.group),

  /** Поступление, списание, корректировка, установка в офис. */
  operation: (b, user) => {
    const o = Object.assign({}, b.op || {}, { by: user.name + ' (сайт)' });
    return { message: manualOperation(o) };
  },

  /** Выдано сотрудникам. active=true — только то, что числится сейчас. */
  issued: (b) => {
    const data = readRows_('ISSUED');
    const rows = data.rows.map((r, i) => {
      const o = { _row: data.start + i };
      HEADERS.ISSUED.forEach((h, k) => { o[h] = r[k]; });
      if (!String(o['Кабинет'] || '').trim() && o['Стол']) o._mapRoom = roomOfDesk_(String(o['Стол']).trim());
      return o;
    }).filter(o => o['Логин'] || o['Позиция']);
    let list = b.active === false ? rows : rows.filter(o => o['Статус'] === ISSUED_STATUS.ACTIVE);
    const words = normalize_(b.q).split(' ').filter(String);
    if (words.length) {
      list = list.filter(o => {
        const t = normalize_([o['Логин'], o['Кабинет'], o['Стол'], o['Позиция'], o['Этаж']].join(' '));
        return words.every(w => t.indexOf(w) >= 0);
      });
    }
    return list.slice(-2000).reverse();
  },

  deleteIssued: (b) => deleteIssuedRow_(b.row),
  issuedFillPlaces: () => issuedFillPlaces_(),
  seatSyncPreview: (b) => seatSyncPreview_(b.rows),
  seatSyncApply: (b, user) => seatSyncApply_(b, user.name + ' (сайт)'),
  seatChange: (b, user) => {
    const by = 'сайт: ' + user.name + (String(b.comment || '').trim() ? ' — ' + String(b.comment).trim() : '');
    if (b.act === 'free') return { message: freeSeat_(b.login, by) ? 'Место освобождено.' : 'Место не найдено — обновите страницу.' };
    const t = b.to || {};
    if (!String(t.desk || '').trim() && !String(t.room || '').trim()) throw new Error('Укажите стол или кабинет.');
    setSeat_(b.login, t, by);
    return { message: 'Место обновлено.' };
  },
  seats: () => readSeats_().map(x => Object.assign(x, { _mapRoom: !x.room && x.desk ? roomOfDesk_(x.desk) : '' })),
  issuedChange: (b, user) => issuedChange_(b, user.name + ' (сайт)'),
  clearIssued: (b) => clearIssued_(b.scope === 'all' ? 'all' : 'import'),
  clearFurniture: (b) => clearFurniture_(b.scope === 'all' ? 'all' : 'import'),

  /** Мебель по местам. */
  furniture: () => readRows_('FURNITURE').rows.map(r => {
    const o = {};
    HEADERS.FURNITURE.forEach((h, i) => { o[h] = r[i]; });
    return o;
  }).filter(o => o['Позиция']),

  /** Журнал операций: поиск, фильтры, по 300 записей. */
  journal: (b) => searchJournal_(b.filter || {}),

  // ---------- Загрузка из файла (ИИ) ----------
  importMeta: () => getImportMeta(),
  importPreview: (b) => importPreview(b.target, b.mode, b.rows, null),
  importChunk: (b) => importChunk(b.target, b.rows || null, b.file || null, b.range || null),
  importFinalize: (b) => importFinalize(b.raw || {}),
  importDetect: (b) => importDetect(b.rows || []),
  importCommit: (b, user) => ({ message: importCommit(b.target, b.records, user.name + ' (сайт)') }),
  saveAliases: (b) => ({ count: saveItemAliases(b.map || {}) }),

  // Сверка «Выдано» с инвентаризацией (Import.gs)
  reconcilePreview: (b) => reconcilePreview_(b.rows, b.records, b.furniture),
  reconcileApply: (b, user) => reconcileApply_(b, user.name + ' (сайт)'),

  /** Перемещение мебели между местами (Move.gs). */
  moveFurniture: (b, user) => ({ message: moveFurniture_(b, user.name + ' (сайт)') }),

  /** Нужно закупить по заявкам (Demand.gs). */
  demand: () => purchaseDemand_()
};


// ===================== Manage.gs =====================
/**
 * Управление с сайта: позиции (добавить / удалить), категории (добавить / переименовать / удалить),
 * ответственные (добавить / изменить / удалить, роль, отпуск).
 */

function afterCatalogChange_() {
  recalcStock_();
  try { syncFormCatalog_(); } catch (e) { console.warn(e); }
  try { applyCategoryValidation_(); } catch (e) { console.warn(e); }
}

// ---------- Позиции ----------

/** Новая позиция без поступления: d = {name, category, forEmployees, audience, min}. */
function addItem_(d) {
  const name = cleanItemName_(d.name);
  if (!name) throw new Error('Введите название позиции.');
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  let it;
  try {
    const w = catalogWriter_();
    if (findItemByName_(w.catalog, name)) throw new Error('Позиция «' + name + '» уже есть на складе.');
    const category = d.category ? ensureCategory_(d.category) : '';
    const fe = d.forEmployees === true || isYes_(d.forEmployees);
    it = w.ensure({ name, category, forEmployees: fe, audience: fe ? (d.audience || AUDIENCE.OFFICE) : '', min: Math.max(0, parseInt(d.min, 10) || 0) });
    w.flush();
  } finally { lock.releaseLock(); }
  afterCatalogChange_();
  return { message: 'Позиция «' + it.name + '» добавлена.', id: it.id };
}

/** Что связано с позицией: остаток, кто ею пользуется, открытые заявки. */
function itemUsage_(it) {
  const n = normalize_(it.name);
  const iss = readRows_('ISSUED').rows.filter(r => normalize_(r[ci_('ISSUED', 'Позиция')]) === n);
  const active = iss.filter(r => r[ci_('ISSUED', 'Статус')] === ISSUED_STATUS.ACTIVE).length;
  const fur = readRows_('FURNITURE').rows.filter(r => normalize_(r[ci_('FURNITURE', 'Позиция')]) === n)
    .reduce((s, r) => s + (Number(r[ci_('FURNITURE', 'Количество')]) || 0), 0);
  const iSt = ci_('REQUESTS', 'Статус'), iIt = ci_('REQUESTS', 'Позиции'), iNo = ci_('REQUESTS', '№');
  const open = readRows_('REQUESTS').rows.filter(r => isOpenStatus_(r[iSt]) &&
    String(r[iIt] || '').split('\n').some(x => normalize_(x) === n)).map(r => String(r[iNo]));
  return { inStock: it.inStock, issuedActive: active, issuedTotal: iss.length, furniture: fur, openRequests: open };
}

/**
 * Удалить позицию. Без force — только проверка: если позиция где-то используется,
 * возвращаем {needConfirm, usage}, чтобы сайт спросил человека.
 * С force — удаляем позицию, её строки в «Выдано» и «Мебели по местам»; остаток списывается в журнале.
 * Журнал (история) не удаляется. Открытые заявки с позицией нужно сначала закрыть.
 */
function deleteItem_(id, force) {
  const it = getCatalog_().find(i => i.id === String(id));
  if (!it) throw new Error('Позиция не найдена — возможно, её уже удалили.');
  const u = itemUsage_(it);
  if (u.openRequests.length) {
    throw new Error('Есть открытые заявки с этой позицией: ' + u.openRequests.join(', ') + '. Сначала выдайте или отклоните их.');
  }
  const used = u.inStock > 0 || u.issuedTotal > 0 || u.furniture > 0;
  if (used && !force) return { needConfirm: true, usage: u, name: it.name };

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const n = normalize_(it.name);
    if (u.inStock > 0) {
      appendJournal_([{ op: OPS.WRITEOFF, id: it.id, name: it.name, qty: u.inStock, from: PLACE.STOCK, to: PLACE.WRITEOFF,
                        by: 'сайт', comment: 'Удаление позиции со склада' }]);
    }
    deleteRowsWhere_('ISSUED', r => normalize_(r[ci_('ISSUED', 'Позиция')]) === n);
    deleteRowsWhere_('FURNITURE', r => normalize_(r[ci_('FURNITURE', 'Позиция')]) === n);
    deleteRowsWhere_('CATALOG', r => String(r[ci_('CATALOG', 'ID')]) === it.id);
  } finally { lock.releaseLock(); }
  afterCatalogChange_();
  return { message: 'Позиция «' + it.name + '» удалена.' };
}

/** Удалить строки листа по условию (снизу вверх, подряд идущие — одним вызовом). */
function deleteRowsWhere_(key, test) {
  const { sh, rows, start } = readRows_(key);
  const del = [];
  rows.forEach((r, i) => { if (test(r)) del.push(start + i); });
  // Google не даёт удалить все строки под закреплённой шапкой — оставляем в запасе одну пустую
  if (del.length && sh.getMaxRows() - del.length <= sh.getFrozenRows()) sh.insertRowsAfter(sh.getMaxRows(), 1);
  for (let k = del.length - 1; k >= 0;) {
    let end = k;
    while (k > 0 && del[k - 1] === del[k] - 1) k--;
    sh.deleteRows(del[k], del[end] - del[k] + 1);
    k--;
  }
  return del.length;
}

// ---------- Категории ----------

function addCategory_(name) {
  const n = String(name || '').replace(/[,;]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!n) throw new Error('Введите название категории.');
  if (getCategories_().some(c => normalize_(c) === normalize_(n))) throw new Error('Категория «' + n + '» уже есть.');
  ensureCategory_(n);
  return { message: 'Категория «' + n + '» добавлена.' };
}

/** Переименовать категорию. Если новое название уже есть — позиции просто переходят в неё. */
function renameCategory_(from, to) {
  const t = String(to || '').replace(/[,;]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t) throw new Error('Введите новое название категории.');
  const f = normalize_(from);
  setItemsCategory_(c => normalize_(c) === f, t);
  const saved = getSavedCategories_();
  const out = [];
  saved.forEach(c => {
    const v = normalize_(c) === f ? t : c;
    if (!out.some(x => normalize_(x) === normalize_(v))) out.push(v);
  });
  if (!out.some(x => normalize_(x) === normalize_(t))) out.push(t);
  saveCategories_(out);
  afterCatalogChange_();
  return { message: 'Категория «' + from + '» теперь называется «' + t + '».' };
}

/** Удалить категорию: её позиции остаются на складе, но без категории. */
function deleteCategory_(name) {
  const f = normalize_(name);
  const moved = setItemsCategory_(c => normalize_(c) === f, '');
  saveCategories_(getSavedCategories_().filter(c => normalize_(c) !== f));
  afterCatalogChange_();
  return { message: 'Категория «' + name + '» удалена' + (moved ? '. Позиций без категории: ' + moved : '') + '.' };
}

function setItemsCategory_(test, value) {
  const { sh, rows, start } = readRows_('CATALOG');
  const c = ci_('CATALOG', 'Категория');
  let n = 0;
  const out = rows.map(r => { if (r[ci_('CATALOG', 'Позиция')] && test(String(r[c] || ''))) { n++; return [value]; } return [r[c]]; });
  if (n) sh.getRange(start, c + 1, out.length, 1).setValues(out);
  return n;
}

// ---------- Ответственные ----------

/** Шапка блока «Ответственные» — добавляет новые колонки (Статус, Отсутствует до) без «Первичной настройки». */
function ensureRespHeader_() {
  const sec = sectionRow_('RESP');
  if (!sec) throw new Error('На листе «Офис» нет блока «Ответственные». Запустите в таблице «1. Первичная настройка».');
  const sh = sheet_('RESP');
  const w = HEADERS.RESP.length;
  if (sh.getMaxColumns() < w) sh.insertColumnsAfter(sh.getMaxColumns(), w - sh.getMaxColumns());
  const cur = sh.getRange(sec + 1, 1, 1, w).getValues()[0];
  if (cur.join('|') !== HEADERS.RESP.join('|')) sh.getRange(sec + 1, 1, 1, w).setValues([HEADERS.RESP]);
}

function respInfo_() {
  ensureRespHeader_();
  const list = getResponsibles_();
  const mode = String(getSetting_('Куда слать уведомления') || NOTIFY_MODES[0]);
  const group = String(getSetting_('chat_id общего чата') || '').trim();
  const now = personalTargets_().map(x => x.name || x.username);
  return {
    list, mode, modes: NOTIFY_MODES, group, roles: RESP_ROLES, statuses: RESP_STATUS,
    receivers: mode !== 'Лично ответственным' && group ? ['общий чат'] : now
  };
}

/** Сохранить человека: d = {row?, name, role, login, username, notify, status, until}. Новый — без row. */
function saveResponsible_(d) {
  ensureRespHeader_();
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const { sh, rows, start } = readRows_('RESP');
    const name = String(d.name || '').trim();
    const username = String(d.username || '').trim().replace(/^@/, '');
    if (!name && !username) throw new Error('Укажите имя или Telegram.');
    const status = RESP_STATUS.indexOf(d.status) >= 0 ? d.status : RESP_STATUS[0];
    let row = Number(d.row) || 0, chatId = '';
    if (row) {
      if (row < start || row >= start + rows.length) throw new Error('Строка не найдена — обновите страницу.');
      const cur = rows[row - start];
      const oldUser = String(cur[ci_('RESP', 'Telegram (@username)')] || '').replace(/^@/, '').trim().toLowerCase();
      chatId = oldUser === username.toLowerCase() ? cur[ci_('RESP', 'Telegram chat_id')] : '';  // сменили Telegram — нужен новый /start
    } else {
      const free = rows.findIndex(r => !r.some(v => String(v).trim()));
      row = free >= 0 ? start + free : (rows.length ? start + rows.length : start);
    }
    const values = HEADERS.RESP.map(h => ({
      'ФИО': name,
      'Роль': RESP_ROLES.indexOf(d.role) >= 0 ? d.role : RESP_ROLES[0],
      'Логин': String(d.login || '').trim(),
      'Telegram (@username)': username ? '@' + username : '',
      'Telegram chat_id': chatId,
      'Получает уведомления': d.notify === false || isNo_(d.notify) ? 'нет' : 'да',
      'Статус': status,
      'Отсутствует до': status !== RESP_STATUS[0] && d.until ? parseDate_(d.until) : ''
    })[h]);
    sh.getRange(row, 1 + colOffset_('RESP'), 1, values.length).setNumberFormat('@').setValues([values.map((v, i) =>
      HEADERS.RESP[i] === 'Отсутствует до' && v ? Utilities.formatDate(v, Session.getScriptTimeZone(), 'dd.MM.yyyy') : v)]);
  } finally { lock.releaseLock(); }
  return respInfo_();
}

function deleteResponsible_(row) {
  const { sh, rows, start } = readRows_('RESP');
  row = Number(row);
  if (!(row >= start && row < start + rows.length)) throw new Error('Строка не найдена — обновите страницу.');
  sh.deleteRow(row);
  return respInfo_();
}

/** Куда слать уведомления: «Общий чат» (+ chat_id) или «Лично ответственным». */
function saveNotifyMode_(mode, group) {
  if (NOTIFY_MODES.indexOf(mode) < 0) throw new Error('Неизвестный способ уведомлений');
  setSetting_('Куда слать уведомления', mode);
  if (group != null) setSetting_('chat_id общего чата', String(group).trim());
  return respInfo_();
}

// ---------- Выдано: удалить запись / очистить ----------
// Удаляются только сведения «за кем числится». Остатки склада не меняются:
// загруженное из файла со склада не списывалось, а выдачи по заявкам остаются в журнале как история.

function isImportIssued_(r) {
  return /^(импорт|сверка)$/.test(String(r[ci_('ISSUED', '№ заявки')] || '').trim().toLowerCase());
}

/** Удалить одну запись «Выдано» (по номеру строки). Для загруженных из файла — и её запись в журнале. */
function deleteIssuedRow_(row) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  let item;
  try {
    const { sh, rows, start } = readRows_('ISSUED');
    row = Number(row);
    if (!(row >= start && row < start + rows.length)) throw new Error('Запись не найдена — обновите страницу.');
    const r = rows[row - start];
    item = r[ci_('ISSUED', 'Позиция')];
    const login = normalize_(r[ci_('ISSUED', 'Логин')]);
    if (isImportIssued_(r)) {
      // одна подходящая запись журнала «Выдано ранее (импорт)» с тем же логином и позицией
      const j = readRows_('JOURNAL');
      const iOp = ci_('JOURNAL', 'Операция'), iL = ci_('JOURNAL', 'Логин'), iN = ci_('JOURNAL', 'Позиция');
      for (let k = j.rows.length - 1; k >= 0; k--) {
        const jr = j.rows[k];
        if (jr[iOp] === OPS.INIT_ISSUED && normalize_(jr[iL]) === login && normalize_(jr[iN]) === normalize_(item)) {
          j.sh.deleteRow(j.start + k);
          break;
        }
      }
    }
    sh.deleteRow(row);
    recalcStock_();
  } finally { lock.releaseLock(); }
  return { message: 'Запись удалена: ' + item + '.' };
}

/** scope: 'import' — только загруженное из файла; 'all' — все записи «Выдано». */
function clearIssued_(scope) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  let n;
  try {
    n = deleteRowsWhere_('ISSUED', r => r.some(v => String(v).trim()) && (scope === 'all' || isImportIssued_(r)));
    deleteRowsWhere_('JOURNAL', r => r[ci_('JOURNAL', 'Операция')] === OPS.INIT_ISSUED);
    recalcStock_();
  } finally { lock.releaseLock(); }
  return { message: 'Удалено записей: ' + n + '.' };
}

// ---------- Мебель по местам: очистить загруженное из файла ----------

/** scope: 'import' — строки, загруженные из файла; 'all' — все строки «Мебели по местам». Склад не меняется. */
function clearFurniture_(scope) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  let n;
  try {
    const iC = ci_('FURNITURE', 'Комментарий');
    n = deleteRowsWhere_('FURNITURE', r => r.some(v => String(v).trim()) &&
      (scope === 'all' || String(r[iC] || '').trim() === 'Загрузка из файла'));
  } finally { lock.releaseLock(); }
  return { message: 'Удалено строк: ' + n + '.' };
}

// ---------- Сотрудник уволился / декрет / переезд ----------

/**
 * Что делаем с вещами сотрудника. b: {login, reason, to:{floor,room,desk}, toLogin,
 *   items:[{row, item, fate}]}, fate:
 *   stock — вернуть на склад; writeoff — снять с учёта; desk — оставить на месте (место свободно, логин «-»);
 *   handover — передать сотруднику toLogin (место то же); move — переехать вместе с сотрудником на to;
 *   delete — удалить ошибочную запись (как кнопка «Удалить»).
 */
function issuedChange_(b, by) {
  const items = (b.items || []).filter(x => x && x.fate && x.fate !== 'keep');
  if (!items.length) throw new Error('Не выбрано, что делать с вещами.');
  const reason = String(b.reason || '').trim();
  const toLogin = String(b.toLogin || '').trim();
  const to = normalizePlace_({ floor: (b.to || {}).floor, room: (b.to || {}).room, desk: (b.to || {}).desk });
  if (items.some(x => x.fate === 'handover') && !toLogin) throw new Error('Укажите, кому передать.');
  if (items.some(x => x.fate === 'move') && !to.floor && !to.room && !to.desk) throw new Error('Укажите новое место.');
  const comment = reason || 'Изменение по сотруднику';
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  const done = { stock: 0, writeoff: 0, desk: 0, handover: 0, move: 0, delete: 0, skipped: 0 };
  const toDelete = [];
  try {
    const catalog = getCatalog_();
    const idOf = name => (findItemByName_(catalog, name) || {}).id || '';
    const { sh, rows, start } = readRows_('ISSUED');
    const c = n => ci_('ISSUED', n);
    const width = HEADERS.ISSUED.length;
    const data = rows.map(r => r.slice());
    const now = new Date();
    const journal = [];
    const where = r => r[c('Стол')] ? 'стол ' + r[c('Стол')] : r[c('Кабинет')] ? 'каб. ' + r[c('Кабинет')] : 'этаж ' + r[c('Этаж')];
    items.forEach(x => {
      const r = data[Number(x.row) - start];
      if (!r || normalize_(r[c('Логин')]) !== normalize_(b.login) || normalize_(r[c('Позиция')]) !== normalize_(x.item) ||
          String(r[c('Статус')]).trim() !== ISSUED_STATUS.ACTIVE) { done.skipped++; return; }
      const base = { id: idOf(r[c('Позиция')]), name: r[c('Позиция')], qty: 1, login: r[c('Логин')], floor: r[c('Этаж')],
                     room: r[c('Кабинет')], desk: r[c('Стол')], by, comment };
      if (x.fate === 'delete') { toDelete.push(Number(x.row)); done.delete++; return; }
      if (x.fate === 'stock' || x.fate === 'writeoff') {
        r[c('Статус')] = ISSUED_STATUS.RETURNED; r[c('Дата сдачи')] = now;
        journal.push(Object.assign(base, x.fate === 'stock'
          ? { op: OPS.RETURN, from: PLACE.EMPLOYEE, to: PLACE.STOCK }
          : { op: OPS.WRITEOFF, from: PLACE.EMPLOYEE, to: 'Снято с учёта' }));
      } else if (x.fate === 'desk') {
        r[c('Логин')] = '-';
        journal.push(Object.assign(base, { op: OPS.MOVE, from: PLACE.EMPLOYEE, to: 'Свободное место, ' + where(r) }));
      } else if (x.fate === 'handover') {
        r[c('Логин')] = toLogin;
        journal.push(Object.assign(base, { op: OPS.MOVE, from: PLACE.EMPLOYEE, to: 'Сотрудник ' + toLogin }));
      } else if (x.fate === 'move') {
        const from = where(r);
        r[c('Этаж')] = to.floor; r[c('Кабинет')] = to.room; r[c('Стол')] = to.desk;
        journal.push(Object.assign(base, { op: OPS.MOVE, from: from, to: where(r), floor: to.floor, room: to.room, desk: to.desk }));
      } else { done.skipped++; return; }
      done[x.fate]++;
    });
    if (journal.length) {
      sh.getRange(start, 1 + colOffset_('ISSUED') + c('Кабинет'), data.length, 2).setNumberFormat('@');
      sh.getRange(start, 1 + colOffset_('ISSUED'), data.length, width).setValues(data);
      appendJournal_(journal);
      if (done.stock || done.writeoff) recalcStock_();
    }
  } finally {
    lock.releaseLock();
  }
  // рабочее место: переезд — новое место; уволился / декрет — место освобождается
  try {
    if (done.move) setSeat_(b.login, to, comment);
    else if (b.freeSeat) freeSeat_(b.login, comment);
  } catch (e) { console.warn('Рабочие места: ' + e.message); }
  // удаляем снизу вверх, чтобы номера строк не съехали
  toDelete.sort((a, b) => b - a).forEach(row => deleteIssuedRow_(row));
  const parts = [];
  if (done.stock) parts.push('на склад ' + done.stock);
  if (done.writeoff) parts.push('списано ' + done.writeoff);
  if (done.desk) parts.push('оставлено на месте ' + done.desk);
  if (done.handover) parts.push('передано ' + toLogin + ': ' + done.handover);
  if (done.move) parts.push('переехало ' + done.move);
  if (done.delete) parts.push('удалено записей ' + done.delete);
  if (done.skipped) parts.push('пропущено ' + done.skipped + ' (строки изменились — обновите страницу)');
  return { message: 'Готово: ' + (parts.join(', ') || 'без изменений') + '.' };
}


// ===================== Tracker.gs =====================
/**
 * Заявки из тикетов Трекера (очередь INTEROFFICES).
 *
 * Сотрудник по-прежнему заполняет старую Яндекс Форму, она создаёт тикет. Триггер очереди при создании
 * тикета отправляет его описание сюда, и по нему создаётся обычная заявка склада: логин, стол, этаж
 * (по номеру стола из «Выдано» / «Мебель по местам»), позиции. Дальше — проверки, очередь, бот, как всегда.
 *
 * Тело HTTP-запроса триггера (метод POST, Content-Type: application/json) — его показывает trackerSetup():
 * {"action":"tracker","secret":"…","key":{{issue.key.json}},"summary":{{issue.summary.json}},"description":{{issue.description.json}},"author":"{{issue.author.login}}"}
 * Для отдельного триггера офиса можно добавить "office":"Silk Road" — тогда офис берётся из него.
 */

// Запрос Трекера приходит в doPost (Telegram.gs) с action = 'tracker'; ответ — без переадресации Google.

const TRACKER_HOST = 'https://st.yandex-team.ru/';

/** Как в тикете называются позиции → как на складе. Сопоставления из окна загрузки тоже учитываются. */
const TRACKER_SYNONYMS = [
  [/мусорн|корзин|(^|[^а-я])урн|wastebasket/, 'Урна'],
  [/тумб|drawer|pedestal/, 'Тумбочка'],
  [/торшер|floor lamp/, 'Торшер'],
  [/настольн.*ламп|^ламп|лампу|лампа|desk lamp|lamp/, 'Настольная лампа'],
  [/стеллаж|полк|shelf|rack/, 'Стеллаж'],
  [/увлажн|humidif/, 'Увлажнитель воздуха'],
  [/перегород|partition/, 'Перегородка'],
  [/монитор|monitor/, 'Монитор'],
  [/под[ъь]?[её]мн|ортопед|standing desk/, 'Стол подъемный'],
  [/кресл|стул|chair/, 'Кресло офисное'],
  [/растени|цвет|plant|flower/, 'Цветок']
];

/** Вход от триггера Трекера. */
function trackerWebhook_(b) {
  const secret = PropertiesService.getScriptProperties().getProperty('TRACKER_SECRET');
  if (!secret || String(b.secret || '') !== secret) throw new Error('Неверный ключ Трекера.');
  const key = String(b.key || '').trim().toUpperCase();
  if (!/^[A-Z]+-\d+$/.test(key)) throw new Error('Нет номера тикета.');
  // Автор тикета и офис из тела триггера — дописываем в описание (так они пройдут и через мост).
  // Нужны для тикетов из чата поддержки (Helpy): там в описании только пересказ диалога.
  const author = String(b.author || '').trim();
  if (/^[a-z0-9._\-]{2,40}$/i.test(author) && !/(Автор запроса|Requester|Заказчик)/i.test(String(b.description || '')))
    b.description = 'Автор запроса / Requester:\n(' + author + ')\n\n' + String(b.description || '');
  if (String(b.office || '').trim())
    b.description = 'Текущий офис / Current Office:\n' + String(b.office).trim() + '\n\n' + String(b.description || '');
  // Трекер повторяет запрос, если Google ответил переадресацией (302), — второй вызов может прийти
  // одновременно с первым. Номер тикета отмечаем под блокировкой, чтобы заявка создалась один раз.
  if (!trackerClaim_(key)) return { skipped: 'уже обработан', key };
  // Личный скрипт в режиме моста: тикет только откладывается, заявку создаст корпоративный (Bridge.gs)
  if (bridgeIsInbox_()) {
    try { bridgeStore_(key, b); } catch (e) { trackerRelease_(key); throw e; }
    return { queued: key };
  }

  try {
    return trackerProcess_(key, b);
  } catch (e) {
    trackerRelease_(key);   // заявка не создана — пусть повтор Трекера попробует ещё раз
    throw e;
  }
}

function trackerProcess_(key, b) {
  // Офис — по полю «Текущий офис» (или по всему тексту); до разбора: каталог и «Места» у каждого офиса свои
  // «Текущий офис» (форма мебели) или «Офис для выполнения запроса» (форма цветов)
  const officeText = (String(b.description || '').replace(/\*\*/g, '')
    .match(/(?:Текущий офис|Current Office|Офис для выполнения запроса|Office for request|Офис, в котором нужно выполнить задачу)[^:\n]*:\s*\n?([^\n]+)/i) || [])[1] || '';
  const office = officeByTrackerText_(officeText) || officeByTrackerText_(String(b.description || '') + ' ' + String(b.summary || ''));
  if (!office) {
    trackerRelease_(key);
    return { skipped: 'офис не из списка «Офисы»', key };
  }
  useOffice_(office);
  const t = parseTrackerTicket_(String(b.description || ''), String(b.summary || ''));
  // Только заявки на мебель по полям формы, а не по словам в тексте: в тикете про мероприятие
  // тоже может встретиться «мебель». Нужен тип запроса «Мебель, растения, мелкая бытовая техника»
  // (форма «Организация рабочего пространства») или поле «Что необходимо» (форма «Запрос на мебель/интерьер»).
  if (!t.isFurniture) {
    trackerRelease_(key);
    return { skipped: 'не запрос мебели', key };
  }
  if (!t.login) { trackerRelease_(key); throw new Error('В тикете ' + key + ' не найден логин автора.'); }

  const place = deskPlace_(t.desk);
  const format = trackerFormat_(t.login);
  const items = t.items.length ? t.items : ['Уточнить по тикету'];
  // Пометки идут в «Проверки» сразу при создании — значит, и в сообщение Telegram
  const notes = ['🎫 Тикет ' + key + ': ' + TRACKER_HOST + key];
  if (t.desk && place.src !== 'map' && officeMap_()) {
    // Места нет на офисной карте (карту поменяли или опечатка) — можно добавить кнопкой в боте
    notes.push(MARK_NEW + '«' + t.desk + '» нет на офисной карте' +
      (place.floor ? ' (этаж ' + place.floor + ' — по номеру)' : ', этаж не известен') + ' — можно добавить');
  } else if (!place.floor) notes.push('🏢 Этаж не найден по столу ' + (t.desk || '—') + ' — уточните');
  // Сотрудник указал кабинет (сидит в кабинете): «Кабинет» заполнен, «Стол» пустой — вещь за кабинетом и за тем, кто запросил
  const room = place.room || '', desk = room ? '' : (t.desk || '');
  // За сотрудником уже числится другое место — спросим, обновить ли
  const diff = placeDiffNote_(t.login, { floor: place.floor || '', room, desk });
  if (diff) notes.push(diff);
  if (!t.items.length) notes.push('✍️ Позиции не распознаны, текст тикета: ' + (t.comment || t.raw).slice(0, 300));
  else if (t.comment) notes.push('💬 Комментарий сотрудника: ' + t.comment.slice(0, 300));
  const id = createRequest_({
    date: new Date(), login: t.login, floor: place.floor || '', room, desk,
    action: ACTION.ORDER, format, items, reason: '', newFormat: '', notes
  });
  return { id, key };
}

/**
 * Разбор описания тикета формы: блоки «Подпись:» + значение на следующих строках.
 * Возвращает {login, desk, items: [названия склада], comment, raw, isFurniture}.
 */
function parseTrackerTicket_(description, summary) {
  const lines = String(description).replace(/\r/g, '').split('\n')
    .map(s => s.replace(/\*\*/g, '').replace(/\\$/, '').replace(/<br\s*\/?>/gi, '').trim());
  const fields = {};
  let cur = null;
  lines.forEach(l => {
    if (!l) { cur = null; return; }
    const m = l.match(/^([^:]{0,120}):\s*(.*)$/);
    if (m && !/^https?$/i.test(m[1].trim()) && (cur === null || !m[2])) {  // «Подпись:» (значение на той же строке или ниже)
      cur = normalize_(m[1].split('/')[0]) || '_';
      // одинаковые подписи («Композиция» ×3) складываем вместе
      fields[cur] = fields[cur] || [];
      if (m[2]) fields[cur].push(m[2]);
      return;
    }
    if (cur !== null) fields[cur].push(l);
  });
  const get = re => {
    const k = Object.keys(fields).find(f => re.test(f));
    return k ? fields[k].join('\n').trim() : '';
  };

  const author = get(/^автор|requester|^заказчик/) || summary;
  const lm = author.match(/\(([a-z0-9._\-]{2,40})\)/i) || summary.match(/\(([a-z0-9._\-]{2,40})\)/i);
  const login = lm ? lm[1].toLowerCase() : '';
  // «Номер помещения или стола» / «Номер рабочего места или помещения»; бывает ссылкой office-maps/workplace/74039
  const deskRaw = get(/номер помещения|номер рабочего места|помещени|стол|workplace/);
  const deskUrl = deskRaw.match(/office-maps\/(?:workplace|room)s?\/(\d+)/i);
  const desk = deskUrl ? deskUrl[1]
    : (deskRaw.replace(/https?:\/\/\S+/g, ' ').match(/[0-9A-Za-zА-Яа-я.\-\/]{1,10}/) || [''])[0];

  const need = get(/^что необходимо|what do you need|^предметы мебели/);
  const comment = get(/^комментари|comment/);
  const request = get(/^запрос$|^request$/);                  // «Мебель, растения, мелкая бытовая техника / …»
  const taskType = get(/^тип задачи|type of request/);         // форма цветов: «Заказать цветок / Order the flower»
  const kind = [get(/^_$/), request, taskType].join(' ');
  const isFlower = /цвет|растени|flower|plant/i.test(taskType);
  // Тикет из чата поддержки (Helpy): полей нет — ищем вещи в названии и пересказе, стол — 5-значный номер
  const isHelpy = /Summarized by Helpy|^Запрос пользователя/im.test(description);
  let helpyItems = [];
  if (isHelpy && !need && !isFlower) helpyItems = trackerFindItems_(summary + '\n' + get(/^запрос пользователя/) + '\n' + description.split(/Действия поддержки/)[0]);
  const isFurniture = !!need || /мебел|furniture/i.test(request) || isFlower || helpyItems.length > 0;

  const items = [];
  const add = n => { if (n && items.indexOf(n) < 0) items.push(n); };
  if (need) {
    need.split(/[,;\n]|\s+и\s+|\s+and\s+/i).map(s => s.split(' / ')[0].trim()).filter(String).forEach(s => add(matchStockItem_(s) || s));
  }
  if (isFlower) {
    // «Композиция: Спатифиллум» (полей несколько, пустые — «Нет ответа»)
    get(/^композиция|composition/).split('\n').map(x => x.split(' / ')[0].trim())
      .filter(x => x && !/^нет ответа$|^no answer$/i.test(x))
      .forEach(x => add(matchStockItem_(x) || matchPlant_(x) || x));
  }
  helpyItems.forEach(add);
  if (comment && !isFlower) trackerFindItems_(comment).forEach(add);
  if (!items.length && /растени|plants/i.test(kind) && !/мебель и интерьер/i.test(kind)) add(matchStockItem_('растение'));
  const deskOut = desk || (isHelpy ? ((description.match(/(?:^|[^\d.])(\d{5})(?![\d.])/) || [])[1] || '') : '');
  return { login, desk: deskOut, items, comment: comment || (isHelpy ? get(/^запрос пользователя/) : ''), raw: description, isFurniture };
}

/** Растение по сорту: «Спатифиллум» → позиция склада, где это слово есть в названии. */
function matchPlant_(name) {
  const n = normalize_(name);
  if (n.length < 4) return '';
  return trackerCatalog_().find(c => normalize_(c).indexOf(n) >= 0) || '';
}

/** Одно название из тикета → позиция склада (или '' если не нашли). */
function matchStockItem_(name) {
  const n = normalize_(name);
  if (!n) return '';
  const catalog = trackerCatalog_();
  const aliases = getItemAliases_();
  const pick = s => catalog.find(c => normalize_(c) === normalize_(s)) || '';
  if (aliases[n] && pick(aliases[n])) return pick(aliases[n]);
  if (pick(n)) return pick(n);
  const syn = TRACKER_SYNONYMS.find(([re]) => re.test(n));
  if (syn && pick(syn[1])) return pick(syn[1]);
  return syn ? syn[1] : '';
}

/** Позиции, упомянутые в свободном тексте («Можно лампу пожалуйста»). */
function trackerFindItems_(text) {
  const t = normalize_(text);
  const out = [];
  TRACKER_SYNONYMS.forEach(([re, name]) => {
    if (!re.test(t)) return;
    const m = matchStockItem_(name) || name;
    if (out.indexOf(m) < 0 && !(m === 'Настольная лампа' && /торшер/.test(t) && !/настольн/.test(t))) out.push(m);
  });
  return out;
}

let trackerCatalogCache_ = null;
function trackerCatalog_() {
  if (!trackerCatalogCache_) trackerCatalogCache_ = getCatalog_().map(i => i.name);
  return trackerCatalogCache_;
}

/**
 * Этаж по номеру из тикета: лист «Места», «Выдано», «Мебель по местам», «3.36» → 3 этаж.
 * {floor} — это стол; {floor, room} — сотрудник указал кабинет, а не стол.
 * src: 'map' — нашли на офисной карте («Места»), иначе места на карте нет.
 */
function deskPlace_(desk) {
  const d = normalize_(desk);
  if (!d) return {};
  const map = officeMapPlace_(d);
  if (map) return map;
  const iss = readRows_('ISSUED').rows;
  const iD = ci_('ISSUED', 'Стол'), iF = ci_('ISSUED', 'Этаж');
  const hit = iss.find(r => normalize_(r[iD]) === d && String(r[iF]).trim());
  if (hit) return { floor: String(hit[iF]).trim(), src: 'issued' };
  const fur = readRows_('FURNITURE').rows;
  const fR = ci_('FURNITURE', 'Помещение / зона'), fF = ci_('FURNITURE', 'Этаж');
  const h2 = fur.find(r => normalize_(r[fR]).replace(/^рабочее место\s*/, '') === d && String(r[fF]).trim());
  if (h2) return { floor: String(h2[fF]).trim(), src: 'furniture' };
  // Номер помещения по офисной карте: «3.36» — 3 этаж, «-1.05» — парковка (первая часть до точки — этаж)
  const m = String(desk).trim().match(/^(-?\d{1,2})[.,]\d{1,3}$/);
  if (m && Number(m[1]) >= -1 && Number(m[1]) <= 6) return { floor: String(Number(m[1])), room: String(desk).trim(), src: 'guess' };
  return {};
}

/** Формат работы — как в прошлых выдачах сотрудника, иначе офисный. */
function trackerFormat_(login) {
  try {
    const f = getIssuedForLogin_(login).map(x => x.format).find(Boolean);
    if (f) return f;
  } catch (e) { console.warn(e); }
  return FORMAT.OFFICE;
}

/** true — тикет наш, обрабатываем; false — его уже обработал (или обрабатывает) другой вызов. */
function trackerClaim_(key) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const p = PropertiesService.getScriptProperties();
    const seen = JSON.parse(p.getProperty('TRACKER_SEEN') || '[]');
    if (seen.indexOf(key) >= 0) return false;
    seen.push(key);
    p.setProperty('TRACKER_SEEN', JSON.stringify(seen.slice(-500)));
    return true;
  } finally {
    lock.releaseLock();
  }
}

/** Тикет не подошёл — снимаем отметку, чтобы его можно было отправить повторно. */
function trackerRelease_(key) {
  const p = PropertiesService.getScriptProperties();
  const seen = JSON.parse(p.getProperty('TRACKER_SEEN') || '[]').filter(k => k !== key);
  p.setProperty('TRACKER_SEEN', JSON.stringify(seen));
}

/**
 * Запустить один раз из редактора (▶ trackerSetup): создаёт секретный ключ и показывает,
 * что вставить в триггер очереди. Повторный запуск показывает тот же ключ.
 */
function trackerSetup() {
  const p = PropertiesService.getScriptProperties();
  let secret = p.getProperty('TRACKER_SECRET');
  if (!secret) { secret = Utilities.getUuid().replace(/-/g, ''); p.setProperty('TRACKER_SECRET', secret); }
  const url = String(getSetting_('URL веб-приложения') || 'ССЫЛКА_НА_ВЕБ-ПРИЛОЖЕНИЕ_/exec').trim();
  const body = '{"action":"tracker","secret":"' + secret + '","key":{{issue.key.json}},' +
    '"summary":{{issue.summary.json}},"description":{{issue.description.json}},"author":"{{issue.author.login}}"}';
  const text = 'Адрес (POST): ' + url + '\nContent-Type: application/json\n\nТело запроса:\n' + body;
  console.log(text);
  try { SpreadsheetApp.getUi().alert('Настройки для триггера Трекера', text, SpreadsheetApp.getUi().ButtonSet.OK); }
  catch (e) { /* запуск из редактора без таблицы — текст в журнале выполнения */ }
}


// ===================== Move.gs =====================
/**
 * Перемещение мебели между местами офиса — без возврата на склад.
 * Например: диван из «Этаж 4 · Холл» → «Этаж 5 · Холл». Остаток склада не меняется,
 * в «Мебели по местам» количество уменьшается в одном месте и прибавляется в другом,
 * в журнал пишется операция «Перемещение».
 */

// Действие сайта moveFurniture — в Api.gs.

/** m: {floor, room, item, qty, toFloor, toRoom, comment}. Возвращает текст для сообщения на сайте. */
function moveFurniture_(m, by) {
  const item = String(m.item || '').trim();
  const qty = Math.floor(Number(m.qty));
  const from = { floor: String(m.floor == null ? '' : m.floor).trim(), room: String(m.room || '').trim() };
  const to = { floor: String(m.toFloor == null ? '' : m.toFloor).trim(), room: String(m.toRoom || '').trim() };
  if (!item) throw new Error('Выберите, что переносите.');
  if (!(qty > 0)) throw new Error('Укажите количество — целое число больше нуля.');
  // «Куда» может быть складом (стол забрали при ремонте / заменили на подъёмный) или списанием
  const toStock = to.floor === '__stock', toOff = to.floor === '__writeoff';
  if (!to.floor) throw new Error('Выберите этаж, куда переносите.');
  if (from.floor === to.floor && normalize_(from.room) === normalize_(to.room)) throw new Error('Место «откуда» и «куда» совпадает.');

  const place = p => 'Этаж ' + p.floor + (p.room ? ' · ' + p.room : '');
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const { sh, rows, start } = readRows_('FURNITURE');
    const s0 = start || 2;
    const iF = ci_('FURNITURE', 'Этаж'), iR = ci_('FURNITURE', 'Помещение / зона');
    const iI = ci_('FURNITURE', 'Позиция'), iQ = ci_('FURNITURE', 'Количество');
    const idx = rows.findIndex(r => String(r[iF]).trim() === from.floor &&
      normalize_(r[iR]) === normalize_(from.room) && normalize_(r[iI]) === normalize_(item));
    if (idx < 0) throw new Error('В «' + place(from) + '» не числится «' + item + '». Обновите страницу.');
    const cur = Number(rows[idx][iQ]) || 0;
    if (qty > cur) throw new Error('В «' + place(from) + '» всего ' + cur + ' шт. «' + item + '».');

    // Сначала «куда» (новая строка добавится в конец и не сдвинет строку «откуда»), потом «откуда»
    if (!toStock && !toOff) upsertFurniture_(to.floor, to.room, rows[idx][iI], qty, 'add', '');
    if (qty < cur) {
      sh.getRange(s0 + idx, iQ + 1).setValue(cur - qty);
    } else {
      // Google не даёт удалить последнюю строку под закреплённой шапкой — оставляем пустую в запасе
      if (sh.getMaxRows() - 1 <= sh.getFrozenRows()) sh.insertRowsAfter(sh.getMaxRows(), 1);
      sh.deleteRow(s0 + idx);
    }

    const it = findItemByName_(getCatalog_(), item) || {};
    const comment = String(m.comment || '').trim();
    if (toStock) {
      appendJournal_([{ op: OPS.RETURN, id: it.id || '', name: rows[idx][iI], qty, from: place(from), to: PLACE.STOCK,
                        floor: from.floor, room: from.room, by, comment }]);
      recalcStock_();
    } else if (toOff) {
      appendJournal_([{ op: OPS.WRITEOFF, id: it.id || '', name: rows[idx][iI], qty, from: place(from), to: 'Снято с учёта',
                        floor: from.floor, room: from.room, by, comment }]);
    } else {
      appendJournal_([{ op: OPS.MOVE, id: it.id || '', name: rows[idx][iI], qty, from: place(from), to: place(to),
                        floor: to.floor, by, comment }]);
    }
  } finally {
    lock.releaseLock();
  }
  if (toStock) return 'Возвращено на склад: ' + item + ', ' + qty + ' шт. — из «' + place(from) + '».';
  if (toOff) return 'Списано: ' + item + ', ' + qty + ' шт. — из «' + place(from) + '».';
  return 'Перенесено: ' + item + ', ' + qty + ' шт. — ' + place(from) + ' → ' + place(to);
}


// ===================== Demand.gs =====================
/**
 * «Нужно закупить по заявкам»: сколько каждой позиции просят в открытых заявках
 * (новые, в очереди и в работе, в том числе из тикетов) против остатка на складе.
 * В 1 и 3 квартале копится очередь — к концу квартала здесь готовый список закупки.
 */

// Действие сайта demand — в Api.gs.

/** [{name, category, fresh, work, requests, inStock, min, need}] — только то, чего не хватает, по убыванию нехватки. */
function purchaseDemand_() {
  const iSt = ci_('REQUESTS', 'Статус'), iAct = ci_('REQUESTS', 'Действие'), iIt = ci_('REQUESTS', 'Позиции');
  const want = {};
  readRows_('REQUESTS').rows.forEach(r => {
    const st = r[iSt];
    if (!isOpenStatus_(st) || r[iAct] !== ACTION.ORDER) return;
    String(r[iIt] || '').split('\n').map(s => s.trim()).filter(String).forEach(n => {
      const k = normalize_(n);
      const w = want[k] = want[k] || { name: n, fresh: 0, work: 0 };
      if (st === STATUS.WORK) w.work++; else w.fresh++;   // fresh — новые и в очереди
    });
  });
  const catalog = getCatalog_();
  const out = Object.keys(want).map(k => {
    const w = want[k];
    const it = findItemByName_(catalog, w.name) || {};
    const inStock = Number(it.inStock) || 0, min = Number(it.min) || 0;
    const requests = w.fresh + w.work;
    return { name: it.name || w.name, category: it.category || '', fresh: w.fresh, work: w.work, requests,
             inStock, min, need: Math.max(0, requests + min - inStock), unknown: !it.name };
  }).filter(x => x.need > 0)
    .sort((a, b) => b.need - a.need || a.name.localeCompare(b.name, 'ru'));
  const q = queueInfo_(new Date());
  return { items: out, total: out.reduce((s, x) => s + x.need, 0),
           queue: q.active ? 'Сейчас ' + q.quarter + ' квартал — сбор заявок, выдача не раньше ' + q.from + '.' : '' };
}


// ===================== Rename.gs =====================
/**
 * Аккуратные названия позиций и переименование / объединение.
 * Сайт: Склад → «Переименовать позиции» (suggestNames, aiNames, renameItems) и «Новая позиция» (cleanItemName_).
 */

/** Название без лишних пробелов и знаков по краям, с заглавной буквы. «ТУМБОЧКА» → «Тумбочка». */
function cleanItemName_(name) {
  const s = String(name == null ? '' : name)
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-–—•.,;:]+|[\s\-–—•,;:]+$/g, '')
    .trim();
  return tidyCase_(s);
}

/**
 * Регистр: слова КАПСОМ (4+ буквы) → строчными, первая буква названия — заглавная.
 * Не трогаем: текст в кавычках (марки, модели), короткие аббревиатуры (МФУ, LED), слова с цифрами.
 */
function tidyCase_(s) {
  if (!s) return '';
  const out = s.replace(/"[^"]*"|«[^»]*»|[^\s"«]+/g, w => {
    if (/^["«]/.test(w) || /\d/.test(w)) return w;
    const letters = w.replace(/[^A-Za-zА-Яа-яЁё]/g, '');
    return letters.length >= 4 && letters === letters.toUpperCase() ? w.toLowerCase() : w;
  });
  return out.charAt(0).toUpperCase() + out.slice(1);
}

/** Для окна «Переименовать позиции»: все позиции и предложение без ИИ (только аккуратный регистр). */
function suggestItemNames_() {
  return {
    aiReady: !!PropertiesService.getScriptProperties().getProperty('AI_API_KEY'),
    items: getCatalog_().map(i => ({ id: i.id, name: i.name, category: i.category || '', inStock: i.inStock,
                                     suggestion: cleanItemName_(i.name) }))
  };
}

/** ИИ предлагает понятные названия. Быстрый режим: если Google перегружен — сразу ошибка, сайт предложит повторить. */
function aiItemNames_() {
  const names = getCatalog_().map(i => i.name);
  if (!names.length) return { names: {} };
  const prompt =
    'Ты помогаешь навести порядок в названиях позиций склада офиса (мебель, аксессуары, техника).\n' +
    'Названия: ' + JSON.stringify(names) + '\n\n' +
    'Для каждого предложи аккуратное название: единственное число («Стол рабочий», а не «Столы рабочие»), ' +
    'без КАПСА, понятными словами, главное слово первым. Марки и модели (в кавычках, латиницей, с цифрами) сохраняй как есть. ' +
    'Если название уже хорошее — верни его без изменений. Одинаковые по смыслу позиции называй одинаково.\n' +
    'Ответ — только JSON-объект {"старое название": "новое название"}, без пояснений.';
  const text = callAI_(prompt, null, { quick: true });
  const clean = String(text || '').replace(/```(?:json)?/gi, '').trim();
  const s = clean.indexOf('{'), e = clean.lastIndexOf('}');
  let map = {};
  if (s >= 0 && e > s) { try { map = JSON.parse(clean.slice(s, e + 1)); } catch (err) { map = {}; } }
  const out = {};
  Object.keys(map).forEach(k => { const v = cleanItemName_(map[k]); if (v) out[k] = v; });
  return { names: out };
}

/**
 * Переименовать / объединить: changes = [{id, to}].
 * Название меняется везде: склад, журнал, «Выдано», «Мебель по местам», заявки, память сопоставлений.
 * Если новое название совпало с другой позицией — позиции объединяются (история и остатки складываются).
 */
function renameItems_(changes) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  let renamed = 0, merged = 0;
  try {
    const { sh: cs, rows: cr, start: c0 } = readRows_('CATALOG');
    const iId = ci_('CATALOG', 'ID'), iN = ci_('CATALOG', 'Позиция'), iCat = ci_('CATALOG', 'Категория');
    const iFE = ci_('CATALOG', 'Выдаётся сотрудникам'), iAud = ci_('CATALOG', 'Кому выдаётся'), iMin = ci_('CATALOG', 'Мин. остаток');
    const byId = {};
    cr.forEach((r, k) => { if (String(r[iId]).trim()) byId[String(r[iId])] = k; });
    const finalName = cr.map(r => String(r[iN]).trim());
    (changes || []).forEach(ch => {
      const k = byId[String(ch.id)];
      const to = cleanItemName_(ch.to);
      if (k !== undefined && to) finalName[k] = to;
    });

    // Группы по итоговому названию: в каждой одна позиция остаётся, остальные вливаются в неё
    const groups = {};
    cr.forEach((r, k) => {
      if (!String(r[iId]).trim() || !finalName[k]) return;
      const g = normalize_(finalName[k]);
      (groups[g] = groups[g] || []).push(k);
    });
    const nameMap = {}, idMap = {};
    Object.keys(groups).forEach(g => {
      const ks = groups[g];
      let keeper = ks.find(k => normalize_(cr[k][iN]) === g);
      if (keeper === undefined) keeper = ks[0];
      const name = finalName[keeper];
      ks.forEach(k => {
        const old = String(cr[k][iN]).trim();
        if (old !== name) nameMap[normalize_(old)] = name;
        if (k === keeper) return;
        idMap[String(cr[k][iId])] = String(cr[keeper][iId]);
        merged++;
        // переносим то, чего нет у остающейся позиции
        if (!String(cr[keeper][iCat]).trim()) cr[keeper][iCat] = cr[k][iCat];
        if (isYes_(cr[k][iFE]) && !isYes_(cr[keeper][iFE])) {
          cr[keeper][iFE] = 'да';
          if (!String(cr[keeper][iAud]).trim()) cr[keeper][iAud] = cr[k][iAud] || AUDIENCE.OFFICE;
        }
        cr[keeper][iMin] = Math.max(Number(cr[keeper][iMin]) || 0, Number(cr[k][iMin]) || 0);
      });
      if (String(cr[keeper][iN]).trim() !== name) renamed++;
      cr[keeper][iN] = name;
    });
    if (!Object.keys(nameMap).length && !Object.keys(idMap).length) return { message: 'Менять нечего — названия те же.' };

    // Склад: первые колонки (ID … Мин. остаток), расчётные пересчитает recalcStock_
    const w = iMin + 1;
    cs.getRange(c0, 1, cr.length, w).setValues(cr.map(r => r.slice(0, w)));

    const mapName = v => { const n = nameMap[normalize_(v)]; return n || v; };
    rewriteColumn_('JOURNAL', 'Позиция', mapName);
    rewriteColumn_('JOURNAL', 'ID позиции', v => idMap[String(v)] || v);
    rewriteColumn_('ISSUED', 'Позиция', mapName);
    rewriteColumn_('REQUESTS', 'Позиции', v => String(v || '').split('\n').map(mapName).join('\n'));
    rewriteColumn_('FURNITURE', 'Позиция', mapName);
    mergeFurnitureDuplicates_();

    // Память сопоставлений: старые названия → новые (и старые записи, что вели на старое название)
    const aliases = getItemAliases_();
    Object.keys(aliases).forEach(k => { aliases[k] = mapName(aliases[k]); });
    Object.keys(nameMap).forEach(k => { aliases[k] = nameMap[k]; });
    PropertiesService.getScriptProperties().setProperty('ITEM_ALIASES', JSON.stringify(aliases));

    if (Object.keys(idMap).length) deleteRowsWhere_('CATALOG', r => !!idMap[String(r[iId])]);
  } finally { lock.releaseLock(); }
  afterCatalogChange_();
  const parts = [];
  if (renamed) parts.push('переименовано: ' + renamed);
  if (merged) parts.push('объединено: ' + merged);
  return { message: 'Готово — ' + (parts.join(', ') || 'названия обновлены') + '.' };
}

/** Переписать одну колонку листа функцией fn (одно чтение, одна запись, только если что-то изменилось). */
function rewriteColumn_(key, col, fn) {
  const { sh, rows, start } = readRows_(key);
  if (!rows.length) return;
  const i = ci_(key, col);
  let changed = false;
  const vals = rows.map(r => {
    const v = fn(r[i]);
    if (v !== r[i]) changed = true;
    return [v];
  });
  if (changed) sh.getRange(start, i + 1 + colOffset_(key), vals.length, 1).setValues(vals);
}

/** После объединения в «Мебели по местам» могли появиться две строки «этаж + место + позиция» — складываем. */
function mergeFurnitureDuplicates_() {
  const { sh, rows, start } = readRows_('FURNITURE');
  const iF = ci_('FURNITURE', 'Этаж'), iR = ci_('FURNITURE', 'Помещение / зона');
  const iI = ci_('FURNITURE', 'Позиция'), iQ = ci_('FURNITURE', 'Количество');
  const first = {}, drop = [];
  const qty = rows.map(r => [r[iQ]]);
  rows.forEach((r, k) => {
    if (!String(r[iI]).trim()) return;
    const key = String(r[iF]) + '|' + normalize_(r[iR]) + '|' + normalize_(r[iI]);
    if (first[key] === undefined) { first[key] = k; return; }
    qty[first[key]][0] = (Number(qty[first[key]][0]) || 0) + (Number(r[iQ]) || 0);
    drop.push(k);
  });
  if (!drop.length) return;
  sh.getRange(start, iQ + 1, qty.length, 1).setValues(qty);
  const set = new Set(drop);
  let k = -1;
  deleteRowsWhere_('FURNITURE', () => set.has(++k));
}


// ===================== Place.gs =====================
/**
 * Места сотрудников: офисная карта (лист «Места»), сравнение с прежним местом сотрудника,
 * кнопки бота «обновить место» и «добавить место на карту».
 *
 * За сотрудником один стол; кабинет могут делить несколько сотрудников.
 * Вещь числится за сотрудником и его местом: этаж → кабинет (если указан) → стол.
 */

const MAP_SHEET = 'Места';
const MAP_HEAD = ['Этаж', 'Кабинет', 'Стол', 'Название'];
const MARK_NEW = '➕ ';     // строка в «Проверках»: места нет на карте
const MARK_DIFF = '🔄 ';    // строка в «Проверках»: у сотрудника было другое место

// ---------- Офисная карта ----------

let officeMapCache_ = null;
/** Строки листа «Места»: [{floor, room, desk}]. Листа нет — null. */
function officeMap_() {
  if (officeMapCache_) return officeMapCache_;
  const sh = ss_().getSheetByName(MAP_SHEET);
  if (!sh || sh.getLastRow() < 1) return null;
  const vals = sh.getRange(1, 1, sh.getLastRow(), Math.max(1, Math.min(sh.getLastColumn(), 4))).getDisplayValues();
  const head = vals[0].map(h => normalize_(h));
  const iF = head.indexOf('этаж'), iR = head.indexOf('кабинет'), iD = head.indexOf('стол');
  if (iF < 0) return null;
  const v = (r, i) => i >= 0 ? String(r[i]).trim() : '';
  officeMapCache_ = vals.slice(1).filter(r => v(r, iF))
    .map(r => ({ floor: v(r, iF), room: v(r, iR), desk: v(r, iD) }));
  return officeMapCache_;
}

/** Ищем номер стола (73680), иначе номер кабинета (3.36). {floor, mapRoom} — стол; {floor, room} — кабинет. */
function officeMapPlace_(d) {
  const map = officeMap_();
  if (!map) return null;
  const byDesk = map.find(x => x.desk && normalize_(x.desk) === d);
  if (byDesk) return { floor: byDesk.floor, mapRoom: byDesk.room, src: 'map' };
  const byRoom = map.find(x => x.room && normalize_(x.room) === d);
  return byRoom ? { floor: byRoom.floor, room: byRoom.room, src: 'map' } : null;
}

/** В каком кабинете стоит стол по карте ('' — не знаем). */
let seatRoomCache_ = null;
function roomOfDesk_(desk) {
  if (!desk) return '';
  const map = officeMap_();
  const x = map && map.find(m => m.desk && normalize_(m.desk) === normalize_(desk));
  if (x && x.room) return x.room;
  // нет в «Местах» — берём кабинет из «Рабочих мест» (его приносит сверка с картой)
  if (!seatRoomCache_) {
    seatRoomCache_ = {};
    try { readSeats_().forEach(s => { if (s.desk && s.room) seatRoomCache_[normalize_(s.desk)] = s.room; }); } catch (e) { /* листа нет */ }
  }
  return seatRoomCache_[normalize_(desk)] || '';
}

/** Этажи для кнопок: из «Мест», иначе 1…число этажей офиса. */
function mapFloors_() {
  const set = {};
  (officeMap_() || []).forEach(x => { set[x.floor] = 1; });
  for (let i = 1; i <= (Number(getFloorsCount_()) || 0); i++) set[String(i)] = 1;
  return Object.keys(set).sort((a, b) => Number(a) - Number(b));
}

/** Добавить стол или кабинет на карту. */
function addMapPlace_(floor, room, desk) {
  let sh = ss_().getSheetByName(MAP_SHEET);
  if (!sh) {
    sh = ss_().insertSheet(MAP_SHEET);
    sh.getRange(1, 1, 1, MAP_HEAD.length).setValues([MAP_HEAD]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  const r = sh.getLastRow() + 1;
  sh.getRange(r, 1, 1, 4).setNumberFormat('@').setValues([[String(floor), room || '', desk || '', 'добавлено из заявки']]);
  officeMapCache_ = null;
}

// ---------- Прежнее место сотрудника ----------

/** Последнее место сотрудника по «Выдано» (то, что числится сейчас): {floor, room, desk} или null. */
function employeePlace_(login) {
  const L = normalize_(login);
  if (!L) return null;
  try { const s = seatOf_(login); if (s) return s; } catch (e) {}   // «Рабочие места» — главный источник
  const c = n => ci_('ISSUED', n);
  const rows = readRows_('ISSUED').rows.filter(r => normalize_(r[c('Логин')]) === L &&
    r[c('Статус')] === ISSUED_STATUS.ACTIVE && (String(r[c('Стол')]).trim() || String(r[c('Кабинет')]).trim()));
  if (!rows.length) return null;
  const r = rows[rows.length - 1];
  return { floor: String(r[c('Этаж')]).trim(), room: String(r[c('Кабинет')]).trim(), desk: String(r[c('Стол')]).trim() };
}

/**
 * Сравнить новое место из заявки с прежним местом сотрудника.
 * null — совпадает или раньше ничего не числилось.
 * {kind:'add'} — то же место, данных стало больше (был только стол — теперь известен и кабинет, и наоборот);
 * {kind:'change'} — другое место. merged — что записать.
 */
function placeDiff_(login, nw) {
  const old = employeePlace_(login);
  if (!old) return null;
  const n = { floor: String(nw.floor || '').trim(), room: String(nw.room || '').trim(), desk: String(nw.desk || '').trim() };
  if (!n.room && !n.desk) return null;
  const eq = (a, b) => normalize_(a) === normalize_(b);
  let kind;
  if ((n.desk && old.desk && !eq(n.desk, old.desk)) || (n.room && old.room && !eq(n.room, old.room))) {
    kind = 'change';
  } else if (n.room && !old.room && old.desk && !n.desk) {
    // был стол, теперь кабинет: если стол по карте в другом кабинете — сотрудник переехал
    const mr = roomOfDesk_(old.desk);
    kind = mr && !eq(mr, n.room) ? 'change' : 'add';
  } else if (n.desk && !old.desk && old.room && !n.room) {
    const mr = roomOfDesk_(n.desk);
    kind = mr && !eq(mr, old.room) ? 'change' : 'add';
  } else if (n.floor && old.floor && !eq(n.floor, old.floor)) {
    kind = 'change';
  } else {
    // то же место; новых данных нет — сравнивать нечего
    const more = (n.room && !old.room) || (n.desk && !old.desk);
    if (!more) return null;
    kind = 'add';
  }
  const merged = kind === 'add'
    ? { floor: n.floor || old.floor, room: n.room || old.room, desk: n.desk || old.desk }
    : { floor: n.floor || old.floor, room: n.room, desk: n.desk };
  return { kind, old, merged };
}

function placeText_(p) {
  return ['этаж ' + (p.floor || '?'), p.room ? 'кабинет ' + p.room : '', p.desk ? 'стол ' + p.desk : '']
    .filter(Boolean).join(', ');
}

/** Строка для «Проверок» при создании заявки. */
function placeDiffNote_(login, nw) {
  const d = placeDiff_(login, nw);
  if (!d) return '';
  return MARK_DIFF + 'Ранее за сотрудником: ' + placeText_(d.old) + '. ' +
    (d.kind === 'add' ? 'Дополнить данные: ' + placeText_(d.merged) + '?' : 'Изменить на новое: ' + placeText_(d.merged) + '?');
}

// ---------- Кнопки бота ----------

/** Дополнительные ряды кнопок для открытой заявки. */
function placeKeyboardRows_(r) {
  const checks = String(r.checks || '');
  const has = mark => checks.split('\n').some(l => l.indexOf(mark) === 0);
  const b = (text, act) => ({ text, callback_data: r.id + '|' + act });
  const rows = [];
  if (has(MARK_NEW)) rows.push([b('➕ Добавить место на карту', 'addp')]);
  if (has(MARK_DIFF)) rows.push([b('🔄 Да, обновить место', 'place'), b('Оставить как было', 'placeno')]);
  return rows;
}

/** Выбор «стол или кабинет», затем этажа. */
function addPlaceKeyboard_(r, kind) {
  const b = (text, act) => ({ text, callback_data: r.id + '|' + act });
  const v = r.desk || r.room;
  if (!kind) {
    return { inline_keyboard: [[b('🪑 ' + v + ' — это стол', 'addp|d'), b('🚪 ' + v + ' — это кабинет', 'addp|r')],
                               [b('« Назад', 'back')]] };
  }
  const floors = mapFloors_().map(f => b('Этаж ' + f, 'addp|' + kind + f));
  const rows = [];
  for (let i = 0; i < floors.length; i += 4) rows.push(floors.slice(i, i + 4));
  rows.push([b('« Назад', 'addp')]);
  return { inline_keyboard: rows };
}

/** Заменить строку «Проверок», начинающуюся с mark (пустая line — удалить). */
function setCheckLine_(r, mark, line) {
  const lines = String(r.checks || '').split('\n').filter(String);
  const i = lines.findIndex(l => l.indexOf(mark) === 0);
  if (i >= 0) { if (line) lines[i] = line; else lines.splice(i, 1); } else if (line) lines.push(line);
  r.checks = lines.join('\n');
  updateRequest_(r.row, { 'Проверки': r.checks });
}

/**
 * act: place | placeno | addp (arg: '' | 'd' | 'r' | 'd3' | 'r-1').
 * Возвращает {message, keyboard?} — keyboard: показать промежуточные кнопки вместо обычных.
 */
function placeAction_(id, act, arg, by) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const r = getRequest_(id);
    if (!r) return { message: 'Заявка не найдена' };

    if (act === 'placeno') {
      setCheckLine_(r, MARK_DIFF, '↩️ Место сотрудника оставлено как было (' + by + ')');
      return { message: 'Место сотрудника оставлено как было' };
    }

    if (act === 'place') {
      const d = placeDiff_(r.login, r);
      setCheckLine_(r, MARK_DIFF, '');
      if (!d) return { message: 'Место уже совпадает' };
      const n = updateEmployeePlace_(r.login, d.merged);
      updateRequest_(r.row, { 'Этаж': d.merged.floor, 'Кабинет': d.merged.room, 'Стол': d.merged.desk });
      const t = placeText_(d.merged);
      setCheckLine_(getRequest_(id), '✅ Место', '✅ Место обновлено: ' + t + ' (' + by + ')');
      return { message: 'Обновлено: ' + t + (n ? ', записей в «Выдано»: ' + n : '') };
    }

    if (act === 'addp') {
      const v = String(r.desk || r.room || '').trim();
      if (!v) return { message: 'В заявке нет номера стола или кабинета' };
      const m = String(arg || '').match(/^([dr])(-?\d+)?$/);
      if (!m) return { keyboard: addPlaceKeyboard_(r, ''), message: 'Это стол или кабинет?' };
      if (m[2] === undefined) return { keyboard: addPlaceKeyboard_(r, m[1]), message: 'Выберите этаж' };
      const floor = m[2], isRoom = m[1] === 'r';
      const room = isRoom ? v : '', desk = isRoom ? '' : v;
      addMapPlace_(floor, room, desk);
      updateRequest_(r.row, { 'Этаж': floor, 'Кабинет': room, 'Стол': desk });
      const fresh = getRequest_(id);
      setCheckLine_(fresh, MARK_NEW, '✅ Добавлено на карту: ' + placeText_({ floor, room, desk }) + ' (' + by + ')');
      const note = placeDiffNote_(fresh.login, { floor, room, desk });
      if (note) setCheckLine_(getRequest_(id), MARK_DIFF, note);
      return { message: 'Место добавлено: этаж ' + floor + (isRoom ? ', кабинет ' : ', стол ') + v };
    }
    return { message: 'Неизвестное действие' };
  } finally {
    lock.releaseLock();
  }
}

/** Всё, что числится за сотрудником, — на новое место (один стол на сотрудника). */
function updateEmployeePlace_(login, p) {
  try { setSeat_(login, p, 'бот: обновлено место'); } catch (e) { console.warn('Рабочие места: ' + e.message); }
  const { sh, rows, start } = readRows_('ISSUED');
  if (!rows.length) return 0;
  const L = normalize_(login), c = n => ci_('ISSUED', n);
  const iF = c('Этаж'), iR = c('Кабинет'), iD = c('Стол');
  let n = 0;
  const block = rows.map(r => {
    const mine = normalize_(r[c('Логин')]) === L && r[c('Статус')] === ISSUED_STATUS.ACTIVE;
    if (!mine) return [r[iF], r[iR], r[iD]];
    n++;
    return [p.floor, p.room || '', p.desk || ''];
  });
  if (n) {
    const col = k => k + 1 + colOffset_('ISSUED');
    sh.getRange(start, col(iF), block.length, 1).setValues(block.map(x => [x[0]]));
    sh.getRange(start, col(iR), block.length, 2).setNumberFormat('@')
      .setValues(block.map(x => [String(x[1] == null ? '' : x[1]), String(x[2] == null ? '' : x[2])]));
  }
  return n;
}

// ---------- Разбор места из файла: «(к 4.27)», «каб. 1.21», «73680» ----------

/** Похоже на номер кабинета: 4.27, 6.04/1, 2.34-1, D-1. */
function looksLikeRoom_(s) {
  return /^(\d{1,2}\.\d{1,3}([\/-]\d+)?|d-?\d{1,2})$/i.test(String(s || '').trim());
}

/** Чистим текст места: убираем скобки и слова «к», «каб.», «кабинет». */
function cleanPlaceText_(s) {
  return String(s == null ? '' : s).trim()
    .replace(/[()\[\]]/g, ' ')
    .replace(/^\s*(кабинет|каб\.?|к\.?|room)\s*/i, '')
    .replace(/\s+/g, ' ').trim();
}

/**
 * Приводим место в порядок: кабинет из колонки «Стол» переносим в «Кабинет»,
 * этаж берём по карте «Места» (иначе по первой цифре номера кабинета).
 * x: {floor, room, desk} → тот же объект, исправленный.
 */
function normalizePlace_(x) {
  let floor = String(x.floor == null ? '' : x.floor).trim();
  let room = cleanPlaceText_(x.room);
  let desk = cleanPlaceText_(x.desk);
  if (desk && !room && looksLikeRoom_(desk)) {
    const asDesk = officeMapPlace_(normalize_(desk));
    if (!asDesk || !asDesk.mapRoom) { room = desk; desk = ''; }
  }
  if (!floor) {
    const p = (desk && officeMapPlace_(normalize_(desk))) || (room && officeMapPlace_(normalize_(room)));
    if (p && p.floor) floor = p.floor;
    else if (room && /^\d+\./.test(room) && !officeMap_()) floor = String(Number(room.split('.')[0]) || '');
  }
  x.floor = floor; x.room = room; x.desk = desk;
  return x;
}

/** Кнопка «Заполнить места по карте»: чиним уже загруженные строки «Выдано» в текущем офисе. */
function issuedFillPlaces_() {
  const { sh, rows, start } = readRows_('ISSUED');
  if (!rows.length) return { message: 'В «Выдано» пусто.' };
  const iF = ci_('ISSUED', 'Этаж'), iR = ci_('ISSUED', 'Кабинет'), iD = ci_('ISSUED', 'Стол');
  let changed = 0;
  const out = rows.map(r => {
    const before = [r[iF], r[iR], r[iD]].map(v => String(v == null ? '' : v).trim());
    const p = normalizePlace_({ floor: r[iF], room: r[iR], desk: r[iD] });
    const after = [p.floor, p.room, p.desk];
    if (after.join('|') !== before.join('|')) changed++;
    return after;
  });
  if (!changed) return { message: 'Всё уже заполнено — менять нечего.' };
  sh.getRange(start, 1 + colOffset_('ISSUED') + iF, out.length, 3).setNumberFormat('@').setValues(out);
  return { message: 'Исправлено строк: ' + changed + '.' + (officeMap_() ? '' : ' Листа «Места» нет — этажи взяты по номеру кабинета.') };
}


// ---------- Рабочие места: кто где сидит ----------
// Место (номер стола или кабинет) — зона на карте. Сотрудник закреплён за местом даже без выданных вещей.
// Один сотрудник — одно место; одно место — один сотрудник (новый вытесняет прежнего).

function seatKey_(p) { return normalize_(p.desk) ? 'd|' + normalize_(p.desk) : 'r|' + normalize_(p.room); }

/** Все закреплённые места: [{row, floor, room, desk, login}]. */
function readSeats_() {
  const { rows, start } = readRows_('SEATS');
  const c = n => ci_('SEATS', n);
  return rows.map((r, i) => ({ row: start + i, floor: String(r[c('Этаж')]).trim(), room: String(r[c('Кабинет')]).trim(),
    desk: String(r[c('Стол')]).trim(), login: String(r[c('Сотрудник')]).trim() })).filter(x => x.desk || x.room);
}

/** Закрепить многих сразу: list [{login, floor, room, desk}]. Возвращает сколько записано. */
function setSeatsMany_(list, src) {
  const sh = sheet_('SEATS');
  const cur = readSeats_();
  const byKey = {}; const order = [];
  cur.forEach(x => { const k = seatKey_(x); if (!byKey[k]) order.push(k); byKey[k] = x; });
  let n = 0;
  list.forEach(d => {
    const p = normalizePlace_({ floor: d.floor, room: d.room, desk: d.desk });
    const L = normalize_(d.login);
    if (!L || (!p.desk && !p.room)) return;
    // освобождаем прежнее место этого сотрудника
    Object.keys(byKey).forEach(k => { if (normalize_(byKey[k].login) === L) { byKey[k].login = ''; byKey[k].src = src; byKey[k].changed = true; } });
    const k = seatKey_(p);
    if (!byKey[k]) { order.push(k); byKey[k] = {}; }
    Object.assign(byKey[k], { floor: p.floor, room: p.room, desk: p.desk, login: String(d.login).trim(), src, changed: true });
    n++;
  });
  const now = new Date();
  // перечитываем старые «Обновлено/Откуда», чтобы не затереть
  const old = readRows_('SEATS');
  const iU = ci_('SEATS', 'Обновлено'), iS = ci_('SEATS', 'Откуда');
  cur.forEach(x => { const r = old.rows[x.row - old.start]; const k = seatKey_(x); if (!byKey[k].changed) { byKey[k].updated = r[iU]; byKey[k].srcOld = r[iS]; } });
  const vals = order.map(k => { const x = byKey[k]; return [x.floor, x.room, x.desk, x.login, x.changed ? now : (x.updated || ''), x.changed ? x.src : (x.srcOld || '')]; });
  if (old.rows.length) sh.getRange(old.start, 1 + colOffset_('SEATS'), old.rows.length, HEADERS.SEATS.length).clearContent();
  if (vals.length) {
    sh.getRange(2, 1 + colOffset_('SEATS') + ci_('SEATS', 'Кабинет'), vals.length, 2).setNumberFormat('@');
    sh.getRange(2, 1 + colOffset_('SEATS'), vals.length, HEADERS.SEATS.length).setValues(vals);
  }
  seatRoomCache_ = null;
  return n;
}

/** Закрепить одного. */
function setSeat_(login, place, src) { return setSeatsMany_([Object.assign({ login }, place)], src); }

/** Освободить место сотрудника (уволился, декрет). */
function freeSeat_(login, src) {
  const L = normalize_(login);
  const x = readSeats_().find(s => normalize_(s.login) === L);
  if (!x) return false;
  sheet_('SEATS').getRange(x.row, 1 + colOffset_('SEATS') + ci_('SEATS', 'Сотрудник'), 1, 3).setValues([['', new Date(), src || '']]);
  return true;
}

/** Где сидит сотрудник по «Рабочим местам» (или null). */
function seatOf_(login) {
  const L = normalize_(login);
  const x = L ? readSeats_().find(s => normalize_(s.login) === L) : null;
  return x ? { floor: x.floor, room: x.room, desk: x.desk } : null;
}


// ===================== Site.gs =====================
/**
 * Сайт ТМЦ прямо из Apps Script — для корпоративного Google, где веб-приложение доступно
 * только внутри домена и сайт на GitHub к скрипту не достучится.
 * Ссылка /exec — панель ответственных, /exec?page=zayavka — форма для сотрудников.
 * Страницы SiteAdmin/SiteForm и site_* собираются из сайта (docs/) скриптом tools/build-gas.py.
 */

function sitePage_(file, e) {
  const t = HtmlService.createTemplateFromFile(file);
  // форма сотрудника: ?page=zayavka&office=<код> — офис из листа «Офисы» (Offices.gs); без кода — главный
  let o = null;
  try { o = officeByCode_(e && e.parameter && e.parameter.office) || masterOffice_(); } catch (err) { /* листа «Офисы» ещё нет */ }
  if (o) useOffice_(o);
  t.officeId = o ? o.code : 'gas';
  t.office = String(getSetting_('Название офиса') || (o && o.name) || 'Офис');
  t.formUrl = ScriptApp.getService().getUrl() + '?page=zayavka';
  return t.evaluate()
    .setTitle(file === 'SiteForm' ? 'Заявка на ТМЦ' : 'Учёт ТМЦ')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

/** Стили и скрипты сайта внутрь страницы. */
function inc_(name) {
  return HtmlService.createHtmlOutputFromFile(name).getContent();
}

/** Вызов с сайта (google.script.run): то же, что POST на /exec, ответ — текст JSON. */
function siteCall(json) {
  let body;
  try { body = JSON.parse(json); } catch (e) { return JSON.stringify({ ok: false, error: 'Неверный запрос' }); }
  // на сайте внутри Google вход только по корпоративной почте из списка «Доступ» — пароль офиса не принимаем
  if (body && body.action === 'login') return JSON.stringify({ ok: false, error: 'Вход только по корпоративной почте.' });
  return apiResponse_(body).getContent();
}


// ===================== Bridge.gs =====================
/**
 * Мост Трекер → корпоративный скрипт.
 *
 * Корпоративный Google не пускает Трекер к своему веб-приложению (ошибка 401),
 * но сам ходить наружу может. Поэтому:
 *   • ЛИЧНЫЙ скрипт («почтовый ящик»): Трекер шлёт тикеты сюда, как раньше; заявку он не создаёт,
 *     а кладёт тикет на лист «Мост: тикеты».
 *   • КОРПОРАТИВНЫЙ скрипт («приёмник»): раз в минуту забирает новые тикеты из личного
 *     и создаёт заявки у себя (разбор, «Места», бот — как обычно).
 * Один и тот же файл ставится в оба проекта; роль выбирается в меню «Настройки → Мост…».
 */

const BRIDGE_SHEET = 'Мост: тикеты';
const BRIDGE_HEAD = ['Ключ', 'Получен', 'Заголовок', 'Описание', 'Забран'];

function bridgeProps_() { return PropertiesService.getScriptProperties(); }
function bridgeIsInbox_() { return bridgeProps_().getProperty('BRIDGE_MODE') === 'inbox'; }

// ---------- Личный скрипт: почтовый ящик ----------

/** Меню (личный скрипт): включить «почтовый ящик», выключить здесь бота, показать ключ для корпоративного. */
function bridgeSetupInbox() {
  const p = bridgeProps_();
  let secret = p.getProperty('BRIDGE_SECRET');
  if (!secret) { secret = Utilities.getUuid().replace(/-/g, ''); p.setProperty('BRIDGE_SECRET', secret); }
  p.setProperty('BRIDGE_MODE', 'inbox');
  // бот теперь работает в корпоративном скрипте — здесь его выключаем, чтобы не отвечали оба
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'pollTelegram')
    .forEach(t => ScriptApp.deleteTrigger(t));
  bridgeSheet_();
  // getService().getUrl() бывает адресом не того развёртывания — ссылка из «Офиса» надёжнее
  const url = String(getSetting_('URL веб-приложения') || '').trim() ||
    'адрес из «Развернуть → Управление развертываниями» (тот же, что в триггере Трекера)';
  bridgeShow_('Мост: почтовый ящик включён',
    'Тикеты из Трекера теперь складываются на лист «' + BRIDGE_SHEET + '», заявки здесь не создаются.\n' +
    'Бот в этом скрипте выключен.\n\nВ КОРПОРАТИВНОМ скрипте: меню → Настройки → «Мост: приёмник» и вставьте:\n\n' +
    'Адрес: ' + url + '\nКлюч моста: ' + secret);
}

/** Меню (личный скрипт): вернуть как было — тикеты снова сразу становятся заявками здесь. */
function bridgeDisableInbox() {
  bridgeProps_().deleteProperty('BRIDGE_MODE');
  bridgeShow_('Мост выключен', 'Тикеты снова сразу создают заявки в этом скрипте. Бота при необходимости подключите заново в меню.');
}

function bridgeSheet_() {
  const ss = ss_();
  let sh = ss.getSheetByName(BRIDGE_SHEET);
  if (!sh) {
    sh = ss.insertSheet(BRIDGE_SHEET);
    sh.getRange(1, 1, 1, BRIDGE_HEAD.length).setValues([BRIDGE_HEAD]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

/** Из trackerWebhook_: в режиме «почтового ящика» тикет только откладывается. */
function bridgeStore_(key, b) {
  bridgeSheet_().appendRow([key, new Date(), String(b.summary || ''), String(b.description || ''), '']);
}

function bridgeCheck_(b) {
  const secret = bridgeProps_().getProperty('BRIDGE_SECRET');
  if (!secret || String(b.secret || '') !== secret) throw new Error('Неверный ключ моста.');
}

/** API (личный): отдать ещё не забранные тикеты (до 20). */
function bridgePull_(b) {
  bridgeCheck_(b);
  const sh = bridgeSheet_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return { items: [] };
  const rows = sh.getRange(2, 1, n, BRIDGE_HEAD.length).getValues();
  const items = rows.filter(r => String(r[0]).trim() && !r[4]).slice(0, 20)
    .map(r => ({ key: String(r[0]).trim(), summary: String(r[2]), description: String(r[3]) }));
  return { items };
}

/** API (личный): отметить тикеты забранными; забранные старше 30 дней — удалить. */
function bridgeAck_(b) {
  bridgeCheck_(b);
  const keys = new Set((b.keys || []).map(k => String(k).trim().toUpperCase()));
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sh = bridgeSheet_();
    const n = sh.getLastRow() - 1;
    if (n < 1) return { acked: 0 };
    const rows = sh.getRange(2, 1, n, BRIDGE_HEAD.length).getValues();
    const now = new Date();
    let acked = 0;
    const col = rows.map(r => {
      if (!r[4] && keys.has(String(r[0]).trim().toUpperCase())) { acked++; return [now]; }
      return [r[4]];
    });
    if (acked) sh.getRange(2, 5, n, 1).setValues(col);
    const old = now.getTime() - 30 * 24 * 3600 * 1000;
    for (let i = rows.length - 1; i >= 0; i--) {
      const t = col[i][0];
      if (t && new Date(t).getTime() < old) sh.deleteRow(i + 2);
    }
    return { acked };
  } finally { lock.releaseLock(); }
}

// ---------- Корпоративный скрипт: приёмник ----------

/** Меню (корпоративный): адрес личного скрипта и ключ моста → проверка связи → забирать раз в минуту. */
function bridgeSetupReceiver() {
  const ui = SpreadsheetApp.getUi();
  const p = bridgeProps_();
  const u = ui.prompt('Мост: приёмник (1/2)', 'Адрес ЛИЧНОГО скрипта (заканчивается на /exec):', ui.ButtonSet.OK_CANCEL);
  if (u.getSelectedButton() !== ui.Button.OK) return;
  const s = ui.prompt('Мост: приёмник (2/2)', 'Ключ моста (его показал личный скрипт):', ui.ButtonSet.OK_CANCEL);
  if (s.getSelectedButton() !== ui.Button.OK) return;
  let url = u.getResponseText().trim().replace(/\s+/g, '');
  // вставили только ID развёртывания (AKfycb…) — достраиваем полный адрес
  if (/^AKfyc[\w-]+(\/exec)?$/.test(url)) url = 'https://script.google.com/macros/s/' + url.replace(/\/exec$/, '') + '/exec';
  if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url)) {
    ui.alert('Мост', 'Адрес должен начинаться с https://script.google.com/ и заканчиваться на /exec.', ui.ButtonSet.OK);
    return;
  }
  p.setProperty('BRIDGE_URL', url);
  p.setProperty('BRIDGE_SECRET', s.getResponseText().trim());
  try {
    const res = bridgeCall_('bridgePull');
    ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'bridgePoll')
      .forEach(t => ScriptApp.deleteTrigger(t));
    ScriptApp.newTrigger('bridgePoll').timeBased().everyMinutes(1).create();
    ui.alert('Мост подключён', 'Связь есть. Тикетов в очереди: ' + res.items.length +
      '.\nНовые тикеты будут забираться раз в минуту.', ui.ButtonSet.OK);
  } catch (e) {
    ui.alert('Мост не подключён', e.message, ui.ButtonSet.OK);
  }
}

/** Меню (корпоративный): перестать забирать тикеты. */
function bridgeStopReceiver() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'bridgePoll')
    .forEach(t => ScriptApp.deleteTrigger(t));
  bridgeShow_('Мост остановлен', 'Корпоративный скрипт больше не забирает тикеты.');
}

function bridgeCall_(action, extra) {
  const p = bridgeProps_();
  const url = p.getProperty('BRIDGE_URL'), secret = p.getProperty('BRIDGE_SECRET');
  if (!url || !secret) throw new Error('Мост не настроен: меню → Настройки → «Мост: приёмник».');
  const r = UrlFetchApp.fetch(url, {
    method: 'post', muteHttpExceptions: true, followRedirects: true,
    payload: JSON.stringify(Object.assign({ action, secret }, extra || {}))
  });
  let j;
  try { j = JSON.parse(r.getContentText()); } catch (e) {
    throw new Error('Личный скрипт ответил не так (код ' + r.getResponseCode() + '). Проверьте адрес и что он развёрнут с доступом «Все».');
  }
  if (!j.ok) throw new Error(j.error || 'Ошибка личного скрипта');
  return j.data;
}

/** Триггер раз в минуту (корпоративный): забрать тикеты и создать заявки. */
function bridgePoll() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;          // прошлый запуск ещё работает
  let items;
  try { items = bridgeCall_('bridgePull').items; } finally { lock.releaseLock(); }
  if (!items.length) return;
  const done = [];
  items.forEach(t => {
    const key = String(t.key || '').trim().toUpperCase();
    if (!/^[A-Z]+-\d+$/.test(key)) { done.push(t.key); return; }
    if (!trackerClaim_(key)) { done.push(key); return; }      // уже обработан
    try {
      trackerProcess_(key, t);
      done.push(key);
    } catch (e) {
      trackerRelease_(key);                                     // попробуем в следующую минуту
      console.error('Мост: ' + key + ': ' + e.message);
    }
  });
  if (done.length) bridgeCall_('bridgeAck', { keys: done });
}

function bridgeShow_(title, text) {
  console.log(title + '\n' + text);
  try { SpreadsheetApp.getUi().alert(title, text, SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) { /* из редактора */ }
}


// ===================== Offices.gs =====================
/**
 * Несколько офисов в одной системе: один скрипт, один бот, один сайт.
 * У каждого офиса своя таблица (склад, заявки, «Выдано», мебель — свои), но заводит её сам скрипт:
 * меню → «Офисы: добавить офис». Список офисов — лист «Офисы» в главной таблице (той, где SS_ID).
 *
 * Как это работает в коде: перед работой с данными выбирается офис (useOffice_), и ss_() открывает его таблицу.
 * Без выбора — главная таблица (это первый офис, Большой Алматинский).
 */

const OFFICES_SHEET = 'Офисы';
const OFFICES_HEAD = ['Код', 'Офис', 'ID таблицы', 'Префикс заявок', 'Как офис назван в Трекере', 'Работает'];

let CUR_OFFICE_ = null;

function masterSs_() {
  const id = PropertiesService.getScriptProperties().getProperty('SS_ID');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}

/** Лист «Офисы» в главной таблице; при первом обращении — с одной строкой: главная таблица = первый офис. */
function officesSheet_() {
  const ss = masterSs_();
  let sh = ss.getSheetByName(OFFICES_SHEET);
  if (!sh) {
    sh = ss.insertSheet(OFFICES_SHEET);
    sh.getRange(1, 1, 1, OFFICES_HEAD.length).setValues([OFFICES_HEAD]).setFontWeight('bold');
    sh.setFrozenRows(1);
    let name = '';
    try { name = String(getSettingIn_(ss, 'Название офиса') || ''); } catch (e) { /* листа «Офис» ещё нет */ }
    sh.getRange(2, 1, 1, OFFICES_HEAD.length).setNumberFormat('@')
      .setValues([['almaty', name || 'Большой Алматинский Офис', ss.getId(), REQ_PREFIX.replace(/-$/, ''), 'Большой Алматинский', 'да']]);
  }
  return sh;
}

let officesCache_ = null;
/** Все офисы: [{code, name, ssId, prefix, tracker, active, master}]. */
function listOffices_() {
  if (officesCache_) return officesCache_;
  const sh = officesSheet_();
  const masterId = PropertiesService.getScriptProperties().getProperty('SS_ID') || masterSs_().getId();
  const n = sh.getLastRow() - 1;
  const rows = n > 0 ? sh.getRange(2, 1, n, OFFICES_HEAD.length).getDisplayValues() : [];
  officesCache_ = rows.filter(r => String(r[0]).trim() && String(r[2]).trim()).map(r => ({
    code: String(r[0]).trim().toLowerCase(), name: String(r[1]).trim(), ssId: String(r[2]).trim(),
    prefix: (String(r[3]).trim() || 'ТМЦ').replace(/-$/, ''), tracker: String(r[4]).trim(),
    active: !/^(нет|no|0|false)$/i.test(String(r[5]).trim()), master: String(r[2]).trim() === masterId
  }));
  return officesCache_;
}

function officeByCode_(code) {
  const c = String(code || '').trim().toLowerCase();
  return listOffices_().find(o => o.code === c) || null;
}

/** Выбрать офис для дальнейшей работы (null — главная таблица). Сбрасывает всё, что запомнено о прошлом офисе. */
function useOffice_(office) {
  const o = typeof office === 'string' ? officeByCode_(office) : office;
  if (CUR_OFFICE_ && o && CUR_OFFICE_.code === o.code) return o;
  CUR_OFFICE_ = o || null;
  officeMapCache_ = null; seatRoomCache_ = null;
  trackerCatalogCache_ = null;
  roomColumnChecked_ = false;
  return o;
}

/** Таблица текущего офиса. */
function officeSsId_() {
  return CUR_OFFICE_ && CUR_OFFICE_.ssId ? CUR_OFFICE_.ssId : null;
}

/** Ключ свойства скрипта, своего у каждого офиса (нумерация заявок и т.п.). У главного — как раньше. */
function officeProp_(key) {
  return CUR_OFFICE_ && !CUR_OFFICE_.master ? key + '@' + CUR_OFFICE_.code : key;
}

/** Префикс номеров заявок текущего офиса: «ТМЦ-», «SR-», «КГ-». */
function officePrefix_() {
  return (CUR_OFFICE_ ? CUR_OFFICE_.prefix : (listOffices_().find(o => o.master) || {}).prefix || 'ТМЦ') + '-';
}

/** Офис по номеру заявки («SR-0012» → Silk Road). */
function officeByRequestId_(id) {
  const s = String(id || '').trim().toUpperCase();
  const list = listOffices_().slice().sort((a, b) => b.prefix.length - a.prefix.length);
  return list.find(o => s.indexOf(o.prefix.toUpperCase() + '-') === 0) || null;
}

/** Офис по тексту тикета (поле «Текущий офис» или всё описание). */
function officeByTrackerText_(text) {
  const t = normalize_(text);
  if (!t) return null;
  return listOffices_().find(o => o.active && o.tracker &&
    o.tracker.split(/[;,\n]/).map(normalize_).filter(String).some(k => t.indexOf(k) >= 0)) || null;
}

/** Офис по таблице (триггер «при изменении»). */
function officeBySsId_(id) {
  return listOffices_().find(o => o.ssId === id) || null;
}

/** Выполнить fn для каждого работающего офиса. */
function forEachOffice_(fn) {
  const prev = CUR_OFFICE_;
  listOffices_().filter(o => o.active).forEach(o => {
    useOffice_(o);
    try { fn(o); } catch (e) { console.error('Офис ' + o.name + ': ' + e.message); }
  });
  useOffice_(prev);
}

/** Параметр с листа «Офис» конкретной таблицы (без выбора офиса). */
function getSettingIn_(ss, name) {
  const sh = ss.getSheetByName(SHEETS.OFFICE);
  if (!sh || sh.getLastRow() < 2) return '';
  const vals = sh.getRange(1, 1, sh.getLastRow(), 2).getValues();
  const row = vals.find(r => normalize_(r[0]) === normalize_(name));
  return row ? row[1] : '';
}

// ---------- Меню ----------

/** Меню → «Офисы: добавить офис». Создаёт таблицу офиса рядом с главной и все листы в ней. */
function addOfficePrompt() {
  const ui = SpreadsheetApp.getUi();
  const ask = (title, text) => {
    const r = ui.prompt(title, text, ui.ButtonSet.OK_CANCEL);
    return r.getSelectedButton() === ui.Button.OK ? r.getResponseText().trim() : null;
  };
  const name = ask('Новый офис (1/3)', 'Название офиса (как показывать на сайте и в боте), например: Silk Road');
  if (!name) return;
  const prefix = ask('Новый офис (2/3)', 'Префикс номеров заявок, 2–4 буквы, например: SR (заявки будут SR-0001)');
  if (!prefix) return;
  const tracker = ask('Новый офис (3/3)', 'Как офис написан в тикетах Трекера (поле «Текущий офис»), например: Silk Road.\n' +
    'Несколько вариантов — через запятую.');
  if (tracker === null) return;
  const res = addOffice_({ name, prefix, tracker });
  ui.alert('Офис добавлен', res.message, ui.ButtonSet.OK);
}

function addOffice_(o) {
  const name = String(o.name || '').trim(), prefix = String(o.prefix || '').trim().toUpperCase().replace(/-$/, '');
  if (!name) throw new Error('Укажите название офиса.');
  if (!/^[A-ZА-ЯЁ0-9]{1,6}$/.test(prefix)) throw new Error('Префикс — 1–6 букв или цифр, без пробелов.');
  if (listOffices_().some(x => x.prefix.toUpperCase() === prefix)) throw new Error('Префикс «' + prefix + '» уже занят.');
  const code = (prefix.toLowerCase().replace(/[^a-z0-9]/g, '') || 'o') + '-' + Utilities.getUuid().slice(0, 4);

  const master = masterSs_();
  const ss = SpreadsheetApp.create('Учёт ТМЦ — ' + name);
  try {   // рядом с главной таблицей
    const file = DriveApp.getFileById(ss.getId());
    const parents = DriveApp.getFileById(master.getId()).getParents();
    if (parents.hasNext()) file.moveTo(parents.next());
  } catch (e) { console.warn('Не удалось переложить таблицу офиса: ' + e.message); }

  officesSheet_().appendRow([code, name, ss.getId(), prefix, String(o.tracker || '').trim(), 'да']);
  officesCache_ = null;
  const office = officeByCode_(code);
  const prev = CUR_OFFICE_;
  useOffice_(office);
  try {
    setupSheets_(ss);
    setSetting_('Название офиса', name);
    setSetting_('Куда слать уведомления', 'Лично ответственным');   // заявки — лично ответственным офиса
    ScriptApp.newTrigger('handleSheetEdit').forSpreadsheet(ss).onEdit().create();
  } finally { useOffice_(prev); }
  return { code, message: 'Создана таблица «Учёт ТМЦ — ' + name + '»:\n' + ss.getUrl() +
    '\n\nЗаявки офиса будут с номерами ' + prefix + '-0001, …\n' +
    'Дальше: заполните в ней лист «Офис» (этажи, chat_id) и ответственных, загрузите склад.\n' +
    'В Трекере добавьте «' + (o.tracker || name) + '» в условие триггера склада.' };
}

/** Меню → «Офисы: список» — где какие таблицы. */
function showOffices() {
  officesCache_ = null;
  const text = listOffices_().map(o => (o.active ? '✅ ' : '⏸ ') + o.name + ' — заявки ' + o.prefix + '-…' +
    (o.master ? ' (главная таблица)' : '') + '\nТрекер: ' + (o.tracker || '—') +
    '\nhttps://docs.google.com/spreadsheets/d/' + o.ssId).join('\n\n');
  SpreadsheetApp.getUi().alert('Офисы', text || 'Офисов нет', SpreadsheetApp.getUi().ButtonSet.OK);
}


// ===================== Access.gs =====================
/**
 * Кто куда входит на сайте (несколько офисов — Offices.gs).
 *
 * Вход на сайт — только по корпоративной почте из листа «Доступ» (владелец скрипта — всегда системный администратор).
 * Роли:
 *  • admin   — Системный администратор: все офисы, сводка, назначает людей и роли, заводит офисы;
 *  • manager — Административный менеджер: видит все офисы и сводку, людей не назначает;
 *  • om      — Офис-менеджер: только свои офисы (наблюдает; в боте — заместитель, если его так отметили в «Ответственных» офиса);
 *  • wh      — Ответственный за склад: только свои офисы; заявки в Telegram, выдача.
 * Ответственные за склад с Telegram сами попадают в «Ответственные» своих офисов (кому бот шлёт заявки).
 * Лист «Доступ» в главной таблице: Почта | Имя | Роль | Офисы | Telegram.
 */

const ACCESS_SHEET = 'Доступ';
const ACCESS_HEAD = ['Почта', 'Имя', 'Роль', 'Офисы', 'Telegram'];
const ROLE_LABELS = { admin: 'Системный администратор', manager: 'Административный менеджер',
                      om: 'Офис-менеджер', wh: 'Ответственный за склад' };

/** Какие роли могут вызывать действие (остальные действия — все вошедшие, в пределах своих офисов). */
const ROLE_NEEDED = { adminOverview: ['admin', 'manager'], accessList: ['admin', 'manager', 'om'], accessSave: ['admin', 'manager', 'om'], respStatus: ['admin', 'manager', 'om'],
                      officeCreate: ['admin'], officePassword: ['admin'],
                      accessCode: ['admin'], accessCodeRevoke: ['admin'] };
function seesAll_(role) { return role === 'admin' || role === 'manager'; }

function roleCode_(label) {
  const s = normalize_(label);
  if (!s) return 'wh';
  if (s.indexOf('менедж') >= 0 && s.indexOf('админ') >= 0) return 'manager';
  if (s.indexOf('офис') >= 0) return 'om';
  if (s.indexOf('систем') >= 0 || s.indexOf('администратор') === 0) return 'admin';
  return 'wh';
}

function siteSecret_() {
  const p = PropertiesService.getScriptProperties();
  let s = p.getProperty('SITE_SECRET');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); p.setProperty('SITE_SECRET', s); }
  return s;
}

function masterOffice_() { return listOffices_().find(o => o.master) || listOffices_()[0] || null; }
function currentOfficeCode_() { return (CUR_OFFICE_ || masterOffice_() || {}).code || ''; }

/** [{id, name}] по кодам ('*' — все работающие). */
function officesInfo_(codes) {
  const all = listOffices_().filter(o => o.active);
  const list = codes === '*' ? all : all.filter(o => (codes || []).indexOf(o.code) >= 0);
  return list.map(o => ({ id: o.code, name: o.name }));
}

/** Офис, с которым работает запрос: запрошенный, если он доступен пользователю, иначе первый доступный. */
function pickOffice_(user, code) {
  const all = listOffices_().filter(o => o.active);
  const allowed = user.offices === '*' || seesAll_(user.role) ? all
    : user.offices ? all.filter(o => user.offices.indexOf(o.code) >= 0)
    : all.filter(o => o.master);                                      // старый токен — главный офис
  if (!allowed.length) throw authError_('Нет доступа ни к одному офису — обратитесь к администратору.');
  if (!code) return allowed[0];
  const o = allowed.find(x => x.code === String(code).toLowerCase());
  if (!o) throw authError_('Нет доступа к этому офису.');
  return o;
}

// ---------- Лист «Доступ» ----------

function accessSheet_() {
  const ss = masterSs_();
  let sh = ss.getSheetByName(ACCESS_SHEET);
  if (!sh) {
    sh = ss.insertSheet(ACCESS_SHEET);
    sh.getRange(1, 1, 1, ACCESS_HEAD.length).setValues([ACCESS_HEAD]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

/** [{email, name, role:'admin'|'office', offices:[коды]}]. В «Офисах» — коды или названия через запятую. */
function accessList_() {
  const sh = accessSheet_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  const all = listOffices_();
  const toCode = s => {
    const k = normalize_(s);
    const o = all.find(x => x.code === k || normalize_(x.name) === k || normalize_(x.prefix) === k);
    return o ? o.code : '';
  };
  return sh.getRange(2, 1, n, ACCESS_HEAD.length).getDisplayValues()
    .filter(r => String(r[0]).trim())
    .map(r => ({
      email: String(r[0]).trim().toLowerCase(), name: String(r[1]).trim(), role: roleCode_(r[2]),
      offices: String(r[3]).split(/[,;\n]/).map(toCode).filter(String),
      tg: String(r[4] || '').trim().replace(/^@/, '')
    }));
}

/** Какие роли может выдавать actor. */
function grantableRoles_(role) {
  return role === 'admin' ? ['admin', 'manager', 'om', 'wh'] : role === 'manager' ? ['om', 'wh'] : role === 'om' ? ['om', 'wh'] : [];
}

/** Офисы, которыми actor может распоряжаться ('*' — все). */
function actorOffices_(user) {
  return seesAll_(user.role) ? '*' : (user.offices === '*' ? '*' : (user.offices || []));
}

/** Кого actor видит в списке доступа: администратор — всех; менеджер — всех; офис-менеджер — людей своих офисов. */
function accessListFor_(user) {
  const list = accessList_();
  const mine = actorOffices_(user);
  if (mine === '*') return list;
  return list.filter(x => !seesAll_(x.role) && x.offices.some(c => mine.indexOf(c) >= 0))
    .map(x => Object.assign({}, x, { offices: x.offices.filter(c => mine.indexOf(c) >= 0), otherOffices: x.offices.length - x.offices.filter(c => mine.indexOf(c) >= 0).length }));
}

/**
 * Изменения доступа от имени actor: people — строки, которые он видит/правит, removed — почты, которые он убрал.
 *  • системный администратор — любые роли, в том числе других системных администраторов;
 *  • административный менеджер — офис-менеджеров и ответственных за склад во всех офисах;
 *  • офис-менеджер — офис-менеджеров и ответственных за склад только в своих офисах
 *    (офисы человека вне его зоны не трогаются).
 */
function accessSave_(people, removed, user) {
  user = user || { role: 'admin', offices: '*' };
  const all = listOffices_();
  const can = grantableRoles_(user.role);
  if (!can.length) throw new Error('Нет прав назначать людей.');
  const mine = actorOffices_(user);
  const inMine = c => mine === '*' || mine.indexOf(c) >= 0;
  let owner = '';
  try { owner = String(Session.getEffectiveUser().getEmail() || '').toLowerCase(); } catch (e) { /* */ }

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  let changed = 0;
  const toSync = [], gone = [];
  try {
    const cur = accessList_();
    const byEmail = {};
    cur.forEach(x => { byEmail[x.email] = x; });
    // менять можно того, чью роль actor может выдавать и кто есть хотя бы в одном его офисе
    const touchable = x => can.indexOf(x.role) >= 0 && (mine === '*' || x.offices.some(inMine));

    (people || []).filter(x => String(x.email || '').trim()).forEach(x => {
      const email = String(x.email).trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Неверная почта: ' + email);
      const role = can.indexOf(x.role) >= 0 ? x.role : null;
      if (!role) throw new Error('Вы не можете назначить роль «' + (ROLE_LABELS[x.role] || x.role) + '» (' + email + ').');
      if (email === owner && role !== 'admin') throw new Error('Владелец скрипта (' + owner + ') всегда системный администратор.');
      const old = byEmail[email];
      // человек из чужого офиса: можно добавить ему свой офис, но не менять роль
      if (old && !touchable(old) && !(can.indexOf(old.role) >= 0 && old.role === role)) {
        throw new Error(email + ' — ' + ROLE_LABELS[old.role] + ', менять его доступ вы не можете.');
      }
      const asked = (x.offices || []).filter(c => all.some(o => o.code === c));
      if (asked.some(c => !inMine(c))) throw new Error('Можно отмечать только свои офисы.');
      // офисы вне зоны actor остаются как были
      const keep = old ? old.offices.filter(c => !inMine(c)) : [];
      const offices = seesAll_(role) ? [] : keep.concat(asked.filter(c => keep.indexOf(c) < 0));
      if (!seesAll_(role) && !offices.length) throw new Error('Отметьте офис для ' + email + '.');
      const next = { email, name: String(x.name || '').trim(), role, offices, tg: String(x.tg || '').trim().replace(/^@/, '') };
      const same = old && old.name === next.name && old.role === next.role && old.tg === next.tg &&
        old.offices.slice().sort().join() === next.offices.slice().sort().join();
      if (!same) { byEmail[email] = next; changed++; }
      if (next.role === 'wh' && next.tg) toSync.push(next);
    });

    (removed || []).forEach(e => {
      const email = String(e || '').trim().toLowerCase();
      const old = byEmail[email];
      if (!old) return;
      if (email === owner) throw new Error('Владельца скрипта убрать нельзя.');
      if (!touchable(old)) throw new Error(email + ' — ' + ROLE_LABELS[old.role] + ', убрать его вы не можете.');
      const left = mine === '*' ? [] : old.offices.filter(c => !inMine(c));   // убираем только из своих офисов
      if (left.length) byEmail[email] = Object.assign({}, old, { offices: left });
      else { delete byEmail[email]; gone.push(email); }
      changed++;
    });

    const rows = Object.keys(byEmail).map(k => byEmail[k]).map(x => [x.email, x.name, ROLE_LABELS[x.role],
      x.offices.map(c => (all.find(o => o.code === c) || {}).name).join(', '), x.tg ? '@' + x.tg : '']);
    const sh = accessSheet_();
    if (sh.getLastColumn() < ACCESS_HEAD.length) sh.getRange(1, 1, 1, ACCESS_HEAD.length).setValues([ACCESS_HEAD]);
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, ACCESS_HEAD.length).clearContent();
    if (rows.length) sh.getRange(2, 1, rows.length, ACCESS_HEAD.length).setNumberFormat('@').setValues(rows);
  } finally { lock.releaseLock(); }
  gone.forEach(e => PropertiesService.getScriptProperties().deleteProperty(codeKey_(e)));   // убран совсем — код не действует

  // Ответственные за склад с Telegram — в «Ответственные» их офисов (кому бот шлёт заявки)
  let synced = 0;
  const prev = CUR_OFFICE_;
  toSync.forEach(x => x.offices.filter(inMine).forEach(code => {
    useOffice_(officeByCode_(code));
    try { if (syncWarehousePerson_(x)) synced++; } catch (e) { console.error('Ответственные ' + code + ': ' + e.message); }
  }));
  useOffice_(prev);
  return { message: 'Доступ сохранён' + (changed ? ': изменений ' + changed : ', изменений нет') + '.' +
    (synced ? ' В «Ответственные» офисов добавлено/обновлено: ' + synced + '.' : '') };
}

/** Ответственный за склад → строка в «Ответственных» текущего офиса (статус и «получает» — не трогаем). */
function syncWarehousePerson_(x) {
  const list = getResponsibles_();
  const cur = list.find(p => (p.login && p.login.toLowerCase() === x.email) || (p.username && p.username === x.tg.toLowerCase()));
  if (cur && cur.login.toLowerCase() === x.email && cur.username === x.tg.toLowerCase() && cur.name === (x.name || cur.name)) return false;
  saveResponsible_({ row: cur ? cur.row : null, name: x.name || (cur && cur.name) || x.email.split('@')[0],
    role: cur ? cur.role : 'Ответственный', login: x.email, username: x.tg,
    notify: cur ? cur.notify : true, status: cur ? cur.status : RESP_STATUS[0], until: cur ? cur.until : '' });
  return true;
}

// ---------- Вход по почте ----------

function emailLogin_() {
  let email = '';
  try { email = String(Session.getActiveUser().getEmail() || '').toLowerCase(); } catch (e) { /* нет почты */ }
  if (!email) throw new Error('Не удалось узнать вашу почту. Откройте сайт под корпоративным аккаунтом.');
  let owner = '';
  try { owner = String(Session.getEffectiveUser().getEmail() || '').toLowerCase(); } catch (e) { /* */ }
  const me = accessList_().find(x => x.email === email);
  const role = email === owner ? 'admin' : me ? me.role : '';
  if (!role || (!seesAll_(role) && !me.offices.length)) {
    throw new Error('Почты ' + email + ' нет в списке доступа. Попросите системного администратора добавить вас.');
  }
  const name = (me && me.name) || email.split('@')[0];
  const codes = seesAll_(role) ? '*' : me.offices;
  return { token: makeToken_(name, { o: codes, r: role, m: email }),
           name, email, role, roleLabel: ROLE_LABELS[role], offices: officesInfo_(codes) };
}

// ---------- Личный код входа ----------
// Для тех, кого Google не пускает по почте (аккаунт вне нашей организации). Код выдаёт системный администратор
// конкретному человеку из «Доступа»; роль и офисы берутся из «Доступа». Хранится только хеш кода.
// Новый код или «Отозвать» сразу закрывают все сессии, открытые старым кодом.

const CODE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // 32 знака, без похожих 0/O, 1/I
function codeKey_(email) { return 'ACODE_' + String(email || '').trim().toLowerCase(); }
function codeInfo_(email) {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(codeKey_(email)) || 'null'); } catch (e) { return null; }
}
/** Почты, у которых сейчас есть код. */
function codeEmails_() {
  return Object.keys(PropertiesService.getScriptProperties().getProperties())
    .filter(k => k.indexOf('ACODE_') === 0).map(k => k.slice(6));
}

function accessCodeIssue_(email, user) {
  email = String(email || '').trim().toLowerCase();
  if (!accessList_().some(x => x.email === email) && email !== ownerEmail_()) throw new Error('Сначала добавьте ' + email + ' в список доступа и сохраните.');
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid() + Date.now());
  let raw = '';
  for (let i = 0; i < 16; i++) raw += CODE_ABC[bytes[i] & 31];
  const salt = Utilities.getUuid();
  PropertiesService.getScriptProperties().setProperty(codeKey_(email), JSON.stringify({
    s: salt, h: sha256_(salt + raw), id: Utilities.getUuid().slice(0, 8), by: (user && user.email) || '', at: new Date().toISOString() }));
  return { code: raw.match(/.{4}/g).join('-'),
           message: 'Код создан. Он показывается один раз — передайте его лично, не в общий чат.' };
}

function ownerEmail_() {
  try { return String(Session.getEffectiveUser().getEmail() || '').toLowerCase(); } catch (e) { return ''; }
}

/** Меню «Настройки → Код входа на сайт для меня»: первый вход владельца на сайт вне Google (хаб на GitHub). */
function issueOwnerCode() {
  const email = ownerEmail_();
  if (!email) throw new Error('Не удалось узнать почту владельца скрипта.');
  const r = accessCodeIssue_(email, { email });
  const text = 'Почта: ' + email + '\nКод: ' + r.code + '\n\nНа сайте: «Войти по личному коду». Код показывается один раз.';
  try { SpreadsheetApp.getUi().alert('Код входа на сайт', text, SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) { console.log(text); }
}

function accessCodeRevoke_(email) {
  PropertiesService.getScriptProperties().deleteProperty(codeKey_(email));
  return { message: 'Код отозван — по нему больше не войти.' };
}

function codeLogin_(b) {
  const email = String(b.email || '').trim().toLowerCase();
  const raw = String(b.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!email || !raw) throw new Error('Введите почту и код.');
  const cache = CacheService.getScriptCache();
  const fk = 'cfail_' + sha256_(email).slice(0, 20), gk = 'cfail_all';
  const fails = Number(cache.get(fk) || 0), all = Number(cache.get(gk) || 0);
  if (fails >= 5 || all >= 30) throw new Error('Слишком много неверных попыток. Попробуйте через 15 минут.');
  const info = codeInfo_(email);
  if (!info || sha256_(info.s + raw) !== info.h) {
    cache.put(fk, String(fails + 1), 900); cache.put(gk, String(all + 1), 900);
    throw new Error('Неверная почта или код.');
  }
  const me = accessList_().find(x => x.email === email) || (email === ownerEmail_() ? { email, name: '', role: 'admin', offices: [] } : null);
  if (!me || (!seesAll_(me.role) && !me.offices.length)) throw new Error('Почты ' + email + ' нет в списке доступа.');
  const name = me.name || email.split('@')[0];
  const codes = seesAll_(me.role) ? '*' : me.offices;
  return { token: makeToken_(name, { o: codes, r: me.role, m: email, k: info.id }),
           name, email, role: me.role, roleLabel: ROLE_LABELS[me.role], offices: officesInfo_(codes) };
}

// ---------- Пароли офисов ----------

/** Пароль текущего офиса (useOffice_). */
function setOfficePassword_(pass) {
  pass = String(pass || '').trim();
  if (pass.length < 6) throw new Error('Пароль слишком короткий — нужно хотя бы 6 символов.');
  const salt = Utilities.getUuid();
  const p = PropertiesService.getScriptProperties();
  p.setProperty(officeProp_('SITE_PASS_SALT'), salt);
  p.setProperty(officeProp_('SITE_PASS_HASH'), sha256_(salt + pass));
  siteSecret_();
}

// ---------- Сводка по офисам ----------

function adminOverview_() {
  const out = [];
  forEachOffice_(o => {
    const reqs = readRows_('REQUESTS').rows.map(requestFromRow_).filter(r => r.id);
    const cat = getCatalog_();
    let issued = 0;
    try {
      const c = n => ci_('ISSUED', n);
      issued = readRows_('ISSUED').rows.filter(r => String(r[c('Статус')]).trim() === ISSUED_STATUS.ACTIVE).length;
    } catch (e) { /* */ }
    let demand = { items: [], total: 0 };
    try { demand = purchaseDemand_() || demand; } catch (e) { /* */ }
    const oldest = reqs.filter(r => r.status === STATUS.NEW).map(r => new Date(r.date).getTime()).filter(t => t > 0).sort()[0];
    out.push({
      id: o.code, name: o.name, prefix: o.prefix,
      new: reqs.filter(r => r.status === STATUS.NEW).length,
      queue: reqs.filter(r => r.status === STATUS.QUEUE).length,
      work: reqs.filter(r => r.status === STATUS.WORK).length,
      doneMonth: reqs.filter(r => r.status === STATUS.ISSUED && r.closed &&
        (Date.now() - new Date(r.closed).getTime()) < 30 * 864e5).length,
      oldestNewDays: oldest ? Math.floor((Date.now() - oldest) / 864e5) : null,
      positions: cat.length,
      inStock: cat.reduce((s, i) => s + (Number(i.inStock) || 0), 0),
      toBuy: cat.filter(i => i.status === 'Докупить').length,
      demand: (demand.items || []).length, demandQty: demand.total || 0,
      issued,
      people: accessList_().filter(x => x.offices.indexOf(o.code) >= 0).length,
      hasPassword: !!PropertiesService.getScriptProperties().getProperty(officeProp_('SITE_PASS_HASH'))
    });
  });
  return { offices: out };
}

// ---------- Ответственные: бот подключён? на месте? (для дерева доступа) ----------

/** {почта: {код офиса: {tg, chat, status, until}}} — по листам «Ответственные» офисов, которые видит actor. */
function respByPerson_(user) {
  const mine = actorOffices_(user);
  const people = accessListFor_(user).filter(x => x.role === 'wh' || x.role === 'om');
  const out = {};
  const prev = CUR_OFFICE_;
  listOffices_().filter(o => o.active && (mine === '*' || mine.indexOf(o.code) >= 0)).forEach(o => {
    try {
      useOffice_(o);
      const list = getResponsibles_();
      people.filter(x => x.offices.indexOf(o.code) >= 0).forEach(x => {
        const r = list.find(p => (p.login && p.login.toLowerCase() === x.email) || (x.tg && p.username === x.tg.toLowerCase()));
        if (!r) return;
        (out[x.email] = out[x.email] || {})[o.code] = { chat: !!r.chatId, status: r.status, until: r.until, absent: r.absent, role: r.role };
      });
    } catch (e) { console.error('Ответственные ' + o.name + ': ' + e.message); }
  });
  useOffice_(prev);
  return out;
}

/** Статус ответственного в офисе: «На месте» / «В отпуске» / «На больничном» и «Отсутствует до». */
function respStatus_(b, user) {
  const email = String(b.email || '').trim().toLowerCase();
  const mine = actorOffices_(user);
  if (!grantableRoles_(user.role).length) throw new Error('Нет прав.');
  if (mine !== '*' && mine.indexOf(b.office) < 0) throw new Error('Это не ваш офис.');
  const person = accessList_().find(x => x.email === email);
  if (!person) throw new Error('Человек не найден — обновите страницу.');
  const office = officeByCode_(b.office);
  if (!office) throw new Error('Офис не найден.');
  const prev = CUR_OFFICE_;
  try {
    useOffice_(office);
    const cur = getResponsibles_().find(p => (p.login && p.login.toLowerCase() === email) || (person.tg && p.username === person.tg.toLowerCase()));
    if (!cur) throw new Error('Его нет в «Ответственных» офиса — укажите Telegram и сохраните.');
    saveResponsible_({ row: cur.row, name: cur.name, role: cur.role, login: cur.login, username: cur.username,
      notify: cur.notify, status: b.status, until: b.status === RESP_STATUS[0] ? '' : (b.until || '') });
  } finally { useOffice_(prev); }
  return { message: 'Статус сохранён: ' + b.status + (b.until && b.status !== RESP_STATUS[0] ? ' до ' + b.until : '') + '.' };
}


// ===================== SeatSync.gs =====================
// ---------- Сверка рассадки с картой (office-maps) ----------
// Файл делает закладка в браузере на office-maps: Этаж | Кабинет | Стол | Логин | ФИО.
// Программа сравнивает его с «Рабочими местами» и «Выдано» и показывает: переехали / новые / пропали с карты.

/** Ключи человека для сравнения: логин, «фамилия имя», «имя фамилия». */
function personKeys_(login, fio) {
  const keys = [];
  if (login) keys.push(normalize_(login));
  const t = normalize_(fio).replace(/\(.*?\)/g, ' ').split(' ').filter(Boolean);
  if (t.length >= 2) { keys.push(t[0] + ' ' + t[1]); keys.push(t[1] + ' ' + t[0]); }
  return keys;
}

/** rows — таблица из файла. Возвращает {moved, added, gone, renamed, same}. */
function seatSyncPreview_(rows) {
  if (!rows || rows.length < 2) throw new Error('Файл пустой.');
  const head = rows[0].map(h => normalize_(h));
  const col = re => head.findIndex(h => re.test(h));
  const iF = col(/^этаж|floor/), iR = col(/^кабинет|room|помещ/), iD = col(/^стол|desk|workplace/),
        iL = col(/^логин|login/), iN = col(/^фио|name|сотрудник/);
  if (iD < 0 || iL < 0) throw new Error('Нужны колонки «Стол» и «Логин» — сделайте файл закладкой на карте.');
  const map = [];
  rows.slice(1).forEach(r => {
    const login = String(r[iL] || '').trim().toLowerCase();
    if (!login) return;
    map.push(Object.assign({ login, fio: iN >= 0 ? String(r[iN] || '').trim() : '' },
      normalizePlace_({ floor: iF >= 0 ? r[iF] : '', room: iR >= 0 ? r[iR] : '', desk: r[iD] })));
  });
  if (!map.length) throw new Error('В файле нет ни одного сотрудника.');
  const byKey = {};
  map.forEach(p => personKeys_(p.login, p.fio).forEach(k => { if (!byKey[k]) byKey[k] = p; }));

  // кто у нас: рабочие места + у кого числятся вещи
  const ours = {};          // normalize(login как у нас) → {login, seat, items}
  readSeats_().forEach(s => { if (s.login) (ours[normalize_(s.login)] = ours[normalize_(s.login)] || { login: s.login, items: 0 }).seat = s; });
  const { rows: iss } = readRows_('ISSUED');
  const c = n => ci_('ISSUED', n);
  iss.forEach(r => {
    const L = normalize_(r[c('Логин')]);
    if (!L || L === '-' || r[c('Статус')] !== ISSUED_STATUS.ACTIVE) return;
    const o = ours[L] = ours[L] || { login: String(r[c('Логин')]).trim(), items: 0 };
    o.items++;
    if (!o.itemPlace) o.itemPlace = { floor: String(r[c('Этаж')]), room: String(r[c('Кабинет')]), desk: String(r[c('Стол')]) };
  });

  const eq = (x, y) => normalize_(x.desk) === normalize_(y.desk) && (!!normalize_(x.desk) || normalize_(x.room) === normalize_(y.room));
  const res = { moved: [], added: [], gone: [], renamed: [], same: 0 };
  const seen = {};
  Object.keys(ours).forEach(L => {
    const o = ours[L];
    const p = byKey[L];
    if (!p) { res.gone.push({ login: o.login, place: o.seat || o.itemPlace || {}, items: o.items }); return; }
    seen[p.login] = true;
    if (normalize_(o.login) !== p.login) res.renamed.push({ from: o.login, to: p.login, fio: p.fio });
    const cur = o.seat || o.itemPlace;
    const to = { floor: p.floor, room: p.room, desk: p.desk };
    if (cur && eq(cur, to)) {
      res.same++;
      // тот же стол: закрепить, если ещё не закреплён, или дописать кабинет с карты (тихо, без вопросов)
      const roomNew = normalize_(to.room) && normalize_(o.seat && o.seat.room) !== normalize_(to.room);
      if (!o.seat || roomNew) res.added.push({ login: p.login, fio: p.fio, to, quiet: true });
      return;
    }
    if (!cur) { res.added.push({ login: p.login, fio: p.fio, to }); return; }
    res.moved.push({ login: p.login, fio: p.fio, from: cur, to, items: o.items, oldLogin: o.login });
  });
  // файл не от этого офиса? (никто не совпал, а у нас люди есть)
  const matched = res.same + res.moved.length;
  if (!matched && res.gone.length >= 5) throw new Error('В файле нет ни одного сотрудника этого офиса — похоже, это рассадка другого офиса. Выберите на сайте нужный офис и загрузите файл ещё раз.');
  map.forEach(p => { if (!seen[p.login]) { seen[p.login] = true; res.added.push({ login: p.login, fio: p.fio, to: { floor: p.floor, room: p.room, desk: p.desk } }); } });
  return res;
}

/**
 * Применить решения: b = {renamed:[{from,to}], moved:[{login, oldLogin, to, items:'with'|'stay'|'stock'}],
 *   added:[{login, to}], gone:[{login, act:'keep'|'free'|'stock'|'desk'}]}
 */
function seatSyncApply_(b, by) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  const n = { renamed: 0, moved: 0, added: 0, gone: 0 };
  try {
    // 1) ФИО → логин в «Выдано» и «Рабочих местах»
    const ren = {};
    (b.renamed || []).forEach(x => { if (x.from && x.to) ren[normalize_(x.from)] = x.to; });
    if (Object.keys(ren).length) {
      const { sh, rows, start } = readRows_('ISSUED');
      const iL = ci_('ISSUED', 'Логин');
      let ch = 0;
      const col = rows.map(r => { const t = ren[normalize_(r[iL])]; if (t) { ch++; return [t]; } return [r[iL]]; });
      if (ch) sh.getRange(start, 1 + colOffset_('ISSUED') + iL, col.length, 1).setValues(col);
      const s = readRows_('SEATS'); const sL = ci_('SEATS', 'Сотрудник');
      const scol = s.rows.map(r => { const t = ren[normalize_(r[sL])]; return [t || r[sL]]; });
      if (scol.length) s.sh.getRange(s.start, 1 + colOffset_('SEATS') + sL, scol.length, 1).setValues(scol);
      n.renamed = Object.keys(ren).length;
    }
  } finally { lock.releaseLock(); }

  // 2) переехали
  (b.moved || []).forEach(x => {
    if (x.items === 'stay' || x.items === 'stock') {
      // stay — вещи остаются у старого стола; stock — сданы на склад (остаток склада растёт)
      const items = activeItemsOf_(x.login);
      if (items.length) issuedChange_({ login: x.login,
        reason: x.items === 'stock' ? 'Сверка с картой: переехал, вещи сданы на склад' : 'Сверка с картой: переехал, вещи остались у стола',
        items: items.map(r => ({ row: r.row, item: r.item, fate: x.items === 'stock' ? 'stock' : 'desk' })) }, by);
      setSeat_(x.login, x.to, 'сверка с картой');
    } else {
      updateEmployeePlace_(x.login, x.to);
      setSeat_(x.login, x.to, 'сверка с картой');
    }
    n.moved++;
  });
  // 3) новые на карте
  const add = (b.added || []).filter(x => x.login && x.to);
  if (add.length) n.added = setSeatsMany_(add.map(x => Object.assign({ login: x.login }, x.to)), 'сверка с картой');
  // 4) пропали с карты
  (b.gone || []).forEach(x => {
    if (!x.act || x.act === 'keep') return;
    const items = activeItemsOf_(x.login);
    if ((x.act === 'stock' || x.act === 'desk') && items.length)
      issuedChange_({ login: x.login, reason: 'Сверка с картой: нет на карте офиса',
        items: items.map(r => ({ row: r.row, item: r.item, fate: x.act })) }, by);
    freeSeat_(x.login, 'сверка с картой');
    n.gone++;
  });
  return { message: 'Сверка записана: переименовано ' + n.renamed + ', переехало ' + n.moved + ', закреплено новых ' + n.added + ', обработано ушедших ' + n.gone + '.' };
}

function activeItemsOf_(login) {
  const { rows, start } = readRows_('ISSUED');
  const c = n => ci_('ISSUED', n), L = normalize_(login);
  return rows.map((r, i) => ({ r, row: start + i })).filter(x => normalize_(x.r[c('Логин')]) === L && x.r[c('Статус')] === ISSUED_STATUS.ACTIVE)
    .map(x => ({ row: x.row, item: x.r[c('Позиция')] }));
}


// ===================== MailLogin.gs =====================
/**
 * Вход по почте с кодом из письма — для сайта на GitHub (хаб), где Google не сообщает почту посетителя.
 * Письмо уходит только на почту из «Доступа» (или владельцу скрипта). Код — 6 цифр, 10 минут, 5 попыток.
 * Файл нужен только тестовому/внешнему стенду: в корпоративный скрипт его можно не добавлять.
 */
function mailCodeSend_(b) {
  const email = String(b.email || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Введите почту.');
  const cache = CacheService.getScriptCache();
  const key = sha256_(email).slice(0, 24);
  if (cache.get('mcw_' + key)) throw new Error('Письмо уже отправлено — подождите минуту и проверьте «Спам».');
  const sent = Number(cache.get('mcs_all') || 0);
  if (sent >= 40) throw new Error('Слишком много писем за последний час. Попробуйте позже.');
  const answer = { message: 'Если эта почта есть в списке доступа, на неё придёт письмо с кодом (действует 10 минут). Проверьте и «Спам».' };
  cache.put('mcw_' + key, '1', 60);
  const known = email === ownerEmail_() || accessList_().some(x => x.email === email);
  if (!known) return answer;                       // не говорим, есть ли почта в списке
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Date.now());
  let code = '';
  for (let i = 0; i < 6; i++) code += String((bytes[i] & 255) % 10);
  cache.put('mc_' + key, sha256_(siteSecret_() + email + code), 600);
  cache.put('mcf_' + key, '0', 600);
  cache.put('mcs_all', String(sent + 1), 3600);
  MailApp.sendEmail({ to: email, subject: 'Код входа: ' + code + ' — Учёт ТМЦ',
    body: 'Код для входа на сайт учёта ТМЦ: ' + code + '\n\nДействует 10 минут. Если вы не запрашивали код — просто удалите письмо.',
    name: 'Учёт ТМЦ' });
  return answer;
}

function mailCodeLogin_(b) {
  const email = String(b.email || '').trim().toLowerCase();
  const code = String(b.code || '').replace(/\D/g, '');
  if (!email || code.length !== 6) throw new Error('Введите 6 цифр из письма.');
  const cache = CacheService.getScriptCache();
  const key = sha256_(email).slice(0, 24);
  const want = cache.get('mc_' + key);
  const fails = Number(cache.get('mcf_' + key) || 0);
  if (!want || fails >= 5) throw new Error('Код устарел — запросите новый.');
  if (sha256_(siteSecret_() + email + code) !== want) {
    cache.put('mcf_' + key, String(fails + 1), 600);
    throw new Error('Неверный код.');
  }
  cache.remove('mc_' + key);
  const me = accessList_().find(x => x.email === email) || (email === ownerEmail_() ? { email, name: '', role: 'admin', offices: [] } : null);
  if (!me || (!seesAll_(me.role) && !me.offices.length)) throw new Error('Почты ' + email + ' нет в списке доступа.');
  const name = me.name || email.split('@')[0];
  const codes = seesAll_(me.role) ? '*' : me.offices;
  return { token: makeToken_(name, { o: codes, r: me.role, m: email }),
           name, email, role: me.role, roleLabel: ROLE_LABELS[me.role], offices: officesInfo_(codes) };
}


// ===================== Тестовый стенд: разовая настройка =====================
/** Запустить один раз из редактора: офисы как в рабочей системе, адрес веб-приложения, ключ Трекера, код владельца. */
function testStandSetup() {
  const URL = 'https://script.google.com/macros/s/AKfycbze6s_1qZP3U24ZDUCfaY4b_x4cC7a7yVORgSSmTLncNHGMbhSxD7zKFams_ZvCX6_uJw/exec';
  useOffice_(null);
  setSetting_('URL веб-приложения', URL);
  if (!String(getSetting_('Название офиса') || '').trim()) setSetting_('Название офиса', 'Большой Алматинский Офис');
  const have = listOffices_();
  [['Silk Road', 'SR', 'Silk Road'], ['Красный Гранат', 'KG', 'Красный Гранат']].forEach(([name, prefix, tracker]) => {
    if (!have.some(o => o.name === name)) console.log(addOffice_({ name, prefix, tracker }).message);
  });
  officesCache_ = null;
  console.log('Офисы: ' + listOffices_().map(o => o.name + ' [' + o.tracker + ']').join('; '));
  trackerSetup();
  issueOwnerCode();
}
