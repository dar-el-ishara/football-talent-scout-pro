'use strict';
/* ===== Shell, auth, dashboard, players, evaluation ===== */
const NAV = [['dashboard', '📊', 'لوحة المعلومات', 'Dashboard'], ['players', '👥', 'اللاعبون', 'Players'], ['live', '📝', 'تقرير مباشر', 'Live report'], ['pipeline', '🔀', 'مسار الاستقطاب', 'Pipeline'], ['compare', '⚖️', 'المقارنة', 'Compare'], ['trials', '🏟️', 'التجارب', 'Trials'], ['videos', '🎬', 'مركز الفيديو', 'Video center'], ['map', '🗺️', 'الخريطة والشبكة', 'Map & network'], ['assistant', '🤖', 'المساعد الكشفي', 'Scouting assistant'], ['reports', '📄', 'التقارير', 'Reports'], ['academy', '🎓', 'أكاديمية الكشف', 'Education'], ['org', '🏢', 'المؤسسة والفرق', 'Organization'], ['settings', '⚙️', 'الإعدادات', 'Settings']];
const BOTTOM = ['dashboard', 'players', 'live', 'pipeline'];
const SHORT = { dashboard: ['اللوحة', 'Home'], players: ['اللاعبون', 'Players'], live: ['تقرير', 'Report'], pipeline: ['المسار', 'Pipeline'] };
const route = () => { const h = location.hash.replace(/^#\/?/, '').split('/'); return { name: h[0] || 'dashboard', a: h[1], b: h[2] }; };
const page = (title, body, actions = '') => `<div class="ph"><h1>${title}</h1><div class="pa">${actions}</div></div>${body}`;
const go = h => { location.hash = h; };
const sec = (t, body, cls = '') => `<section class="card ${cls}"><h3>${t}</h3>${body}</section>`;

async function render() {
  const app = $('#app'); document.documentElement.lang = S.lang; document.documentElement.dir = AR() ? 'rtl' : 'ltr'; document.body.dataset.theme = S.theme;
  const users = await DB.all('users'); const r = route();
  if (!users.length) { app.innerHTML = setupView(); return; }
  if (!S.user) { const sid = sessionStorage.getItem('uid'); if (sid) S.user = users.find(u => u.id === sid && u.active !== false) || null; }
  if (!S.user) { app.innerHTML = loginView(); return; }
  resetIdle();
  await load('users', 'orgs', 'players', 'evals', 'matches', 'devs', 'videos', 'trials', 'locations', 'shared', 'teams', 'quiz');
  const V = VIEWS[r.name] || VIEWS.dashboard;
  let html; try { html = await V(r); } catch (e) { console.error(e); html = `<div class="card bad">${E(e.message)}</div>`; }
  const items = NAV.filter(n => S.user.role !== 'viewer' || ['dashboard', 'reports', 'academy', 'settings'].includes(n[0]));
  const nav = items.map(n => `<a href="#/${n[0]}" class="${r.name === n[0] ? 'on' : ''}"><i>${n[1]}</i><span>${bi(n[2], n[3])}</span></a>`).join('');
  const bot = items.filter(n => BOTTOM.includes(n[0])).map(n => `<a href="#/${n[0]}" class="${r.name === n[0] ? 'on' : ''}"><i>${n[1]}</i><span>${AR() ? SHORT[n[0]][0] : SHORT[n[0]][1]}</span></a>`).join('') + `<a href="javascript:void 0" data-act="moreMenu"><i>☰</i><span>${tx('المزيد', 'More')}</span></a>`;
  app.innerHTML = `<aside class="side"><div class="brand">⚽ <b>FOOTBALL TALENT SCOUT PRO</b></div>${nav}</aside>
  <div class="main"><header class="top"><div class="brand m">⚽ SCOUT PRO</div><div class="tools"><button class="ic" data-act="lang" title="Language">${AR() ? 'EN' : 'عربي'}</button><button class="ic" data-act="theme">${S.theme === 'dark' ? '☀️' : '🌙'}</button><button class="ic" data-act="lock" title="${tx('قفل', 'Lock')}">🔒</button><span class="who">${E(S.user.name)} · ${biO(ROLES[S.user.role])}</span></div></header>
  <main class="view">${html}</main></div><nav class="bot">${bot}</nav>`;
  window.scrollTo(0, 0);
  if (VIEWS['after_' + r.name]) VIEWS['after_' + r.name](r);
}
const VIEWS = {};
ACT.lang = () => { S.lang = AR() ? 'en' : 'ar'; localStorage.setItem('lang', S.lang); render(); };
ACT.theme = () => { S.theme = S.theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('theme', S.theme); render(); };
ACT.lock = () => logout();
ACT.moreMenu = () => { modal(`<h3>${tx('القائمة', 'Menu')}</h3><div class="grid2">${NAV.filter(n => S.user.role !== 'viewer' || ['dashboard', 'reports', 'academy', 'settings'].includes(n[0])).map(n => `<a class="btn ghost" href="#/${n[0]}" data-act="closeModal"><i>${n[1]}</i> ${bi(n[2], n[3])}</a>`).join('')}</div>`); };

/* ===== setup / login ===== */
function setupView() {
  return `<div class="auth"><form class="card" data-form="setup"><h1>⚽ FOOTBALL TALENT SCOUT PRO</h1><p>${bi('أنشئ حساب مدير النظام. البيانات تُحفظ على هذا الجهاز فقط.', 'Create the administrator account. Data is stored on this device only.')}</p>
  <label>${bi('الاسم', 'Name')}<input name="name" required maxlength="60"></label>
  <label>${bi('اسم المستخدم', 'Username')}<input name="username" required maxlength="30" autocapitalize="off"></label>
  <label>${bi('كلمة المرور (8 أحرف على الأقل مع رقم)', 'Password (8+ chars incl. a number)')}<input name="pw" type="password" required minlength="8"></label>
  <label>${bi('اسم المؤسسة (اختياري)', 'Organization name (optional)')}<input name="org" maxlength="60"></label>
  <label class="chk"><input type="checkbox" name="demo" checked> ${bi('تحميل بيانات تجريبية (مُعلَّمة ويمكن حذفها بضغطة)', 'Load demo data (labeled, deletable in one tap)')}</label>
  <button class="btn" type="submit">${bi('بدء', 'Start')}</button><p class="muted">${bi('لا يوجد خادم: إذا نسيت كلمة المرور يمكن لمدير آخر إعادة تعيينها، أو استعادة نسخة احتياطية.', 'No server: if you forget the password another admin can reset it, or restore a backup.')}</p></form></div>`;
}
function loginView() {
  return `<div class="auth"><form class="card" data-form="login"><h1>⚽ FOOTBALL TALENT SCOUT PRO</h1><label>${bi('اسم المستخدم', 'Username')}<input name="username" required autocapitalize="off"></label>
  <label>${bi('كلمة المرور', 'Password')}<input name="pw" type="password" required></label><div id="lerr" class="err"></div><button class="btn" type="submit">${bi('دخول', 'Sign in')}</button>
  <div class="row"><button type="button" class="btn ghost" data-act="lang">${AR() ? 'English' : 'عربي'}</button><button type="button" class="btn ghost" data-act="theme">${S.theme === 'dark' ? '☀️' : '🌙'}</button></div></form></div>`;
}
FORM.setup = async f => {
  const d = fd(f); if (!pwOk(d.pw)) return toast(tx('كلمة المرور ضعيفة: 8 أحرف على الأقل وتحتوي حرفاً ورقماً', 'Weak password: 8+ chars with a letter and a number'), true);
  const h = await hashPw(d.pw); const u = await DB.put('users', { id: uid(), name: d.name.trim(), username: d.username.trim(), role: 'admin', active: true, ...h });
  CFG.orgName = (d.org || '').trim(); await saveCfg(); S.user = u; sessionStorage.setItem('uid', u.id);
  if (d.demo) await loadDemo(); await audit('setup', 'admin created'); location.hash = '#/dashboard'; render();
};
FORM.login = async f => { const d = fd(f); const err = await login(d.username, d.pw); if (err) { $('#lerr').textContent = err; return; } location.hash = '#/dashboard'; render(); };

/* ===== dashboard ===== */
VIEWS.dashboard = async () => {
  const P = visiblePlayers(), ids = new Set(P.map(p => p.id));
  const cnt = k => P.filter(p => p.status === k).length;
  const ev = (S.cache.evals || []).filter(e => ids.has(e.playerId)); const evaluated = new Set(ev.map(e => e.playerId)).size;
  const trials = (S.cache.trials || []).filter(t => t.date >= today()).sort((a, b) => a.date.localeCompare(b.date));
  const recent = P.map(p => ({ p, last: [...playerEvals(p.id).map(e => e.date), ...playerMatches(p.id).map(m => m.date)].sort().pop() })).filter(x => x.last).sort((a, b) => b.last.localeCompare(a.last)).slice(0, 6);
  const posD = {}; P.forEach(p => { posD[p.position] = (posD[p.position] || 0) + 1; });
  const ageD = {}; P.forEach(p => { const c = ageCat(p.dob); ageD[c] = (ageD[c] || 0) + 1; });
  const weeks = []; for (let i = 7; i >= 0; i--) { const e = new Date(Date.now() - i * 7 * 864e5); weeks.push({ k: e.toISOString().slice(0, 10), v: 0 }); }
  [...ev, ...(S.cache.matches || []).filter(m => ids.has(m.playerId))].forEach(x => { for (let i = weeks.length - 1; i >= 0; i--) if (x.date >= weeks[i].k) { weeks[i].v++; break; } });
  const due = P.filter(p => p.followUp && p.followUp <= today() && !['archived', 'rejected', 'accepted'].includes(p.status));
  const stat = (n, a, e, c) => `<div class="stat" style="--c:${c}"><b>${n}</b><span>${bi(a, e)}</span></div>`;
  const demoN = (S.cache.players || []).filter(p => p.demo).length;
  return page(bi('لوحة المعلومات', 'Scouting dashboard'), `
  ${demoN ? `<div class="card warn">${tx(`بيانات تجريبية موجودة (${demoN} لاعب). يمكن حذفها من الإعدادات.`, `Demo data present (${demoN} players). Delete it in Settings.`)}</div>` : ''}
  <div class="stats">${stat(P.length, 'إجمالي المكتشفين', 'Discovered players', '#ff7a3d')}${stat(cnt('observe'), 'تحت الملاحظة', 'Under observation', '#38bdf8')}${stat(evaluated, 'تم تقييمهم', 'Evaluated', '#facc15')}${stat(cnt('recommended'), 'موصى بهم', 'Recommended', '#4ade80')}${stat(trials.length, 'تجارب قادمة', 'Upcoming trials', '#c084fc')}</div>
  <div class="cols">
  ${sec(bi('آخر من تمت مشاهدتهم', 'Recently scouted'), recent.map(x => `<a class="row-item" href="#/player/${x.p.id}">${avatar(x.p, 'sm')}<div><b>${E(x.p.name)}</b> ${demoTag(x.p)}<div class="muted">${E(POSITIONS[x.p.position] ? lbl(POSITIONS[x.p.position]) : '')} · ${fmtDate(x.last)}</div></div></a>`).join('') || `<div class="muted">${tx('لا توجد مشاهدات بعد', 'No observations yet')}</div>`)}
  ${sec(bi('التجارب القادمة', 'Upcoming trials'), trials.slice(0, 5).map(t => `<a class="row-item" href="#/trials/${t.id}"><i>🏟️</i><div><b>${E(t.name)}</b> ${demoTag(t)}<div class="muted">${fmtDate(t.date)} · ${E(t.venue || '')} · ${(t.candidates || []).length} ${tx('مرشح', 'candidates')}</div></div></a>`).join('') || `<div class="muted">${tx('لا توجد تجارب مجدولة', 'No trials scheduled')}</div>`)}
  ${sec(bi('توزيع المراكز', 'Position distribution'), bars(Object.keys(POSITIONS).map(k => ({ l: lbl(POSITIONS[k]), v: posD[k] || 0, c: '#ff7a3d' }))))}
  ${sec(bi('توزيع الأعمار', 'Age distribution'), bars(Object.keys(ageD).sort().map(k => ({ l: k, v: ageD[k], c: '#38bdf8' }))))}
  ${sec(bi('نشاط الكشف (آخر 8 أسابيع)', 'Scouting activity (8 weeks)'), bars(weeks.map(w => ({ l: w.k.slice(5), v: w.v, c: '#facc15' }))))}
  ${sec(bi('إحصاءات مسار الاستقطاب', 'Recruitment pipeline'), bars(STATUSES.map(s => ({ l: lbl(s), v: cnt(s.key), c: '#c084fc' }))))}
  </div>${due.length ? sec(bi('متابعات مستحقة', 'Follow-ups due'), due.map(p => `<a class="row-item" href="#/player/${p.id}">${avatar(p, 'sm')}<div><b>${E(p.name)}</b><div class="muted">${fmtDate(p.followUp)}</div></div></a>`).join(''), 'warn') : ''}
  <p class="muted">${tx('الأرقام تلخص ما سُجل في هذا الجهاز ولا تمثل قراراً بالاستقطاب.', 'Figures summarize what is recorded on this device. They are not recruitment decisions.')}</p>`);
};

/* ===== players list ===== */
VIEWS.players = async () => {
  if (S.user.role === 'viewer') return `<div class="card">${tx('لا صلاحية', 'No access')}</div>`;
  const q = JSON.parse(sessionStorage.getItem('pf') || '{}');
  let P = visiblePlayers();
  if (q.s) P = P.filter(p => (p.name + ' ' + (p.club || '')).toLowerCase().includes(q.s.toLowerCase()));
  ['position', 'status', 'cat', 'region', 'foot'].forEach(k => { if (q[k]) P = P.filter(p => (k === 'cat' ? ageCat(p.dob) : p[k]) === q[k]); });
  const sorters = { name: (a, b) => a.name.localeCompare(b.name), age: (a, b) => (b.dob || '').localeCompare(a.dob || ''), recent: (a, b) => b.updated - a.updated, status: (a, b) => statusO(a.status).n - statusO(b.status).n };
  P.sort(sorters[q.sort || 'recent']);
  const cats = [...new Set(visiblePlayers().map(p => ageCat(p.dob)))].sort();
  const regions = [...new Set(visiblePlayers().map(p => p.region).filter(Boolean))];
  const opt = (v, arr) => `<option value="">${v}</option>` + arr;
  return page(bi('قاعدة اللاعبين', 'Player database'), `
  <form class="filters" data-form="pfilter"><input name="s" placeholder="${tx('بحث بالاسم أو النادي', 'Search name or club')}" value="${E(q.s || '')}">
  <select name="position">${opt(tx('كل المراكز', 'All positions'), Object.keys(POSITIONS).map(k => `<option value="${k}" ${q.position === k ? 'selected' : ''}>${E(lbl(POSITIONS[k]))}</option>`).join(''))}</select>
  <select name="status">${opt(tx('كل الحالات', 'All statuses'), STATUSES.map(s => `<option value="${s.key}" ${q.status === s.key ? 'selected' : ''}>${E(lbl(s))}</option>`).join(''))}</select>
  <select name="cat">${opt(tx('كل الفئات', 'All categories'), cats.map(c => `<option ${q.cat === c ? 'selected' : ''}>${c}</option>`).join(''))}</select>
  <select name="region">${opt(tx('كل المناطق', 'All regions'), regions.map(c => `<option ${q.region === c ? 'selected' : ''}>${E(c)}</option>`).join(''))}</select>
  <select name="sort">${['recent', 'name', 'age', 'status'].map(k => `<option value="${k}" ${(q.sort || 'recent') === k ? 'selected' : ''}>${{ recent: tx('الأحدث', 'Recent'), name: tx('الاسم', 'Name'), age: tx('الأصغر سناً', 'Youngest'), status: tx('الحالة', 'Status') }[k]}</option>`).join('')}</select>
  <button class="btn" type="submit">🔍</button><button class="btn ghost" type="button" data-act="pfClear">✕</button></form>
  <div class="muted">${P.length} ${tx('لاعب', 'players')}</div>
  <div class="cards">${P.map(playerCard).join('') || `<div class="card muted">${tx('لا يوجد لاعبون. أضف أول لاعب.', 'No players yet. Add the first one.')}</div>`}</div>`,
    can.write() ? `<a class="btn" href="#/pform">➕ ${tx('لاعب جديد', 'New player')}</a><button class="btn ghost" data-act="exportCsv">⬇ CSV</button>` : '');
};
const playerCard = p => { const sc = attrScores(p.id), cs = catScores(sc), n = playerEvals(p.id).length; return `<a class="pcard" href="#/player/${p.id}">${avatar(p)}<div class="pi"><b>${E(p.name)}</b> ${demoTag(p)}<div class="muted">${E(lbl(POSITIONS[p.position]) || '')} · ${ageOf(p.dob) ?? '?'} ${tx('سنة', 'y')} · ${ageCat(p.dob)}</div><div class="muted">${E(p.club || '—')}</div>${statusTag(p.status)}<div class="mini">${Object.keys(CATS).map(c => `<span title="${lbl(CATS[c])}" style="--c:${CATS[c].color}"><i style="height:${cs[c] == null ? 4 : Math.max(6, cs[c])}%"></i></span>`).join('')}<small class="muted">${n} ${tx('تقييم', 'evals')}</small></div></div></a>`; };
FORM.pfilter = f => { sessionStorage.setItem('pf', JSON.stringify(fd(f))); render(); };
ACT.pfClear = () => { sessionStorage.removeItem('pf'); render(); };
ACT.exportCsv = () => {
  const rows = [['Name', 'DOB', 'Age', 'Category', 'Position', 'Club', 'Region', 'Status', 'Foot', 'Consent']];
  visiblePlayers().filter(p => p.consent && p.consent.given).forEach(p => rows.push([p.name, p.dob, ageOf(p.dob), ageCat(p.dob), p.position, p.club, p.region, p.status, p.foot, 'yes']));
  download('players.csv', '\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\n'), 'text/csv'); audit('export_csv', rows.length - 1);
  toast(tx('تم تصدير اللاعبين الذين لديهم موافقة فقط (بدون بيانات تواصل)', 'Exported only players with recorded consent (no contact data)'));
};

/* ===== player form ===== */
VIEWS.pform = async r => {
  if (!can.write()) return `<div class="card">${tx('لا صلاحية', 'No permission')}</div>`;
  const p = r.a ? byId('players', r.a) : {}; if (r.a && (!p || !canEdit(p))) return `<div class="card">${tx('غير مسموح', 'Not allowed')}</div>`;
  const c = p.consent || {}; const sec2 = p.secondary || [];
  const showContact = !r.a || can.contact() || p.createdBy === S.user.id;
  return page(r.a ? bi('تعديل لاعب', 'Edit player') : bi('لاعب جديد', 'New player'), `<form class="card form" data-form="player" data-id="${r.a || ''}">
  <div class="note">${tx('اجمع أقل قدر ممكن من البيانات. لا تسجل عنوان المنزل ولا بيانات حساسة. للقاصرين: سجل موافقة ولي الأمر قبل حفظ الصورة أو بيانات التواصل.', 'Collect as little as possible. No home address or sensitive data. For minors record guardian consent before storing a photo or contact data.')}</div>
  <div class="g2"><label>${bi('الاسم الكامل', 'Full name')} *<input name="name" required maxlength="80" value="${E(p.name)}"></label>
  <label>${bi('تاريخ الميلاد', 'Date of birth')} *<input type="date" name="dob" required max="${today()}" value="${E(p.dob)}"></label>
  <label>${bi('الجنسية', 'Nationality')}<input name="nat" maxlength="40" value="${E(p.nat || 'مصري')}"></label>
  <label>${bi('المنطقة (محافظة/مدينة فقط)', 'Region (city/governorate only)')}<select name="region"><option value=""></option>${REGIONS.map(x => `<option ${p.region === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
  <label>${bi('النادي / الأكاديمية الحالية', 'Current club / academy')}<input name="club" maxlength="80" value="${E(p.club)}"></label>
  <label>${bi('الفئة السنية الحالية للفريق', 'Current team category')}<input name="teamCat" maxlength="20" placeholder="U13" value="${E(p.teamCat)}"></label>
  <label>${bi('المركز المفضل', 'Preferred position')} *${sel('position', Object.keys(POSITIONS).map(k => [k, POSITIONS[k].ar + ' ' + k, POSITIONS[k].en]), p.position || 'CM')}</label>
  <label>${bi('القدم المسيطرة', 'Dominant foot')}${sel('foot', FOOT, p.foot || 'R')}</label>
  <label>${bi('الطول (سم)', 'Height (cm)')}<input type="number" name="height" min="80" max="230" value="${E(p.height)}"></label>
  <label>${bi('الوزن (كجم)', 'Weight (kg)')}<input type="number" name="weight" min="15" max="150" value="${E(p.weight)}"></label>
  <label>${bi('المستوى الحالي', 'Current playing level')}${sel('level', [['', '—', '—'], ['grass', 'مراكز شباب / أحياء', 'Grassroots'], ['academy', 'أكاديمية', 'Academy'], ['club_y', 'ناشئين نادٍ', 'Club youth'], ['regional', 'منتخب منطقة', 'Regional'], ['pro', 'محترف', 'Professional']], p.level || '')}</label>
  <label>${bi('التوفر', 'Availability')}${sel('avail', AVAIL, p.avail || 'unknown')}</label></div>
  <div class="grp"><b>${bi('مراكز ثانوية', 'Secondary positions')}</b><div class="chips">${Object.keys(POSITIONS).map(k => `<label class="chip"><input type="checkbox" name="secondary" value="${k}" ${sec2.includes(k) ? 'checked' : ''}> ${E(lbl(POSITIONS[k]))}</label>`).join('')}</div></div>
  <fieldset class="priv"><legend>🛡️ ${bi('الموافقة والخصوصية', 'Consent & privacy')}</legend>
  <label class="chk"><input type="checkbox" name="cgiven" ${c.given ? 'checked' : ''}> ${bi('تم الحصول على موافقة (ولي الأمر للقاصر)', 'Consent obtained (guardian for minors)')}</label>
  <div class="g2"><label>${bi('اسم صاحب الموافقة', 'Consent given by')}<input name="cby" maxlength="60" value="${E(c.by)}"></label><label>${bi('تاريخ الموافقة', 'Consent date')}<input type="date" name="cdate" max="${today()}" value="${E(c.date)}"></label></div>
  <div class="chips">${[['photo', 'حفظ الصورة', 'Store photo'], ['contact', 'حفظ بيانات التواصل', 'Store contact'], ['share', 'مشاركة التقارير مع جهات مصرح لها', 'Share reports with authorized parties']].map(([k, a, e]) => `<label class="chip"><input type="checkbox" name="c_${k}" ${(c.scope || []).includes(k) ? 'checked' : ''}> ${bi(a, e)}</label>`).join('')}</div>
  <label>${bi('صورة اللاعب (تُحفظ مصغرة على الجهاز، تتطلب موافقة الصورة)', 'Photo (stored resized on device; needs photo consent)')}<input type="file" name="photo" accept="image/*"></label>
  ${showContact ? `<div class="g2"><label>${bi('هاتف ولي الأمر/اللاعب', 'Guardian/player phone')}<input name="phone" maxlength="30" inputmode="tel" value="${E(p.phone)}"></label><label>${bi('بريد إلكتروني', 'Email')}<input type="email" name="email" maxlength="80" value="${E(p.email)}"></label></div>` : ''}
  </fieldset>
  <label>${bi('ملاحظات داخلية', 'Internal notes')}<textarea name="notes" rows="3" maxlength="1500">${E(p.notes)}</textarea></label>
  <div class="row"><button class="btn" type="submit">${bi('حفظ', 'Save')}</button><a class="btn ghost" href="#/${r.a ? 'player/' + r.a : 'players'}">${bi('إلغاء', 'Cancel')}</a></div></form>`);
};
FORM.player = async (f, ev) => {
  const d = fd(f); const id = f.dataset.id; const old = id ? byId('players', id) : null; const now = old || {};
  if (!d.name.trim()) return toast(tx('الاسم مطلوب', 'Name required'), true);
  if (new Date(d.dob) > new Date()) return toast(tx('تاريخ الميلاد غير صحيح', 'Invalid date of birth'), true);
  const dup = (S.cache.players || []).find(x => x.id !== id && x.name.trim() === d.name.trim() && x.dob === d.dob);
  if (dup && !confirm(tx('يوجد لاعب بنفس الاسم وتاريخ الميلاد. حفظ على أي حال؟', 'A player with the same name and DOB exists. Save anyway?'))) return;
  const scope = ['photo', 'contact', 'share'].filter(k => d['c_' + k]);
  const consent = { given: !!d.cgiven, by: d.cby, date: d.cdate, scope };
  const p = { ...now, name: d.name.trim(), dob: d.dob, nat: d.nat, region: d.region, club: d.club, teamCat: d.teamCat, position: d.position, secondary: [].concat(d.secondary || []).filter(x => x !== d.position), foot: d.foot, height: d.height ? +d.height : '', weight: d.weight ? +d.weight : '', level: d.level, avail: d.avail, notes: d.notes, consent };
  if (!id) { p.status = 'new'; p.createdBy = S.user.id; p.assigned = [S.user.id]; p.history = [{ ts: Date.now(), to: 'new', by: S.user.id, reason: tx('تسجيل اللاعب', 'Player registered') }]; }
  const photoFile = f.photo.files[0];
  if (photoFile) { if (!(consent.given && scope.includes('photo'))) toast(tx('لم تُحفظ الصورة: لا توجد موافقة على الصورة', 'Photo not stored: no photo consent'), true); else p.photo = await readImage(photoFile); }
  if (!(consent.given && scope.includes('photo'))) delete p.photo;
  if (f.phone || f.email) { if (consent.given && scope.includes('contact')) { p.phone = d.phone || ''; p.email = d.email || ''; } else { if (d.phone || d.email) toast(tx('لم تُحفظ بيانات التواصل: لا توجد موافقة', 'Contact not stored: no consent'), true); delete p.phone; delete p.email; } }
  await DB.put('players', p); await audit(id ? 'player_edit' : 'player_add', p.id); toast(tx('تم الحفظ', 'Saved')); go('#/player/' + p.id);
};

/* ===== player profile ===== */
VIEWS.player = async r => {
  const p = byId('players', r.a); if (!p || !canSee(p)) return `<div class="card">${tx('اللاعب غير موجود أو لا تملك صلاحية', 'Player not found or no access')}</div>`;
  const tab = r.b || 'overview'; const tabs = [['overview', 'نظرة عامة', 'Overview'], ['evals', 'التقييمات', 'Evaluations'], ['matches', 'التقارير المباشرة', 'Match reports'], ['dev', 'التطور', 'Development'], ['videos', 'الفيديو', 'Videos'], ['history', 'السجل والملاحظات', 'History & notes'], ['privacy', 'الخصوصية', 'Privacy']];
  const showContact = (can.contact() || p.createdBy === S.user.id) && p.consent && p.consent.given && (p.consent.scope || []).includes('contact');
  const head = `<div class="phead card">${avatar(p, 'lg')}<div><h2>${E(p.name)} ${demoTag(p)}</h2><div class="muted">${ageOf(p.dob) ?? '?'} ${tx('سنة', 'yrs')} (${ageCat(p.dob)}) · ${birthQuarter(p.dob)} · ${E(p.nat || '')}</div>
  <div>${statusTag(p.status)} <span class="tag">${E(lbl(POSITIONS[p.position]))}</span> ${(p.secondary || []).map(k => `<span class="tag">${E(POSITIONS[k].en)}</span>`).join('')}</div>
  <div class="muted">${E(p.club || '—')} ${p.teamCat ? '· ' + E(p.teamCat) : ''} · ${tx('القدم', 'Foot')}: ${E(lbl(FOOT.map(([k, a, e]) => ({ k, ar: a, en: e })).find(x => x.k === p.foot)))} ${p.height ? '· ' + p.height + 'cm' : ''} ${p.weight ? '· ' + p.weight + 'kg' : ''}</div>
  ${p.consent && p.consent.given ? '' : `<div class="tag bad">⚠ ${tx('لا توجد موافقة مسجلة: المشاركة والتصدير والصورة وبيانات التواصل متوقفة', 'No consent recorded: sharing, export, photo and contact are blocked')}</div>`}
  ${showContact ? `<div class="muted">📞 ${E(p.phone || '—')} ✉ ${E(p.email || '—')}</div>` : ''}</div></div>
  <div class="tabs">${tabs.map(t => `<a href="#/player/${p.id}/${t[0]}" class="${tab === t[0] ? 'on' : ''}">${bi(t[1], t[2])}</a>`).join('')}</div>`;
  const acts = canEdit(p) ? `<a class="btn" href="#/eval/${p.id}">📝 ${tx('تقييم جديد', 'New evaluation')}</a><a class="btn ghost" href="#/pform/${p.id}">✏️</a>` : '';
  return page(bi('ملف اللاعب', 'Player profile'), head + PTAB[tab](p), acts);
};
const PTAB = {};
const lastBy = (ev, key) => { for (let i = ev.length - 1; i >= 0; i--) { const r = (ev[i].ratings || {})[key]; if (r && r.note) return r.note; } return ''; };
PTAB.overview = p => {
  const ev = playerEvals(p.id), sc = attrScores(p.id), cs = catScores(sc); const rated = Object.entries(sc).map(([k, v]) => ({ k, v, a: allAttrs().find(x => x.key === k) })).filter(x => x.a).sort((a, b) => b.v - a.v);
  const cov = dataCov(p.id).size, tot = allAttrs().length;
  const rad = radar([{ vals: Object.keys(CATS).map(c => cs[c]), color: '#ff7a3d' }], Object.keys(CATS).map(c => lbl(CATS[c])), 300);
  return `<div class="cols">${sec(bi('الملف الإجمالي', 'Profile'), ev.length ? rad + `<div class="catrow">${Object.keys(CATS).map(c => `<div style="--c:${CATS[c].color}"><b>${fmt1(cs[c] == null ? null : cs[c] / 10)}</b><small>${lbl(CATS[c])}</small></div>`).join('')}</div><p class="muted">${tx('القيم من 10 (محوّلة من مقاييس التقييم) وتمثل متوسط ما سُجّل فقط. ليست درجة نهائية ولا قراراً.', 'Values out of 10 (normalized from the scales used) and only average what was recorded. Not a final score or a decision.')}</p>` : `<div class="muted">${tx('لا توجد تقييمات بعد', 'No evaluations yet')}</div>`)}
  ${sec(bi('نقاط القوة والضعف الموثقة', 'Documented strengths & weaknesses'), ev.length ? `<h4>${tx('الأعلى', 'Highest')}</h4>${rated.slice(0, 4).map(x => `<div class="kv"><span>${biO(x.a)}</span><b>${fmt1(x.v / 10)}</b></div>`).join('')}<h4>${tx('الأدنى', 'Lowest')}</h4>${rated.slice(-4).reverse().map(x => `<div class="kv"><span>${biO(x.a)}</span><b>${fmt1(x.v / 10)}</b></div>`).join('')}<p class="muted">${tx(`عدد التقييمات: ${ev.length} · السمات المقيّمة: ${cov} من ${tot}`, `Evaluations: ${ev.length} · attributes rated: ${cov} of ${tot}`)}</p>` : `<div class="muted">—</div>`)}</div>
  ${sec(bi('المتابعة', 'Follow-up'), `<div class="kv"><span>${tx('موعد المتابعة', 'Follow-up date')}</span><b>${fmtDate(p.followUp)}</b></div><div class="kv"><span>${tx('المكلفون', 'Assigned')}</span><b>${(p.assigned || []).map(userName).join('، ')}</b></div>${canEdit(p) ? `<a class="btn" href="#/pipeline/${p.id}">🔀 ${tx('تحديث الحالة والقرار', 'Update status / decision')}</a>` : ''}`)}`;
};
PTAB.evals = p => { const ev = playerEvals(p.id).slice().reverse(); return ev.length ? ev.map(e => { const sc = e.scale || [1, 10]; const vals = Object.values(e.ratings || {}).filter(r => r && r.v != null).map(r => pct(r.v, sc)); return sec(`${fmtDate(e.date)} · ${bi(...(CONTEXTS.find(c => c[0] === e.context) || ['', e.context, e.context]).slice(1))}`, `<div class="muted">${tx('المركز', 'Position')}: ${E(lbl(POSITIONS[e.position]))} · ${tx('المقياس', 'Scale')} ${sc[0]}–${sc[1]} · ${tx('الكشاف', 'Scout')}: ${E(userName(e.scoutId))} · ${tx('الثقة', 'Confidence')}: ${E(e.confidence || '—')}</div><div class="muted">${tx('سمات مقيّمة', 'Rated')}: ${vals.length}</div>${e.strengths ? `<p><b>${tx('قوة', 'Strengths')}:</b> ${E(e.strengths)}</p>` : ''}${e.weaknesses ? `<p><b>${tx('ضعف', 'Weaknesses')}:</b> ${E(e.weaknesses)}</p>` : ''}${e.evidence ? `<p><b>${tx('الأدلة', 'Evidence')}:</b> ${E(e.evidence)}</p>` : ''}${canEdit(p) ? `<a class="btn ghost" href="#/eval/${p.id}/${e.id}">✏️</a><button class="btn ghost danger" data-act="delEval" data-id="${e.id}">🗑</button>` : ''}`); }).join('') : `<div class="card muted">${tx('لا تقييمات', 'No evaluations')}</div>`; };
ACT.delEval = el => confirmBox(tx('حذف هذا التقييم نهائياً؟', 'Delete this evaluation permanently?'), async () => { await DB.del('evals', el.dataset.id); await audit('eval_delete', el.dataset.id); render(); });

/* ===== evaluation form ===== */
VIEWS.eval = async r => {
  const p = byId('players', r.a); if (!p || !canEdit(p)) return `<div class="card">${tx('غير مسموح', 'Not allowed')}</div>`;
  const e = r.b ? byId('evals', r.b) : null; const sc = e ? e.scale : scaleRange(); const pos = e ? e.position : p.position;
  const rate = (name, v, note) => `<div class="rate"><input type="number" name="${name}" min="${sc[0]}" max="${sc[1]}" step="0.5" inputmode="decimal" placeholder="—" value="${v == null ? '' : v}"><input class="nt" name="${name}__n" placeholder="${tx('ملاحظة/دليل', 'note / evidence')}" maxlength="200" value="${E(note || '')}"></div>`;
  const groups = Object.keys(CATS).map(c => `<fieldset class="cat" style="--c:${CATS[c].color}"><legend>${biO(CATS[c])}</legend>${allAttrs().filter(a => a.cat === c).map(a => `<div class="arow"><label>${biO(a)}</label>${rate('r_' + a.key, e && e.ratings[a.key] ? e.ratings[a.key].v : null, e && e.ratings[a.key] ? e.ratings[a.key].note : '')}</div>`).join('')}</fieldset>`).join('');
  return page(bi('تقييم لاعب', 'Player evaluation') + ': ' + E(p.name), `<form class="form" data-form="eval" data-pid="${p.id}" data-id="${r.b || ''}">
  <div class="card"><div class="note">${tx(`اترك السمة فارغة إذا لم تشاهدها. المقياس: ${sc[0]} إلى ${sc[1]} (يُحفظ مع التقييم، ويمكن تغييره من الإعدادات لتقييمات جديدة).`, `Leave an attribute empty if not observed. Scale ${sc[0]}–${sc[1]} is stored with the evaluation (change it in Settings for new ones).`)}</div>
  <div class="g2"><label>${bi('التاريخ', 'Date')}<input type="date" name="date" required max="${today()}" value="${e ? e.date : today()}"></label>
  <label>${bi('سياق المشاهدة', 'Context')}${sel('context', CONTEXTS, e ? e.context : 'friendly')}</label>
  <label>${bi('المركز المُقيَّم', 'Position evaluated')}${sel('position', Object.keys(POSITIONS).map(k => [k, POSITIONS[k].ar, POSITIONS[k].en]), pos, 'data-act-change="evalPos"')}</label>
  <label>${bi('درجة الثقة في هذا التقييم', 'Confidence in this evaluation')}${sel('confidence', [['low', 'منخفضة (مشاهدة قصيرة)', 'Low (short view)'], ['medium', 'متوسطة', 'Medium'], ['high', 'عالية (مشاهدات متعددة)', 'High (multiple views)']], e ? e.confidence : 'medium')}</label>
  <label>${bi('مقياس التقييم', 'Scale')}${e ? `<input disabled value="${sc[0]}–${sc[1]}">` : sel('scale', Object.keys(SCALES).map(k => [k, k, k]), CFG.scale)}</label></div></div>
  ${groups}
  <fieldset class="cat" style="--c:#ef4444" id="posbox"><legend>${bi('معايير المركز', 'Position criteria')}: ${E(lbl(POSITIONS[pos]))}</legend>${posFields(pos, e, sc)}</fieldset>
  <div class="card"><label>${bi('نقاط القوة', 'Strengths')}<textarea name="strengths" rows="2" maxlength="800">${E(e && e.strengths)}</textarea></label><label>${bi('نقاط الضعف', 'Weaknesses')}<textarea name="weaknesses" rows="2" maxlength="800">${E(e && e.weaknesses)}</textarea></label>
  <label>${bi('الأدلة والملاحظات الداعمة (ماذا رأيت بالتحديد)', 'Supporting evidence (what exactly you saw)')}<textarea name="evidence" rows="3" maxlength="1500">${E(e && e.evidence)}</textarea></label>
  <div class="row"><button class="btn" type="submit">${bi('حفظ التقييم', 'Save evaluation')}</button><a class="btn ghost" href="#/player/${p.id}/evals">${bi('إلغاء', 'Cancel')}</a></div></div></form>`);
};
function posFields(pos, e, sc) { return POSITIONS[pos].crit.map(([k, ar, en]) => { const r = e && e.position === pos && e.posRatings ? e.posRatings[k] : null; return `<div class="arow"><label>${bi(ar, en)}</label><div class="rate"><input type="number" name="p_${k}" min="${sc[0]}" max="${sc[1]}" step="0.5" inputmode="decimal" placeholder="—" value="${r && r.v != null ? r.v : ''}"><input class="nt" name="p_${k}__n" maxlength="200" placeholder="${tx('ملاحظة/دليل', 'note / evidence')}" value="${E(r && r.note)}"></div></div>`; }).join(''); }
document.addEventListener('change', ev => { const t = ev.target; if (t.dataset && t.dataset.actChange === 'evalPos') { const f = t.form; const sc = f.scale ? SCALES[f.scale.value] : scaleRange(); $('#posbox').innerHTML = `<legend>${bi('معايير المركز', 'Position criteria')}: ${E(lbl(POSITIONS[t.value]))}</legend>` + posFields(t.value, null, sc); } });
FORM.eval = async f => {
  const d = fd(f); const pid = f.dataset.pid, id = f.dataset.id; const old = id ? byId('evals', id) : null; const scale = old ? old.scale : SCALES[d.scale || CFG.scale];
  const ratings = {}, posRatings = {}; let bad = null;
  const grab = (pre, store, keys) => keys.forEach(k => { const raw = d[pre + k]; const note = (d[pre + k + '__n'] || '').trim(); if (raw !== '' && raw != null) { const v = parseFloat(raw); if (isNaN(v) || v < scale[0] || v > scale[1]) bad = k; else store[k] = { v, note }; } else if (note) store[k] = { v: null, note }; });
  grab('r_', ratings, allAttrs().map(a => a.key)); grab('p_', posRatings, POSITIONS[d.position].crit.map(c => c[0]));
  if (bad) return toast(tx('قيمة خارج المقياس: ' + bad, 'Value outside scale: ' + bad), true);
  if (!Object.values(ratings).concat(Object.values(posRatings)).some(r => r.v != null)) return toast(tx('أدخل تقييماً واحداً على الأقل', 'Rate at least one attribute'), true);
  await DB.put('evals', { ...(old || {}), playerId: pid, date: d.date, context: d.context, position: d.position, confidence: d.confidence, scale, scoutId: old ? old.scoutId : S.user.id, ratings, posRatings, strengths: d.strengths, weaknesses: d.weaknesses, evidence: d.evidence });
  const p = byId('players', pid); if (p.status === 'new') { p.status = 'initial'; (p.history = p.history || []).push({ ts: Date.now(), to: 'initial', by: S.user.id, reason: tx('أول تقييم', 'First evaluation') }); await DB.put('players', p); }
  await audit('eval_save', pid); toast(tx('تم حفظ التقييم', 'Evaluation saved')); go('#/player/' + pid + '/evals');
};
