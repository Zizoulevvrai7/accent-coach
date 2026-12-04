# Accent Coach: British English

A personal accent and pronunciation coach for a modern Standard British accent, built for a native Egyptian Arabic speaker working in geomatics. It runs in the browser on phone and laptop.

## What measures what

| Feature | How it is judged |
|---|---|
| Individual sounds (R, TH, vowels, P, V…) | **Measured** by Azure Speech pronunciation assessment, British English (en-GB), per sound inside known words |
| Fluency, completeness, pace, hesitations | **Measured** from Azure scores and word timings |
| Rhythm (weak forms) and pitch movement | **Estimated** on your device from word durations and the recording's pitch |
| Word stress, linking, intonation direction | **Not measured**: compare your recording with the British model voice |

Azure names the sounds only for US English, so for British English the app labels each sound itself using its own British dictionary (`js/content.js`). Words that are not in the dictionary get a word score only. The app never invents a sound-level diagnosis it cannot measure.

## Setup

1. **Azure Speech key (free F0 tier):** Azure portal → Create → Speech service → pricing tier *Free F0*. Copy Key 1 and the region into Settings.
2. **Sync across devices (optional):** create a fine-grained GitHub token limited to the private `accent-coach-data` repository with *Contents: Read and write*, and paste it into Settings on each device. Progress is stored in `progress.json` there.

## Files

- `js/content.js`: British sounds, mouth-position explanations, drills, the assessment passage, presentation topics
- `js/speech.js`: Azure recognition, pronunciation scoring, British model voice, local pitch and loudness
- `js/analysis.js`: scoring rubric, weak areas, feedback
- `js/store.js`: local storage and GitHub sync
- `js/app.js`: screens
