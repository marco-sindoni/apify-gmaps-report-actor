# Spike: OpenUI self-contained report

Throwaway prototype. Findings: `docs/spikes/001-openui.md`.

```bash
cd spike/openui
npx npm@11 install
node build.mjs          # → out/report.html (single self-contained file)
npx tsx src/validate.tsx # server-side parse/validation + prompt size
```
