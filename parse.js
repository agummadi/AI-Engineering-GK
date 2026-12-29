// Reads the lesson files in content/. The format is described in README.md.
function hash(s) { let h = 5381; for (const c of s) h = (h * 33 ^ c.codePointAt(0)) >>> 0; return h.toString(36); }

function parseLessons(text) {
  const mods = []; let m, s, q;
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith('# ')) {
      const [id, tier, n, title] = line.slice(2).split(' | ');
      m = { id, tier, n: +n, title, why: '', pre: false, secs: [], qs: [], ex: null }; mods.push(m); s = q = null;
    } else if (!m) continue;
    else if (line.startsWith('why: ')) m.why = line.slice(5);
    else if (line.startsWith('flags: ')) m.pre = line.includes('pre');
    else if (line.startsWith('## ')) { q = null; s = { id: hash(line.slice(3)), title: line.slice(3), body: '' }; m.secs.push(s); }
    else if (line.startsWith('? ')) { q = { id: m.id + '.' + hash(line.slice(2)), mod: m.id, sec: s.id, text: line.slice(2), opts: [], why: '' }; m.qs.push(q); }
    else if (q && /^[+-] /.test(line)) q.opts.push({ t: line.slice(2), ok: line[0] === '+' });
    else if (q && line.startsWith('= ')) { q.why = line.slice(2); q = null; }
    else if (line.startsWith('! ')) { const [t, time] = line.slice(2).split(' | '); m.ex = { title: t, time, steps: [] }; s = null; }
    else if (m.ex && line.startsWith('* ')) m.ex.steps.push(line.slice(2));
    else if (s) s.body += line + '\n';
  }
  return mods;
}

const esc = t => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const inline = t => esc(t).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');

function toHtml(body) {
  const out = []; let list = null, table = null;
  const flush = () => {
    if (list) out.push('<ul>' + list.map(l => '<li>' + inline(l) + '</li>').join('') + '</ul>');
    if (table) {
      const row = (r, tag) => '<tr>' + r.map(c => `<${tag}>${inline(c)}</${tag}>`).join('') + '</tr>';
      out.push('<div class="tbl" tabindex="0"><table><thead>' + row(table[0], 'th') + '</thead><tbody>' + table.slice(1).map(r => row(r, 'td')).join('') + '</tbody></table></div>');
    }
    list = table = null;
  };
  for (const l of body.split('\n')) {
    if (l.startsWith('* ')) { if (!list) { flush(); list = []; } list.push(l.slice(2)); }
    else if (l.startsWith('| ')) { if (!table) { flush(); table = []; } table.push(l.slice(2).replace(/ \|$/, '').split(' | ')); }
    else { flush(); if (l.startsWith('~ ')) out.push(`<div class="calc" data-calc="${esc(l.slice(2).trim())}"></div>`); else if (l.trim()) out.push('<p>' + inline(l) + '</p>'); }
  }
  flush();
  return out.join('');
}
if (typeof module !== 'undefined') module.exports = { parseLessons, toHtml };
