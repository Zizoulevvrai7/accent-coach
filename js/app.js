import { SKILLS, SKILL, LEX, ASSESSMENT, CONVERSATION, TOPICS, phonemes } from './content.js';
import * as speech from './speech.js';
import * as store from './store.js';
import { analyse, rubric, weakAreas, feedback, targetScore, sessionStats, summariseForStorage, scriptOverlap, evidence } from './analysis.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const R = x => x == null ? '–' : Math.round(x);
let main = $('#main');
const tone = v => v == null ? '' : v >= 80 ? 'good' : v >= 60 ? 'mid' : 'low';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const today = () => new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

function applySettings() {
  const d = store.get();
  speech.configure({ key: d.azure.key, region: d.azure.region, voice: d.settings.voice, engine: d.settings.engine || 'auto', size: d.settings.size || 'accurate' });
  $('#sync').textContent = store.syncState.msg;
  $('#sync').className = 'sync ' + (store.syncState.ok === false ? 'bad' : store.syncState.ok ? 'ok' : '');
}
store.onChange(applySettings);

// ---------------- shared widgets ----------------
function modelButtons(text) {
  const box = document.createElement('div'); box.className = 'model';
  box.innerHTML = `<span class="lbl">Model (British voice)</span><button class="ghost" data-s="1">▶ Slow</button><button class="ghost" data-s="0">▶ Natural speed</button>`;
  box.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    b.disabled = true;
    try { await speech.say(text, { slow: b.dataset.s === '1' }); } catch (err) { toast(err.message || 'Could not play the model voice'); }
    b.disabled = false;
  });
  return box;
}

function recorder(el, { reference = '', maxSec = 60, kind = 'scripted', prompt = 'Tap to speak', onDone }) {
  el.innerHTML = `<div class="rec"><button class="mic" aria-label="Start recording"><span class="dot"></span><span class="t">${esc(prompt)}</span></button>
    <div class="meter"><i></i></div><div class="clock"></div><p class="live"></p></div>`;
  const btn = $('.mic', el), bar = $('.meter i', el), clock = $('.clock', el), live = $('.live', el);
  let session = null, timer = null;
  const finish = async () => {
    if (!session) return;
    const s = session; session = null; clearInterval(timer);
    btn.disabled = true; btn.classList.remove('on'); $('.t', btn).textContent = 'Analysing…';
    try {
      const out = await s.stop();
      $('.t', btn).textContent = 'Analysing…';
      if (out.engine === 'local' && !store.local().modelsReady) store.setLocal({ modelsReady: true });
      if (!out.segments.length) throw new Error('No speech was recognised. Check your microphone and speak a little louder.');
      const acoustic = await speech.acoustics(out.blob);
      const att = analyse({ segments: out.segments, seconds: out.seconds, reference, acoustic, kind, engine: out.engine });
      att.audio = out.blob ? URL.createObjectURL(out.blob) : null;
      $('.rec', el).hidden = true;
      onDone(att);
    } catch (e) {
      toast(e.message); btn.disabled = false; $('.t', btn).textContent = prompt;
    }
  };
  btn.addEventListener('click', async () => {
    if (session) return finish();
    if (!speech.ready()) { toast('This browser cannot record and analyse speech. Try Safari or Chrome.'); return; }
    speech.stopVoice();
    btn.disabled = true; $('.t', btn).textContent = 'Starting…';
    try {
      const local = speech.engine() === 'local';
      session = await speech.record({ reference, onPartial: t => { live.textContent = t; }, onLevel: v => { bar.style.width = Math.min(100, v * 400) + '%'; },
        onStatus: m => { if (m.type === 'progress') $('.t', btn).textContent = `Downloading speech models ${Math.round(m.loaded / m.total * 100)}%`; else $('.t', btn).textContent = 'Analysing on your device…'; } });
      if (local) live.textContent = 'Recording… your words are analysed after you tap Stop.';
      btn.disabled = false; btn.classList.add('on'); $('.t', btn).textContent = 'Stop';
      const t0 = Date.now();
      timer = setInterval(() => {
        const s = (Date.now() - t0) / 1000; clock.textContent = `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')} / ${Math.floor(maxSec / 60)}:${String(maxSec % 60).padStart(2, '0')}`;
        if (s >= maxSec) finish();
      }, 250);
    } catch (e) {
      session = null; btn.disabled = false; $('.t', btn).textContent = prompt;
      toast(e.name === 'NotAllowedError' ? 'Microphone permission was refused. Allow it in your browser settings.' : (e.message || String(e)));
    }
  });
  return { cancel: () => session && session.cancel() };
}

function wordsHtml(att) {
  return `<p class="words">${att.words.map((w, i) => `<button class="w ${w.err === 'Omission' ? 'miss' : tone(w.acc)}" data-i="${i}" title="${R(w.acc)}">${esc(w.raw)}</button>`).join(' ')}</p>
  <div class="wdetail" hidden></div>`;
}
function bindWords(el, att) {
  el.addEventListener('click', e => {
    const b = e.target.closest('.w'); if (!b) return;
    const w = att.words[+b.dataset.i]; const d = $('.wdetail', el);
    d.hidden = false;
    const ph = w.ph.length ? (w.labelled || w.ph.some(p => p.p)
      ? `<div class="phs">${w.ph.map(p => `<span class="ph ${tone(p.acc)}"><b>${esc(p.p || '?')}</b>${R(p.acc)}${p.heard ? `<small>heard ${esc(p.heard)}</small>` : ''}</span>`).join('')}</div>`
      : `<p class="muted">Sound scores: ${w.ph.map(p => R(p.acc)).join(' · ')}. This word is not in the app's British dictionary, so the sounds can't be named.</p>`) : '';
    d.innerHTML = `<p><b>${esc(w.raw)}</b> ${w.ipa ? `<span class="ipa">/${esc(w.ipa)}/</span>` : ''} · word score ${R(w.acc)}${w.err && w.err !== 'None' ? ' · ' + esc(w.err) : ''}</p>${ph}`;
    d.appendChild(modelButtons(w.raw));
  });
}
function attemptHtml(att, { focus, showScores = true } = {}) {
  const fb = feedback(att, focus);
  const ac = att.acoustic;
  return `${showScores ? `<div class="chips">
      <span class="chip ${tone(att.accuracy)}">Sound accuracy <b>${R(att.accuracy)}</b></span>
      ${att.fluency != null ? `<span class="chip ${tone(att.fluency)}">Fluency <b>${R(att.fluency)}</b></span>` : ''}
      ${att.reference ? `<span class="chip ${tone(att.completeness)}">Completeness <b>${R(att.completeness)}</b></span>` : ''}
      ${att.wpm ? `<span class="chip">Pace <b>${att.wpm}</b> wpm</span>` : ''}
      ${focus && SKILL[focus] && SKILL[focus].measured === 'sound' ? `<span class="chip ${tone(targetScore(att, focus))}">${esc(SKILL[focus].short)} <b>${R(targetScore(att, focus))}</b></span>` : ''}
    </div>` : ''}
    ${wordsHtml(att)}
    <p class="hint">Tap a word to see its sounds. Green is 80 or more, amber 60 to 79, red below 60.</p>
    ${fb.length ? `<div class="fix"><h4>Fix ${fb.length === 1 ? 'this' : 'these two'} first</h4>${fb.map(f => `<p>${esc(f.text)}${f.skill ? ` <span class="muted">${esc(SKILL[f.skill].how.split('. ').slice(0, 2).join('. ').replace(/\.$/, ''))}.</span>` : ''}</p>`).join('')}</div>` : (att.accuracy >= 80 ? `<div class="fix ok"><p>No sound scored below 60 here. That is a measured result, not a compliment.</p></div>` : '')}
    ${att.missing && att.missing.length ? `<p class="muted">Not recognised from the text: ${esc(att.missing.slice(0, 12).join(', '))}${att.missing.length > 12 ? '…' : ''}</p>` : ''}
    ${att.pauses.midPhrase ? `<p class="muted">${att.pauses.midPhrase} hesitation${att.pauses.midPhrase > 1 ? 's' : ''} in the middle of a phrase (after ${esc(att.pauses.list.slice(0, 3).map(p => '"' + p.after + '"').join(', '))}).</p>` : ''}
    ${ac && ac.pitchSd != null ? `<p class="muted">Pitch movement ${ac.pitchSd.toFixed(1)} semitones (estimate; under 2 sounds flat).</p>` : ''}
    ${att.audio ? `<audio controls src="${att.audio}"></audio>` : ''}`;
}
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(t._h); t._h = setTimeout(() => t.hidden = true, 6000);
}
async function copy(text, btn) {
  try { await navigator.clipboard.writeText(text); btn.textContent = 'Copied'; }
  catch { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); btn.textContent = 'Copied'; }
}

function rubricHtml(rb) {
  if (!rb || rb.total == null) return '<p class="muted">Not enough scored speech for a score.</p>';
  return `<div class="score"><div class="big">${rb.total}<small>/100</small></div><p class="muted">${rb.partial ? 'Indicative score, scaled from the criteria that had enough evidence.' : 'Indicative score.'}</p></div>
  <table class="rb"><tbody>${rb.criteria.map(c => `<tr><th>${esc(c.name)}</th><td class="num">${c.pts == null ? '–' : c.pts}/${c.max}</td></tr><tr class="basis"><td colspan="2">${esc(c.basis)}</td></tr>`).join('')}</tbody></table>`;
}

function reportText(s) {
  const lines = [`Accent coaching report, ${new Date(s.t).toLocaleString()} (${s.kind}${s.minutes ? ', ' + s.minutes + ' min' : ''})`, 'Target accent: modern Standard British English. Native language: Egyptian Arabic; also speaks French.', `Scoring engine: ${s.engine === 'local' ? 'on-device phoneme recogniser (wav2vec2 espeak), compared with British pronunciations' : 'Azure pronunciation assessment, en-GB'}.`, ''];
  if (s.rubric) { lines.push(`Indicative score: ${s.rubric.total}/100`); for (const c of s.rubric.criteria) lines.push(`- ${c.name}: ${c.pts ?? 'n/a'}/${c.max}. ${c.basis}`); lines.push(''); }
  const sk = Object.entries(s.skills || {}).sort((a, b) => a[1].mean - b[1].mean);
  if (sk.length) { lines.push('Measured target sounds (average score, number of instances):'); sk.forEach(([id, v]) => lines.push(`- ${SKILL[id] ? SKILL[id].name : id}: ${v.mean} (${v.n})`)); lines.push(''); }
  const low = Object.entries(s.words || {}).filter(([, a]) => Math.min(...a) < 60).map(([w, a]) => `${w} (${a.join(', ')})`);
  if (low.length) lines.push('Words below 60: ' + low.slice(0, 20).join('; '), '');
  if (s.transcripts) s.transcripts.forEach(t => lines.push('Transcript: ' + t));
  lines.push('', 'Please act as my British accent coach: interpret these measurements, tell me what to prioritise next, and do not invent problems the data does not show.');
  return lines.join('\n');
}

async function saveSession(s) {
  await store.update(d => { d.sessions.push(s); });
}

// ---------------- views ----------------
const views = {};
let cleanup = null;

views.home = () => {
  const d = store.get();
  const { stats, recurring } = sessionStats(d.sessions);
  const areas = weakAreas(stats);
  const assessed = d.sessions.some(s => s.kind === 'assessment');
  const last = [...d.sessions].reverse().find(s => s.rubric && s.rubric.total != null);
  const mins = d.settings.minutes || 10;
  main.innerHTML = `
  <section class="hero">
    <div>
      <h1>${assessed ? 'Today’s training' : 'Start with your accent assessment'}</h1>
      <p class="lead">${assessed ? `Focus: ${areas.length ? esc(areas.slice(0, mins <= 5 ? 1 : mins <= 12 ? 2 : 3).map(a => SKILL[a.id].short).join(', ')) : 'your next British sounds'}. One exercise at a time; you move on when the score shows real progress.` : 'About five minutes: speak freely about yourself, then read a short passage. The coach measures your sounds, finds your five most important areas, and builds your programme from them.'}</p>
      ${speech.engine() === 'local' && !store.local().modelsReady ? `<p class="warn">The free on-device engine downloads its speech models once (about 400 MB), so use Wi-Fi for your first recording. You can download them now in <a href="#settings">Settings</a>.</p>` : ''}
      <div class="row">
        ${assessed ? `<div class="len"><button class="ghost" id="mdown">−</button><span><b id="mins">${mins}</b> min</span><button class="ghost" id="mup">+</button></div>
        <a class="btn" href="#session">Start session</a>` : `<a class="btn" href="#assess">Start assessment</a>`}
      </div>
    </div>
    <div class="card stat">
      ${last ? `<p class="muted">Last score · ${new Date(last.t).toLocaleDateString()}</p><div class="big">${last.rubric.total}<small>/100</small></div>` : '<p class="muted">No scores yet</p><div class="big">–</div>'}
      <p class="muted">${d.sessions.length} session${d.sessions.length === 1 ? '' : 's'} saved</p>
    </div>
  </section>
  <section class="grid2">
    <div class="card"><h3>Your weakest measured areas</h3>${areas.length ? `<ol class="areas">${areas.map(a => `<li><a href="#skill-${a.id}">${esc(SKILL[a.id].name)}</a><span class="bar"><i class="${tone(a.mean)}" style="width:${a.mean}%"></i></span><b class="num">${R(a.mean)}</b></li>`).join('')}</ol>` : '<p class="muted">Appears after your assessment.</p>'}</div>
    <div class="card"><h3>Recurring mistakes</h3>${recurring.length ? `<p class="tags">${recurring.map(r => `<span class="tag low">${esc(r.w)} <small>${r.low}×</small></span>`).join('')}</p><p class="muted">Words that scored below 60 at least twice. Sessions start with a quick recap of them.</p>` : '<p class="muted">None yet.</p>'}</div>
  </section>
  <section class="grid3">
    <a class="card link" href="#library"><h3>Sound library</h3><p class="muted">Every British sound with mouth positions, model audio and drills.</p></a>
    <a class="card link" href="#talk"><h3>Presentations</h3><p class="muted">Rehearse from your slides or a geomatics topic, plus spontaneous conversation.</p></a>
    <a class="card link" href="#progress"><h3>Progress</h3><p class="muted">Scores over time, every session, reports to discuss with Claude.</p></a>
  </section>`;
  const setM = delta => { const v = Math.max(5, Math.min(60, (store.get().settings.minutes || 10) + delta)); $('#mins').textContent = v; store.update(d => { d.settings.minutes = v; }); };
  $('#mdown') && $('#mdown').addEventListener('click', () => setM(-5));
  $('#mup') && $('#mup').addEventListener('click', () => setM(5));
};

// ---- assessment ----
views.assess = () => {
  const atts = [];
  const step = (n) => {
    if (n === 1) {
      main.innerHTML = `<p class="crumb">Assessment · step 1 of 2</p><h1>Speak freely about yourself</h1>
        <div class="card"><p class="lead">${esc(ASSESSMENT.freePrompt)}</p><p class="muted">Don’t prepare or read. Speak as you normally would, for 45 to 90 seconds, then tap Stop.</p><div id="rec"></div></div>`;
      cleanup = recorder($('#rec'), { kind: 'free', maxSec: 120, prompt: 'Start speaking', onDone: att => { atts.push(att); step(2); } }).cancel;
    } else if (n === 2) {
      main.innerHTML = `<p class="crumb">Assessment · step 2 of 2</p><h1>Read this passage aloud</h1>
        <div class="card"><p class="passage">${esc(ASSESSMENT.passage)}</p><p class="muted">Read it once at a natural pace, as if telling a colleague. It tests R in different positions, both TH sounds, British vowels, weak forms and linking.</p><div id="rec"></div></div>`;
      cleanup = recorder($('#rec'), { reference: ASSESSMENT.passage, maxSec: 120, prompt: 'Start reading', onDone: att => { atts.push(att); results(); } }).cancel;
    }
  };
  const results = async () => {
    const rb = rubric(atts);
    const ev = {}; atts.forEach(a => { const e = evidence(a); for (const k in e) (ev[k] = ev[k] || []).push(...e[k].filter(x => x != null)); });
    const st = Object.fromEntries(Object.entries(ev).filter(([, v]) => v.length).map(([k, v]) => [k, { n: v.length, mean: v.reduce((a, b) => a + b, 0) / v.length }]));
    const measuredAreas = Object.entries(st).filter(([id, s]) => s.n >= 2 && s.mean < 85).sort((a, b) => a[1].mean - b[1].mean).slice(0, 5);
    const rWords = []; atts.forEach(a => a.words.forEach(w => { if (w.labelled) w.ph.forEach(p => { if (p.p === 'r') rWords.push({ w: w.raw, acc: p.acc }); }); }));
    const sum = summariseForStorage(atts);
    const sess = { id: uid(), t: Date.now(), kind: 'assessment', rubric: { total: rb.total, criteria: rb.criteria.map(({ id, name, max, pts, basis }) => ({ id, name, max, pts, basis })) }, ...sum, transcripts: atts.map(a => a.text), engine: speech.engine() };
    await saveSession(sess);
    const filler = ['linking', 'stress', 'intonation'].filter(id => !measuredAreas.find(a => a[0] === id));
    const rMean = rWords.length ? rWords.reduce((a, b) => a + b.acc, 0) / rWords.length : null;
    main.innerHTML = `<p class="crumb">Assessment results · ${today()}</p><h1>Your accent profile</h1>
      <section class="grid2">
        <div class="card">${rubricHtml(rb)}</div>
        <div class="card"><h3>Your R</h3>${rWords.length ? `<p>Average R score <b class="${tone(rMean)}">${R(rMean)}</b> across ${rWords.length} R sounds at the start of syllables.</p>
          <p class="tags">${rWords.map(x => `<span class="tag ${tone(x.acc)}">${esc(x.w)} ${R(x.acc)}</span>`).join('')}</p>
          <p class="muted">${rMean >= 80 ? 'Your R before vowels is measured as accurate. The R work therefore focuses on the British pattern of not pronouncing R after vowels, which you should check by ear in the recording below.' : 'This is a measured weakness. It goes into your programme.'} The engine cannot reliably detect an R added after a vowel (as in "car" or "work"), so listen for it yourself.</p>`
          : '<p class="muted">The engine could not label individual R sounds in your recording, so I can’t assess your R reliably from this attempt. Try the R drills in the sound library, where each word is scored separately.</p>'}</div>
      </section>
      <div class="card"><h3>Your five most important areas</h3>
        ${measuredAreas.length ? `<ol class="areas">${measuredAreas.map(([id, s]) => `<li><a href="#skill-${id}">${esc(SKILL[id].name)}</a><span class="bar"><i class="${tone(s.mean)}" style="width:${s.mean}%"></i></span><b class="num">${R(s.mean)}</b> <span class="muted">(${s.n} sounds)</span></li>`).join('')}</ol>` : '<p>No measured sound area averaged below 85.</p>'}
        ${measuredAreas.length < 5 ? `<p class="muted">Only ${measuredAreas.length} area${measuredAreas.length === 1 ? '' : 's'} showed a measurable problem. The engine can’t score these, so check them with your own ear: ${filler.slice(0, 5 - measuredAreas.length).map(id => esc(SKILL[id].name)).join('; ')}.</p>` : ''}
      </div>
      <div class="card"><h3>Your programme</h3><ol>${measuredAreas.map(([id], i) => `<li><b>${esc(SKILL[id].short)}</b>: ${i < 2 ? 'every session for the first week' : 'from week two'}; words → minimal pairs → phrases → sentences → spontaneous speech, moving on only when your score rises.</li>`).join('')}
        <li><b>Spontaneous speaking and presentations</b>: once a week, rehearse a geomatics topic in the Presentations tab.</li></ol>
        <p class="muted">Sessions choose these areas automatically and re-rank them as your scores change.</p></div>
      <h3>What the coach heard</h3>${atts.map((a, i) => `<div class="card att" data-i="${i}"><p class="muted">${i === 0 ? 'Free speech' : 'Passage'}</p>${attemptHtml(a)}</div>`).join('')}
      <div class="row"><a class="btn" href="#session">Start first training session</a><button class="ghost" id="cp">Copy report for Claude</button></div>`;
    document.querySelectorAll('.att').forEach(el => bindWords(el, atts[+el.dataset.i]));
    $('#cp').addEventListener('click', e => copy(reportText(sess), e.target));
  };
  step(1);
};

// ---- training session ----
function buildQueue(skillIds, recurring, minutes) {
  const q = [];
  if (minutes >= 10) recurring.slice(0, 3).forEach(r => q.push({ type: 'word', text: r.w, skill: null, label: 'Recap of a recurring mistake' }));
  const pick = (arr, n) => [...arr].sort(() => Math.random() - 0.5).slice(0, n);
  for (const id of skillIds) {
    const s = SKILL[id];
    q.push({ type: 'learn', skill: id });
    pick(s.words, 4).forEach(w => q.push({ type: 'word', text: w, skill: id, level: 1 }));
    pick(s.pairs, 1).forEach(p => q.push({ type: 'pair', text: p.join(' … '), skill: id, level: 2 }));
    pick(s.phrases, 2).forEach(p => q.push({ type: 'phrase', text: p, skill: id, level: 3 }));
    pick(s.sentences, 1).forEach(p => q.push({ type: 'sentence', text: p, skill: id, level: 4 }));
    pick(s.prompts, 1).forEach(p => q.push({ type: 'free', text: p, skill: id, level: 5 }));
  }
  return q;
}

views.session = (focusOverride) => {
  const d = store.get();
  if (!speech.ready()) { toast('This browser cannot record and analyse speech. Try Safari or Chrome.'); return; }
  const minutes = d.settings.minutes || 10;
  const { stats, recurring } = sessionStats(d.sessions);
  const nSk = minutes <= 5 ? 1 : minutes <= 12 ? 2 : 3;
  let focus = focusOverride ? [focusOverride] : weakAreas(stats).map(a => a.id).slice(0, nSk);
  if (!focus.length) focus = ['r', 'nonrhotic', 'th_voiceless'].slice(0, nSk);
  const queue = buildQueue(focus, focusOverride ? [] : recurring, minutes);
  const atts = []; const selfR = {}; const ends = Date.now() + minutes * 60000; let i = 0, tries = 0, first = null;
  let timerId = setInterval(() => { const el = $('#left'); if (el) { const s = Math.max(0, (ends - Date.now()) / 1000); el.textContent = `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')} left`; } }, 1000);
  cleanup = () => clearInterval(timerId);

  const next = (skipSkill) => {
    tries = 0; first = null; i++;
    if (skipSkill) while (i < queue.length && queue[i].skill === skipSkill && queue[i].level <= 1) i++;
    if (i >= queue.length || Date.now() > ends) return finish();
    show();
  };
  const show = () => {
    const it = queue[i]; const s = it.skill ? SKILL[it.skill] : null;
    const head = `<div class="sess"><span class="crumb">${s ? esc(s.name) : esc(it.label || '')}</span><span id="left" class="clock"></span></div>
      <div class="progress"><i style="width:${Math.round(i / queue.length * 100)}%"></i></div>`;
    if (it.type === 'learn') {
      const ex = s.words.slice(0, 3).join(', ') || s.phrases.slice(0, 2).join(', ');
      main.innerHTML = `${head}<h1>${esc(s.name)}</h1><div class="card learn"><h3>Mouth position</h3><p>${esc(s.how)}</p><h3>What to listen for</h3><p>${esc(s.watch)}</p>
        <p class="measure ${s.measured}">${measuredText(s.measured)}</p><div id="mb"></div></div><div class="row"><button class="btn" id="go">I’m ready</button></div>`;
      $('#mb').appendChild(modelButtons(ex));
      $('#go').addEventListener('click', () => next());
      return;
    }
    const self = s && (s.measured === 'self');
    const isFree = it.type === 'free';
    main.innerHTML = `${head}<h1 class="item ${isFree ? 'q' : ''}">${esc(it.text)}</h1>
      ${it.type === 'word' && LEX[it.text] ? `<p class="ipa big">/${esc(LEX[it.text])}/</p>` : ''}
      ${it.type === 'pair' ? '<p class="muted">Say both words, with a short pause between them. Make the difference clear.</p>' : ''}
      ${isFree ? '<p class="muted">Answer in your own words for 30 to 60 seconds. Don’t read.</p>' : ''}
      <div id="mb"></div><div class="card"><div id="rec"></div><div id="res"></div></div>`;
    if (!isFree) $('#mb').appendChild(modelButtons(it.text.replace(' … ', ', ')));
    cleanup = (() => { const c = recorder($('#rec'), { reference: isFree ? '' : it.text.replace(' … ', ' '), kind: isFree ? 'free' : 'scripted', maxSec: isFree ? 75 : 15, prompt: tries ? 'Try again' : 'Tap and say it', onDone: att => result(att, it, self) }).cancel; return () => { c(); clearInterval(timerId); }; })();
  };
  const result = (att, it, self) => {
    atts.push(att); tries++;
    const sc = targetScore(att, it.skill);
    if (first == null) first = sc;
    const passed = sc >= 80 || (tries > 1 && sc >= 65 && sc - first >= 15);
    const res = $('#res');
    res.innerHTML = `${attemptHtml(att, { focus: it.skill })}
      ${self ? `<div class="selfr"><p>This skill isn’t measured. Compare your recording with the model at natural speed, then rate yourself honestly.</p>
        <button class="ghost" data-r="2">Matches the model</button><button class="ghost" data-r="1">Close</button><button class="ghost" data-r="0">Not yet</button></div>` : ''}
      <div class="row">${self ? '' : passed ? `<button class="btn" id="nx">Next</button>` : tries >= 4 ? `<button class="btn" id="nx">Move on, revisit later</button>` : `<button class="btn" id="again">Try again (${tries}/4)</button>`}
      ${!self && !passed && tries < 4 ? `<span class="muted">${tries === 1 ? 'Below 80. Listen to the slow model once, then repeat.' : sc > first ? `Up ${R(sc - first)} points from your first try.` : 'No progress yet. Exaggerate the mouth position.'}</span>` : ''}
      ${!self && passed && tries > 1 ? `<span class="muted">Measured progress: ${R(first)} → ${R(sc)}.</span>` : ''}</div>`;
    bindWords(res, att);
    const sk = it.skill;
    res.querySelectorAll('[data-r]').forEach(b => b.addEventListener('click', () => { (selfR[sk] = selfR[sk] || []).push(+b.dataset.r); next(); }));
    $('#nx') && $('#nx').addEventListener('click', () => next(passed && tries === 1 && it.type === 'word' && sc >= 90 ? sk : null));
    $('#again') && $('#again').addEventListener('click', () => { res.innerHTML = ''; show(); });
  };
  const finish = async () => {
    clearInterval(timerId);
    if (!atts.length) { location.hash = 'home'; return; }
    const rb = rubric(atts);
    const sum = summariseForStorage(atts);
    const sess = { id: uid(), t: Date.now(), kind: 'session', minutes, focus, rubric: { total: rb.total, criteria: rb.criteria.map(({ id, name, max, pts, basis }) => ({ id, name, max, pts, basis })) }, ...sum, self: selfR, transcripts: atts.filter(a => a.kind === 'free').map(a => a.text), engine: speech.engine() };
    await saveSession(sess);
    const prev = sessionStats(store.get().sessions.filter(s => s.id !== sess.id)).stats;
    main.innerHTML = `<p class="crumb">Session complete · ${minutes} min</p><h1>Session results</h1>
      <section class="grid2"><div class="card">${rubricHtml(rb)}</div>
      <div class="card"><h3>Focus sounds</h3>${focus.map(id => { const now = sum.skills[id]; const was = prev[id]; return `<p><b>${esc(SKILL[id].name)}</b><br>${now ? `This session ${now.mean} (${now.n} sounds)` : 'Not measured this session'}${was && now ? ` · before ${R(was.mean)} → <b class="${now.mean - was.mean >= 3 ? 'good' : now.mean - was.mean <= -3 ? 'low' : ''}">${now.mean - was.mean >= 3 ? 'measured improvement' : now.mean - was.mean <= -3 ? 'lower than before' : 'no clear change'}</b>` : ''}</p>`; }).join('')}
        ${Object.keys(selfR).length ? `<p class="muted">Self-ratings (your judgement, not measured): ${Object.entries(selfR).map(([k, v]) => esc(SKILL[k].short) + ' ' + v.filter(x => x === 2).length + '/' + v.length + ' matched').join('; ')}</p>` : ''}
      </div></section>
      <div class="row"><a class="btn" href="#home">Done</a><button class="ghost" id="cp">Copy report for Claude</button></div>`;
    $('#cp').addEventListener('click', e => copy(reportText(sess), e.target));
  };
  i = 0; show();
};

function measuredText(m) {
  return { sound: 'Measured: the engine scores this sound in each word.', partial: 'Partly measured: the engine scores the vowel; check the rest by listening.', estimate: 'Estimated from timing and pitch, not scored directly.', self: 'Not measured: compare your recording with the model.' }[m];
}

// ---- library ----
views.library = () => {
  main.innerHTML = `<h1>Sound library</h1><p class="lead">British target sounds and skills. Pick one to practise on its own.</p>
    <div class="grid3">${SKILLS.map(s => `<a class="card link" href="#skill-${s.id}"><h3>${esc(s.name)}</h3><p class="muted">${measuredText(s.measured)}</p></a>`).join('')}</div>`;
};
views.skill = (id) => {
  const s = SKILL[id]; if (!s) return views.library();
  main.innerHTML = `<p class="crumb"><a href="#library">Sound library</a></p><h1>${esc(s.name)}</h1>
    <div class="card learn"><h3>Mouth position</h3><p>${esc(s.how)}</p><h3>What to listen for</h3><p>${esc(s.watch)}</p><p class="measure ${s.measured}">${measuredText(s.measured)}</p></div>
    ${s.words.length ? `<h3>Words</h3><p class="tags">${s.words.map(w => `<button class="tag say" data-t="${esc(w)}">${esc(w)} <small class="ipa">/${esc(LEX[w] || '')}/</small></button>`).join('')}</p>` : ''}
    ${s.pairs.length ? `<h3>Minimal pairs</h3><p class="tags">${s.pairs.map(p => `<button class="tag say" data-t="${esc(p.join(', '))}">${esc(p.join(' / '))}</button>`).join('')}</p>` : ''}
    <h3>Phrases and sentences</h3><p class="tags">${s.phrases.concat(s.sentences).map(p => `<button class="tag say" data-t="${esc(p)}">${esc(p)}</button>`).join('')}</p>
    <p class="muted">Tap any item to hear it at natural speed.</p>
    <div class="row"><button class="btn" id="drill">Practise this now (${store.get().settings.minutes || 10} min)</button></div>`;
  main.addEventListener('click', e => { const b = e.target.closest('.say'); if (b) speech.say(b.dataset.t).catch(err => toast(err.message)); });
  $('#drill').addEventListener('click', () => views.session(id));
};

// ---- presentations & conversation ----
views.talk = () => {
  main.innerHTML = `<h1>Presentations and conversation</h1>
    <div class="tabs"><button class="tab on" data-t="p">Presentation rehearsal</button><button class="tab" data-t="c">Conversation</button></div><div id="tb"></div>`;
  const tabs = { p: presentation, c: conversation };
  main.querySelector('.tabs').addEventListener('click', e => { const b = e.target.closest('.tab'); if (!b) return; main.querySelectorAll('.tab').forEach(x => x.classList.toggle('on', x === b)); tabs[b.dataset.t]($('#tb')); });
  presentation($('#tb'));
};

function presentation(el) {
  el.innerHTML = `<div class="grid2"><div class="card"><h3>Use a generated topic</h3><select id="tp">${TOPICS.map((t, i) => `<option value="${i}">${esc(t.title)}</option>`).join('')}</select><button class="btn" id="usep">Use this topic</button></div>
    <div class="card"><h3>Or upload your own</h3><p class="muted">Slides (.pptx), a script (.pdf, .docx, .txt). Stays on your device.</p><input type="file" id="up" accept=".pptx,.pdf,.docx,.txt,.md"></div></div><div id="pres"></div>`;
  $('#usep').addEventListener('click', () => rehearse(TOPICS[+$('#tp').value], null));
  $('#up').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    $('#pres').innerHTML = '<p class="muted">Reading your file…</p>';
    try { const doc = await readDoc(f); rehearse(doc.topic, doc.script); } catch (err) { $('#pres').innerHTML = ''; toast('Could not read that file: ' + err.message); }
  });
  function rehearse(t, script) {
    const terms = t.terms.map(x => ({ x, ipa: x.split(' ').map(w => LEX[w.toLowerCase()]).filter(Boolean).join(' ') }));
    const mins = (t.kind.match(/(\d+) minute/) || [0, 3])[1];
    $('#pres').innerHTML = `<div class="card"><p class="muted">${esc(t.kind)}</p><h2>${esc(t.title)}</h2>
      <h3>Your outline</h3><ol>${t.points.map(p => `<li>${esc(p)}</li>`).join('')}</ol>
      <p class="muted">Speak from these points, not from a script. Pause briefly between ideas, stress the key word in each sentence, and look up as if at an audience.</p>
      <h3>Key terms</h3><p class="tags">${terms.map(k => `<button class="tag say" data-t="${esc(k.x)}">${esc(k.x)}${k.ipa ? ` <small class="ipa">/${esc(k.ipa)}/</small>` : ''}</button>`).join('')}</p>
      <div id="rec"></div><div id="res"></div></div>`;
    $('#pres').onclick = e => { const b = e.target.closest('.say'); if (b) speech.say(b.dataset.t).catch(err => toast(err.message)); };
    cleanup = recorder($('#rec'), { kind: 'free', maxSec: Math.max(60, mins * 60 + 30), prompt: 'Start presenting', onDone: att => presResult(att, t, script, mins) }).cancel;
  }
}

async function presResult(att, t, script, mins) {
  const rb = rubric([att]);
  const ov = scriptOverlap(att.text, script);
  const fill = Object.entries(att.fillers), hedge = Object.entries(att.hedges);
  const perMin = att.seconds ? (fill.reduce((s, [, n]) => s + n, 0) / (att.seconds / 60)) : 0;
  const ac = att.acoustic || {};
  const termsLow = att.words.filter(w => t.terms.some(x => x.toLowerCase().split(' ').includes(w.w)) && w.acc != null && w.acc < 75);
  const sum = summariseForStorage([att]);
  const sess = { id: uid(), t: Date.now(), kind: 'presentation', topic: t.title, rubric: { total: rb.total, criteria: rb.criteria.map(({ id, name, max, pts, basis }) => ({ id, name, max, pts, basis })) }, ...sum, transcripts: [att.text], engine: speech.engine() };
  await saveSession(sess);
  $('#res').innerHTML = `<h3>Delivery</h3><table class="rb"><tbody>
    <tr><th>Length</th><td class="num">${Math.floor(att.seconds / 60)}:${String(Math.round(att.seconds % 60)).padStart(2, '0')} of ${mins}:00</td></tr>
    <tr><th>Pace</th><td class="num">${att.wpm ?? '–'} wpm</td></tr><tr class="basis"><td colspan="2">${att.wpm ? att.wpm > 170 ? 'Fast for a presentation. Aim for 130 to 160 and pause after key points.' : att.wpm < 110 ? 'Slow. Some of this is hesitation; see pauses below.' : 'A comfortable presenting pace.' : ''}</td></tr>
    <tr><th>Strategic pauses</th><td class="num">${att.pauses.atPunct}</td></tr><tr class="basis"><td colspan="2">Pauses over 0.6 s at the end of a sentence or idea. These help listeners; aim for one after each main point.</td></tr>
    <tr><th>Hesitations</th><td class="num">${att.pauses.midPhrase}</td></tr><tr class="basis"><td colspan="2">${att.pauses.midPhrase ? 'Pauses in the middle of a phrase, after: ' + esc(att.pauses.list.slice(0, 5).map(p => '"' + p.after + '"').join(', ')) + '.' : 'None measured.'}</td></tr>
    <tr><th>Filler words</th><td class="num">${perMin.toFixed(1)}/min</td></tr><tr class="basis"><td colspan="2">${fill.length ? esc(fill.map(([f, n]) => `"${f}" ×${n}`).join(', ')) : 'None recognised.'} ${hedge.length ? 'Also check: ' + esc(hedge.map(([f, n]) => `"${f}" ×${n}`).join(', ')) + '.' : ''} The engine sometimes drops "um" and "uh", so the real count may be higher.</td></tr>
    ${ov != null ? `<tr><th>Reading the script</th><td class="num">${R(ov)}%</td></tr><tr class="basis"><td colspan="2">${ov > 50 ? 'Most of your phrases match the script word for word. You are reciting. Speak from the outline instead.' : 'You used your own words, which sounds conversational.'}</td></tr>` : ''}
    ${ac.pitchSd != null ? `<tr><th>Pitch movement</th><td class="num">${ac.pitchSd.toFixed(1)} st</td></tr><tr class="basis"><td colspan="2">Estimate. ${ac.pitchSd < 2 ? 'This sounds flat. Raise your pitch on the key word of each sentence.' : 'Your voice moves enough to sound engaged.'}</td></tr>` : ''}
    ${ac.loudnessDb != null ? `<tr><th>Projection</th><td class="num">${R(ac.loudnessDb)} dB</td></tr><tr class="basis"><td colspan="2">Relative to your microphone, so only compare it with your own earlier rehearsals on the same device.</td></tr>` : ''}
    </tbody></table>
    ${termsLow.length ? `<p><b>Key terms to fix:</b> ${termsLow.map(w => esc(w.raw) + ' ' + R(w.acc)).join(', ')}</p>` : ''}
    <h3>Pronunciation</h3>${attemptHtml(att)}
    <h3>Score</h3>${rubricHtml(rb)}
    <div class="row">${t.questions && t.questions.length ? '<button class="btn" id="qa">Answer an audience question</button>' : ''}<button class="ghost" id="cp">Copy report for Claude</button></div><div id="qbox"></div>`;
  bindWords($('#res'), att);
  $('#cp').addEventListener('click', e => copy(reportText(sess), e.target));
  $('#qa') && $('#qa').addEventListener('click', () => askOne($('#qbox'), t.questions[Math.floor(Math.random() * t.questions.length)]));
}

function conversation(el) {
  askOne(el, CONVERSATION[Math.floor(Math.random() * CONVERSATION.length)], true);
}
function askOne(el, q, more) {
  el.innerHTML = `<div class="card"><p class="muted">Question</p><h2 class="q">${esc(q)}</h2><div id="mbq"></div><p class="muted">Answer naturally for 30 to 90 seconds.</p><div id="recq"></div><div id="resq"></div></div>`;
  speech.say(q).catch(() => {});
  $('#mbq').appendChild(modelButtons(q));
  cleanup = recorder($('#recq'), { kind: 'free', maxSec: 100, prompt: 'Answer', onDone: async att => {
    const sum = summariseForStorage([att]); const rb = rubric([att]);
    await saveSession({ id: uid(), t: Date.now(), kind: 'conversation', topic: q, rubric: { total: rb.total, criteria: rb.criteria.map(({ id, name, max, pts, basis }) => ({ id, name, max, pts, basis })) }, ...sum, transcripts: [att.text], engine: speech.engine() });
    $('#resq').innerHTML = attemptHtml(att) + `<div class="row">${more ? '<button class="btn" id="nq">Next question</button>' : ''}</div>`;
    bindWords($('#resq'), att);
    $('#nq') && $('#nq').addEventListener('click', () => conversation(el));
  } }).cancel;
}

async function loadScript(src) {
  if (document.querySelector(`script[src="${src}"]`)) return;
  await new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('library failed to load')); document.head.appendChild(s); });
}
async function readDoc(f) {
  const name = f.name.replace(/\.[^.]+$/, '');
  let blocks = [];
  if (/\.(txt|md)$/i.test(f.name)) blocks = (await f.text()).split(/\n\s*\n/);
  else if (/\.pptx$/i.test(f.name) || /\.docx$/i.test(f.name)) {
    await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js');
    const zip = await window.JSZip.loadAsync(f);
    if (/\.pptx$/i.test(f.name)) {
      const slides = Object.keys(zip.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => +a.match(/\d+/)[0] - +b.match(/\d+/)[0]);
      for (const s of slides) { const x = await zip.file(s).async('string'); const paras = [...x.matchAll(/<a:p>([\s\S]*?)<\/a:p>/g)].map(m => [...m[1].matchAll(/<a:t>([^<]*)<\/a:t>/g)].map(t => t[1]).join('')).filter(Boolean); if (paras.length) blocks.push(paras.join('\n')); }
    } else {
      const x = await zip.file('word/document.xml').async('string');
      blocks = [...x.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)].map(m => [...m[0].matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map(t => t[1]).join('')).filter(Boolean);
    }
  } else if (/\.pdf$/i.test(f.name)) {
    const pdfjs = await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';
    const pdf = await pdfjs.getDocument({ data: await f.arrayBuffer() }).promise;
    for (let p = 1; p <= Math.min(pdf.numPages, 40); p++) { const c = await (await pdf.getPage(p)).getTextContent(); blocks.push(c.items.map(i => i.str).join(' ')); }
  } else throw new Error('unsupported file type');
  const dec = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
  blocks = blocks.map(b => dec(b).trim()).filter(b => b.length > 2);
  if (!blocks.length) throw new Error('no text found');
  const script = blocks.join('\n');
  const points = blocks.slice(0, 10).map(b => { const first = b.split('\n')[0]; return first.length > 90 ? first.split(/(?<=[.!?])\s/)[0].slice(0, 90) : first; });
  const words = [...new Set(script.toLowerCase().match(/[a-z]{6,}/g) || [])];
  const terms = words.filter(w => LEX[w] && phonemes(LEX[w]).length >= 6).slice(0, 8);
  const mins = Math.max(1, Math.min(20, Math.round(script.split(/\s+/).length / 140)));
  return { topic: { title: name, kind: `Your presentation, about ${mins} minute${mins > 1 ? 's' : ''}`, points, terms: terms.length ? terms : [], questions: ['What is the main point of your presentation, in one sentence?', 'What would you do differently if you did this work again?'] }, script };
}

// ---- progress ----
views.progress = () => {
  const d = store.get();
  const ss = [...d.sessions].reverse();
  const { stats, recurring } = sessionStats(d.sessions);
  const pts = d.sessions.filter(s => s.rubric && s.rubric.total != null).map(s => ({ t: s.t, v: s.rubric.total }));
  main.innerHTML = `<h1>Progress</h1>
    <div class="card"><h3>Indicative score over time</h3><div class="fig" id="fig"></div></div>
    <section class="grid2"><div class="card"><h3>Measured sounds</h3>${Object.keys(stats).length ? `<table class="rb"><thead><tr><th>Area</th><th class="num">Recent</th><th class="num">First</th></tr></thead><tbody>${Object.entries(stats).sort((a, b) => a[1].mean - b[1].mean).map(([id, s]) => `<tr><th><a href="#skill-${id}">${esc(SKILL[id] ? SKILL[id].short : id)}</a></th><td class="num ${tone(s.mean)}">${R(s.mean)}</td><td class="num muted">${R(s.hist[0].mean)}</td></tr>`).join('')}</tbody></table><p class="muted">Recent = average of your last three sessions with that sound.</p>` : '<p class="muted">No data yet.</p>'}</div>
    <div class="card"><h3>Recurring mistakes</h3>${recurring.length ? `<p class="tags">${recurring.map(r => `<span class="tag low">${esc(r.w)} <small>${r.low}/${r.tries} low · last ${r.last}</small></span>`).join('')}</p>` : '<p class="muted">None yet.</p>'}</div></section>
    <h3>Sessions</h3>${ss.length ? ss.map(s => `<details class="card"><summary><b>${esc({ assessment: 'Assessment', session: 'Training', presentation: 'Presentation', conversation: 'Conversation' }[s.kind] || s.kind)}</b> · ${new Date(s.t).toLocaleString()} ${s.rubric && s.rubric.total != null ? `· <b>${s.rubric.total}</b>/100` : ''}</summary>
      ${s.topic ? `<p class="muted">${esc(s.topic)}</p>` : ''}${s.rubric ? `<table class="rb"><tbody>${s.rubric.criteria.map(c => `<tr><th>${esc(c.name)}</th><td class="num">${c.pts ?? '–'}/${c.max}</td></tr><tr class="basis"><td colspan="2">${esc(c.basis)}</td></tr>`).join('')}</tbody></table>` : ''}
      <div class="row"><button class="ghost cp" data-id="${esc(s.id)}">Copy report for Claude</button><button class="ghost del" data-id="${esc(s.id)}">Delete</button></div></details>`).join('') : '<p class="muted">No sessions yet.</p>'}`;
  main.addEventListener('click', async e => {
    const c = e.target.closest('.cp'); if (c) copy(reportText(d.sessions.find(s => s.id === c.dataset.id)), c);
    const x = e.target.closest('.del');
    if (x) { if (x.dataset.sure) { await store.update(dd => { dd.sessions = dd.sessions.filter(s => s.id !== x.dataset.id); dd.deleted = [...(dd.deleted || []), x.dataset.id]; }); views.progress(); } else { x.dataset.sure = 1; x.textContent = 'Tap again to delete'; } }
  });
  const fig = $('#fig');
  const draw = () => {
    const W = fig.clientWidth, H = fig.clientHeight;
    if (pts.length < 2) { fig.innerHTML = `<p class="muted">${pts.length ? 'One score so far. The chart appears after your second session.' : 'No scores yet.'}</p>`; return; }
    const x = i => 36 + i * (W - 52) / (pts.length - 1), y = v => 12 + (100 - v) * (H - 36) / 100;
    fig.innerHTML = `<svg viewBox="0 0 ${W} ${H}">${[0, 50, 100].map(v => `<line x1="36" x2="${W - 16}" y1="${y(v)}" y2="${y(v)}" class="gl"/><text x="28" y="${y(v) + 4}" text-anchor="end" class="ax">${v}</text>`).join('')}
      <polyline points="${pts.map((p, i) => x(i) + ',' + y(p.v)).join(' ')}" class="ln"/>${pts.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.v)}" r="4" class="dt"><title>${new Date(p.t).toLocaleDateString()}: ${p.v}</title></circle>`).join('')}
      <text x="${x(pts.length - 1)}" y="${y(pts[pts.length - 1].v) - 10}" text-anchor="end" class="lab">${pts[pts.length - 1].v}</text></svg>`;
  };
  const ro = new ResizeObserver(draw); ro.observe(fig);
  cleanup = () => ro.disconnect();
};

// ---- settings ----
views.settings = () => {
  const d = store.get(); const l = store.local();
  const voices = [['en-GB-SoniaNeural', 'Sonia (female)'], ['en-GB-RyanNeural', 'Ryan (male)'], ['en-GB-LibbyNeural', 'Libby (female)'], ['en-GB-ThomasNeural', 'Thomas (male)'], ['en-GB-OliviaNeural', 'Olivia (female)'], ['en-GB-AlfieNeural', 'Alfie (male)']];
  const eng = d.settings.engine || 'auto', size = d.settings.size || 'accurate';
  main.innerHTML = `<h1>Settings</h1>
  <div class="card"><h3>1. Scoring engine</h3>
    <p class="muted">Now using: <b>${speech.engine() === 'local' ? 'on-device engine (free, no account)' : 'Azure'}</b></p>
    <label>Engine<select id="en">
      <option value="auto" ${eng === 'auto' ? 'selected' : ''}>Automatic: Azure if a key is saved, otherwise on-device</option>
      <option value="local" ${eng === 'local' ? 'selected' : ''}>On-device (free, no account)</option>
      <option value="azure" ${eng === 'azure' ? 'selected' : ''}>Azure (needs a key)</option></select></label>
    <label>On-device model<select id="sz">
      <option value="accurate" ${size === 'accurate' ? 'selected' : ''}>Accurate: about 320 MB + 80 MB for free speech, slower</option>
      <option value="lite" ${size === 'lite' ? 'selected' : ''}>Lite: about 80 MB + 80 MB, faster, less precise</option></select></label>
    <p class="muted">The on-device engine runs a phoneme recogniser in your browser. It hears which sound you actually made, so it can tell an English R from a tapped Arabic R or a French R, and TH from T or S. It was trained mostly on American-labelled English, so it accepts both British and American versions of some vowels (for example "lot" and "go") and is less strict there. Your recordings never leave the device. The models download once and then stay in the browser.</p>
    <div class="row"><button class="btn" id="dl">${store.local().modelsReady ? 'Models downloaded ✓ (check again)' : 'Download models now'}</button><span id="dlp" class="muted"></span></div>
    <p class="muted">Without Azure, the model voice is your device's British voice. On iPhone or iPad, add a better one in Settings › Accessibility › Spoken Content › Voices › English (UK).</p>
  </div>
  <div class="card"><h3>Azure Speech (optional)</h3>
    <p class="muted">If you get an Azure key later, it adds Microsoft's scoring and natural British neural voices. Create a <b>Speech service</b> with pricing tier <b>Free F0</b> in the <a href="https://portal.azure.com/#create/Microsoft.CognitiveServicesSpeechServices" target="_blank" rel="noopener">Azure portal</a>.</p>
    <label>Key<input id="ak" type="password" autocomplete="off" value="${esc(d.azure.key)}"></label>
    <label>Region<input id="ar" placeholder="westeurope" value="${esc(d.azure.region)}"></label>
    <label>Azure voice<select id="vv">${voices.map(([v, n]) => `<option value="${v}" ${d.settings.voice === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <div class="row"><button class="btn" id="sa">Save and test voice</button></div></div>
  <div class="card"><h3>2. Sync across devices (GitHub)</h3>
    <p class="muted">Your history is saved in <b>progress.json</b> in your private <b>accent-coach-data</b> repository. Create a <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">fine-grained token</a>: repository access “Only select repositories” → accent-coach-data; permissions → Contents: Read and write. Paste it on each device. If you add an Azure key, it is saved there too, so other devices only need this token.</p>
    <label>Token<input id="gt" type="password" autocomplete="off" value="${esc(l.token || '')}"></label>
    <label>Data repository<input id="gr" value="${esc(l.repo || 'accent-coach-data')}"></label>
    <div class="row"><button class="btn" id="gs">Connect and sync</button>${l.token ? '<button class="ghost" id="gx">Disconnect this device</button>' : ''}</div></div>
  <div class="card"><h3>3. Session length</h3><label>Default minutes (minimum 5)<input id="mn" type="number" min="5" max="60" step="5" value="${d.settings.minutes || 10}"></label><div class="row"><button class="ghost" id="ms">Save</button></div></div>
  <div class="card"><h3>Your data</h3><div class="row"><button class="ghost" id="ex">Copy all progress as JSON</button></div></div>`;
  const saveEngine = () => store.update(dd => { dd.settings.engine = $('#en').value; dd.settings.size = $('#sz').value; }).then(() => { applySettings(); });
  $('#en').addEventListener('change', () => saveEngine().then(() => views.settings()));
  $('#sz').addEventListener('change', () => { store.setLocal({ modelsReady: false }); saveEngine().then(() => views.settings()); });
  $('#dl').addEventListener('click', async e => {
    e.target.disabled = true; const pr = $('#dlp'); const files = {};
    try {
      await speech.preload(m => { if (m.type === 'progress') { files[m.file + m.what] = m; const l = Object.values(files).reduce((a, f) => a + f.loaded, 0), t = Object.values(files).reduce((a, f) => a + f.total, 0); pr.textContent = `${Math.round(l / 1048576)} of ${Math.round(t / 1048576)} MB`; } });
      store.setLocal({ modelsReady: true }); pr.textContent = 'Ready. You can now record.'; e.target.textContent = 'Models downloaded ✓';
    } catch (err) { pr.textContent = ''; toast('Download failed: ' + err.message); }
    e.target.disabled = false;
  });
  $('#sa').addEventListener('click', async () => {
    await store.update(dd => { dd.azure = { key: $('#ak').value.trim(), region: $('#ar').value.trim().toLowerCase().replace(/\s/g, '') }; dd.settings.voice = $('#vv').value; });
    applySettings();
    try { await speech.say('Good. This is the British model voice you will practise with.'); toast('Azure is working.'); } catch (e) { toast('Azure test failed: ' + (e.message || e) + '. Check the key and region.'); }
  });
  $('#gs').addEventListener('click', async e => {
    e.target.disabled = true;
    try { const who = await store.connect($('#gt').value.trim(), $('#gr').value.trim()); applySettings(); toast('Synced as ' + who + '.'); views.settings(); } catch (err) { toast(err.message); }
    e.target.disabled = false;
  });
  $('#gx') && $('#gx').addEventListener('click', () => { store.setLocal({ token: '', owner: '' }); views.settings(); });
  $('#ms').addEventListener('click', () => store.update(dd => { dd.settings.minutes = Math.max(5, Math.min(60, +$('#mn').value || 10)); }).then(() => toast('Saved.')));
  $('#ex').addEventListener('click', e => copy(store.exportJson(), e.target));
};

// ---------------- router ----------------
function route() {
  if (cleanup) { try { cleanup(); } catch {} cleanup = null; }
  speech.stopVoice();
  const h = location.hash.slice(1) || 'home';
  const fresh = main.cloneNode(false); main.replaceWith(fresh); main = fresh; // drop old listeners
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + h.split('-')[0]));
  const [v, arg] = h.startsWith('skill-') ? ['skill', h.slice(6)] : [h];
  (views[v] || views.home)(arg);
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', route);
applySettings();
route();
store.pull().then(() => { applySettings(); if ((location.hash || '#home') === '#home') route(); }).catch(e => { toast(e.message); });
