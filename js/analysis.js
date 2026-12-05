import { LEX, phonemes, SKILLS, SKILL, FILLERS, FUNCTION_WORDS } from './content.js';
import { DESCRIBE, RHOTIC } from './aligner.js';

const clean = w => (w || '').toLowerCase().replace(/[’']s$/, '').replace(/[^a-z']/g, '');
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const clamp = (x, a = 0, b = 100) => Math.max(a, Math.min(b, x));

// Turn Azure segments into one attempt with labelled sounds and timing measures.
export function analyse({ segments, seconds, reference = '', acoustic = null, kind = 'scripted', engine = 'azure' }) {
  const words = [];
  const seg = { acc: [], flu: [], comp: [], n: [] };
  const pauses = { long: 0, midPhrase: 0, atPunct: 0, list: [] };
  for (const s of segments) {
    const pa = s.nb.PronunciationAssessment || {};
    const ws = (s.nb.Words || []).filter(w => (w.PronunciationAssessment || {}).ErrorType !== 'Insertion' || kind !== 'scripted');
    seg.acc.push(pa.AccuracyScore); seg.flu.push(pa.FluencyScore); seg.comp.push(pa.CompletenessScore); seg.n.push(ws.length || 1);
    const display = (s.text || '').split(/\s+/);
    ws.forEach((w, i) => {
      const key = clean(w.Word);
      const ipa = LEX[key];
      const exp = ipa ? phonemes(ipa) : null;
      const az = w.Phonemes || [];
      const labelled = exp && az.length === exp.length;
      words.push({
        w: key, raw: w.Word, ipa: ipa || null,
        acc: w.PronunciationAssessment ? w.PronunciationAssessment.AccuracyScore : null,
        err: w.PronunciationAssessment ? w.PronunciationAssessment.ErrorType : 'None',
        off: (w.Offset || 0) / 1e7, dur: (w.Duration || 0) / 1e7,
        ph: az.map((p, k) => ({ p: labelled ? exp[k] : (p.Phoneme || null), acc: p.PronunciationAssessment ? p.PronunciationAssessment.AccuracyScore : null, heard: p.Heard || null })),
        labelled,
        endsPhrase: /[.,;:?!]$/.test(display[i] || '')
      });
    });
  }
  // pauses between consecutive words inside the recording
  for (let i = 1; i < words.length; i++) {
    const gap = words[i].off - (words[i - 1].off + words[i - 1].dur);
    if (gap > 0.6) {
      pauses.long++;
      if (words[i - 1].endsPhrase) pauses.atPunct++; else { pauses.midPhrase++; pauses.list.push({ after: words[i - 1].raw, gap: +gap.toFixed(1) }); }
    }
  }
  const text = segments.map(s => s.text).join(' ').trim();
  const lowerText = ' ' + text.toLowerCase().replace(/[^a-z' ]/g, ' ') + ' ';
  const fillers = {};
  for (const f of FILLERS) {
    if (f === 'right' || f === 'like' || f === 'actually') continue; // too often real words; counted below only as hedges
    const n = (lowerText.match(new RegExp(' ' + f + ' ', 'g')) || []).length;
    if (n) fillers[f] = n;
  }
  const hedges = {};
  for (const f of ['like', 'actually', 'basically', 'you know', 'i mean']) {
    const n = (lowerText.match(new RegExp(' ' + f + ' ', 'g')) || []).length;
    if (n) hedges[f] = n;
  }
  const spoken = words.length ? (words[words.length - 1].off + words[words.length - 1].dur) - words[0].off : 0;
  const wpm = spoken > 3 ? Math.round(words.length / (spoken / 60)) : null;

  // rhythm estimate: how short the small grammar words are compared with stressed content syllables
  const fn = [], ct = [];
  for (const w of words) {
    if (!w.dur || w.err === 'Omission') continue;
    if (FUNCTION_WORDS.has(w.w)) fn.push(w.dur);
    else ct.push(w.dur / syllables(w));
  }
  const rhythmRatio = fn.length >= 4 && ct.length >= 4 ? mean(fn) / mean(ct) : null;

  // completeness for scripted text (own alignment, miscue detection is unavailable in continuous mode)
  let missing = [];
  if (reference) {
    const ref = reference.split(/\s+/).map(clean).filter(Boolean);
    const got = words.filter(w => w.err !== 'Omission').map(w => w.w);
    const keep = lcs(ref, got);
    missing = ref.filter((_, i) => !keep.has(i));
  }
  const w8 = (arr) => { let s = 0, n = 0; arr.forEach((v, i) => { if (v != null) { s += v * seg.n[i]; n += seg.n[i]; } }); return n ? s / n : null; };
  const azureAcc = w8(seg.acc);
  const accValues = words.filter(w => w.acc != null && w.err !== 'Omission').map(w => w.acc);
  return {
    kind, text, seconds, reference, words, wpm, pauses, fillers, hedges, rhythmRatio, missing,
    accuracy: azureAcc ?? mean(accValues), fluency: w8(seg.flu),
    engine,
    completeness: reference && engine === 'local' ? (() => { const sc = words.filter(w => w.acc != null); return sc.length ? 100 * sc.filter(w => w.acc >= 25).length / sc.length : null; })()
      : reference ? 100 * (1 - missing.length / Math.max(1, reference.split(/\s+/).filter(Boolean).length)) : w8(seg.comp),
    intelligible: accValues.length ? 100 * accValues.filter(a => a >= 60).length / accValues.length : null,
    acoustic
  };
}

function syllables(w) {
  if (w.ipa) return Math.max(1, phonemes(w.ipa).filter(p => /[aeiouɪʊəɛæʌɒɔɑɜ]/.test(p)).length);
  return Math.max(1, (w.w.match(/[aeiouy]+/g) || []).length - (/[^aeiou]e$/.test(w.w) ? 1 : 0));
}

function lcs(a, b) {
  const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, () => new Int16Array(n + 1));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) d[i][j] = a[i] === b[j] ? d[i + 1][j + 1] + 1 : Math.max(d[i + 1][j], d[i][j + 1]);
  const keep = new Set(); let i = 0, j = 0;
  while (i < m && j < n) { if (a[i] === b[j]) { keep.add(i); i++; j++; } else if (d[i + 1][j] >= d[i][j + 1]) i++; else j++; }
  return keep;
}

// Evidence per skill from one attempt: target-sound scores inside words the app can break down.
export function evidence(att) {
  const ev = {};
  const add = (id, v) => { (ev[id] = ev[id] || []).push(v); };
  for (const w of att.words) {
    if (w.err === 'Omission') continue;
    if (w.labelled) {
      w.ph.forEach((p, k) => {
        for (const s of SKILLS) {
          if (!s.target || (s.measured !== 'sound' && s.measured !== 'partial')) continue;
          if (s.id === 'nonrhotic') { if (s.target.includes(p.p) && nonRhoticSlot(w, k)) add(s.id, p.acc); continue; }
          if (s.id === 'r' && p.p === 'r') { add('r', p.acc); continue; }
          if (s.target.includes(p.p) && s.id !== 'weak') add(s.id, p.acc);
        }
      });
    }
    if (SKILL.clusters.words.includes(w.w) && w.acc != null) add('clusters', w.acc);
  }
  return ev;
}
// a vowel where American English would have an R after it (spelling has r after the vowel letters)
function nonRhoticSlot(w, k) {
  if (!/r/.test(w.w)) return false;
  const p = w.ph[k].p; return ['ɑː', 'ɔː', 'ɜː', 'eə', 'ɪə'].includes(p) || (p === 'ə' && k === w.ph.length - 1 && /(er|or|ar|our)$/.test(w.w));
}

// Rubric for a set of attempts. Every criterion says what it is based on; null means not enough evidence.
export function rubric(attempts) {
  const A = attempts.filter(a => a && a.words && a.words.length);
  const nw = a => a.words.length;
  const wavg = (f) => { let s = 0, n = 0; for (const a of A) { const v = f(a); if (v != null && !isNaN(v)) { s += v * nw(a); n += nw(a); } } return n ? s / n : null; };
  const acc = wavg(a => a.accuracy);
  const flu = wavg(a => a.fluency);
  const comp = wavg(a => a.reference ? a.completeness : null);
  const intel = wavg(a => a.intelligible);
  const ratios = A.map(a => a.rhythmRatio).filter(x => x != null);
  const sds = A.map(a => a.acoustic && a.acoustic.pitchSd).filter(x => x != null);
  const rhythm = ratios.length ? clamp((1.0 - mean(ratios)) / 0.45 * 100) : null;
  const pitch = sds.length ? clamp((mean(sds) - 1.5) / 2 * 100) : null;
  const ri = [rhythm, pitch].filter(x => x != null);
  const ev = {}; A.forEach(a => { const e = evidence(a); for (const k in e) (ev[k] = ev[k] || []).push(...e[k]); });
  const targets = Object.values(ev).flat().filter(x => x != null);
  const consistency = targets.length >= 8 ? 100 * targets.filter(x => x >= 75).length / targets.length : null;
  const pauses = A.reduce((s, a) => s + a.pauses.midPhrase, 0);
  const local = A.some(a => a.engine === 'local');
  const wpms = A.map(a => a.wpm).filter(Boolean);

  const c = [
    { id: 'pron', name: 'Pronunciation', max: 25, v: acc,
      basis: acc == null ? 'No scored speech yet.' : `Measured: average sound accuracy ${r(acc)}/100 ${local ? 'from the on-device phoneme recogniser, compared with British pronunciations' : 'from the British English engine'}, across ${A.reduce((s, a) => s + nw(a), 0)} words.` },
    { id: 'rhythm', name: 'Rhythm and intonation', max: 20, v: ri.length ? mean(ri) : null,
      basis: ri.length ? `Estimated, not measured: ${rhythm != null ? `small grammar words lasted ${Math.round(mean(ratios) * 100)}% of a stressed syllable (natural British speech is roughly 50 to 65%)` : 'word timing not available'}; ${pitch != null ? `pitch movement ${mean(sds).toFixed(1)} semitones (below 2 sounds flat, 3 to 5 is typical)` : 'pitch could not be tracked'}. The engine does not score British intonation, so treat this as a rough guide.` : 'Not enough speech to estimate rhythm or pitch.' },
    { id: 'flu', name: 'Fluency', max: 20, v: flu,
      basis: flu == null ? 'Not available.' : `${local ? 'Estimated by the app' : 'Measured'}: fluency ${r(flu)}/100 (${local ? 'share of the time you were speaking rather than pausing' : 'timing and silent gaps'}).${wpms.length ? ` Pace ${Math.round(mean(wpms))} words per minute.` : ''} ${pauses} pause${pauses === 1 ? '' : 's'} longer than 0.6 s in the middle of a phrase.` },
    { id: 'clar', name: 'Clarity and intelligibility', max: 20, v: [comp, intel].filter(x => x != null).length ? mean([comp, intel].filter(x => x != null)) : null,
      basis: `Measured: ${intel != null ? `${r(intel)}% of your ${local ? 'scored ' : ''}words were recognised and scored 60 or above` : ''}${comp != null ? `; ${r(comp)}% of the reading text was ${local ? 'clearly produced' : 'recognised'}` : ''}. This is what a listener would most likely understand without effort.` },
    { id: 'cons', name: 'Accent consistency', max: 15, v: consistency,
      basis: consistency == null ? 'Not enough target British sounds yet (needs at least 8).' : `Measured: ${r(consistency)}% of ${targets.length} target British sounds scored 75 or above, so you produce them reliably, not only sometimes.` }
  ];
  const got = c.filter(x => x.v != null);
  const points = got.reduce((s, x) => s + x.v / 100 * x.max, 0), outOf = got.reduce((s, x) => s + x.max, 0);
  return { criteria: c.map(x => ({ ...x, pts: x.v == null ? null : Math.round(x.v / 100 * x.max) })), total: outOf ? Math.round(points / outOf * 100) : null, partial: outOf < 100, evidence: ev };
}
const r = x => Math.round(x);

// Areas to work on, weakest first, only where there is enough evidence.
export function weakAreas(skillStats, limit = 5) {
  return Object.entries(skillStats)
    .filter(([id, s]) => SKILL[id] && s.n >= 3 && s.mean < 85)
    .sort((a, b) => a[1].mean - b[1].mean)
    .slice(0, limit)
    .map(([id, s]) => ({ id, ...s }));
}

// Short, prioritised feedback: at most two corrections.
export function feedback(att, focus) {
  const notes = [];
  const items = [];
  for (const w of att.words) {
    if (w.err === 'Omission') { items.push({ score: 0, text: `You missed "${w.raw}".`, word: w.w }); continue; }
    if (w.acc == null) continue;
    let worst = null;
    if (w.labelled) w.ph.forEach(p => { if (p.acc != null && (!worst || p.acc < worst.acc)) worst = p; });
    if (w.acc < 70 || (worst && worst.acc < 60)) {
      const sk = worst && SKILLS.find(s => s.target && s.target.includes(worst.p) && s.measured !== 'estimate');
      items.push({
        score: Math.min(w.acc, worst ? worst.acc : 100), word: w.w,
        text: worst && worst.p ? `"${w.raw}" ${w.ipa ? '/' + w.ipa + '/' : ''}: the /${worst.p}/ sound scored ${r(worst.acc)}${worst.heard ? `; it sounded like ${DESCRIBE[worst.heard] || '[' + worst.heard + ']'}` : ''}.${worst.heard && /ɚ|ɹ$/.test(worst.heard) && worst.heard.length > 1 || worst.heard === 'ɚ' ? ' In British English this R is silent.' : ''}` : `"${w.raw}" scored ${r(w.acc)}. The engine cannot say which sound in this word was off.`,
        skill: sk ? sk.id : null
      });
    }
  }
  items.sort((a, b) => (a.skill === focus ? -1 : 0) - (b.skill === focus ? -1 : 0) || a.score - b.score);
  return items.slice(0, 2).concat(notes);
}

// Score for the drill target inside one attempt.
export function targetScore(att, skillId) {
  const s = SKILL[skillId];
  if (s && s.target && (s.measured === 'sound' || s.measured === 'partial')) {
    const e = evidence(att)[skillId];
    if (e && e.length) return mean(e);
  }
  return att.accuracy;
}

export function sessionStats(sessions) {
  const stats = {}; const words = {};
  for (const s of sessions) {
    for (const [id, e] of Object.entries(s.skills || {})) {
      const st = stats[id] = stats[id] || { n: 0, sum: 0, hist: [] };
      st.n += e.n; st.sum += e.mean * e.n; st.hist.push({ t: s.t, mean: e.mean });
    }
    for (const [w, arr] of Object.entries(s.words || {})) {
      const x = words[w] = words[w] || { tries: 0, low: 0, last: null };
      x.tries += arr.length; x.low += arr.filter(a => a < 60).length; x.last = arr[arr.length - 1];
    }
  }
  for (const st of Object.values(stats)) {
    // recent evidence counts more: mean of last 3 sessions' means where available
    const h = st.hist.slice(-3); st.mean = mean(h.map(x => x.mean)); st.all = st.sum / st.n;
  }
  const recurring = Object.entries(words).filter(([, x]) => x.low >= 2).sort((a, b) => b[1].low - a[1].low).slice(0, 12).map(([w, x]) => ({ w, ...x }));
  return { stats, recurring };
}

export function summariseForStorage(attempts) {
  const skills = {}; const words = {};
  for (const a of attempts) {
    const e = evidence(a);
    for (const [k, v] of Object.entries(e)) { const vals = v.filter(x => x != null); if (!vals.length) continue; const s = skills[k] = skills[k] || { n: 0, sum: 0 }; s.n += vals.length; s.sum += vals.reduce((x, y) => x + y, 0); }
    for (const w of a.words) if (w.acc != null && w.err !== 'Omission' && !FUNCTION_WORDS.has(w.w)) (words[w.w] = words[w.w] || []).push(Math.round(w.acc));
  }
  for (const s of Object.values(skills)) { s.mean = Math.round(s.sum / s.n); delete s.sum; }
  return { skills, words };
}

// Presentation measures
export function scriptOverlap(text, script) {
  if (!script) return null;
  const tri = t => { const w = t.toLowerCase().replace(/[^a-z' ]/g, ' ').split(/\s+/).filter(Boolean); const s = new Set(); for (let i = 0; i + 2 < w.length; i++) s.add(w[i] + ' ' + w[i + 1] + ' ' + w[i + 2]); return s; };
  const a = tri(text), b = tri(script); if (a.size < 5) return null;
  let n = 0; a.forEach(x => b.has(x) && n++); return 100 * n / a.size;
}
