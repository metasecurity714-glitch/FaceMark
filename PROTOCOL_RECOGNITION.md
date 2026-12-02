# FaceMark recognition protocol / build notes

## Recognition flow
1. The app downloads the three face-api model families into `public/models` during GitHub Actions.
2. At enrollment, the app requests a JPEG from `GET http://192.168.4.1/capture`.
3. The phone runs Tiny Face Detector + 68-point landmarks + Face Recognition Net locally.
4. Exactly one face must be detected. Three to five 128-value descriptors are saved in IndexedDB on the phone.
5. During attendance, the app repeatedly captures frames, computes a descriptor, compares Euclidean distance against enrolled descriptors, and accepts only if the nearest distance is <= 0.48 and the next different student's result is at least 0.06 farther away.
6. Each student is marked once per session. The app sends `SUCCESS`, `NOT_REGISTERED`, or `ALREADY_PRESENT` to `POST /display`.

## Required ESP32-CAM endpoints
- `GET /status` JSON e.g. `{"camera":"ready","oled":"ready"}`
- `GET /capture` JPEG
- `GET http://192.168.4.1:81/stream` MJPEG preview
- `POST /display` JSON `{ "status":"SUCCESS|NOT_REGISTERED|ALREADY_PRESENT", "name":"...", "roll":"..." }`

Firmware must support CORS/OPTIONS for WebView and JSON POST. The OLED handler should truncate long names/roll values safely. Do not assume a browser stream alone is sufficient; recognition uses `/capture` still frames.

## Important
- This is a prototype, not a validated biometric attendance product. The threshold is an initial setting and must be calibrated using consented participants and varied lighting. False matches are possible; uncertain matches are rejected.
- Store descriptors locally. Do not commit student photos, descriptors, or attendance exports to GitHub.
- Use only with informed permission and follow your institution's rules. Provide a non-biometric attendance alternative.
- First build requires network access in GitHub Actions to fetch model weights. Runtime recognition itself is on-device.
- App needs network access to connect to the ESP32-CAM access point. If Android blocks HTTP cleartext traffic, enable it in the Capacitor Android app's network security config before release.
- Camera orientation remains unchanged as previously requested.
