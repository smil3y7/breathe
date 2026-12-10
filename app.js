// Nova tehnika: dodaj vrstico tukaj in besedilo v vsako lang/*.json
const TECHNIQUES = [
  { id:'box',     rounds:8,  phases:[['in',4],['hold',4],['out',4],['rest',4]] },
  { id:'478',     rounds:4,  phases:[['in',4],['hold',7],['out',8]] },
  { id:'coherent',rounds:30, phases:[['in',5],['out',5]] },
  { id:'long',    rounds:12, phases:[['in',4],['out',6]] },
  { id:'sigh',    rounds:5,  phases:[['in',2],['in2',1],['out',6]] }
];
const SIZE = { in:.85, in2:1, hold:null, out:.45, rest:null };
const COLOR = { in:'--in', in2:'--in', hold:'--hold', out:'--out', rest:'--hold' };
const $ = s => document.querySelector(s);
const store = {
  get(k){ try { return localStorage.getItem(k) } catch { return null } },
  set(k,v){ try { localStorage.setItem(k,v) } catch {} }
};
let dict = {}, langs = [], tech = TECHNIQUES[0], timer = null, lock = null;

const t = k => dict.ui[k] ?? k;
const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k]);

function render(){
  document.querySelectorAll('[data-t]').forEach(e => e.textContent = t(e.dataset.t));
  $('#lang').setAttribute('aria-label', t('language'));
  $('#theme').setAttribute('aria-label', t('theme'));
  $('#list').innerHTML = TECHNIQUES.map(x => `<button type="button" data-id="${x.id}" aria-pressed="${x===tech}">${dict.techniques[x.id].name}<span class="rhythm" aria-hidden="true">${x.phases.map(([p,s]) => `<i class="${p}" style="flex:${s}"></i>`).join('')}</span></button>`).join('');
  const d = dict.techniques[tech.id];
  const pattern = tech.phases.map(([p,s]) => `${t(p)} ${s} s`).join(', ');
  $('#info').innerHTML = `<h2>${d.name}</h2><p>${pattern}</p>` +
    ['purpose','how','benefits','caution'].map(k => `<h3>${t(k)}</h3>` + (Array.isArray(d[k]) ? `<ul>${d[k].map(i => `<li>${i}</li>`).join('')}</ul>` : `<p>${d[k]}</p>`)).join('');
  if (!timer) reset();
}

function reset(msg = 'ready'){
  clearInterval(timer); timer = null;
  lock?.release().catch(() => {}); lock = null;
  const f = $('#fill'); f.style.transitionDuration = '.6s'; f.style.transform = ''; f.style.background = '';
  $('#phase').textContent = t(msg);
  $('#count').textContent = ''; $('#progress').textContent = '';
  $('#start').textContent = t('start');
}

async function keepAwake(){
  try { lock = await navigator.wakeLock?.request('screen') } catch {}
}

function start(){
  const rounds = Math.min(60, Math.max(1, parseInt($('#rounds').value) || tech.rounds));
  $('#rounds').value = rounds;
  // 3 s priprave, nato vse faze vseh krogov
  const steps = [{p:'prepare', s:3, r:1}];
  for (let r = 1; r <= rounds; r++) tech.phases.forEach(([p,s]) => steps.push({p,s,r}));
  let i = -1, end = Date.now();
  const tick = () => {
    const now = Date.now();
    if (now >= end) {
      const step = steps[++i];
      if (!step) return reset('done');
      end += step.s * 1000;
      const f = $('#fill');
      f.style.transitionDuration = step.s + 's';
      if (SIZE[step.p]) f.style.transform = `scale(${SIZE[step.p]})`;
      if (COLOR[step.p]) f.style.background = `var(${COLOR[step.p]})`;
      $('#phase').textContent = t(step.p);
      $('#progress').textContent = fill(t('round'), {n:step.r, total:rounds});
    }
    $('#count').textContent = Math.max(1, Math.ceil((end - Date.now()) / 1000));
  };
  timer = setInterval(tick, 100); tick();
  $('#start').textContent = t('stop');
  keepAwake();
}

function select(id){
  tech = TECHNIQUES.find(x => x.id === id) || TECHNIQUES[0];
  store.set('tech', tech.id);
  $('#rounds').value = tech.rounds;
  reset(); render();
}

async function setLang(code){
  if (!langs.some(l => l.code === code)) code = langs[0].code;
  dict = await (await fetch(`lang/${code}.json`)).json();
  document.documentElement.lang = code;
  $('#lang').value = code;
  store.set('lang', code);
  reset(); render();
}

function setTheme(m){
  document.documentElement.dataset.theme = m;
  $('meta[name=theme-color]').content = m === 'dark' ? '#0f1d27' : '#eaf1f4';
}

(async () => {
  setTheme(store.get('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  langs = await (await fetch('lang/index.json')).json();
  $('#lang').innerHTML = langs.map(l => `<option value="${l.code}">${l.label}</option>`).join('');
  tech = TECHNIQUES.find(x => x.id === store.get('tech')) || TECHNIQUES[0];
  $('#rounds').value = tech.rounds;
  await setLang(store.get('lang') || navigator.language.slice(0,2));

  $('#lang').onchange = e => setLang(e.target.value);
  $('#theme').onclick = () => { const m = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; setTheme(m); store.set('theme', m) };
  $('#list').onclick = e => { const b = e.target.closest('button'); if (b) select(b.dataset.id) };
  $('#start').onclick = () => timer ? reset() : start();
  document.addEventListener('visibilitychange', () => { if (timer && !document.hidden) keepAwake() });
  navigator.serviceWorker?.register('sw.js');
})();
