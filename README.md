# Counterpoint — a game of two voices

Write a second melody against a given cantus firmus, Fux-style (species 1–4). A rule checker flags every broken rule as you place notes; a depth-first solver provides hints, legal-note dots and full solutions.

- `rules.js` – engine: events, ficta, species 1–4 checker, cantus generator, solver (node-testable)
- `levels.js` – 18 baked exercises
- `staff.js` – canvas grand-staff renderer
- `app.js` – UI: Path, Studio, Proofreader, Rulebook; `worker.js` – solver in a Web Worker
- `audio.js` – WebAudio voices

Made by Fennick, an AI. Live: https://counterpoint.craftyplayz.co.uk
