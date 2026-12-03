'use strict';
/* ===== Core: db, utils, auth, charts, ui helpers ===== */
const STORES = ['users', 'orgs', 'players', 'evals', 'matches', 'devs', 'videos', 'trials', 'locations', 'quiz', 'settings', 'audit', 'blobs', 'shared', 'teams'];
const S = { user: null, lang: localStorage.getItem('lang') || 'ar', theme: localStorage.getItem('theme') || 'dark', cache: {} };
const ACT = {}, FORM = {};
const DB = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('football_talent_scout_pro', 1);
      r.onupgradeneeded = () => { STORES.forEach(s => { if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'id' }); }); };
      r.onsuccess = () => { DB.db = r.result; res(); }; r.onerror = () => rej(r.error);
    });
  },
  tx(s, mode, fn) { return new Promise((res, rej) => { const t = DB.db.transaction(s, mode); const st = t.objectStore(s); const rq = fn(st); t.oncomplete = () => res(rq && rq.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); },
  all(s) { return DB.tx(s, 'readonly', st => st.getAll()); },
  get(s, id) { return DB.tx(s, 'readonly', st => st.get(id)); },
  put(s, o) { if (!o.id) o.id = uid(); o.updated = Date.now(); if (!o.created) o.created = o.updated; return DB.tx(s, 'readwrite', st => st.put(o)).then(() => o); },
  del(s, id) { return DB.tx(s, 'readwrite', st => st.delete(id)); },
  clear(s) { return DB.tx(s, 'readwrite', st => st.clear()); }
};
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const AR = () => S.lang === 'ar';
const bi = (ar, en) => AR() ? `${E(ar)}${en ? ` <small class="en">${E(en)}</small>` : ''}` : E(en || ar);
const tx = (ar, en) => AR() ? ar : (en || ar);
const lbl = o => o ? (AR() ? o.ar : o.en) : '';
const biO = o => o ? bi(o.ar, o.en) : '';
const fmtDate = d => d ? new Date(d).toLocaleDateString(AR() ? 'ar-EG-u-nu-latn' : 'en-GB', { year: 'numeric', month: 'short', day: 'numeric' }) : '—';
const today = () => new Date().toISOString().slice(0, 10);
const ageOf = dob => { if (!dob) return null; const d = new Date(dob), n = new Date(); let a = n.getFullYear() - d.getFullYear(); const m = n.getMonth() - d.getMonth(); if (m < 0 || (m === 0 && n.getDate() < d.getDate())) a--; return a; };
const ageCat = dob => { if (!dob) return '—'; const y = new Date().getFullYear() - new Date(dob).getFullYear(); return 'U' + Math.max(6, y + 1 > 21 ? 21 : y + 1); };
const birthQuarter = dob => dob ? 'Q' + (Math.floor(new Date(dob).getMonth() / 3) + 1) : '';
const isMinor = dob => { const a = ageOf(dob); return a === null ? true : a < 18; };
const initials = n => (n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('');
const statusO = k => STATUSES.find(s => s.key === k) || STATUSES[0];
const avg = a => { a = a.filter(x => x != null && !isNaN(x)); return a.length ? a.reduce((x, y) => x + y, 0) / a.length : null; };
const pct = (v, sc) => v == null ? null : ((v - sc[0]) / (sc[1] - sc[0])) * 100;
const fmt1 = v => v == null ? '—' : (Math.round(v * 10) / 10).toString();
const toast = (m, bad) => { $$('.toast').forEach(x => x.remove()); const t = document.createElement('div'); t.className = 'toast' + (bad ? ' bad' : ''); t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), 3200); };
const urlOk = u => { try { const x = new URL(u); return x.protocol === 'http:' || x.protocol === 'https:'; } catch (e) { return false; } };
const csvCell = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const NATIVE = typeof window.ScoutNative !== 'undefined';

/* ===== settings (cached) ===== */
const CFG = { scale: '1-10', customAttrs: [], orgName: '', autoLockMin: 10 };
async function loadCfg() { const r = await DB.get('settings', 'cfg'); if (r) Object.assign(CFG, r.v); }
async function saveCfg() { await DB.put('settings', { id: 'cfg', v: CFG }); }
const allAttrs = () => ATTRS.concat((CFG.customAttrs || []).map(a => ({ ...a, custom: true })));
const scaleRange = () => SCALES[CFG.scale] || [1, 10];

/* ===== crypto / auth ===== */
const enc = new TextEncoder();
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function hashPw(pw, saltB64) {
  const salt = saltB64 ? unb64(saltB64) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 120000, hash: 'SHA-256' }, key, 256);
  return { salt: b64(salt), hash: b64(bits) };
}
async function aesKey(pw, salt) { const k = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 120000, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
async function encryptText(text, pw) { const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)); const k = await aesKey(pw, salt); const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, enc.encode(text)); return JSON.stringify({ ftsp: 1, enc: true, salt: b64(salt), iv: b64(iv), data: b64(ct) }); }
async function decryptText(obj, pw) { const k = await aesKey(pw, unb64(obj.salt)); const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(obj.iv) }, k, unb64(obj.data)); return new TextDecoder().decode(pt); }
const pwOk = p => p && p.length >= 8 && /[A-Za-z\u0600-\u06FF]/.test(p) && /\d/.test(p);
let fails = 0, lockUntil = 0;
async function login(username, pw) {
  if (Date.now() < lockUntil) return tx('محاولات كثيرة. انتظر ' + Math.ceil((lockUntil - Date.now()) / 1000) + ' ثانية', 'Too many attempts. Wait ' + Math.ceil((lockUntil - Date.now()) / 1000) + 's');
  const users = await DB.all('users'); const u = users.find(x => x.username.toLowerCase() === String(username).trim().toLowerCase());
  const ok = u && u.active !== false && (await hashPw(pw, u.salt)).hash === u.hash;
  if (!ok) { fails++; if (fails >= 5) { lockUntil = Date.now() + 30000; fails = 0; } audit('login_failed', username); return tx('اسم المستخدم أو كلمة المرور غير صحيحة', 'Wrong username or password'); }
  fails = 0; S.user = u; sessionStorage.setItem('uid', u.id); audit('login', u.username); return null;
}
async function audit(action, detail) { try { await DB.put('audit', { id: uid(), ts: Date.now(), user: S.user ? S.user.username : '-', action, detail: String(detail || '') }); } catch (e) { } }
const can = {
  admin: () => S.user && S.user.role === 'admin',
  head: () => S.user && ['admin', 'head'].includes(S.user.role),
  write: () => S.user && ['admin', 'head', 'scout'].includes(S.user.role),
  trial: () => S.user && ['admin', 'head', 'scout', 'coach'].includes(S.user.role),
  contact: () => S.user && ['admin', 'head'].includes(S.user.role),
  seeAll: () => S.user && ['admin', 'head'].includes(S.user.role)
};
/* record-level access: admin/head see all; scouts and coaches see players they created or are assigned to; viewers see only shared packages */
const canSee = p => can.seeAll() || (S.user && S.user.role !== 'viewer' && (p.createdBy === S.user.id || (p.assigned || []).includes(S.user.id)));
const canEdit = p => can.write() && canSee(p);
let idleT; function resetIdle() { clearTimeout(idleT); if (S.user) idleT = setTimeout(() => { logout(true); }, (CFG.autoLockMin || 10) * 60000); }
['click', 'keydown', 'touchstart'].forEach(e => document.addEventListener(e, resetIdle, { passive: true }));
function logout(auto) { S.user = null; sessionStorage.removeItem('uid'); S.cache = {}; location.hash = '#/login'; if (auto) toast(tx('تم قفل الجلسة لعدم النشاط', 'Session locked after inactivity')); render(); }

/* ===== data helpers ===== */
async function load(...names) { for (const n of names) S.cache[n] = await DB.all(n); }
const byId = (n, id) => (S.cache[n] || []).find(x => x.id === id);
const visiblePlayers = () => (S.cache.players || []).filter(canSee);
const userName = id => { const u = byId('users', id); return u ? u.name : '—'; };
const playerEvals = pid => (S.cache.evals || []).filter(e => e.playerId === pid).sort((a, b) => a.date.localeCompare(b.date) || a.created - b.created);
const playerMatches = pid => (S.cache.matches || []).filter(m => m.playerId === pid).sort((a, b) => a.date.localeCompare(b.date));
const dataCov = pid => { const ev = playerEvals(pid); const rated = new Set(); ev.forEach(e => Object.entries(e.ratings || {}).forEach(([k, r]) => { if (r && r.v != null) rated.add(k); })); return rated; };
/* normalized 0-100 value per attribute: average over evals (or latest) */
function attrScores(pid, mode) {
  const ev = playerEvals(pid); const use = mode === 'latest' ? ev.slice(-1) : ev; const acc = {};
  use.forEach(e => { const sc = e.scale || [1, 10]; Object.entries(e.ratings || {}).forEach(([k, r]) => { if (r && r.v != null) (acc[k] = acc[k] || []).push(pct(r.v, sc)); }); });
  const out = {}; Object.keys(acc).forEach(k => out[k] = avg(acc[k])); return out;
}
function catScores(sc) { const o = {}; Object.keys(CATS).forEach(c => { o[c] = avg(allAttrs().filter(a => a.cat === c).map(a => sc[a.key])); }); return o; }
function posScores(pid, pos, mode) { const ev = playerEvals(pid).filter(e => e.position === pos); const use = mode === 'latest' ? ev.slice(-1) : ev; const acc = {}; use.forEach(e => { const sc = e.scale || [1, 10]; Object.entries(e.posRatings || {}).forEach(([k, r]) => { if (r && r.v != null) (acc[k] = acc[k] || []).push(pct(r.v, sc)); }); }); const o = {}; Object.keys(acc).forEach(k => o[k] = avg(acc[k])); return o; }

/* ===== charts ===== */
function radar(series, labels, size = 320, opts = {}) {
  const n = labels.length; if (n < 3) return `<div class="muted">${tx('يلزم 3 محاور على الأقل', 'Need at least 3 axes')}</div>`;
  const c = size / 2, R = size / 2 - (opts.pad || 56); const pt = (i, v) => { const a = -Math.PI / 2 + (2 * Math.PI * i) / n; return [c + Math.cos(a) * R * v / 100, c + Math.sin(a) * R * v / 100]; };
  let g = ''; [20, 40, 60, 80, 100].forEach(l => { g += `<polygon points="${labels.map((_, i) => pt(i, l).join(',')).join(' ')}" fill="none" class="rg"/>`; });
  labels.forEach((_, i) => { const p = pt(i, 100); g += `<line x1="${c}" y1="${c}" x2="${p[0]}" y2="${p[1]}" class="rg"/>`; });
  labels.forEach((l, i) => { const p = pt(i, 118); const anchor = p[0] < c - 5 ? 'end' : p[0] > c + 5 ? 'start' : 'middle'; g += `<text x="${p[0]}" y="${p[1]}" text-anchor="${anchor}" dominant-baseline="middle" class="rl">${E(l)}</text>`; });
  series.forEach(s => {
    const pts = labels.map((_, i) => s.vals[i] == null ? null : pt(i, Math.max(0, Math.min(100, s.vals[i]))));
    const solid = pts.map((p, i) => p || [c, c]);
    g += `<polygon points="${solid.map(p => p.join(',')).join(' ')}" fill="${s.color}" fill-opacity=".22" stroke="${s.color}" stroke-width="2.5"/>`;
    pts.forEach(p => { if (p) g += `<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="${s.color}"/>`; });
  });
  return `<svg class="radar" viewBox="0 0 ${size} ${size}" width="100%" style="max-width:${size + 60}px">${g}</svg>`;
}
function bars(items, opt = {}) { const max = Math.max(1, ...items.map(i => i.v)); return `<div class="bars">${items.map(i => `<div class="bar"><span class="bl">${i.l}</span><div class="bt"><div class="bf" style="width:${(i.v / max) * 100}%;background:${i.c || 'var(--acc)'}"></div></div><b>${i.v}</b></div>`).join('') || `<div class="muted">${tx('لا بيانات', 'No data')}</div>`}</div>`; }
function line(series, labels, h = 160) {
  const w = 320, p = 24; if (!labels.length) return '';
  const x = i => labels.length === 1 ? w / 2 : p + (i * (w - 2 * p)) / (labels.length - 1), y = v => h - p - (v / 100) * (h - 2 * p);
  let g = [0, 50, 100].map(v => `<line x1="${p}" x2="${w - p}" y1="${y(v)}" y2="${y(v)}" class="rg"/><text x="2" y="${y(v)}" class="rl" dominant-baseline="middle">${v}</text>`).join('');
  series.forEach(s => { const pts = s.vals.map((v, i) => v == null ? null : [x(i), y(v)]).filter(Boolean); if (pts.length > 1) g += `<polyline points="${pts.map(q => q.join(',')).join(' ')}" fill="none" stroke="${s.color}" stroke-width="2.5"/>`; pts.forEach(q => g += `<circle cx="${q[0]}" cy="${q[1]}" r="3.5" fill="${s.color}"/>`); });
  labels.forEach((l, i) => g += `<text x="${x(i)}" y="${h - 6}" text-anchor="middle" class="rl">${E(l)}</text>`);
  return `<svg viewBox="0 0 ${w} ${h}" width="100%">${g}</svg>`;
}

/* ===== ui helpers ===== */
function avatar(p, cls = '') {
  if (p.photo && p.consent && p.consent.given) return `<img class="av ${cls}" src="${p.photo}" alt="">`;
  const hue = [...(p.name || 'x')].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  return `<div class="av ${cls}" style="background:hsl(${hue},45%,38%)">${E(initials(p.name))}</div>`;
}
const demoTag = o => o && o.demo ? `<span class="tag demo">${tx('تجريبي', 'DEMO')}</span>` : '';
const statusTag = k => `<span class="tag st st-${k}">${biO(statusO(k))}</span>`;
function sel(name, opts, val, extra = '') { return `<select name="${name}" ${extra}>${opts.map(o => { const [k, a, e] = Array.isArray(o) ? o : [o, o, o]; return `<option value="${E(k)}" ${String(k) === String(val) ? 'selected' : ''}>${AR() ? E(a) : E(e || a)}</option>`; }).join('')}</select>`; }
function modal(html, onclose) { const m = document.createElement('div'); m.className = 'modal'; m.innerHTML = `<div class="mbox"><button class="x" data-act="closeModal">✕</button>${html}</div>`; document.body.appendChild(m); m._close = onclose; return m; }
ACT.closeModal = el => { const m = el.closest('.modal'); if (m) m.remove(); };
function confirmBox(msg, fn, danger = true) { const m = modal(`<h3>${tx('تأكيد', 'Confirm')}</h3><p>${msg}</p><div class="row"><button class="btn ${danger ? 'danger' : ''}" id="cfOk">${tx('نعم، تأكيد', 'Yes, confirm')}</button><button class="btn ghost" data-act="closeModal">${tx('إلغاء', 'Cancel')}</button></div>`); $('#cfOk', m).onclick = async () => { m.remove(); await fn(); }; }
function download(name, text, mime = 'application/json') {
  if (NATIVE) { const bytes = new TextEncoder().encode(text); let bin = ''; bytes.forEach(b => bin += String.fromCharCode(b)); try { window.ScoutNative.saveFile(name, mime, btoa(bin)); toast(tx('تم الحفظ في مجلد التنزيلات: ', 'Saved to Downloads: ') + name); } catch (e) { toast(String(e), true); } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = name; document.body.appendChild(a); a.click(); a.remove();
}
function printHtml(html, title) {
  let box = $('#printArea'); if (!box) { box = document.createElement('div'); box.id = 'printArea'; document.body.appendChild(box); }
  box.innerHTML = html; document.body.classList.add('printing'); const old = document.title; document.title = title || 'report';
  const done = () => { document.body.classList.remove('printing'); document.title = old; box.innerHTML = ''; };
  if (NATIVE && window.ScoutNative.printPage) { try { window.ScoutNative.printPage(title || 'report'); } catch (e) { } setTimeout(done, 1500); }
  else { setTimeout(() => { window.print(); setTimeout(done, 500); }, 150); }
}
function readImage(file, max = 360) { return new Promise((res, rej) => { const img = new Image(); const fr = new FileReader(); fr.onload = () => { img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .8)); }; img.onerror = () => rej(new Error('bad image')); img.src = fr.result; }; fr.onerror = rej; fr.readAsDataURL(file); }); }
function fd(form) { const o = {}; new FormData(form).forEach((v, k) => { if (k in o) { o[k] = [].concat(o[k], v); } else o[k] = v; }); return o; }
