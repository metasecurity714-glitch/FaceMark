
import fs from 'node:fs';
import path from 'node:path';

const manifestPath = 'android/app/src/main/AndroidManifest.xml';
let manifest = fs.readFileSync(manifestPath, 'utf8');

if (!manifest.includes('android:usesCleartextTraffic')) {
  manifest = manifest.replace(
    '<application',
    '<application android:usesCleartextTraffic="true"'
  );
}

if (!manifest.includes('android:networkSecurityConfig')) {
  manifest = manifest.replace(
    'android:usesCleartextTraffic="true"',
    'android:usesCleartextTraffic="true" android:networkSecurityConfig="@xml/network_security_config"'
  );
}

fs.writeFileSync(manifestPath, manifest);

const xmlDir = 'android/app/src/main/res/xml';
fs.mkdirSync(xmlDir, { recursive: true });

fs.writeFileSync(
  path.join(xmlDir, 'network_security_config.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
    <base-config cleartextTrafficPermitted="true" />
</network-security-config>`
);

const javaDir =
  'android/app/src/main/java/com/facemark/attendance';

fs.mkdirSync(javaDir, { recursive: true });

const javaCode = `package com.facemark.attendance;

import android.os.Bundle;
import android.webkit.WebSettings;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getBridge().getWebView().getSettings()
            .setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
    }
}
`;

fs.writeFileSync(
  path.join(javaDir, 'MainActivity.java'),
  javaCode
);

console.log('FaceMark Android networking configured.');
