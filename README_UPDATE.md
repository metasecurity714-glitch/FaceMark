# FaceMark Recognition Update

This update adds on-device face descriptor enrollment and live matching to the existing FaceMark Capacitor app.

## Replace these files in your repository
- `src/main.js`
- `src/style.css`
- `package.json`
- `.github/workflows/build-apk.yml`

Add:
- `scripts/download-models.mjs`
- `PROTOCOL_RECOGNITION.md`

Keep your existing `capacitor.config.json`, `index.html`, `scripts/patch-android.mjs`, and `firmware/FaceMark_CAM/FaceMark_CAM.ino`.

## Build
Commit the files to `main`, open Actions, run **Build FaceMark APK**, and download the `FaceMark-debug-apk` artifact when the run succeeds.

## What it does
- Captures 3–5 enrollment samples from the ESP32-CAM.
- Detects exactly one face and computes face descriptors locally on the phone.
- Stores descriptors locally in IndexedDB.
- Runs repeated live-frame matching during a named session.
- Sends match states to the OLED endpoint and records one attendance entry per student per session.
- Exports attendance CSV.

## Important limitation
This is a prototype using a configurable distance threshold, not a certified or validated identity system. Test carefully with informed, consenting participants. It may reject genuine matches and can make mistakes. Never use it as the sole basis for consequential decisions.
