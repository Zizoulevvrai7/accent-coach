// On-device speech engine (runs in a Web Worker, nothing leaves the device).
//  - a phoneme recogniser (wav2vec2 trained to output IPA phones) gives, every 20 ms,
//    the probability of each phone; the main thread aligns these with the expected British sounds
//  - Whisper turns free speech into words when there is no reference text
import { AutoModelForCTC, AutoFeatureExtractor, pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.web.min.js';

env.allowLocalModels = false;
env.useBrowserCache = true;

const MODELS = {
  accurate: { id: 'onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX', dtype: 'q8' },
  lite: { id: 'air-air/xlsr-53-espeak-student-ONNX', dtype: 'q4' }
};
const ASR = { id: 'Xenova/whisper-base.en', dtype: 'q8' };

let phon = null, phonKey = null, extractor = null, vocab = null, asr = null;

const progress = (what) => (d) => {
  if (d.status === 'progress' && d.total) self.postMessage({ type: 'progress', what, file: d.file, loaded: d.loaded, total: d.total });
};

async function loadPhon(size) {
  if (phon && phonKey === size) return;
  const m = MODELS[size] || MODELS.accurate;
  extractor = await AutoFeatureExtractor.from_pretrained(m.id);
  phon = await AutoModelForCTC.from_pretrained(m.id, { dtype: m.dtype, device: 'wasm', progress_callback: progress('phonemes') });
  const v = await (await fetch(`https://huggingface.co/${m.id}/resolve/main/vocab.json`)).json();
  vocab = []; for (const [k, i] of Object.entries(v)) vocab[i] = k;
  phonKey = size;
}
async function loadAsr() {
  if (asr) return;
  asr = await pipeline('automatic-speech-recognition', ASR.id, { dtype: ASR.dtype, device: 'wasm', progress_callback: progress('words') });
}

// Split long audio at quiet moments so memory stays small (attention grows with length squared).
function chunks(x, sr = 16000, max = 15) {
  const out = []; let start = 0; const win = Math.round(sr * 0.02);
  while (x.length - start > max * sr) {
    let best = start + max * sr, bestE = Infinity;
    for (let c = start + (max - 3) * sr; c < start + max * sr; c += win) {
      let e = 0; for (let j = 0; j < win; j++) e += x[c + j] * x[c + j];
      if (e < bestE) { bestE = e; best = c; }
    }
    out.push([start, best]); start = best;
  }
  out.push([start, x.length]);
  return out;
}

self.onmessage = async (ev) => {
  const { id, type } = ev.data;
  try {
    if (type === 'load') {
      await loadPhon(ev.data.size);
      if (ev.data.asr) await loadAsr();
      self.postMessage({ id, type: 'done' });
      return;
    }
    if (type === 'run') {
      const { audio, size, needText } = ev.data;
      await loadPhon(size);
      // phone probabilities, chunk by chunk, concatenated (320 samples = 20 ms per frame)
      const parts = []; let V = 0, T = 0;
      for (const [a, b] of chunks(audio)) {
        const seg = audio.subarray(a, b);
        if (seg.length < 1600) continue;
        const inputs = await extractor(seg);
        const { logits } = await phon(inputs);
        const [, t, v] = logits.dims; V = v;
        const frames = Math.round((b - a) / 320);
        parts.push({ data: logits.data, t: Math.min(t, frames), v, offset: Math.round(a / 320) });
      }
      T = parts.length ? parts[parts.length - 1].offset + parts[parts.length - 1].t : 0;
      const lp = new Float32Array(T * V).fill(-30);
      const blank = 0;
      for (let f = 0; f < T; f++) lp[f * V + blank] = 0; // gaps between chunks count as silence
      for (const p of parts) {
        for (let f = 0; f < p.t; f++) {
          // log-softmax per frame
          let mx = -Infinity; for (let k = 0; k < V; k++) mx = Math.max(mx, p.data[f * V + k]);
          let s = 0; for (let k = 0; k < V; k++) s += Math.exp(p.data[f * V + k] - mx);
          const lse = mx + Math.log(s);
          for (let k = 0; k < V; k++) lp[(p.offset + f) * V + k] = p.data[f * V + k] - lse;
        }
      }
      let text = null;
      if (needText) {
        await loadAsr();
        const r = await asr(audio, { chunk_length_s: 30, stride_length_s: 5 });
        text = (r.text || '').trim();
      }
      self.postMessage({ id, type: 'result', lp, T, V, vocab, text }, [lp.buffer]);
    }
  } catch (e) {
    self.postMessage({ id, type: 'error', message: e && e.message ? e.message : String(e) });
  }
};
