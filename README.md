# Accent Coach: British English

A personal accent and pronunciation coach for a modern Standard British accent, built for a native Egyptian Arabic speaker working in geomatics. It runs in the browser on phone and laptop.

## Scoring engines

- **On-device (default, free, no account):** a wav2vec2 phoneme recogniser ([onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX](https://huggingface.co/onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX), or the lighter [air-air/xlsr-53-espeak-student-ONNX](https://huggingface.co/air-air/xlsr-53-espeak-student-ONNX)) runs in the browser with transformers.js. The app aligns its output with the expected British sounds (`js/aligner.js`) and reports what it heard instead (for example a tapped R [ɾ] or [t] for TH). Free speech is transcribed by Whisper base.en, also on the device. Models download once (about 400 MB, or 160 MB for Lite).
- **Azure (optional):** Microsoft pronunciation assessment for en-GB plus British neural voices, if you have a key.

## What measures what

| Feature | How it is judged |
|---|---|
| Individual sounds (R, TH, vowels, P, V…) | **Measured** per sound inside known words, by the on-device recogniser or Azure (en-GB) |
| Fluency, completeness, pace, hesitations | **Measured** from Azure scores and word timings |
| Rhythm (weak forms) and pitch movement | **Estimated** on your device from word durations and the recording's pitch |
| Word stress, linking, intonation direction | **Not measured**: compare your recording with the British model voice |

Azure names the sounds only for US English, so for British English the app labels each sound itself using its own British dictionary (`js/content.js`). Words that are not in the dictionary get a word score only. The app never invents a sound-level diagnosis it cannot measure.

## Setup

1. Nothing is required: open the app and record. Optionally download the models in Settings first, on Wi-Fi.
   Optional Azure key: Azure portal → Create → Speech service → pricing tier *Free F0*.
2. **Sync across devices (optional):** create a fine-grained GitHub token limited to the private `accent-coach-data` repository with *Contents: Read and write*, and paste it into Settings on each device. Progress is stored in `progress.json` there.

## Files

- `js/content.js`: British sounds, mouth-position explanations, drills, the assessment passage, presentation topics
- `js/speech.js`: Azure recognition, pronunciation scoring, British model voice, local pitch and loudness
- `js/analysis.js`: scoring rubric, weak areas, feedback
- `js/store.js`: local storage and GitHub sync
- `js/app.js`: screens
