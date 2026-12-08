/* IO Industries Tickets — offline-first mobile app for the Ticketing Airtable base.
 * Everything Alex does is saved on the phone first, then synced to Airtable when online.
 */
'use strict';

// ---------- Airtable IDs (Ticketing base) ----------
const BASE = 'apphgwiJmIa1bpfs5';
const T = {
  tickets: 'tblMhTPAfRFhNogva',
  labor: 'tbllr37fcpk1vGwTz',
  techs: 'tblRawRMfTzUzLnsP',
  customers: 'tblDMhY5eaFFWKPWX',
  leases: 'tblVdGqFEb1crWpEj',
  projects: 'tbl6uskyHI06PyZ9h',
  templates: 'tblOJM4WeE6pzTJXc'
};
// Ticket fields the app reads/writes (key -> field ID)
const TF = {
  date: 'fldeDtXk2dhTCHRuv',       // Invoice Date
  customer: 'fldN6fbJVKy5SBqIt',   // Customer (link)
  rep: 'fldo3PbJRrW6I0EZT',        // Service Representative (link)
  lease: 'fldW4D9BnGpNCKczS',      // Lease/Pad (link)
  afe: 'fldmPhkx1t8m19rBl',        // AFE/CC #
  mm: 'fldXjmMyOnAJbymVC',         // Major.Minor Code
  project: 'fldwmC1PDVb3dv0FO',    // Project (text)
  orderedBy: 'fldxOhpd2UC1VtOW3',
  services: 'fld1z6wIgWuKPIvfV',
  work: 'fldZUMuM6TA8guRFm',
  status: 'fldRF6myrq9ipJ6o9',
  svc: 'fldrP0v7AToLhTpxW',        // Service Type
  rate: 'fldXkpxv0SudRMlWE',       // Rate
  uom: 'fldMq3WJUcPNetkfX',        // UOM
  itemized: 'fldj1FSAYA02CoiKg',   // Itemized (checkbox)
  notes: 'fld9XmG1t2TUQ0uKK',      // Notes (holds the itemized breakdown)
  hours: 'fld5pc69c3fq3FaCq'       // Hours (x Rate = Invoice Total)
};
const TICKET_NUM = 'fldL2YayI4uSZ6NWN';
const TICKET_LABOR = 'fldX2Oo8nDUQOTnF1';
const LINK_KEYS = ['customer', 'rep', 'lease'];
const LF = { // Labor Entries
  ticket: 'fldgYFGfKsHVVpNHC', date: 'fldpWx9G158btokCO', tech: 'flddr9sl4gKp9u9GT',
  start: 'fldN0y3YGqVPQ8Ukl', end: 'fldogerDf0kHPmAuq'
};
const PF = { // Ticket Templates
  name: 'fldfnRWQXVolApyhV', mm: 'fldvk4OroQCfzx2nR', project: 'fldrzUcu3iIEHiLeA',
  orderedBy: 'flddtQy57ryRF2zgh', services: 'fldyB89wMUKWryaGG', work: 'fldA1N6jpzOU7MNOx',
  active: 'fld5Nscqwvj1lmSWD', svc: 'fldZHby3D5LiPOpr6'
};
const DEFAULT_CUSTOMER = 'recII3zGDSbnIFlz1'; // SM Energy Company
const DEFAULT_REP = 'rec9oCkhU4nddRmJ1';      // Alex Lopez
const DRAFT = 'Draft', READY = 'Ready to Invoice';
const REF_LEASE = 'recGBZ9Ad146sAoDD'; // "Reference Itemized Report" lease
const RATE = 100;

// Fallback M.M codes (used only until the live list is downloaded)
const FALLBACK_MM = [
  ['710000.175', 'blueLight2'], ['710000.251', 'cyanLight2'], ['710000.253', 'tealLight2'],
  ['710000.257', 'greenLight2'], ['710000.275', 'yellowLight2'], ['710000.285', 'orangeLight2'],
  ['710000.595', 'redLight2'], ['830300.275', 'pinkLight2'], ['830300.560', 'purpleLight2'],
  ['830200.091', 'blueLight2']
].map(([name, color]) => ({ name, color }));

const FALLBACK_SVC = ['Automation Service', 'Admin', 'Training', 'Automation Tech', 'Employee Hours', 'Install', 'Troubleshoot'];
const svcList = () => (S.lookups.svc && S.lookups.svc.length ? S.lookups.svc : FALLBACK_SVC);

// Airtable select colors -> hex
const COLORS = {
  blueLight2: '#cfdfff', cyanLight2: '#d0f0fd', tealLight2: '#c2f5e9', greenLight2: '#d1f7c4', yellowLight2: '#ffeab6',
  orangeLight2: '#fee2d5', redLight2: '#ffdce5', pinkLight2: '#ffdaf6', purpleLight2: '#ede2fe', grayLight2: '#eeeeee',
  blueLight1: '#9cc7ff', cyanLight1: '#77d1f3', tealLight1: '#72ddc3', greenLight1: '#93e088', yellowLight1: '#ffd66e',
  orangeLight1: '#ffa981', redLight1: '#ff9eb7', pinkLight1: '#f99de2', purpleLight1: '#cdb0ff', grayLight1: '#cccccc',
  blueBright: '#2d7ff9', cyanBright: '#18bfff', tealBright: '#20d9d2', greenBright: '#20c933', yellowBright: '#fcb400',
  orangeBright: '#ff6f2c', redBright: '#f82b60', pinkBright: '#ff08c2', purpleBright: '#8b46ff', grayBright: '#666666',
  blueDark1: '#2750ae', cyanDark1: '#0b76b7', tealDark1: '#06a09b', greenDark1: '#338a17', yellowDark1: '#b87503',
  orangeDark1: '#d74d26', redDark1: '#ba1e45', pinkDark1: '#b2158b', purpleDark1: '#6b1cb0', grayDark1: '#444444'
};
const DARK_TEXT = (c) => !/Bright|Dark1/.test(c || '');

// ---------- Local storage ----------
const KEY = 'io_tickets_state_v1';
const TOKEN_KEY = 'io_tickets_token';
let S = load();
function blank() {
  return {
    tickets: {}, labor: {}, templates: {},
    lookups: { techs: [], customers: [], leases: [], projects: [], mm: FALLBACK_MM, updated: 0 },
    lastSync: 0, lastError: ''
  };
}
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.tickets) { if (!s.lookups.svc) s.lookups.updated = 0; return s; } } catch (e) {}
  return blank();
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { toast('Phone storage is full — could not save!'); }
}
const token = () => localStorage.getItem(TOKEN_KEY) || '';
const uid = () => 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

// ---------- Helpers ----------
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function toast(msg, ms = 2600) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => (t.hidden = true), ms);
}
function nameOf(list, id) { const r = (S.lookups[list] || []).find((x) => x.id === id); return r ? r.name : ''; }
function fmtDate(iso) { if (!iso) return ''; const [y, m, d] = iso.split('-'); return `${+m}/${+d}/${y}`; }
// "13:30" <-> "1:30 PM" (Labor Entries store text in h:mm AM format)
function to12(hhmm) {
  if (!hhmm) return '';
  let [h, m] = hhmm.split(':').map(Number); const ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12; return `${h}:${String(m).padStart(2, '0')} ${ap}`;
}
function to24(txt) {
  if (!txt) return '';
  const m = String(txt).trim().match(/^(\d{1,2}):?(\d{2})?\s*([ap])?\.?m?\.?$/i);
  if (!m) return '';
  let h = +m[1]; const min = m[2] || '00'; const ap = (m[3] || '').toLowerCase();
  if (ap === 'p' && h < 12) h += 12; if (ap === 'a' && h === 12) h = 0;
  return `${String(h).padStart(2, '0')}:${min}`;
}
function hours(start, end) {
  if (!start || !end) return 0;
  const [a, b] = [start, end].map((t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; });
  return Math.max(0, (b - a) / 60);
}
function mmChip(code) {
  if (!code) return '';
  const c = (S.lookups.mm || []).find((x) => x.name === code);
  const color = c ? c.color : 'grayLight2';
  return `<span class="chip" style="background:${COLORS[color] || '#eee'};color:${DARK_TEXT(color) ? '#1b1f24' : '#fff'}">${esc(code)}</span>`;
}
const laborFor = (tlid) => Object.values(S.labor).filter((l) => l.tlid === tlid && !l.del)
  .sort((a, b) => (a.f.date + a.f.start).localeCompare(b.f.date + b.f.start));
const pendingCount = () =>
  Object.values(S.tickets).filter((t) => !t.rid || t.dirty.length || t.del).length +
  Object.values(S.labor).filter((l) => !l.rid || l.dirty.length || l.del).length +
  Object.values(S.templates).filter((p) => !p.rid || p.dirty.length).length;

// ---------- Airtable API ----------
const API = 'https://api.airtable.com/v0/';
let lastCall = 0;
async function api(path, opts = {}) {
  const wait = 230 - (Date.now() - lastCall); // stay under 5 requests/sec
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastCall = Date.now();
  const res = await fetch(API + path, {
    ...opts,
    headers: { Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json' }
  });
  if (res.status === 429) { await new Promise((r) => setTimeout(r, 30000)); return api(path, opts); }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = new Error((body.error && (body.error.message || body.error.type)) || ('HTTP ' + res.status));
    e.status = res.status; throw e;
  }
  return body;
}
async function listAll(table, fieldIds, formula) {
  const out = []; let offset;
  do {
    const q = new URLSearchParams({ returnFieldsByFieldId: 'true', pageSize: '100' });
    fieldIds.forEach((f) => q.append('fields[]', f));
    if (formula) q.set('filterByFormula', formula);
    if (offset) q.set('offset', offset);
    const r = await api(`${BASE}/${table}?${q}`);
    out.push(...r.records); offset = r.offset;
  } while (offset);
  return out;
}

// ---------- Lists (techs, customers, leases, projects, M.M codes) ----------
async function refreshLookups(showProgress) {
  const L = S.lookups;
  if (showProgress) setSync('pending', 'Lists…');
  const techs = await listAll(T.techs, ['fldfJ0DWXAEN9Er5e', 'fldQRVyifDlLpmdxV']);
  L.techs = techs.map((r) => ({ id: r.id, name: r.fields.fldfJ0DWXAEN9Er5e || '', active: !!r.fields.fldQRVyifDlLpmdxV }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const cust = await listAll(T.customers, ['fldsdHs7TlcITgwDo']);
  L.customers = cust.map((r) => ({ id: r.id, name: r.fields.fldsdHs7TlcITgwDo || '' })).sort((a, b) => a.name.localeCompare(b.name));
  const proj = await listAll(T.projects, ['fldNVan9hgLUNfa7K']);
  L.projects = proj.map((r) => r.fields.fldNVan9hgLUNfa7K).filter(Boolean);
  if (showProgress) setSync('pending', 'Leases…');
  const leases = await listAll(T.leases, ['fldbyJ63p5IhU2flc']);
  L.leases = leases.map((r) => ({ id: r.id, name: r.fields.fldbyJ63p5IhU2flc || '' })).filter((x) => x.name)
    .sort((a, b) => a.name.localeCompare(b.name));
  try { // live M.M codes + colors (needs schema.bases:read on the token)
    const meta = await api(`meta/bases/${BASE}/tables`);
    const tbl = meta.tables.find((t) => t.id === T.tickets);
    const fld = tbl && tbl.fields.find((f) => f.id === TF.mm);
    if (fld && fld.options && fld.options.choices) L.mm = fld.options.choices.map((c) => ({ name: c.name, color: c.color }));
    const sf = tbl && tbl.fields.find((f) => f.id === TF.svc);
    if (sf && sf.options && sf.options.choices) L.svc = sf.options.choices.map((c) => c.name);
  } catch (e) { /* keep fallback list */ }
  L.updated = Date.now(); save();
}

// ---------- Sync ----------
let syncing = false, syncTimer = null;
function scheduleSync(ms = 1500) { clearTimeout(syncTimer); syncTimer = setTimeout(sync, ms); }
function ticketPayload(t, keys) {
  const fields = {};
  keys.forEach((k) => {
    const v = t.f[k];
    if (LINK_KEYS.includes(k)) fields[TF[k]] = v ? [v] : [];
    else fields[TF[k]] = v === '' || v == null ? null : v;
  });
  return fields;
}
function laborPayload(l, keys, ticketRid) {
  const fields = {};
  keys.forEach((k) => {
    if (k === 'tech') fields[LF.tech] = l.f.tech ? [l.f.tech] : [];
    else if (k === 'start' || k === 'end') fields[LF[k]] = to12(l.f[k]) || null;
    else if (k === 'date') fields[LF.date] = l.f.date || null;
  });
  if (ticketRid) fields[LF.ticket] = [ticketRid];
  return fields;
}
function templatePayload(p, keys) {
  const fields = {};
  keys.forEach((k) => { const v = p.f[k]; fields[PF[k]] = k === 'active' ? !!v : (v === '' || v == null ? null : v); });
  return fields;
}
const TKEYS = Object.keys(TF), LKEYS = ['date', 'tech', 'start', 'end'], PKEYS = Object.keys(PF);

const AID = { tickets: 'fld2t4LhNJVnpRpuJ', labor: 'flde0PwDGusOQhi5n', templates: 'fldm60mOnXT79RIal' }; // "App ID" fields
// Duplicate protection: every record the app creates carries its own unique App ID.
// Before creating, we check whether Airtable already has it (e.g. the signal dropped after Airtable saved it).
async function findByAppId(table, lid) {
  const q = new URLSearchParams({ pageSize: '1', filterByFormula: `{App ID}='${lid}'` });
  q.append('fields[]', 'App ID');
  const r = await api(`${BASE}/${table}?${q}`);
  return r.records.length ? r.records[0].id : null;
}
// If a record was deleted in Airtable, drop the local copy instead of getting stuck.
async function ifGone(fn, onGone) {
  try { await fn(); } catch (e) { if (e.status === 404) onGone(); else throw e; }
}

async function push() {
  // 1) Deleted tickets first: remove their labor entries, then the ticket itself.
  for (const t of Object.values(S.tickets).filter((x) => x.del)) {
    const rid = t.rid || await findByAppId(T.tickets, t.lid);
    const done = new Set();
    const delLabor = async (id) => {
      if (!id || done.has(id)) return;
      await ifGone(() => api(`${BASE}/${T.labor}/${id}`, { method: 'DELETE' }), () => {});
      done.add(id);
    };
    // a) every labor entry Airtable says is linked to this ticket (catches entries the phone never knew about)
    if (rid) {
      let rec = null;
      await ifGone(async () => { rec = await api(`${BASE}/${T.tickets}/${rid}?returnFieldsByFieldId=true&fields%5B%5D=${TICKET_LABOR}`); }, () => {});
      if (rec) for (const id of (rec.fields[TICKET_LABOR] || [])) await delLabor(id);
    }
    // b) labor entries stored on the phone (including ones sent but not yet linked)
    for (const l of Object.values(S.labor).filter((x) => x.tlid === t.lid)) {
      let lr = l.rid;
      if (!lr) lr = await findByAppId(T.labor, l.lid);
      await delLabor(lr);
      delete S.labor[l.lid]; save();
    }
    if (rid) await ifGone(() => api(`${BASE}/${T.tickets}/${rid}`, { method: 'DELETE' }), () => {});
    delete S.tickets[t.lid]; save();
  }
  for (const t of Object.values(S.tickets)) {
    if (t.del) continue;
    if (!t.rid) {
      const found = await findByAppId(T.tickets, t.lid);
      if (found) { t.rid = found; t.dirty = TKEYS.filter((k) => t.f[k] !== '' && t.f[k] != null); save(); }
      else {
        const fields = ticketPayload(t, TKEYS.filter((k) => t.f[k])); fields[AID.tickets] = t.lid;
        const r = await api(`${BASE}/${T.tickets}`, { method: 'POST', body: JSON.stringify({ fields, returnFieldsByFieldId: true }) });
        t.rid = r.id; t.dirty = []; t.err = ''; save();
      }
    }
    if (t.rid && t.dirty.length) {
      const keys = [...t.dirty];
      await ifGone(async () => {
        await api(`${BASE}/${T.tickets}/${t.rid}`, { method: 'PATCH', body: JSON.stringify({ fields: ticketPayload(t, keys), returnFieldsByFieldId: true }) });
        t.dirty = t.dirty.filter((k) => !keys.includes(k)); t.err = ''; save();
      }, () => { delete S.tickets[t.lid]; save(); });
    }
  }
  for (const l of Object.values(S.labor)) {
    const t = S.tickets[l.tlid];
    if (t && t.del) continue;
    if (l.del) {
      let rid = l.rid;
      if (!rid && t && t.rid) rid = await findByAppId(T.labor, l.lid);
      if (rid) await ifGone(() => api(`${BASE}/${T.labor}/${rid}`, { method: 'DELETE' }), () => {});
      delete S.labor[l.lid]; save(); continue;
    }
    if (!t || !t.rid) continue;
    if (!l.rid) {
      const found = await findByAppId(T.labor, l.lid);
      if (found) { l.rid = found; l.dirty = [...LKEYS]; save(); }
      else {
        const fields = laborPayload(l, LKEYS, t.rid); fields[AID.labor] = l.lid;
        const r = await api(`${BASE}/${T.labor}`, { method: 'POST', body: JSON.stringify({ fields }) });
        l.rid = r.id; l.dirty = []; save();
      }
    }
    if (l.rid && l.dirty.length) {
      const keys = [...l.dirty];
      await ifGone(async () => {
        await api(`${BASE}/${T.labor}/${l.rid}`, { method: 'PATCH', body: JSON.stringify({ fields: laborPayload(l, keys, t.rid) }) });
        l.dirty = l.dirty.filter((k) => !keys.includes(k)); save();
      }, () => { delete S.labor[l.lid]; save(); });
    }
  }
  for (const p of Object.values(S.templates)) {
    if (!p.rid) {
      const found = await findByAppId(T.templates, p.lid);
      if (found) { p.rid = found; p.dirty = [...PKEYS]; save(); }
      else if (p.f.active === false) { delete S.templates[p.lid]; save(); continue; } // deleted before it was ever sent
      else {
        const fields = templatePayload(p, PKEYS); fields[AID.templates] = p.lid;
        const r = await api(`${BASE}/${T.templates}`, { method: 'POST', body: JSON.stringify({ fields }) });
        p.rid = r.id; p.dirty = []; save();
      }
    }
    if (p.rid && p.dirty.length) {
      const keys = [...p.dirty];
      await ifGone(async () => {
        await api(`${BASE}/${T.templates}/${p.rid}`, { method: 'PATCH', body: JSON.stringify({ fields: templatePayload(p, keys) }) });
        p.dirty = p.dirty.filter((k) => !keys.includes(k)); save();
      }, () => { delete S.templates[p.lid]; save(); });
    }
    if (S.templates[p.lid] && p.rid && p.f.active === false && !p.dirty.length) { delete S.templates[p.lid]; save(); }
  }
}

function sel(v) { return v && typeof v === 'object' ? v.name : (v || ''); }
async function pull() {
  // Drafts only: once a ticket is Ready to Invoice it leaves Alex's list.
  const recs = await listAll(T.tickets, [...Object.values(TF), TICKET_NUM, TICKET_LABOR], `{Status}='${DRAFT}'`);
  const seen = new Set();
  const byRid = {}; Object.values(S.tickets).forEach((t) => t.rid && (byRid[t.rid] = t));
  const laborIds = [];
  for (const r of recs) {
    seen.add(r.id);
    const F = r.fields;
    const server = {
      date: F[TF.date] || '', customer: (F[TF.customer] || [])[0] || '', rep: (F[TF.rep] || [])[0] || '',
      lease: (F[TF.lease] || [])[0] || '', afe: F[TF.afe] || '', mm: sel(F[TF.mm]), project: F[TF.project] || '',
      orderedBy: F[TF.orderedBy] || '', services: F[TF.services] || '', work: F[TF.work] || '', status: sel(F[TF.status]) || DRAFT,
      svc: sel(F[TF.svc]), rate: F[TF.rate] == null ? '' : F[TF.rate], uom: sel(F[TF.uom]),
      itemized: !!F[TF.itemized], notes: F[TF.notes] || '', hours: F[TF.hours] == null ? '' : F[TF.hours]
    };
    let t = byRid[r.id];
    if (!t) { t = { lid: uid(), rid: r.id, f: {}, dirty: [] }; S.tickets[t.lid] = t; }
    TKEYS.forEach((k) => { if (!t.dirty.includes(k)) t.f[k] = server[k]; });
    t.num = F[TICKET_NUM] || null;
    (F[TICKET_LABOR] || []).forEach((id) => laborIds.push([id, t.lid]));
  }
  // Drop synced tickets that are no longer Draft in Airtable (submitted, or changed by the office)
  for (const t of Object.values(S.tickets)) {
    if (t.rid && !seen.has(t.rid) && !t.dirty.length) {
      const pendingLabor = Object.values(S.labor).some((l) => l.tlid === t.lid && (!l.rid || l.dirty.length || l.del));
      if (!pendingLabor) {
        Object.values(S.labor).filter((l) => l.tlid === t.lid).forEach((l) => delete S.labor[l.lid]);
        delete S.tickets[t.lid];
      }
    }
  }
  // Labor entries for the drafts
  const lByRid = {}; Object.values(S.labor).forEach((l) => l.rid && (lByRid[l.rid] = l));
  const laborSeen = new Set();
  for (let i = 0; i < laborIds.length; i += 40) {
    const chunk = laborIds.slice(i, i + 40);
    const f = 'OR(' + chunk.map(([id]) => `RECORD_ID()='${id}'`).join(',') + ')';
    const recsL = await listAll(T.labor, [LF.date, LF.tech, LF.start, LF.end], f);
    for (const r of recsL) {
      laborSeen.add(r.id);
      const tlid = chunk.find(([id]) => id === r.id)[1];
      const server = { date: r.fields[LF.date] || '', tech: (r.fields[LF.tech] || [])[0] || '', start: to24(r.fields[LF.start]), end: to24(r.fields[LF.end]) };
      let l = lByRid[r.id];
      if (!l) { l = { lid: uid(), rid: r.id, tlid, f: {}, dirty: [], del: false }; S.labor[l.lid] = l; }
      if (!l.del) LKEYS.forEach((k) => { if (!l.dirty.includes(k)) l.f[k] = server[k]; });
    }
  }
  const draftLids = new Set(Object.values(S.tickets).filter((t) => t.rid && seen.has(t.rid)).map((t) => t.lid));
  for (const l of Object.values(S.labor)) {
    if (l.rid && draftLids.has(l.tlid) && !laborSeen.has(l.rid) && !l.dirty.length && !l.del) delete S.labor[l.lid];
  }
  // Templates
  const tp = await listAll(T.templates, Object.values(PF), `{Active}`);
  const pByRid = {}; Object.values(S.templates).forEach((p) => p.rid && (pByRid[p.rid] = p));
  const pSeen = new Set();
  for (const r of tp) {
    pSeen.add(r.id);
    const F = r.fields;
    const server = { name: F[PF.name] || '', mm: sel(F[PF.mm]), project: F[PF.project] || '', orderedBy: F[PF.orderedBy] || '',
      services: F[PF.services] || '', work: F[PF.work] || '', active: !!F[PF.active], svc: sel(F[PF.svc]) };
    let p = pByRid[r.id];
    if (!p) { p = { lid: uid(), rid: r.id, f: {}, dirty: [] }; S.templates[p.lid] = p; }
    PKEYS.forEach((k) => { if (!p.dirty.includes(k)) p.f[k] = server[k]; });
  }
  for (const p of Object.values(S.templates)) if (p.rid && !pSeen.has(p.rid) && !p.dirty.length) delete S.templates[p.lid];
  save();
}

async function sync(force) {
  if (syncing || !token()) return;
  if (!navigator.onLine) { setSync(); return; }
  syncing = true; setSync('pending', 'Syncing…');
  try {
    await push();
    await pull();
    const stale = Date.now() - (S.lookups.updated || 0) > 7 * 864e5;
    if (force === 'lists' || stale) await refreshLookups(true);
    S.lastSync = Date.now(); S.lastError = '';
  } catch (e) {
    if (e.status) S.lastError = e.status === 401 || e.status === 403
      ? 'Airtable rejected the access token. Check it in Settings.'
      : 'Airtable said: ' + e.message;
    // no status = no connection; keep everything queued quietly
  }
  save(); syncing = false;
  if (isEditing()) setSync(); // never redraw the screen while someone is typing
  else { const y = window.scrollY; route(); window.scrollTo(0, y); }
}

function isEditing() {
  if (!$('#modal').hidden) return true;
  const a = document.activeElement;
  return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !!a.closest('#app');
}

function setSync(cls, label) {
  const p = $('#syncPill');
  if (cls) { p.className = 'pill ' + cls; p.textContent = label; return; }
  const n = pendingCount();
  if (S.lastError) { p.className = 'pill err'; p.textContent = 'Sync error'; }
  else if (!navigator.onLine) { p.className = 'pill off'; p.textContent = n ? `Offline · ${n} waiting` : 'Offline'; }
  else if (n) { p.className = 'pill pending'; p.textContent = `${n} waiting`; }
  else { p.className = 'pill ok'; p.textContent = 'Synced ✓'; }
}

// ---------- Router ----------
let view = { name: 'home' };
function go(name, params = {}) { view = { name, ...params }; route(); window.scrollTo(0, 0); }
function route() {
  if (!token()) return renderSetup();
  const back = $('#backBtn');
  back.hidden = view.name === 'home';
  ({ home: renderHome, ticket: renderTicket, templates: renderTemplates, template: renderTemplate, settings: renderSettings }[view.name] || renderHome)();
  setSync();
}
$('#backBtn').onclick = () => {
  if (view.name === 'ticket') scheduleSync(300);
  if (view.name === 'template') go('templates'); else go('home');
};
$('#syncPill').onclick = () => {
  if (S.lastError) { go('settings'); return; }
  if (!navigator.onLine) { toast('No signal — your work is saved on the phone and will send when you’re back online.', 4000); return; }
  sync();
};

// ---------- Screens ----------
function renderSetup() {
  $('#title').textContent = 'IO Tickets — Setup'; $('#backBtn').hidden = true;
  $('#app').innerHTML = `
    <div class="card">
      <p><b>One-time setup.</b> Paste the Airtable access token Liz gave you.</p>
      <label class="f" for="tok">Access token</label>
      <input id="tok" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="pat…">
      <div style="height:12px"></div>
      <button class="btn" id="connect">Connect &amp; download lists</button>
      <p class="muted">This downloads techs, customers, projects and all leases so the app works with no signal. It takes about 20 seconds.</p>
      <div id="setupMsg"></div>
    </div>`;
  $('#connect').onclick = async () => {
    const v = $('#tok').value.trim();
    if (!v) return;
    localStorage.setItem(TOKEN_KEY, v);
    $('#connect').disabled = true; $('#setupMsg').innerHTML = '<p class="muted">Connecting…</p>';
    try {
      await api(`${BASE}/${T.techs}?pageSize=1`);
      await refreshLookups(true);
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
      await sync();
      go('home');
    } catch (e) {
      localStorage.removeItem(TOKEN_KEY);
      $('#connect').disabled = false;
      $('#setupMsg').innerHTML = `<div class="err-box">${e.status ? 'Airtable said: ' + esc(e.message) : 'No connection. Setup needs signal or Wi-Fi.'}</div>`;
    }
  };
}

function ticketTitle(t) { return t.num ? `#${t.num}` : (t.rid ? 'Draft' : 'New (not sent yet)'); }
function renderHome() {
  $('#title').textContent = 'My Draft Tickets';
  const drafts = Object.values(S.tickets).filter((t) => !t.del && t.f.status !== READY)
    .sort((a, b) => (b.f.date || '').localeCompare(a.f.date || ''));
  const submitted = Object.values(S.tickets).filter((t) => !t.del && t.f.status === READY);
  const card = (t, canDelete) => {
    const hrs = laborFor(t.lid).reduce((s, l) => s + hours(l.f.start, l.f.end), 0);
    const waiting = !t.rid || t.dirty.length || laborFor(t.lid).some((l) => !l.rid || l.dirty.length);
    return `${canDelete ? '<div style="display:flex;gap:8px;align-items:stretch">' : ''}<button class="card ticket-card" ${canDelete ? 'style="flex:1"' : ''} data-lid="${t.lid}">
      <div class="top"><span>${t.f.itemized ? 'Itemized · ' + (t.items || []).length + ' lease(s)' : esc(nameOf('leases', t.f.lease) || 'No lease yet')}</span>
        <span class="muted">${esc(fmtDate(t.f.date))}</span></div>
      <div class="sub">${esc(ticketTitle(t))}${t.f.project ? ' · ' + esc(t.f.project) : ''} · ${hrs.toFixed(1)} hrs</div>
      <div style="margin-top:6px">${mmChip(t.f.mm)} ${waiting ? '<span class="badge pending">Waiting to sync</span>' : ''}</div>
    </button>${canDelete ? `<button class="btn danger small" style="width:auto;flex:0 0 76px;margin:10px 0" data-delt="${t.lid}">Delete</button></div>` : ''}`;
  };
  $('#app').innerHTML = `
    ${S.lastError ? `<div class="err-box">${esc(S.lastError)}</div>` : ''}
    ${drafts.length ? drafts.map((t) => card(t, true)).join('') : '<div class="empty-state">No draft tickets.<br>Tap <b>New Ticket</b> to start one.</div>'}
    ${submitted.length ? `<div class="section-title">Submitted — sending when online</div>${submitted.map((t) => card(t, false)).join('')}` : ''}
    <div class="row" style="margin-top:18px">
      <button class="btn secondary small" id="goTemplates">Templates</button>
      <button class="btn secondary small" id="goSettings">Settings</button>
    </div>
    <div class="bottom-bar"><div class="inner">
      <div class="row"><button class="btn" id="newBlank">+ New Ticket</button>
        <button class="btn secondary" id="newItem">+ Itemized Ticket</button></div>
      <div style="height:8px"></div>
      <button class="btn gold" id="newFromTpl">From Template</button>
    </div></div>`;
  document.querySelectorAll('.ticket-card').forEach((b) => (b.onclick = () => go('ticket', { lid: b.dataset.lid })));
  document.querySelectorAll('[data-delt]').forEach((b) => (b.onclick = () => { if (deleteTicket(S.tickets[b.dataset.delt])) renderHome(); }));
  $('#newBlank').onclick = () => newTicket();
  $('#newItem').onclick = () => newTicket(null, true);
  $('#newFromTpl').onclick = () => pickTemplate();
  $('#goTemplates').onclick = () => go('templates');
  $('#goSettings').onclick = () => go('settings');
}

function deleteTicket(t) {
  if (!t) return false;
  const n = laborFor(t.lid).length;
  const what = t.f.itemized ? 'this itemized ticket' : (nameOf('leases', t.f.lease) || 'this ticket');
  if (!confirm(`Delete ${what}${t.f.date ? ' (' + fmtDate(t.f.date) + ')' : ''}?\n\nIts ${n} labor ${n === 1 ? 'entry' : 'entries'} will be deleted too, and the ticket is removed from Airtable.`)) return false;
  t.del = true; save(); setSync(); scheduleSync(300); toast('Ticket deleted.');
  return true;
}

function newTicket(tpl, itemized) {
  const t = {
    lid: uid(), rid: null, num: null, dirty: [],
    f: { date: today(), customer: DEFAULT_CUSTOMER, rep: DEFAULT_REP, lease: '', afe: '', mm: '', project: '',
      orderedBy: '', services: '', work: '', status: DRAFT, svc: '', rate: '', uom: '', itemized: false, notes: '', hours: '' }
  };
  if (tpl) ['mm', 'svc', 'project', 'orderedBy', 'services', 'work'].forEach((k) => (t.f[k] = tpl.f[k] || ''));
  if (itemized) { t.f.itemized = true; t.f.lease = REF_LEASE; t.items = []; }
  S.tickets[t.lid] = t; save(); scheduleSync();
  go('ticket', { lid: t.lid });
  if (tpl) toast(`Started from “${tpl.f.name}” — pick the Lease/Pad and AFE.`);
}

function pickTemplate() {
  const list = Object.values(S.templates).filter((p) => p.f.active !== false).sort((a, b) => a.f.name.localeCompare(b.f.name));
  openSheet(`<h2>Start from a template</h2>
    ${list.length ? `<ul class="list-pick">${list.map((p) => `<li data-lid="${p.lid}"><b>${esc(p.f.name)}</b><br>
      <span class="muted">${esc(p.f.project || '')}</span> ${mmChip(p.f.mm)}</li>`).join('')}</ul>`
      : '<p class="muted">No templates yet. Open a ticket and tap <b>Save as template</b>.</p>'}
    <div style="height:12px"></div><div class="row"><button class="btn secondary small" id="manageTpl">Manage / delete templates</button><button class="btn secondary small" id="closeSheet">Cancel</button></div>`);
  $('#manageTpl').onclick = () => { closeSheet(); go('templates'); };
  document.querySelectorAll('#modal li').forEach((li) => (li.onclick = () => { closeSheet(); newTicket(S.templates[li.dataset.lid]); }));
  $('#closeSheet').onclick = closeSheet;
}

function setTicket(t, k, v) {
  if (t.f[k] === v) return;
  t.f[k] = v; if (t.rid && !t.dirty.includes(k)) t.dirty.push(k);
  save(); setSync(); scheduleSync(20000); // quiet sync; also runs when you leave the ticket
}

function optionList(items, current, blankLabel) {
  return (blankLabel != null ? `<option value="">${esc(blankLabel)}</option>` : '') +
    items.map((i) => `<option value="${esc(i.id)}" ${i.id === current ? 'selected' : ''}>${esc(i.name)}</option>`).join('');
}

function renderTicket() {
  const t = S.tickets[view.lid];
  if (!t) return go('home');
  $('#title').textContent = (t.f.itemized ? 'Itemized ' : 'Ticket ') + ticketTitle(t);
  const labor = laborFor(t.lid);
  const totalHrs = labor.reduce((s, l) => s + hours(l.f.start, l.f.end), 0);
  const reps = S.lookups.techs.filter((x) => x.active || x.id === t.f.rep);
  const mmOpts = `<option value="">Choose…</option>` + S.lookups.mm.map((c) => `<option ${c.name === t.f.mm ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
  if (t.f.itemized && !t.items) t.items = parseItems(t.f.notes);
  const itemsCard = renderItemsCard(t, totalHrs);
  const projects = [...new Set([...S.lookups.projects, ...Object.values(S.templates).map((p) => p.f.project)].filter(Boolean))].sort();
  $('#app').innerHTML = `
    <div class="card">
      <label class="f">Invoice Date</label><input type="date" data-k="date" value="${esc(t.f.date)}">
      <label class="f">Customer</label><select data-k="customer">${optionList(S.lookups.customers, t.f.customer, 'Choose…')}</select>
      <label class="f">Service Representative</label><select data-k="rep">${optionList(reps, t.f.rep, 'Choose…')}</select>
      ${t.f.itemized ? '' : `<label class="f">Lease/Pad</label>
      <button class="btn picker ${t.f.lease ? '' : 'empty'}" id="leaseBtn">${esc(nameOf('leases', t.f.lease) || 'Tap to choose lease/pad')}</button>
      <label class="f">AFE/CC #</label><input data-k="afe" inputmode="numeric" value="${esc(t.f.afe)}">`}
      <label class="f">Major.Minor Code ${mmChip(t.f.mm)}</label><select data-k="mm">${mmOpts}</select>
      <label class="f">Service Type</label><select data-k="svc"><option value="">Choose…</option>${svcList().map((n) => `<option ${n === t.f.svc ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
      <label class="f">Project</label><input data-k="project" list="projList" value="${esc(t.f.project)}" placeholder="Type or pick">
      <datalist id="projList">${projects.map((p) => `<option value="${esc(p)}">`).join('')}</datalist>
      <label class="f">Ordered By</label><input data-k="orderedBy" value="${esc(t.f.orderedBy)}">
      <label class="f">Services Requested</label><textarea data-k="services">${esc(t.f.services)}</textarea>
      <label class="f">Work Performed</label><textarea data-k="work">${esc(t.f.work)}</textarea>
    </div>
    ${itemsCard}
    <div class="section-title">Labor entries · ${totalHrs.toFixed(1)} hrs</div>
    <div class="card">
      ${labor.length ? labor.map((l) => `<button class="labor" data-lid="${l.lid}">
          <div><div class="who">${esc(nameOf('techs', l.f.tech) || 'No tech')}</div>
          <div class="when">${esc(fmtDate(l.f.date))} · ${esc(to12(l.f.start))}–${esc(to12(l.f.end))}</div></div>
          <div><b>${hours(l.f.start, l.f.end).toFixed(1)}</b> ${!l.rid || l.dirty.length ? '<span class="badge pending">•</span>' : ''} <span class="muted">›</span></div>
        </button>`).join('') + '<p class="muted" style="margin:8px 0 0">Tap an entry to edit or delete it.</p>' : '<p class="muted">No labor yet.</p>'}
      <div style="height:8px"></div><button class="btn secondary small" id="addLabor">+ Add labor entry</button>
    </div>
    <div class="row" style="margin-top:14px">
      <button class="btn secondary small" id="saveTpl">Save as template</button>
      <button class="btn danger small" id="discard">Delete ticket</button>
    </div>
    <div class="bottom-bar"><div class="inner">
      <button class="btn gold" id="submit">Submit — Ready to Invoice</button>
    </div></div>`;
  document.querySelectorAll('[data-k]').forEach((el) => {
    const ev = el.tagName === 'SELECT' || el.type === 'date' ? 'change' : 'input';
    el.addEventListener(ev, () => {
      setTicket(t, el.dataset.k, el.value);
      if (t.f.itemized && el.dataset.k === 'project') syncItemized(t);
      if (el.dataset.k === 'mm') { const y = window.scrollY; renderTicket(); window.scrollTo(0, y); }
    });
  });
  if ($('#leaseBtn')) $('#leaseBtn').onclick = () => pickLease((id) => {
    setTicket(t, 'lease', id);
    const y = window.scrollY; renderTicket(); window.scrollTo(0, y);
    const next = $('[data-k="afe"]'); if (next) next.focus();
  });
  $('#addLabor').onclick = () => editLabor(t, null);
  if ($('#addItem')) $('#addItem').onclick = () => pickLease((id) => editItem(t, null, { lease: id, name: nameOf('leases', id), afe: '', hrs: '' }));
  document.querySelectorAll('.item-row').forEach((row) => (row.onclick = () => editItem(t, t.items.find((x) => x.id === row.dataset.id))));
  document.querySelectorAll('.labor[data-lid]').forEach((row) => (row.onclick = () => editLabor(t, S.labor[row.dataset.lid])));
  $('#saveTpl').onclick = () => saveAsTemplate(t);
  if ($('#discard')) $('#discard').onclick = () => { if (deleteTicket(t)) go('home'); };
  $('#submit').onclick = () => {
    const missing = [];
    if (t.f.itemized) {
      if (!(t.items || []).length) missing.push('itemized lease lines');
      else if (Math.abs(itemTotal(t) - totalHrs) > 0.01) missing.push(`matching hours (itemized ${fmtN(itemTotal(t))} vs labor ${fmtN(totalHrs)})`);
    } else { if (!t.f.lease) missing.push('Lease/Pad'); if (!t.f.afe) missing.push('AFE/CC #'); }
    if (!t.f.mm) missing.push('Major.Minor Code'); if (!labor.length) missing.push('labor entries');
    const msg = missing.length ? `Missing: ${missing.join(', ')}.\n\nSubmit anyway?` : 'Submit this ticket as Ready to Invoice? It will leave your list.';
    if (!confirm(msg)) return;
    setTicket(t, 'rate', RATE); setTicket(t, 'uom', 'Hourly');
    if (t.f.itemized) syncItemized(t); else setTicket(t, 'hours', Math.round(totalHrs * 100) / 100);
    setTicket(t, 'status', READY); scheduleSync(300);
    toast(navigator.onLine ? 'Submitted.' : 'Submitted — will send when you have signal.');
    go('home');
  };
}

// ---------- Itemized tickets ----------
const fmtN = (n) => String(Math.round(Number(n || 0) * 100) / 100);
const money = (n) => '$' + (Number(n) * RATE).toLocaleString('en-US', { maximumFractionDigits: 2 });
const itemTotal = (t) => (t.items || []).reduce((sum, i) => sum + Number(i.hrs || 0), 0);
function buildNotes(t) {
  const items = (t.items || []).filter((i) => i.name);
  if (!items.length) return '';
  const head = `ITEMIZED BREAKDOWN — Total: ${fmtN(itemTotal(t))} hrs, ${money(itemTotal(t))}`;
  const lines = items.map((i) => `• ${i.name} (AFE/CC: ${i.afe}) — ${fmtN(i.hrs)} hrs — ${money(i.hrs)}`);
  return t.f.project ? `PROJECT: ${t.f.project}\n\n${head}\n\n${lines.join('\n')}` : `${head}\n${lines.join('\n')}`;
}
function syncItemized(t) {
  setTicket(t, 'notes', buildNotes(t));
  setTicket(t, 'hours', Math.round(itemTotal(t) * 100) / 100);
}
function parseItems(notes) {
  const out = [];
  String(notes || '').split('\n').forEach((ln) => {
    const m = ln.match(/^•\s*(.+?)\s*\(AFE\/CC:\s*([^)]*)\)\s*—\s*([\d.]+)\s*hrs/);
    if (m) { const L = S.lookups.leases.find((x) => x.name === m[1]); out.push({ id: uid(), lease: L ? L.id : '', name: m[1], afe: m[2], hrs: Number(m[3]) }); }
  });
  return out;
}
function renderItemsCard(t, laborHrs) {
  if (!t.f.itemized) return '';
  const items = t.items || [], tot = itemTotal(t);
  const tie = !items.length ? '' : Math.abs(tot - laborHrs) < 0.01
    ? `<p class="okmsg">Itemized ${fmtN(tot)} hrs = labor ${fmtN(laborHrs)} hrs ✓</p>`
    : `<p class="mismatch">Itemized ${fmtN(tot)} hrs does not match labor ${fmtN(laborHrs)} hrs. They must match to submit.</p>`;
  return `<div class="section-title">Itemized breakdown · ${fmtN(tot)} hrs · ${money(tot)}</div>
    <div class="card"><p class="muted">Lease/Pad is set to “Reference Itemized Report”. Add one line per lease. Tap a line to change or delete it.</p>
    ${items.map((i) => `<button class="labor item-row" data-id="${i.id}"><div><div class="who">${esc(i.name)}</div>
      <div class="when">AFE ${esc(i.afe)}</div></div><div><b>${fmtN(i.hrs)}</b> hrs <span class="muted">›</span></div></button>`).join('')}
    ${tie}<div style="height:6px"></div><button class="btn secondary small" id="addItem">+ Add lease line</button></div>`;
}
function editItem(t, item, d) {
  const isNew = !item;
  d = d || { lease: item.lease, name: item.name, afe: item.afe, hrs: item.hrs };
  openSheet(`<h2>${isNew ? 'Add' : 'Edit'} lease line</h2>
    <label class="f">Lease/Pad</label><button class="btn picker" id="iLease">${esc(d.name || 'Choose…')}</button>
    <label class="f">AFE/CC #</label><input id="iAfe" inputmode="numeric" value="${esc(d.afe)}">
    <label class="f">Hours</label><input id="iHrs" type="number" inputmode="decimal" step="0.25" min="0" value="${esc(d.hrs)}">
    <div style="height:14px"></div><button class="btn" id="iSave">Save</button>
    <div style="height:10px"></div>
    <div class="row">${!isNew ? '<button class="btn danger small" id="iDel">Delete</button>' : ''}<button class="btn secondary small" id="closeSheet">Cancel</button></div>`);
  const grab = () => ({ ...d, afe: $('#iAfe').value.trim(), hrs: $('#iHrs').value });
  $('#iLease').onclick = () => { const cur = grab(); pickLease((id) => editItem(t, item, { ...cur, lease: id, name: nameOf('leases', id) })); };
  $('#closeSheet').onclick = closeSheet;
  $('#iSave').onclick = () => {
    const v = grab();
    if (!v.lease && !v.name) return toast('Choose a lease.');
    if (!v.afe) return toast('Enter the AFE/CC #.');
    if (!(Number(v.hrs) > 0)) return toast('Enter the hours.');
    const row = { lease: v.lease, name: v.name, afe: v.afe, hrs: Number(v.hrs) };
    if (isNew) t.items.push({ id: uid(), ...row }); else Object.assign(item, row);
    syncItemized(t); closeSheet(); renderTicket();
  };
  if ($('#iDel')) $('#iDel').onclick = () => {
    if (!confirm('Delete this lease line?')) return;
    t.items = t.items.filter((x) => x !== item); syncItemized(t); closeSheet(); renderTicket();
  };
  if (isNew) setTimeout(() => $('#iAfe').focus(), 60);
}

function pickLease(onPick) {
  openSheet(`<h2>Lease/Pad</h2>
    <input id="leaseQ" placeholder="Search ${S.lookups.leases.length.toLocaleString()} leases…" autocomplete="off">
    <ul class="list-pick" id="leaseList"></ul>
    <div style="height:12px"></div><button class="btn secondary" id="closeSheet">Cancel</button>`);
  const draw = () => {
    const q = $('#leaseQ').value.trim().toLowerCase();
    const words = q.split(/\s+/).filter(Boolean);
    const hits = S.lookups.leases.filter((l) => words.every((w) => l.name.toLowerCase().includes(w))).slice(0, 60);
    $('#leaseList').innerHTML = q ? (hits.length ? hits.map((l) => `<li data-id="${l.id}">${esc(l.name)}</li>`).join('')
      : '<li class="muted">No match. Lists may need a refresh (Settings).</li>') : '<li class="muted">Start typing…</li>';
    document.querySelectorAll('#leaseList li[data-id]').forEach((li) => (li.onclick = () => { closeSheet(); onPick(li.dataset.id); }));
  };
  $('#leaseQ').oninput = draw; draw(); setTimeout(() => $('#leaseQ').focus(), 50);
  $('#closeSheet').onclick = closeSheet;
}

function timeSel(id, v24) {
  let h = '', m = '00', ap = 'AM';
  if (v24) { const [H, M] = v24.split(':').map(Number); ap = H >= 12 ? 'PM' : 'AM'; h = String(H % 12 || 12); m = String(M).padStart(2, '0'); }
  const mins = ['00', '15', '30', '45']; if (!mins.includes(m)) { mins.push(m); mins.sort(); }
  const opt = (v, cur) => `<option ${v === cur ? 'selected' : ''}>${v}</option>`;
  return `<div class="row"><select id="${id}H"><option value="">hr</option>${[...Array(12)].map((_, i) => opt(String(i + 1), h)).join('')}</select>` +
    `<select id="${id}M">${mins.map((v) => opt(v, m)).join('')}</select>` +
    `<select id="${id}P">${opt('AM', ap)}${opt('PM', ap)}</select></div>`;
}
function timeVal(id) {
  const h = $('#' + id + 'H').value; if (!h) return '';
  let H = +h % 12; if ($('#' + id + 'P').value === 'PM') H += 12;
  return String(H).padStart(2, '0') + ':' + $('#' + id + 'M').value;
}

function editLabor(t, l) {
  const isNew = !l;
  const last = Object.values(S.labor).filter((x) => x.tlid === t.lid && !x.del).slice(-1)[0];
  const f = l ? { ...l.f } : { date: t.f.date || today(), tech: DEFAULT_REP, start: '07:00', end: last ? last.f.end : '' };
  const techs = S.lookups.techs.filter((x) => x.active || x.id === f.tech);
  openSheet(`<h2>${isNew ? 'Add' : 'Edit'} labor entry</h2>
    <label class="f">Technician</label><select id="lTech">${optionList(techs, f.tech, 'Choose…')}</select>
    <label class="f">Date</label><input id="lDate" type="date" value="${esc(f.date)}">
    <label class="f">Start</label>${timeSel('lStart', f.start)}
    <label class="f">End</label>${timeSel('lEnd', f.end)}
    <p class="muted" id="lHrs"></p>
    <div class="row"><button class="btn" id="lSave">Save</button></div>
    <div style="height:10px"></div>
    <div class="row">${!isNew ? '<button class="btn danger small" id="lDel">Delete</button>' : ''}
      <button class="btn secondary small" id="closeSheet">Cancel</button></div>`);
  const upd = () => { $('#lHrs').textContent = `${hours(timeVal('lStart'), timeVal('lEnd')).toFixed(1)} hours`; };
  ['lStart', 'lEnd'].forEach((id) => ['H', 'M', 'P'].forEach((x) => ($('#' + id + x).onchange = upd))); upd();
  $('#closeSheet').onclick = closeSheet;
  $('#lSave').onclick = () => {
    const nf = { tech: $('#lTech').value, date: $('#lDate').value, start: timeVal('lStart'), end: timeVal('lEnd') };
    if (!nf.tech || !nf.date || !nf.start || !nf.end) return toast('Fill in tech, date, start and end.');
    if (hours(nf.start, nf.end) <= 0) return toast('End time must be after start time.');
    if (isNew) {
      const n = { lid: uid(), rid: null, tlid: t.lid, f: nf, dirty: [], del: false };
      S.labor[n.lid] = n;
    } else {
      LKEYS.forEach((k) => { if (l.f[k] !== nf[k]) { l.f[k] = nf[k]; if (l.rid && !l.dirty.includes(k)) l.dirty.push(k); } });
    }
    save(); closeSheet(); scheduleSync(); renderTicket();
  };
  if ($('#lDel')) $('#lDel').onclick = () => {
    if (!confirm('Delete this labor entry?')) return;
    if (l.rid) l.del = true; else delete S.labor[l.lid];
    save(); closeSheet(); scheduleSync(); renderTicket();
  };
}

function saveAsTemplate(t) {
  const suggested = t.f.project || '';
  const name = prompt('Template name (what you’ll pick from later):', suggested);
  if (!name || !name.trim()) return;
  const p = { lid: uid(), rid: null, dirty: [],
    f: { name: name.trim(), mm: t.f.mm, svc: t.f.svc, project: t.f.project, orderedBy: t.f.orderedBy, services: t.f.services, work: t.f.work, active: true } };
  S.templates[p.lid] = p; save(); scheduleSync();
  toast('Template saved.');
}

function removeTemplate(p) {
  if (!p || !confirm(`Delete the template “${p.f.name}”?\n\nTickets already made from it are not affected.`)) return false;
  if (p.rid) { p.f.active = false; if (!p.dirty.includes('active')) p.dirty.push('active'); } // hidden in Airtable (Active unchecked), so Liz can restore it
  else delete S.templates[p.lid];
  save(); scheduleSync(); toast('Template deleted.');
  return true;
}

function renderTemplates() {
  $('#title').textContent = 'Templates';
  const list = Object.values(S.templates).filter((p) => p.f.active !== false).sort((a, b) => a.f.name.localeCompare(b.f.name));
  $('#app').innerHTML = `
    <p class="muted">Templates fill in Project, Major.Minor Code, Ordered By, Services Requested and Work Performed. You still pick the Lease/Pad and AFE on each ticket.</p>
    ${list.length ? list.map((p) => `<div style="display:flex;gap:8px;align-items:stretch">
      <button class="card ticket-card" style="flex:1" data-lid="${p.lid}">
      <div class="top"><span>${esc(p.f.name)}</span>${!p.rid || p.dirty.length ? '<span class="badge pending">Waiting to sync</span>' : ''}</div>
      <div class="sub">${esc([p.f.project, p.f.svc].filter(Boolean).join(' · '))}</div><div style="margin-top:6px">${mmChip(p.f.mm)}</div></button>
      <button class="btn danger small" style="width:auto;flex:0 0 76px;margin:10px 0" data-del="${p.lid}">Delete</button></div>`).join('')
      : '<div class="empty-state">No templates yet.</div>'}
    <div class="bottom-bar"><div class="inner"><button class="btn" id="newTpl">+ New Template</button></div></div>`;
  document.querySelectorAll('.ticket-card').forEach((b) => (b.onclick = () => go('template', { lid: b.dataset.lid })));
  document.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => { if (removeTemplate(S.templates[b.dataset.del])) renderTemplates(); }));
  $('#newTpl').onclick = () => {
    const p = { lid: uid(), rid: null, dirty: [], isNew: true, f: { name: '', mm: '', svc: '', project: '', orderedBy: '', services: '', work: '', active: true } };
    go('template', { lid: p.lid, draft: p });
  };
}

function renderTemplate() {
  const p = S.templates[view.lid] || view.draft;
  if (!p) return go('templates');
  $('#title').textContent = p.f.name || 'New Template';
  const mmOpts = `<option value="">Choose…</option>` + S.lookups.mm.map((c) => `<option ${c.name === p.f.mm ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
  const projects = [...new Set(S.lookups.projects)].sort();
  $('#app').innerHTML = `<div class="card">
      <label class="f">Template Name</label><input data-k="name" value="${esc(p.f.name)}">
      <label class="f">Project</label><input data-k="project" list="projList" value="${esc(p.f.project)}">
      <datalist id="projList">${projects.map((x) => `<option value="${esc(x)}">`).join('')}</datalist>
      <label class="f">Major.Minor Code ${mmChip(p.f.mm)}</label><select data-k="mm">${mmOpts}</select>
      <label class="f">Service Type</label><select data-k="svc"><option value="">Choose…</option>${svcList().map((n) => `<option ${n === p.f.svc ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
      <label class="f">Ordered By</label><input data-k="orderedBy" value="${esc(p.f.orderedBy)}">
      <label class="f">Services Requested</label><textarea data-k="services">${esc(p.f.services)}</textarea>
      <label class="f">Work Performed (starting text)</label><textarea data-k="work">${esc(p.f.work)}</textarea>
    </div>
    ${!p.isNew ? '<button class="btn danger small" id="tplDel">Delete template</button>' : ''}
    <div class="bottom-bar"><div class="inner"><button class="btn" id="tplSave">Save</button></div></div>`;
  const vals = {};
  document.querySelectorAll('[data-k]').forEach((el) => {
    el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => (vals[el.dataset.k] = el.value));
  });
  $('#tplSave').onclick = () => {
    const name = (vals.name != null ? vals.name : p.f.name).trim();
    if (!name) return toast('Give the template a name.');
    vals.name = name;
    if (p.isNew) { delete p.isNew; S.templates[p.lid] = p; }
    Object.entries(vals).forEach(([k, v]) => { if (p.f[k] !== v) { p.f[k] = v; if (p.rid && !p.dirty.includes(k)) p.dirty.push(k); } });
    save(); scheduleSync(); toast('Template saved.'); go('templates');
  };
  if ($('#tplDel')) $('#tplDel').onclick = () => { if (removeTemplate(p)) go('templates'); };
}

async function offlineStatus() {
  let cached = false;
  try { cached = !!(await caches.match('./index.html', { ignoreVary: true })) && !!(await caches.match('./app.js', { ignoreVary: true })); } catch (e) {}
  return { cached, ctl: !!(navigator.serviceWorker && navigator.serviceWorker.controller) };
}

function renderSettings() {
  $('#title').textContent = 'Settings';
  const L = S.lookups;
  $('#app').innerHTML = `
    ${S.lastError ? `<div class="err-box">${esc(S.lastError)}</div>` : ''}
    <div class="card"><b>Offline use</b><div id="offStat" class="muted">Checking…</div></div>
    <div class="card">
      <p><b>${pendingCount()}</b> change(s) waiting to sync.<br>
      <span class="muted">Last synced: ${S.lastSync ? new Date(S.lastSync).toLocaleString() : 'never'}</span></p>
      <button class="btn" id="syncNow">Sync now</button>
    </div>
    <div class="card">
      <p>Lists on this phone: ${L.leases.length.toLocaleString()} leases, ${L.techs.length} techs, ${L.customers.length} customers, ${L.mm.length} M.M codes.<br>
      <span class="muted">Updated: ${L.updated ? new Date(L.updated).toLocaleString() : 'never'}</span></p>
      <button class="btn secondary" id="refreshLists">Refresh lists</button>
    </div>
    <div class="card">
      <label class="f">Replace access token</label>
      <input id="newTok" type="password" autocomplete="off" autocapitalize="off" placeholder="pat…">
      <div style="height:8px"></div><button class="btn secondary small" id="saveTok">Save token</button>
    </div>
    <p class="muted" style="text-align:center">IO Tickets v9</p>`;
  offlineStatus().then((r) => {
    const el = $('#offStat'); if (!el) return;
    el.innerHTML = r.cached && r.ctl
      ? '<span style="color:var(--green);font-weight:600">✓ Ready.</span> The app opens with no signal.'
      : '<span style="color:var(--red);font-weight:600">✗ Not ready yet.</span> Open the app once with Wi-Fi, close it fully, then open it again. If this stays ✗, tell Liz.';
  });
  $('#syncNow').onclick = () => (navigator.onLine ? sync() : toast('No signal right now.'));
  $('#refreshLists').onclick = () => (navigator.onLine ? sync('lists') : toast('Needs signal or Wi-Fi.'));
  $('#saveTok').onclick = () => {
    const v = $('#newTok').value.trim(); if (!v) return;
    localStorage.setItem(TOKEN_KEY, v); S.lastError = ''; save(); toast('Token saved.'); sync();
  };
}

// ---------- Bottom sheet ----------
function openSheet(html) {
  const m = $('#modal'); m.innerHTML = `<div class="sheet">${html}</div>`; m.hidden = false;
  m.onclick = (e) => { if (e.target === m) closeSheet(); };
}
function closeSheet() { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; }

// ---------- Start ----------
window.addEventListener('online', () => { setSync(); sync(); });
window.addEventListener('offline', () => setSync());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync(); });
setInterval(() => { if (navigator.onLine && pendingCount()) sync(); }, 60000);
if ('serviceWorker' in navigator) {
  // Reload only when an app update replaces an older version (not on first install).
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').catch(() => {});
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloaded || !hadController) return; reloaded = true; location.reload();
  });
}
route();
sync();
