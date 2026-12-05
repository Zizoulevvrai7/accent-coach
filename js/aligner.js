// Matches what the phoneme recogniser heard against the expected British sounds.
// The recogniser was trained on IPA from many languages, so it can tell an English R [ɹ]
// from a tapped R [ɾ], a trilled R [r] or a French R [ʁ], and TH [θ] from [t] or [s].
import { LEX, phonemes } from './content.js';

// British phone -> recogniser symbols that count as correct.
// Vowel pairs the recogniser's mostly-American training data does not separate reliably are accepted together.
export const ACCEPT = {
  'r': ['ɹ'], 'θ': ['θ'], 'ð': ['ð'], 'p': ['p', 'pʰ'], 'b': ['b'], 't': ['t', 'tʰ', 't̪'], 'd': ['d', 'd̪'], 'k': ['k', 'kʰ'], 'ɡ': ['ɡ'],
  'f': ['f'], 'v': ['v'], 's': ['s'], 'z': ['z'], 'ʃ': ['ʃ'], 'ʒ': ['ʒ'], 'h': ['h'], 'm': ['m'], 'n': ['n', 'n̩'], 'ŋ': ['ŋ'],
  'l': ['l', 'ɫ', 'əl', 'l̩'], 'w': ['w'], 'j': ['j'], 'tʃ': ['tʃ'], 'dʒ': ['dʒ'],
  'iː': ['iː', 'i'], 'ɪ': ['ɪ', 'ᵻ'], 'e': ['ɛ', 'e'], 'æ': ['æ', 'a'], 'ʌ': ['ʌ', 'ɐ'], 'ɑː': ['ɑː', 'ɑ', 'aː'], 'ɒ': ['ɒ', 'ɑ', 'ɔ'],
  'ɔː': ['ɔː', 'ɔ', 'oː'], 'ʊ': ['ʊ'], 'uː': ['uː', 'u'], 'ɜː': ['ɜː', 'ɜ'], 'ə': ['ə', 'ɐ', 'ᵻ', 'ɪ'],
  'eɪ': ['eɪ', 'e'], 'aɪ': ['aɪ'], 'ɔɪ': ['ɔɪ'], 'əʊ': ['əʊ', 'oʊ', 'o'], 'aʊ': ['aʊ'], 'ɪə': ['iə', 'ɪə'], 'eə': ['eə', 'ɛː'], 'ʊə': ['ʊə']
};
// symbols that mean an R was pronounced (useful for non-rhotic British words)
export const RHOTIC = new Set(['ɚ', 'ɑːɹ', 'ɔːɹ', 'oːɹ', 'ɛɹ', 'ɪɹ', 'ʊɹ', 'aɪɚ', 'ɹ', 'r', 'ɾ', 'ʁ', 'ɻ']);
export const DESCRIBE = {
  'ɾ': 'a tapped R (tongue flicks the ridge, as in Arabic)', 'r': 'a trilled R', 'ʁ': 'a French-style R from the throat', 'ɹ': 'an English R',
  'ɚ': 'an American R-coloured vowel', 'ɑːɹ': 'an American "ar" with R', 'ɔːɹ': 'an American "or" with R', 'ɛɹ': 'an "air" with R', 'ɪɹ': 'an "ear" with R',
  't': '/t/', 'd': '/d/', 's': '/s/', 'z': '/z/', 'f': '/f/', 'b': '/b/', 'w': '/w/', 'v': '/v/'
};

const FRAME = 0.02; // seconds per recogniser frame

export function wordsOf(text) {
  return text.split(/\s+/).map(raw => ({ raw, key: raw.toLowerCase().replace(/[’']s$/, '').replace(/[^a-z']/g, '') })).filter(w => w.key);
}

// lp: log-probabilities [T x V]; words: [{raw,key}]; returns one Azure-shaped segment.
export function align(lp, T, V, vocab, words) {
  const idOf = new Map(vocab.map((t, i) => [t, i]));
  const blank = 0;
  const special = vocab.map((t, i) => (!t || /^</.test(t) || /\d/.test(t) || /\?/.test(t)) ? i : -1).filter(i => i >= 0);
  // build the item sequence
  const items = []; // {w: wordIndex, ph: british phone | null (garbage), ids}
  words.forEach((w, wi) => {
    const ipa = LEX[w.key];
    if (ipa) for (const p of phonemes(ipa)) items.push({ w: wi, ph: p, ids: (ACCEPT[p] || [p]).map(s => idOf.get(s)).filter(x => x != null) });
    else items.push({ w: wi, ph: null, ids: [] });
  });
  const N = items.length;
  if (!N || !T) return null;
  const G = Math.log(0.5); // garbage penalty per frame
  const lmax = new Float32Array(T), lmaxNB = new Float32Array(T);
  for (let t = 0; t < T; t++) { let m = -Infinity, mn = -Infinity; for (let k = 0; k < V; k++) { const v = lp[t * V + k]; if (v > m) m = v; if (k !== blank && v > mn) mn = v; } lmax[t] = m; lmaxNB[t] = mn; }
  const em = (i, t) => {
    const it = items[i];
    if (!it.ph) return lmaxNB[t] + G;
    if (!it.ids.length) return -20;
    let s = 0; for (const k of it.ids) s += Math.exp(lp[t * V + k]); return Math.log(s + 1e-12);
  };
  // states: 2*N+1 (even = blank/silence, odd = item). Viterbi with CTC transitions.
  const S = 2 * N + 1;
  const NEG = -1e30;
  let prev = new Float64Array(S).fill(NEG), cur = new Float64Array(S);
  const bp = new Int32Array(T * S);
  prev[0] = lp[blank]; prev[1] = em(0, 0);
  for (let t = 1; t < T; t++) {
    for (let s = 0; s < S; s++) {
      let best = prev[s], arg = s;
      if (s >= 1 && prev[s - 1] > best) { best = prev[s - 1]; arg = s - 1; }
      if (s >= 2 && (s % 2 === 1) && prev[s - 2] > best) { best = prev[s - 2]; arg = s - 2; }
      const e = s % 2 === 0 ? lp[t * V + blank] : em((s - 1) / 2, t);
      cur[s] = best + e; bp[t * S + s] = arg;
    }
    [prev, cur] = [cur, prev];
  }
  let s = prev[S - 1] >= prev[S - 2] ? S - 1 : S - 2;
  const path = new Int32Array(T);
  for (let t = T - 1; t >= 0; t--) { path[t] = s; if (t) s = bp[t * S + s]; }
  // frames per item
  const span = items.map(() => ({ a: -1, b: -1 }));
  for (let t = 0; t < T; t++) if (path[t] % 2 === 1) { const i = (path[t] - 1) / 2; if (span[i].a < 0) span[i].a = t; span[i].b = t; }

  // score each expected phone at its most confident frame
  const scored = items.map((it, i) => {
    if (!it.ph) return null;
    const { a, b } = span[i];
    if (a < 0) return { p: it.ph, acc: 0, heard: null };
    // ignore the neighbouring expected sounds when looking for a competitor
    const nb = j => (items[j] && items[j].w === it.w ? items[j].ids : []);
    const skip = new Set([blank, ...special, ...it.ids, ...nb(i - 1), ...nb(i + 1)]);
    let bestT = a, bestOk = 0, comp = 0, compId = -1, bestMass = -1;
    for (let t = a; t <= b; t++) {
      let ok = 0; for (const k of it.ids) ok += Math.exp(lp[t * V + k]);
      let c = 0, cid = -1;
      for (let k = 0; k < V; k++) { if (skip.has(k)) continue; const v = Math.exp(lp[t * V + k]); if (v > c) { c = v; cid = k; } }
      if (ok + c > bestMass) { bestMass = ok + c; bestT = t; bestOk = ok; comp = c; compId = cid; }
    }
    const share = bestOk / (bestOk + comp + 1e-9);
    const evidence = Math.min(1, (bestOk + comp) / 0.5);
    const acc = Math.round(100 * share * evidence);
    return { p: it.ph, acc, heard: comp > bestOk ? vocab[compId] : null, conf: +(bestOk + comp).toFixed(2) };
  });

  // assemble words
  const out = [];
  words.forEach((w, wi) => {
    const idx = items.map((it, i) => it.w === wi ? i : -1).filter(i => i >= 0);
    const a = Math.min(...idx.map(i => span[i].a).filter(x => x >= 0));
    const b = Math.max(...idx.map(i => span[i].b));
    const ph = idx.map(i => scored[i]).filter(Boolean);
    const acc = ph.length ? ph.reduce((x, y) => x + y.acc, 0) / ph.length : null;
    out.push({
      Word: w.key, Offset: isFinite(a) ? Math.round(a * FRAME * 1e7) : 0, Duration: isFinite(a) && b >= a ? Math.round((b - a + 1) * FRAME * 1e7) : 0,
      PronunciationAssessment: { AccuracyScore: acc, ErrorType: acc != null && acc < 15 ? 'Mispronunciation' : 'None' },
      Phonemes: ph.map(x => ({ Phoneme: x.p, Heard: x.heard, PronunciationAssessment: { AccuracyScore: x.acc } }))
    });
  });
  // timing-based fluency: share of the time between first and last word spent speaking
  const first = out.find(w => w.Duration), last = [...out].reverse().find(w => w.Duration);
  let fluency = null;
  if (first && last) {
    const total = (last.Offset + last.Duration - first.Offset) / 1e7;
    let silent = 0;
    for (let i = 1; i < out.length; i++) { const g = (out[i].Offset - (out[i - 1].Offset + out[i - 1].Duration)) / 1e7; if (g > 0.3) silent += g; }
    const ratio = total > 0 ? 1 - silent / total : 1;
    fluency = Math.max(0, Math.min(100, (ratio - 0.4) / 0.45 * 100));
  }
  const scoredW = out.filter(w => w.PronunciationAssessment.AccuracyScore != null);
  const accuracy = scoredW.length ? scoredW.reduce((x, w) => x + w.PronunciationAssessment.AccuracyScore, 0) / scoredW.length : null;
  return { Display: words.map(w => w.raw).join(' '), PronunciationAssessment: { AccuracyScore: accuracy, FluencyScore: fluency, CompletenessScore: null }, Words: out };
}

// greedy reading of what the recogniser heard, for display
export function heardString(lp, T, V, vocab) {
  let last = -1; const out = [];
  for (let t = 0; t < T; t++) { let m = -Infinity, k = 0; for (let j = 0; j < V; j++) if (lp[t * V + j] > m) { m = lp[t * V + j]; k = j; } if (k !== last && k !== 0) out.push(vocab[k]); last = k; }
  return out.join(' ');
}
