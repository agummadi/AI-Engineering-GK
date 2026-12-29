// Small calculators used inside lessons ("~ name" in the lesson text).
const pct = x => (x * 100).toFixed(x > 0 && x < 0.1 || x > 0.99 && x < 1 ? 1 : 0) + '%';
const num = x => Math.round(x).toLocaleString('en');
const gb = b => (b / 2 ** 30).toFixed(b < 2 ** 33 ? 2 : 1) + ' GiB';
const usd = x => '$' + x.toFixed(x < 0.1 ? 4 : 2);
// in: [key, label, min, max, step, start, format]
const CALCS = {
  chain: { title: 'How often does the whole run succeed?',
    in: [['p', 'Success rate of each step', .5, 1, .01, .95, pct], ['n', 'Steps in the run', 1, 50, 1, 20, num], ['c', 'Failures caught and retried once', 0, 1, .05, 0, pct]],
    out: v => { const s = v.p + (1 - v.p) * v.c * v.p; return [['Whole run', pct(s ** v.n)], ['Each step, after retries', pct(s)]]; } },
  detector: { title: 'What does an alert from your guardrail mean?',
    in: [['n', 'Requests per day', 1000, 200000, 1000, 10000, num], ['b', 'Attacks per 10,000 requests', 1, 200, 1, 1, num], ['r', 'Attacks caught (recall)', .5, 1, .01, .95, pct], ['f', 'False positive rate', 0, .05, .001, .01, x => (x * 100).toFixed(1) + '%']],
    out: v => { const a = v.n * v.b / 1e4, tp = a * v.r, fp = (v.n - a) * v.f; return [['Alerts that are real', pct(tp / (tp + fp))], ['False alarms a day', num(fp)], ['Attacks missed a day', (a - tp).toFixed(1)]]; } },
  budget: { title: 'Where does the window go?',
    in: [['w', 'Window, in thousands of tokens', 8, 1000, 8, 200, num], ['s', 'System prompt and tools (thousands)', 0, 60, 1, 12, num], ['r', 'Retrieved text (thousands)', 0, 200, 1, 20, num], ['t', 'Added per agent step (thousands)', .5, 20, .5, 4, x => x.toFixed(1)], ['o', 'Kept for the reply (thousands)', 1, 64, 1, 8, num]],
    out: v => { const left = v.w - v.s - v.r - v.o; return [['Steps before you must compact', left > 0 ? num(Math.floor(left / v.t)) : 'None, already full'], ['Used before the first step', pct((v.s + v.r + v.o) / v.w)]]; } },
  cost: { title: 'What does one success cost?',
    in: [['n', 'Steps in a run', 1, 60, 1, 15, num], ['b', 'Fixed prompt (tokens)', 500, 40000, 500, 8000, num], ['g', 'Input added per step (tokens)', 100, 10000, 100, 2000, num], ['o', 'Output per step (tokens)', 50, 4000, 50, 400, num], ['i', 'Input price per million', .05, 20, .05, 3, usd], ['u', 'Output price per million', .1, 100, .1, 15, usd], ['c', 'Input read from cache', 0, .95, .05, 0, pct], ['s', 'Runs that succeed', .1, 1, .05, .8, pct]],
    out: v => { const inp = v.n * v.b + v.g * v.n * (v.n - 1) / 2; const run = (inp * (1 - v.c) + inp * v.c * .1) * v.i / 1e6 + v.n * v.o * v.u / 1e6; return [['Cost per success', usd(run / v.s)], ['Cost per run', usd(run)], ['Input tokens per run', num(inp)]]; },
    note: 'Prices are placeholders, so enter your own. Cached input is assumed to cost a tenth of the normal price.' },
  evalci: { title: 'How sure is this score?',
    in: [['n', 'Cases', 10, 1000, 10, 50, num], ['p', 'Pass rate', 0, 1, .01, .84, pct]],
    out: v => { const z = 1.96, d = 1 + z * z / v.n, c = (v.p + z * z / (2 * v.n)) / d, h = z * Math.sqrt(v.p * (1 - v.p) / v.n + z * z / (4 * v.n * v.n)) / d; return [['95% interval', pct(Math.max(0, c - h)) + ' to ' + pct(Math.min(1, c + h))], ['Width', (2 * h * 100).toFixed(0) + ' points']]; },
    note: 'Wilson interval. It covers sampling noise only, not a test set that differs from real use.' },
  kv: { title: 'How much memory does the KV cache need?',
    in: [['l', 'Layers', 16, 128, 4, 32, num], ['h', 'KV heads', 1, 64, 1, 8, num], ['d', 'Head size', 32, 256, 32, 128, num], ['b', 'Bytes per value', 1, 2, 1, 2, num], ['t', 'Tokens per request (thousands)', 1, 256, 1, 8, num], ['r', 'Requests at once', 1, 128, 1, 10, num]],
    out: v => { const p = 2 * v.l * v.h * v.d * v.b; return [['All requests', gb(p * v.t * 1000 * v.r)], ['One request', gb(p * v.t * 1000)], ['Per token', (p / 1024).toFixed(0) + ' KiB']]; },
    note: 'Starts from the shape of an 8-billion-parameter Llama 3 model.' },
  latency: { title: 'How long does the user wait?',
    in: [['f', 'Time to first token (ms)', 50, 10000, 50, 600, num], ['t', 'Time per output token (ms)', 2, 100, 1, 15, num], ['o', 'Output tokens', 10, 4000, 10, 400, num], ['n', 'Calls in sequence', 1, 40, 1, 1, num]],
    out: v => { const s = (v.f + v.t * v.o) / 1000; return [['Total wait', (s * v.n).toFixed(1) + ' s'], ['Each call', s.toFixed(1) + ' s'], ['Speed', num(1000 / v.t) + ' tokens/s']]; } },
  chunks: { title: 'What does overlap cost?',
    in: [['d', 'Tokens in the collection (thousands)', 10, 10000, 10, 1000, num], ['c', 'Chunk size (tokens)', 100, 2000, 50, 400, num], ['o', 'Overlap', 0, .5, .05, .1, pct]],
    out: v => { const n = v.d * 1000 / (v.c * (1 - v.o)); return [['Chunks to store', num(n)], ['Extra text stored', pct(1 / (1 - v.o) - 1)]]; } },
  rrf: { title: 'Which document wins the fusion?',
    in: [['a', 'Document A, keyword rank', 1, 50, 1, 1, num], ['b', 'Document A, vector rank', 1, 50, 1, 30, num], ['c', 'Document B, keyword rank', 1, 50, 1, 6, num], ['d', 'Document B, vector rank', 1, 50, 1, 5, num], ['k', 'k', 1, 100, 1, 60, num]],
    out: v => { const A = 1 / (v.k + v.a) + 1 / (v.k + v.b), B = 1 / (v.k + v.c) + 1 / (v.k + v.d); return [['Ranked first', Math.abs(A - B) < 1e-9 ? 'Tie' : A > B ? 'Document A' : 'Document B'], ['A', A.toFixed(4)], ['B', B.toFixed(4)]]; },
    note: 'Lower k and watch a single first place start to matter more.' },
  quant: { title: 'Will the weights fit?',
    in: [['p', 'Parameters (billions)', 1, 700, 1, 14, num], ['b', 'Bits per weight', 2, 16, 1, 4, num], ['m', 'Memory you can use (GB)', 4, 512, 4, 24, num]],
    out: v => { const g = v.p * v.b / 8; return [['Weights', g.toFixed(1) + ' GB'], ['Left for cache and overhead', v.m - g > 0 ? (v.m - g).toFixed(1) + ' GB' : 'Does not fit']]; } }
};

function mountCalcs(root) {
  for (const el of root.querySelectorAll('[data-calc]')) {
    const c = CALCS[el.dataset.calc]; if (!c) continue;
    const v = {}, uid = 'c-' + el.dataset.calc;
    el.innerHTML = `<h3>${c.title}</h3>` + c.in.map(([k, label, min, max, step, start, f]) => {
      v[k] = start;
      return `<div class="sl"><label for="${uid}-${k}">${label}</label><output id="${uid}-${k}-o">${f(start)}</output><input type="range" id="${uid}-${k}" min="${min}" max="${max}" step="${step}" value="${start}"></div>`;
    }).join('') + '<dl aria-live="polite"></dl>' + (c.note ? `<p class="note">${c.note}</p>` : '');
    const show = () => el.querySelector('dl').innerHTML = c.out(v).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
    for (const [k, , , , , , f] of c.in) {
      const i = el.querySelector(`#${uid}-${k}`), o = el.querySelector(`#${uid}-${k}-o`);
      i.addEventListener('input', () => { v[k] = +i.value; o.textContent = f(v[k]); i.setAttribute('aria-valuetext', f(v[k])); show(); });
    }
    show();
  }
}
if (typeof module !== 'undefined') module.exports = { CALCS };
