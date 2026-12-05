// Azure Speech: British English pronunciation assessment + British neural voices.
// The key stays in this browser and in your private data repository; it is sent only to Azure.

import { align, wordsOf } from './aligner.js';

const SDK = () => window.SpeechSDK;
let cfg = { key: '', region: '', voice: 'en-GB-SoniaNeural', engine: 'auto', size: 'accurate' };
export function configure(c) { cfg = { ...cfg, ...c }; }
const azureOk = () => !!(cfg.key && cfg.region && SDK());
const localOk = () => !!(window.Worker && window.MediaRecorder && (window.OfflineAudioContext || window.webkitOfflineAudioContext) && navigator.mediaDevices);
export const engine = () => (cfg.engine === 'azure' || (cfg.engine === 'auto' && azureOk())) ? 'azure' : 'local';
export const ready = () => engine() === 'azure' ? azureOk() : localOk();
export const azureVoice = () => azureOk();

// ---------- on-device engine ----------
let worker = null, seq = 0; const pending = new Map(); let statusCb = null;
function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL('./local-worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = (e) => {
    const m = e.data;
    if (m.type === 'progress') { statusCb && statusCb(m); return; }
    const p = pending.get(m.id); if (!p) return; pending.delete(m.id);
    m.type === 'error' ? p.rej(new Error('On-device engine: ' + m.message)) : p.res(m);
  };
  worker.onerror = (e) => { for (const p of pending.values()) p.rej(new Error('On-device engine failed to start: ' + (e.message || 'unknown error'))); pending.clear(); worker = null; };
  return worker;
}
function call(msg, transfer = [], onStatus) {
  statusCb = onStatus || null;
  return new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); getWorker().postMessage({ ...msg, id }, transfer); });
}
export function preload(onStatus) { return call({ type: 'load', size: cfg.size, asr: true }, [], onStatus); }

async function to16k(blob) {
  const C = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const ac = new C(1, 16000, 16000);
  const buf = await ac.decodeAudioData(await blob.arrayBuffer());
  return new Float32Array(buf.getChannelData(0));
}

async function recordLocal({ reference = '', onLevel, onStatus }) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: true } });
  const rec = makeRecorder(stream);
  const meter = levelMeter(stream, onLevel);
  const started = performance.now();
  const end = async () => { meter.stop(); const blob = await rec.stop(); stream.getTracks().forEach(t => t.stop()); return blob; };
  return {
    started,
    async stop() {
      await new Promise(r => setTimeout(r, 300));
      const blob = await end();
      const seconds = (performance.now() - started) / 1000;
      if (!blob) throw new Error('Nothing was recorded. Check the microphone.');
      onStatus && onStatus({ type: 'analysing' });
      const audio = await to16k(blob);
      const r = await call({ type: 'run', audio, size: cfg.size, needText: !reference }, [audio.buffer], onStatus);
      const words = wordsOf(reference || r.text || '');
      if (!words.length) throw new Error('No speech was recognised. Speak a little louder and closer to the microphone.');
      const nb = align(r.lp, r.T, r.V, r.vocab, words);
      if (!nb) throw new Error('No speech was recognised.');
      return { segments: [{ text: nb.Display, nb, offset: 0 }], blob, seconds, engine: 'local' };
    },
    async cancel() { await end().catch(() => {}); }
  };
}

// ---------- recording ----------
// One microphone stream feeds both Azure and a local recorder (so you can play yourself back
// and the app can measure pitch and loudness on your device).
export async function record(opts = {}) {
  if (engine() === 'local') {
    if (!localOk()) throw new Error('This browser cannot run the on-device engine. Use Safari or Chrome, or add an Azure key in Settings.');
    return recordLocal(opts);
  }
  return recordAzure(opts);
}
async function recordAzure({ reference = '', onPartial, onLevel } = {}) {
  if (!azureOk()) throw new Error('Add your Azure key and region in Settings first.');
  const S = SDK();
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } });
  const rec = makeRecorder(stream);
  const meter = levelMeter(stream, onLevel);

  const sc = S.SpeechConfig.fromSubscription(cfg.key, cfg.region);
  sc.speechRecognitionLanguage = 'en-GB';
  sc.outputFormat = S.OutputFormat.Detailed;
  sc.setProperty(S.PropertyId.Speech_SegmentationSilenceTimeoutMs, '1200');
  const audio = S.AudioConfig.fromStreamInput(stream);
  const reco = new S.SpeechRecognizer(sc, audio);
  const pa = new S.PronunciationAssessmentConfig(reference || '', S.PronunciationAssessmentGradingSystem.HundredMark,
    S.PronunciationAssessmentGranularity.Phoneme, false);
  pa.applyTo(reco);

  const segments = [];
  let error = null;
  reco.recognizing = (_, e) => onPartial && onPartial(segments.map(x => x.text).concat(e.result.text).join(' '));
  reco.recognized = (_, e) => {
    if (e.result.reason !== S.ResultReason.RecognizedSpeech) return;
    try {
      const j = JSON.parse(e.result.properties.getProperty(S.PropertyId.SpeechServiceResponse_JsonResult));
      const nb = j.NBest && j.NBest[0];
      if (nb) segments.push({ text: nb.Display || j.DisplayText || '', nb, offset: j.Offset || 0 });
      onPartial && onPartial(segments.map(x => x.text).join(' '));
    } catch (err) { console.warn(err); }
  };
  reco.canceled = (_, e) => {
    if (e.reason === S.CancellationReason.Error) error = friendlyError(e.errorDetails || '');
  };
  await new Promise((res, rej) => reco.startContinuousRecognitionAsync(res, rej));
  const started = performance.now();

  return {
    started,
    async stop() {
      await new Promise(r => setTimeout(r, 400)); // catch the last syllable
      await Promise.race([new Promise((res) => reco.stopContinuousRecognitionAsync(res, res)), new Promise(r => setTimeout(r, 15000))]);
      try { reco.close(); } catch {}
      meter.stop();
      const blob = await rec.stop();
      stream.getTracks().forEach(t => t.stop());
      if (error) throw new Error(error);
      return { segments, blob, seconds: (performance.now() - started) / 1000, engine: 'azure' };
    },
    async cancel() {
      try { await new Promise((res) => reco.stopContinuousRecognitionAsync(res, res)); reco.close(); } catch {}
      meter.stop(); await rec.stop().catch(() => {}); stream.getTracks().forEach(t => t.stop());
    }
  };
}

function friendlyError(d) {
  if (/401|1006|Unauthorized|authentication/i.test(d)) return 'Azure refused the key. Check the key and the region in Settings.';
  if (/429|quota|throttl/i.test(d)) return 'You have reached the free monthly Azure limit or too many requests at once. Try again later.';
  if (/network|websocket|1006/i.test(d)) return 'Could not reach Azure. Check your internet connection.';
  return 'Azure error: ' + d;
}

function makeRecorder(stream) {
  let rec = null; const chunks = [];
  try {
    const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t));
    rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    rec.start(250);
  } catch { rec = null; }
  return {
    stop: () => new Promise(res => {
      if (!rec || rec.state === 'inactive') return res(chunks.length ? new Blob(chunks, { type: chunks[0].type }) : null);
      rec.onstop = () => res(new Blob(chunks, { type: rec.mimeType || 'audio/webm' }));
      rec.stop();
    })
  };
}

function levelMeter(stream, cb) {
  if (!cb) return { stop() {} };
  const ac = new (window.AudioContext || window.webkitAudioContext)();
  const src = ac.createMediaStreamSource(stream); const an = ac.createAnalyser(); an.fftSize = 1024;
  src.connect(an); const buf = new Float32Array(an.fftSize); let on = true;
  const tick = () => { if (!on) return; an.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v; cb(Math.sqrt(s / buf.length)); requestAnimationFrame(tick); };
  tick();
  return { stop() { on = false; ac.close(); } };
}

// ---------- model voice ----------
const cache = new Map();
let player = null;
export async function say(text, { slow = false, voice } = {}) {
  const v = voice || cfg.voice;
  const k = v + (slow ? '|s|' : '|n|') + text;
  stopVoice();
  if (!azureOk()) return browserVoice(text, slow);
  let url = cache.get(k);
  if (!url) {
    const S = SDK();
    const sc = S.SpeechConfig.fromSubscription(cfg.key, cfg.region);
    sc.speechSynthesisOutputFormat = S.SpeechSynthesisOutputFormat.Audio24Khz48KBitRateMonoMp3;
    const synth = new S.SpeechSynthesizer(sc, null);
    const esc = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-GB"><voice name="${v}"><prosody rate="${slow ? '-45%' : '0%'}">${esc}</prosody></voice></speak>`;
    const data = await new Promise((res, rej) => synth.speakSsmlAsync(ssml, r => { synth.close(); r.audioData && r.audioData.byteLength ? res(r.audioData) : rej(new Error(r.errorDetails || 'Voice failed')); }, e => { synth.close(); rej(e); }));
    url = URL.createObjectURL(new Blob([data], { type: 'audio/mpeg' }));
    cache.set(k, url);
  }
  player = new Audio(url);
  await player.play();
  await new Promise(r => { player.onended = r; player.onpause = r; });
}
export function stopVoice() { if (player) { player.pause(); player = null; } if (window.speechSynthesis) speechSynthesis.cancel(); }

function browserVoice(text, slow) {
  return new Promise(res => {
    if (!window.speechSynthesis) return res();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-GB'; u.rate = slow ? 0.6 : 1;
    const vs = speechSynthesis.getVoices().filter(v => /en[-_]GB/i.test(v.lang));
    const gb = vs.find(v => /enhanced|premium|natural/i.test(v.name)) || vs.find(v => /Daniel|Serena|Kate|Arthur|Sonia|Ryan|Libby/i.test(v.name)) || vs[0];
    if (gb) u.voice = gb;
    u.onend = res; u.onerror = res; speechSynthesis.speak(u);
    setTimeout(res, 2000 + text.length * 150);
  });
}

// ---------- local acoustic measures (pitch movement, loudness) ----------
export async function acoustics(blob) {
  if (!blob) return null;
  try {
    const ac = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 16000, 16000);
    const buf = await ac.decodeAudioData(await blob.arrayBuffer());
    const x = buf.getChannelData(0), sr = buf.sampleRate;
    const frame = Math.round(sr * 0.04), hop = Math.round(sr * 0.02);
    const minLag = Math.floor(sr / 400), maxLag = Math.floor(sr / 70);
    const f0 = [], rms = [];
    for (let i = 0; i + frame + maxLag < x.length; i += hop) {
      let e = 0; for (let j = 0; j < frame; j++) e += x[i + j] * x[i + j];
      const r = Math.sqrt(e / frame); rms.push(r);
      if (r < 0.01) continue;
      let best = 0, lag = 0;
      for (let L = minLag; L <= maxLag; L++) {
        let c = 0, n1 = 0, n2 = 0;
        for (let j = 0; j < frame; j += 2) { const a = x[i + j], b = x[i + j + L]; c += a * b; n1 += a * a; n2 += b * b; }
        const v = c / Math.sqrt(n1 * n2 + 1e-9);
        if (v > best) { best = v; lag = L; }
      }
      if (best > 0.75) f0.push(sr / lag);
    }
    const loud = rms.filter(r => r >= 0.01);
    if (f0.length < 20) return { voicedFrames: f0.length };
    const st = f0.map(f => 12 * Math.log2(f));
    const med = [...st].sort((a, b) => a - b)[Math.floor(st.length / 2)];
    const dev = st.map(s => s - med).filter(d => Math.abs(d) < 12); // drop octave errors
    const sd = Math.sqrt(dev.reduce((a, d) => a + d * d, 0) / dev.length);
    const db = loud.length ? 20 * Math.log10(loud.reduce((a, b) => a + b, 0) / loud.length) : null;
    return { voicedFrames: f0.length, pitchSd: sd, medianHz: 2 ** (med / 12), loudnessDb: db };
  } catch (e) { console.warn('acoustics', e); return null; }
}
