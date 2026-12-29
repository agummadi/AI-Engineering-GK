const KEY = 'soundings', GAPS = [1, 2, 5, 12, 30, 75, 150], SESSION = 20;
const TIERS = { deep: 'Go deep', working: 'Working knowledge', skim: 'Skim' };
const view = document.getElementById('view');
let MODS = [], MOD = {}, QS = {}, storageOk = true;
const today = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
const blank = () => ({ v: 1, mod: {}, q: {}, last: null, saved: null });

function clean(x) { // accept only the shape we write, so a damaged backup can't break the app
  if (!x || x.v !== 1 || typeof x.mod !== 'object' || typeof x.q !== 'object' || !x.mod || !x.q) return null;
  const s = blank();
  for (const [k, m] of Object.entries(x.mod)) if (m && typeof m === 'object') s.mod[k] = { read: [].concat(m.read || []).filter(r => typeof r === 'string'), steps: [].concat(m.steps || []).filter(Number.isInteger), note: typeof m.note === 'string' ? m.note : '' };
  for (const [k, q] of Object.entries(x.q)) if (q && Number.isInteger(q.box) && Number.isInteger(q.due)) s.q[k] = { box: Math.min(Math.max(q.box, 0), GAPS.length - 1), due: q.due, ok: !!q.ok, n: +q.n || 1 };
  s.last = typeof x.last === 'string' ? x.last : null; s.saved = Number.isInteger(x.saved) ? x.saved : null;
  return s;
}
let S = blank();
try { S = clean(JSON.parse(localStorage.getItem(KEY))) || blank(); } catch { }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); storageOk = true; } catch { storageOk = false; } badge(); }
const st = id => S.mod[id] || (S.mod[id] = { read: [], steps: [], note: '' });

/* progress */
const secKnown = (m, s) => { const q = m.qs.filter(q => q.sec === s.id); return q.length > 0 && q.every(q => S.q[q.id]?.ok); };
const secMissed = (m, s) => m.qs.some(q => q.sec === s.id && S.q[q.id] && !S.q[q.id].ok);
const secDone = (m, s) => (S.mod[m.id]?.read || []).includes(s.id) || m.pre && secKnown(m, s);
function progress(m) {
  const read = m.secs.filter(s => secDone(m, s)).length / m.secs.length;
  const quiz = m.qs.filter(q => S.q[q.id]?.ok).length / m.qs.length;
  if (!m.ex) return .4 * read + .6 * quiz;
  return .3 * read + .5 * quiz + .2 * (S.mod[m.id]?.steps.length || 0) / m.ex.steps.length;
}
const done = m => progress(m) > .995;
const dueQs = () => Object.entries(S.q).filter(([id, q]) => QS[id] && q.due <= today()).sort((a, b) => a[1].due - b[1].due).map(([id]) => QS[id]);
function nextMod() { const l = MOD[S.last]; return l && progress(l) > 0 && !done(l) ? l : MODS.find(m => !done(m)); }
function answer(q, ok) {
  const t = today(), p = S.q[q.id];
  // Only a due review moves a question further out, so repeating a quiz the same day doesn't inflate it.
  if (!ok) S.q[q.id] = { box: 0, due: t + 1, ok, n: (p?.n || 0) + 1 };
  else if (!p) S.q[q.id] = { box: 1, due: t + GAPS[1], ok, n: 1 };
  else if (p.due <= t) { const box = Math.min(p.box + 1, GAPS.length - 1); S.q[q.id] = { box, due: t + GAPS[box], ok, n: p.n + 1 }; }
  else S.q[q.id] = { ...p, ok, n: p.n + 1 };
  save();
}

/* helpers */
function badge() { const n = dueQs().length; document.getElementById('due').textContent = n ? ` ${n}` : ''; }
const pc = m => Math.round(progress(m) * 100);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
function shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const on = (sel, ev, fn) => view.querySelectorAll(sel).forEach(e => e.addEventListener(ev, fn));
function show(html, title) {
  view.innerHTML = (storageOk ? '' : '<p class="warn" role="alert">This browser is not letting the app save your progress. Turn off private browsing, or free up some space.</p>') + html;
  document.title = title + ' | Soundings';
  const h = view.querySelector('h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  scrollTo(0, 0);
}

/* screens */
function home() {
  const n = nextMod(), due = dueQs().length, H = { skim: 28, working: 60, deep: 100 };
  const cols = MODS.map(m => `<button type="button" tabindex="-1" data-id="${m.id}" style="height:${H[m.tier]}%"><i style="height:${pc(m)}%"></i>${m.qs.some(q => S.q[q.id]?.due <= today()) ? '<b></b>' : ''}</button>`).join('');
  const list = Object.entries(TIERS).map(([t, name]) => {
    const ms = MODS.filter(m => m.tier === t);
    return `<section class="tier"><h2>${name}</h2><p class="count">${ms.filter(done).length} of ${ms.length} finished</p><ol>${ms.map(m => `<li><a href="#/m/${m.id}"><span class="no">${m.n}</span><span>${m.title}</span><span class="pc">${pc(m) ? done(m) ? 'Done' : pc(m) + '%' : ''}</span></a></li>`).join('')}</ol></section>`;
  }).join('');
  show(`<header class="top"><h1>Soundings</h1><p>Thirty AI engineering topics, each taken as deep as it deserves.</p></header>
  <div class="chart" aria-hidden="true"><span class="mark" style="top:28%">skim</span><span class="mark" style="top:60%">working</span><span class="mark" style="top:100%">deep</span><div class="cols">${cols}</div></div>
  <p class="pick" id="pick"></p>
  <div class="go">${n ? `<a class="btn" href="#/m/${n.id}">${S.last || progress(n) ? 'Continue' : 'Start'} with ${n.title}</a>` : '<p>You have finished every module. Reviews will keep it fresh.</p>'}
  ${due ? `<a class="btn second" href="#/review">Review ${plural(due, 'question')}</a>` : ''}</div>
  ${list}<p class="note">The numbers show the suggested order. Open any module you like.</p>`, 'Chart');
  const pick = document.getElementById('pick');
  const sel = id => { const m = MOD[id]; view.querySelectorAll('.cols button').forEach(b => b.classList.toggle('on', b.dataset.id === id)); pick.innerHTML = `<a href="#/m/${id}">${m.title}</a> <span>${pc(m)}%</span>`; };
  on('.cols button', 'click', e => sel(e.currentTarget.dataset.id));
  if (n) sel(n.id);
}

function moduleView(id, secId) {
  const m = MOD[id]; if (!m) return location.hash = '#/';
  st(id); S.last = id; save();
  const tried = m.qs.some(q => S.q[q.id]), right = m.qs.filter(q => S.q[q.id]?.ok).length;
  const open = secId || (m.pre ? tried ? m.secs.find(s => secMissed(m, s) && !st(id).read.includes(s.id))?.id : null : m.secs.find(s => !secDone(m, s))?.id);
  const flag = s => secMissed(m, s) ? '<span class="miss">Missed a question</span>' : secDone(m, s) ? `<span class="ok">${st(id).read.includes(s.id) ? 'Read' : 'Known'}</span>` : '';
  show(`<p class="back"><a href="#/">Back to chart</a></p><h1>${m.title}</h1><p class="lead">${inline(m.why)}</p>
  <p class="meta">${TIERS[m.tier]}, ${pc(m)}% complete</p>
  ${m.pre && !tried ? `<div class="go"><a class="btn" href="#/q/${id}">Test yourself first</a></div><p class="note">You know this area, so start with ${plural(m.qs.length, 'question')}. Afterwards, only the sections you missed will need reading.</p>` : ''}
  <div class="secs">${m.secs.map(s => `<details id="s-${s.id}" ${s.id === open ? 'open' : ''}><summary><h2>${esc(s.title)}</h2>${flag(s)}</summary><div class="prose">${toHtml(s.body)}</div><button type="button" class="btn second read" data-s="${s.id}">Mark as read</button></details>`).join('')}</div>
  <section class="quizcta"><h2>Questions</h2><p>${tried ? `${right} of ${m.qs.length} right on your latest tries.` : `${plural(m.qs.length, 'question')}. Each one then comes back in Review, spaced further apart as you get it right.`}</p>
  <a class="btn" href="#/q/${id}">${tried ? 'Take them again' : 'Take the questions'}</a></section>
  ${m.ex ? `<section class="ex"><h2>${esc(m.ex.title)}</h2><p class="meta">Hands-on, about ${m.ex.time}</p>${m.ex.steps.map((x, i) => `<label class="step"><input type="checkbox" data-i="${i}" ${st(id).steps.includes(i) ? 'checked' : ''}><span>${inline(x)}</span></label>`).join('')}
  <label class="notes" for="note">What did you find?</label><textarea id="note" rows="5"></textarea><p class="note">Notes stay on this device. They are included in your backup.</p></section>` : ''}`, m.title);
  mountCalcs(view);
  if (secId) document.getElementById('s-' + secId)?.scrollIntoView();
  on('.read', 'click', e => {
    const sid = e.currentTarget.dataset.s; if (!st(id).read.includes(sid)) st(id).read.push(sid); save();
    const next = m.secs.find(s => !secDone(m, s));
    const y = m.secs.findIndex(s => s.id === sid);
    moduleView(id);
    (next ? document.getElementById('s-' + next.id) : view.querySelector('.quizcta')).scrollIntoView();
    if (next) { const d = document.getElementById('s-' + next.id); d.open = true; d.querySelector('summary').focus({ preventScroll: true }); } else view.querySelector('.quizcta a').focus({ preventScroll: true });
  });
  on('.step input', 'change', e => { const i = +e.target.dataset.i, a = st(id).steps; e.target.checked ? a.includes(i) || a.push(i) : a.splice(a.indexOf(i), 1); save(); });
  const note = document.getElementById('note');
  if (note) { note.value = st(id).note; note.addEventListener('input', () => { st(id).note = note.value; save(); }); }
}

function quiz(list, { title, back, again }) {
  const queue = shuffle(list), total = queue.length, missed = []; let i = 0, right = 0;
  const step = () => {
    if (i >= queue.length) return end();
    const q = queue[i], opts = shuffle(q.opts), m = MOD[q.mod], repeat = i >= total;
    show(`<p class="back"><a href="${back}">Stop here</a></p><p class="meta">${repeat ? 'Once more' : `${i + 1} of ${total}`}${again ? `, ${m.title}` : ''}</p><h1 class="q">${inline(q.text)}</h1>
    <div class="opts">${opts.map((o, k) => `<button type="button" data-k="${k}">${inline(o.t)}</button>`).join('')}</div><div id="fb" aria-live="polite"></div>`, title);
    on('.opts button', 'click', e => {
      const ok = opts[+e.currentTarget.dataset.k].ok;
      if (!repeat) { answer(q, ok); if (ok) right++; else { missed.push(q); if (again) queue.push(q); } }
      view.querySelectorAll('.opts button').forEach((b, k) => { b.disabled = true; if (opts[k].ok) b.classList.add('right'); });
      if (!ok) e.currentTarget.classList.add('wrong');
      const fb = document.getElementById('fb'), sec = m.secs.find(s => s.id === q.sec);
      fb.innerHTML = `<p class="verdict ${ok ? 'ok' : 'miss'}">${ok ? 'Right' : 'Not quite'}</p><p>${inline(q.why)}</p>${ok ? '' : `<p class="note">Covered in “${esc(sec.title)}”.</p>`}<button type="button" class="btn" id="next">${i + 1 < queue.length ? 'Next question' : 'See result'}</button>`;
      const nx = document.getElementById('next'); nx.addEventListener('click', () => { i++; step(); }); nx.focus({ preventScroll: true });
      nx.scrollIntoView({ block: 'nearest' });
    });
  };
  const end = () => {
    show(`<h1>${right} of ${total} right</h1>${missed.length ? `<p>Reread these sections. The questions come back tomorrow.</p><ul class="missed">${[...new Set(missed.map(q => q.mod + '/' + q.sec))].map(k => { const [a, b] = k.split('/'); return `<li><a href="#/m/${a}/${b}">${esc(MOD[a].secs.find(s => s.id === b).title)}</a>${again ? `<span>${MOD[a].title}</span>` : ''}</li>`; }).join('')}</ul>` : '<p>Nothing to reread. These come back at longer gaps, to check that they stick.</p>'}
    <div class="go"><a class="btn ${missed.length ? 'second' : ''}" href="${back}">${again ? 'Back to chart' : 'Back to module'}</a></div>`, 'Result');
  };
  step();
}

function review() {
  const due = dueQs();
  if (due.length) return quiz(due.slice(0, SESSION), { title: 'Review', back: '#/', again: true });
  const next = Object.entries(S.q).filter(([id]) => QS[id]).map(([, q]) => q.due).sort((a, b) => a - b)[0], d = next - today();
  show(`<h1>Nothing to review</h1><p>${next ? `The next questions are due ${d === 1 ? 'tomorrow' : `in ${d} days`}.` : 'Answer the questions in any module and they will come back here, first after a day or two and then at longer gaps.'}</p><div class="go"><a class="btn" href="#/">Open the chart</a></div>`, 'Review');
}

async function offlineReady() {
  if (!('serviceWorker' in navigator)) return false;
  await Promise.race([navigator.serviceWorker.ready, new Promise(r => setTimeout(r, 8000))]);
  const need = ['index.html', 'style.css', 'app.js', 'parse.js', 'calc.js', 'content/deep.txt', 'content/working.txt', 'content/skim.txt'];
  return !!navigator.serviceWorker.controller && (await Promise.all(need.map(f => caches.match(f)))).every(Boolean);
}
function log() {
  const known = Object.entries(S.q).filter(([id, q]) => QS[id] && q.ok && q.box >= 3).length, t = today();
  const ex = MODS.filter(m => m.ex), exDone = ex.filter(m => (S.mod[m.id]?.steps.length || 0) === m.ex.steps.length);
  const notes = MODS.filter(m => S.mod[m.id]?.note.trim());
  show(`<h1>Log</h1>
  <dl class="facts"><div><dt>Modules finished</dt><dd>${MODS.filter(done).length} of ${MODS.length}</dd></div><div><dt>Exercises finished</dt><dd>${exDone.length} of ${ex.length}</dd></div><div><dt>Questions that have stuck</dt><dd>${known} of ${Object.keys(QS).length}</dd></div><div><dt>Due in the next 7 days</dt><dd>${Object.entries(S.q).filter(([id, q]) => QS[id] && q.due <= t + 7).length}</dd></div></dl>
  <p class="note">A question has stuck once you get it right at a gap of five days or more.</p>
  <h2>Flight mode</h2><p id="off">Checking…</p>
  <details class="help"><summary>Add it to your home screen</summary><div class="prose"><p><b>iPhone:</b> open this page in Safari, tap Share, then Add to Home Screen.</p><p><b>Android:</b> open it in Chrome, tap the menu, then Install app or Add to Home screen.</p><p>Open it once from the new icon while you are still online, and wait for this page to say it is ready. On iPhone, the icon keeps its own progress, separate from Safari, so do your studying from the icon.</p></div></details>
  ${notes.length ? `<h2>Your notes</h2>${notes.map(m => `<div class="noted"><a href="#/m/${m.id}">${m.title}</a><p></p></div>`).join('')}` : ''}
  <h2>Backup</h2><p>Your progress lives only on this device. ${S.saved ? `Last backup: ${t - S.saved === 0 ? 'today' : plural(t - S.saved, 'day') + ' ago'}.` : 'You have not made a backup yet.'}</p>
  <div class="go"><button type="button" class="btn" id="exp">Save a backup</button><label class="btn second" for="imp">Restore a backup</label><input type="file" id="imp" accept=".json,application/json" class="vh"></div>
  <p id="msg" role="status"></p><p><button type="button" class="plain" id="reset">Erase all progress</button></p>`, 'Log');
  view.querySelectorAll('.noted p').forEach((p, i) => p.textContent = S.mod[notes[i].id].note);
  offlineReady().then(ok => { const o = document.getElementById('off'); if (o) { o.textContent = ok ? 'Ready. Everything is stored on this device.' : 'Not ready yet. Stay online, then close the app and open it again.'; o.className = ok ? 'ok' : 'miss'; } });
  const msg = x => document.getElementById('msg').textContent = x;
  document.getElementById('exp').onclick = async () => {
    const f = new File([JSON.stringify({ ...S, saved: today() })], `soundings-backup-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' });
    try {
      if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer:coarse)').matches) await navigator.share({ files: [f] });
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); }
      S.saved = today(); save(); msg('Backup saved.');
    } catch (e) { msg(e.name === 'AbortError' ? 'Backup cancelled.' : 'The backup could not be saved. Try again from the browser.'); }
  };
  document.getElementById('imp').onchange = async e => {
    const f = e.target.files[0]; if (!f) return; let s; try { s = clean(JSON.parse(await f.text())); } catch { }
    e.target.value = '';
    if (!s) return msg('That file is not a Soundings backup. Choose a file named soundings-backup.');
    if (!confirm('Replace the progress on this device with the backup?')) return;
    S = s; save(); log(); document.getElementById('msg').textContent = 'Backup restored.';
  };
  document.getElementById('reset').onclick = () => { if (confirm('Erase all progress and notes on this device? This cannot be undone.')) { S = blank(); save(); log(); } };
}

function route() {
  const [, a = '', b, c] = location.hash.split('/');
  document.querySelectorAll('#tabs a').forEach(x => { const h = x.getAttribute('href').slice(2); h === a || h === '' && (a === 'm' || a === 'q') ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current'); });
  if (a === 'm') moduleView(b, c);
  else if (a === 'q' && MOD[b]) quiz(MOD[b].qs, { title: MOD[b].title, back: '#/m/' + b });
  else if (a === 'review') review();
  else if (a === 'log') log();
  else home();
}

(async () => {
  try {
    const parts = await Promise.all(['deep', 'working', 'skim'].map(f => fetch(`content/${f}.txt`).then(r => { if (!r.ok) throw 0; return r.text(); })));
    MODS = parts.flatMap(parseLessons).sort((a, b) => a.n - b.n);
    MODS.forEach(m => { MOD[m.id] = m; m.qs.forEach(q => QS[q.id] = q); });
  } catch { view.innerHTML = '<h1>The lessons could not be loaded</h1><p>Connect to the internet and open this page again. If you opened the file directly from a folder, it needs to be on a web address first. See README.md.</p>'; return; }
  badge(); addEventListener('hashchange', route); route();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) badge(); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
  navigator.storage?.persist?.().catch(() => { });
})();
