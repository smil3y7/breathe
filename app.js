// Nova tehnika: dodaj vrstico tukaj in besedilo v vsako lang/*.json
const TECHNIQUES = [
  { id:'box',     rounds:8,  phases:[['in',4],['hold',4],['out',4],['rest',4]] },
  { id:'478',     rounds:4,  phases:[['in',4],['hold',7],['out',8]] },
  { id:'coherent',rounds:30, phases:[['in',5],['out',5]] },
  { id:'long',    rounds:12, phases:[['in',4],['out',6]] },
  { id:'sigh',    rounds:5,  phases:[['in',2],['in2',1],['out',6]] }
];
const VERSION = '1.9.1';
const TONE = { in:523, in2:659, hold:440, out:330, rest:392, done:784 };
const SIZE = { in:.85, in2:1, hold:null, out:.45, rest:null };
const COLOR = { in:'--in', in2:'--in', hold:'--hold', out:'--out', rest:'--hold' };
const $ = s => document.querySelector(s);
const store = {
  get(k){ try { return localStorage.getItem(k) } catch { return null } },
  set(k,v){ try { localStorage.setItem(k,v) } catch {} }
};
let dict = {}, langs = [], tech = TECHNIQUES[0], timer = null, lock = null, shown = null, togglePause = null, audio = null;

const t = k => dict.ui[k] ?? k;
const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k]);

// število krogov se shrani za vsako tehniko posebej
const clamp = (v, d) => Math.min(60, Math.max(1, parseInt(v) || d));
const savedRounds = x => clamp(store.get('rounds-' + x.id), x.rounds);

function showDuration(){
  const n = clamp($('#rounds').value, tech.rounds);
  const s = n * tech.phases.reduce((a, [,sec]) => a + sec, 0);
  $('#duration').textContent = fill(t('about'), { time: s < 60 ? `${s} s` : `${Math.round(s / 60)} min` });
  const d = $('#default');
  d.textContent = fill(t('restore'), { n: tech.rounds });
  d.style.visibility = n === tech.rounds ? 'hidden' : 'visible';
}

function setRounds(v){
  const n = clamp(v, tech.rounds);
  $('#rounds').value = n;
  store.set('rounds-' + tech.id, n);
  showDuration();
}

function render(){
  document.querySelectorAll('[data-t]').forEach(e => e.textContent = t(e.dataset.t));
  $('#aboutBtn').setAttribute('aria-label', t('aboutTitle'));
  $('#install').setAttribute('aria-label', t('install'));
  $('#install').title = t('install');
  $('#settingsBtn').setAttribute('aria-label', t('settings'));
  $('#list').innerHTML = TECHNIQUES.map(x => {
    const name = dict.techniques[x.id].name;
    return `<div class="item${x === tech ? ' active' : ''}"><button type="button" class="pick" data-id="${x.id}" aria-pressed="${x === tech}"><span class="title">${name}<span class="tag">${dict.techniques[x.id].tag}</span></span><span class="rhythm" aria-hidden="true">${x.phases.map(([p,s]) => `<i class="${p}" style="flex:${s}"></i>`).join('')}</span></button><button type="button" class="info" data-info="${x.id}" aria-label="${t('info')}: ${name}"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 11v6M12 7.5v.01"/></svg></button></div>`;
  }).join('');
  $('#minus').setAttribute('aria-label', t('less'));
  $('#plus').setAttribute('aria-label', t('more'));
  showDuration();
  $('#name').textContent = dict.techniques[tech.id].name;
  $('#version').textContent = `${t('version')} ${VERSION}`;
  if (!timer) reset();
}

// kratek ton in vibriranje ob menjavi faze
function cue(p){
  if ($('#vibrate').checked) navigator.vibrate?.(p === 'done' ? [150,100,150] : 120);
  if (!$('#sound').checked || !audio || !TONE[p]) return;
  const o = audio.createOscillator(), g = audio.createGain(), now = audio.currentTime;
  o.frequency.value = TONE[p];
  g.gain.setValueAtTime(.0001, now);
  g.gain.exponentialRampToValueAtTime(.2, now + .03);
  g.gain.exponentialRampToValueAtTime(.0001, now + .5);
  o.connect(g).connect(audio.destination);
  o.start(now); o.stop(now + .55);
}

function reset(msg = 'ready'){
  clearInterval(timer); timer = null;
  lock?.release().catch(() => {}); lock = null;
  const f = $('#fill'); f.style.transitionDuration = '.6s'; f.style.transform = ''; f.style.background = '';
  $('#phase').textContent = t(msg);
  $('#count').textContent = ''; $('#progress').textContent = '';
  $('#start').textContent = t('start');
  $('#pause').hidden = true; togglePause = null;
  if (document.body.classList.contains('focus')) {
    document.body.classList.remove('focus');
    $('#stage').scrollIntoView({block:'nearest'});
  }
}

async function keepAwake(){
  try { lock = await navigator.wakeLock?.request('screen') } catch {}
}

function start(){
  setRounds($('#rounds').value);
  const rounds = Number($('#rounds').value);
  try { audio ??= new AudioContext(); audio.resume() } catch {}
  document.body.classList.add('focus');
  scrollTo(0, 0);
  // 3 s priprave, nato vse faze vseh krogov
  const steps = [{p:'prepare', s:3, r:1}];
  for (let r = 1; r <= rounds; r++) tech.phases.forEach(([p,s]) => steps.push({p,s,r}));
  let i = -1, end = Date.now();
  let left = 0, cur = 'prepare';
  togglePause = () => {
    const f = $('#fill');
    if (!left) {
      left = Math.max(1, end - Date.now());
      const now = getComputedStyle(f).transform;
      f.style.transitionDuration = '0s';
      f.style.transform = now;
    } else {
      end = Date.now() + left;
      f.style.transitionDuration = left / 1000 + 's';
      if (SIZE[cur]) f.style.transform = `scale(${SIZE[cur]})`;
      left = 0;
    }
    $('#phase').textContent = t(left ? 'paused' : cur);
    $('#pause').textContent = t(left ? 'resume' : 'pause');
  };
  const tick = () => {
    if (left) return;
    const now = Date.now();
    if (now >= end) {
      const step = steps[++i];
      if (!step) { cue('done'); reset('done'); return showDone(rounds) }
      cur = step.p;
      cue(step.p);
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
  $('#pause').textContent = t('pause');
  $('#pause').hidden = false;
  keepAwake();
}

function showInfo(id){
  shown = TECHNIQUES.find(x => x.id === id);
  const d = dict.techniques[id];
  $('#sheetTitle').textContent = d.name;
  $('#sheetBody').innerHTML = `<p>${shown.phases.map(([p,s]) => `${t(p)} ${s} s`).join(', ')}</p>` +
    ['purpose','how','benefits','caution'].map(k => `<h3>${t(k)}</h3>` + (Array.isArray(d[k]) ? `<ul>${d[k].map(i => `<li>${i}</li>`).join('')}</ul>` : `<p>${d[k]}</p>`)).join('');
  $('#sheet').showModal();
  $('#sheet').scrollTop = 0;
}

function showDone(rounds){
  const s = rounds * tech.phases.reduce((a, [,sec]) => a + sec, 0);
  const time = s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
  $('#doneSummary').textContent = `${dict.techniques[tech.id].name}. ${t('rounds')}: ${rounds}. ${t('duration')}: ${time}.`;
  $('#done').showModal();
}

function select(id){
  tech = TECHNIQUES.find(x => x.id === id) || TECHNIQUES[0];
  store.set('tech', tech.id);
  $('#rounds').value = savedRounds(tech);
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

function syncColor(){
  $('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
}

function setSkin(name){
  const skin = ['forest','dawn','stone'].includes(name) ? name : 'lake';
  document.documentElement.dataset.skin = skin;
  $('#skin').value = skin;
  syncColor();
}

// namestitev PWA
let installPrompt = null;
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e });
addEventListener('appinstalled', () => { installPrompt = null; $('#install').hidden = true });

async function install(){
  if (installPrompt) {
    const p = installPrompt; installPrompt = null;
    p.prompt();
    return;
  }
  const ua = navigator.userAgent;
  const kind = /FBAN|FBAV|FB_IAB|Instagram|Messenger/.test(ua) ? 'inapp'
    : /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'ios'
    : /Android/.test(ua) ? 'android' : 'desktop';
  $('#installText').textContent = t('install_' + kind);
  $('#installHelp').showModal();
}

function setTheme(m){
  document.documentElement.dataset.theme = m;
  $('#theme').value = m;
  syncColor();
}

(async () => {
  setTheme(store.get('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  setSkin(store.get('skin'));
  langs = await (await fetch('lang/index.json')).json();
  $('#lang').innerHTML = langs.map(l => `<option value="${l.code}">${l.label}</option>`).join('');
  tech = TECHNIQUES.find(x => x.id === store.get('tech')) || TECHNIQUES[0];
  $('#rounds').value = savedRounds(tech);
  for (const id of ['sound','vibrate']) {
    const el = $('#' + id);
    el.checked = store.get(id) !== 'off';
    el.onchange = () => store.set(id, el.checked ? 'on' : 'off');
  }
  $('#vibrateLabel').hidden = !navigator.vibrate;
  addEventListener('keydown', e => { if (e.key === 'Escape' && timer) reset() });
  await setLang(store.get('lang') || navigator.language.slice(0,2));

  $('#lang').onchange = e => setLang(e.target.value);
  $('#theme').onchange = e => { setTheme(e.target.value); store.set('theme', e.target.value) };
  $('#list').onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.info) return showInfo(b.dataset.info);
    select(b.dataset.id);
    $(`[data-id="${tech.id}"]`).focus({preventScroll:true});
  };
  $('#aboutBtn').onclick = () => $('#about').showModal();
  $('#settingsBtn').onclick = () => $('#settings').showModal();
  $('#close').onclick = () => $('#sheet').close();
  document.querySelectorAll('.closer').forEach(b => b.onclick = () => b.closest('dialog').close());
  document.querySelectorAll('dialog').forEach(d => d.onclick = e => { if (e.target === d) d.close() });
  $('#go').onclick = () => {
    $('#sheet').close();
    if (shown !== tech) select(shown.id);
    start();
  };
  $('#minus').onclick = () => setRounds(Math.max(1, Number($('#rounds').value) - 1));
  $('#plus').onclick = () => setRounds(Number($('#rounds').value) + 1);
  $('#rounds').oninput = showDuration;
  $('#rounds').onchange = e => setRounds(e.target.value);
  $('#pause').onclick = () => togglePause?.();
  $('#default').onclick = () => setRounds(tech.rounds);
  $('#again').onclick = () => { $('#done').close(); start() };
  $('#skin').onchange = e => { setSkin(e.target.value); store.set('skin', e.target.value) };
  $('#install').onclick = install;
  $('#install').hidden = installed();
  $('#start').onclick = () => timer ? reset() : start();
  document.addEventListener('visibilitychange', () => { if (timer && !document.hidden) keepAwake() });
  navigator.serviceWorker?.register('sw.js');
})();
