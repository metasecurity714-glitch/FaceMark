import fs from 'node:fs';
import path from 'node:path';

const manifestPath = path.join('android', 'app', 'src', 'main', 'AndroidManifest.xml');
let manifest = fs.readFileSync(manifestPath, 'utf8');

if (!manifest.includes('android:usesCleartextTraffic')) {
  manifest = manifest.replace('<application', '<application android:usesCleartextTraffic="true"');
}
fs.writeFileSync(manifestPath, manifest);

const xmlDir = path.join('android', 'app', 'src', 'main', 'res', 'xml');
fs.mkdirSync(xmlDir, { recursive: true });
fs.writeFileSync(path.join(xmlDir, 'network_security_config.xml'),
`<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="true" />
</network-security-config>
`);
manifest = fs.readFileSync(manifestPath, 'utf8');
if (!manifest.includes('android:networkSecurityConfig')) {
  manifest = manifest.replace('android:usesCleartextTraffic="true"', 'android:usesCleartextTraffic="true" android:networkSecurityConfig="@xml/network_security_config"');
}
fs.writeFileSync(manifestPath, manifest);


// Allow the Android WebView to call the ESP32-CAM's local HTTP endpoints.
const activityPath = path.join('android', 'app', 'src', 'main', 'java', 'com', 'facemark', 'attendance', 'MainActivity.java');
if (fs.existsSync(activityPath)) {
  let activity = fs.readFileSync(activityPath, 'utf8');
  if (!activity.includes('MIXED_CONTENT_ALWAYS_ALLOW')) {
    activity = activity.replace(
      'import com.getcapacitor.BridgeActivity;',
      'import com.getcapacitor.BridgeActivity;\nimport android.os.Bundle;\nimport android.webkit.WebSettings;'
    );
    activity = activity.replace(
      'public class MainActivity extends BridgeActivity {}',
      'public class MainActivity extends BridgeActivity {\\n  @Override\\n  public void onCreate(Bundle savedInstanceState) {\\n    super.onCreate(savedInstanceState);\\n    getBridge().getWebView().getSettings().setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);\\n  }\\n}'
    );
  }
  fs.writeFileSync(activityPath, activity);
}
