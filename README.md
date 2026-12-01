# FaceMark — Android + ESP32-CAM starter

This ZIP contains the first integrated foundation for the FaceMark Android app and matching AI Thinker ESP32-CAM firmware.

## What is included

- Capacitor Android project source (APK is built by GitHub Actions)
- Dashboard and camera status check
- ESP32-CAM live MJPEG preview
- Student details stored locally in IndexedDB
- Student list and CSV export
- Matching ESP32-CAM HTTP API and OLED status messages
- GitHub Actions workflow that builds a debug APK

## Important current scope

This is the **communication and app foundation**, not the completed face-recognition attendance system. Face matching, biometric enrollment, verified attendance records, and attendance exports are not implemented in this first package. The app deliberately does not mark attendance from a raw camera frame.

Test with consenting participants only. Keep biometric samples private and local; do not publish them in the GitHub repository.

## 1. Upload this project to your FaceMark repository

1. Extract this ZIP.
2. Open `https://github.com/metasecurity714-glitch/FaceMark`.
3. Upload the contents of the extracted `FaceMark_Android_Starter` folder to the repository root (not the outer folder itself).
4. Commit the files to the `main` branch.

## 2. Build the APK

1. Open the repository's **Actions** tab.
2. Select **Build FaceMark APK**.
3. Select **Run workflow** if it has not started automatically.
4. Wait for the workflow to finish successfully.
5. Open the completed workflow run and download the `FaceMark-debug-apk` artifact.
6. Extract the artifact ZIP to get `app-debug.apk`.

The APK is not included in this source ZIP; GitHub Actions builds it.

## 3. Upload firmware to AI Thinker ESP32-CAM

Before replacing your currently working camera sketch, keep a backup copy of it.

Arduino IDE library dependencies:
- Adafruit GFX Library
- Adafruit SSD1306
- ArduinoJson (version 7)

The ESP32 Arduino core supplies the camera and HTTP server libraries. Select **AI Thinker ESP32-CAM** as the board.

OLED wiring used by this firmware:
- OLED GND → ESP32-CAM GND
- OLED VCC → ESP32-CAM 3V3
- OLED SDA → GPIO13
- OLED SCL → GPIO14

The microSD slot is not used. Keep GPIO13 and GPIO14 available for the OLED.

For flashing, use the same safe ESP32-CAM flashing procedure you already used. GPIO0 is grounded only for flashing; remove that connection before normal boot. Use a stable 5V supply capable of the camera's current demand. Disconnect power if the module becomes unusually hot.

## 4. Connect the phone

1. Power the ESP32-CAM.
2. On the phone, join Wi-Fi `FaceMark-CAM`.
3. Password: `facemark123` (change it in the sketch before using beyond a controlled test).
4. If Android says the network has no internet, choose to stay connected.
5. Open FaceMark and check the camera status.

Endpoints:
- `GET http://192.168.4.1/status`
- `GET http://192.168.4.1/capture`
- `POST http://192.168.4.1/display`
- `GET http://192.168.4.1:81/stream`

Example OLED request body:
`{"status":"NOT_REGISTERED","name":"","roll":""}`

Supported display statuses:
- `READY`
- `SUCCESS` (only send after the app's future recognition layer has verified a match)
- `NOT_REGISTERED`
- `ALREADY_PRESENT`

## 5. Local development (optional)

Requires Node.js 20+ and Android Studio / Android SDK.

```bash
npm install
npm run build
npx cap add android
npx cap sync android
node scripts/patch-android.mjs
npx cap open android
```

## Troubleshooting

- **Camera offline:** ensure phone is connected to `FaceMark-CAM`; temporarily turn mobile data off if Android switches away from the no-internet Wi-Fi.
- **Stream blank:** open `http://192.168.4.1/status` in Chrome first. Confirm camera reports `ready`.
- **OLED not detected:** verify 3.3V, GND, SDA GPIO13, SCL GPIO14, and I2C address `0x3C`.
- **Upload reset loop:** remove GPIO0-to-GND after flashing, then press RST.
- **Unusually hot board:** disconnect power and check the wiring and 5V supply before trying again.
