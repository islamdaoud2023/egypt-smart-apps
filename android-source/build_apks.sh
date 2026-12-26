#!/usr/bin/env bash
set -euo pipefail

SDK_ROOT="/opt/android-sdk"
BUILD_TOOLS="${SDK_ROOT}/build-tools/35.0.0"
PLATFORM_JAR="${SDK_ROOT}/platforms/android-35/android.jar"
AAPT2="${BUILD_TOOLS}/aapt2"
D8="${BUILD_TOOLS}/d8"
ZIPALIGN="${BUILD_TOOLS}/zipalign"
APKSIGNER="${BUILD_TOOLS}/apksigner"

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT_DIR="${REPO_ROOT}/downloads"
WORK_ROOT="/tmp/android-apk-build"
KEYSTORE="${WORK_ROOT}/release.keystore"
KS_PASS="EgyptApps2026"
KEY_ALIAS="egyptapps"

mkdir -p "${OUT_DIR}" "${WORK_ROOT}"

if [ ! -f "${KEYSTORE}" ]; then
  keytool -genkeypair -v \
    -keystore "${KEYSTORE}" \
    -alias "${KEY_ALIAS}" \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass "${KS_PASS}" -keypass "${KS_PASS}" \
    -dname "CN=Egypt Smart Apps, O=EgyptCloudApps, C=EG" >/dev/null 2>&1
fi

build_apk() {
  local SLUG="$1"
  local PKG="$2"
  local LABEL="$3"
  local COLOR="$4"
  local TARGET_URL="$5"
  local KEEP_ON="$6"
  local ICON_PATH_DATA="$7"

  echo "==> Building ${SLUG}.apk (${PKG})"
  local DIR="${WORK_ROOT}/${SLUG}"
  rm -rf "${DIR}"
  mkdir -p "${DIR}/src/${PKG//./\/}" \
           "${DIR}/res/drawable" \
           "${DIR}/res/values" \
           "${DIR}/res/mipmap-anydpi-v26" \
           "${DIR}/obj" \
           "${DIR}/dex"

  cat > "${DIR}/res/values/strings.xml" <<EOF
<?xml version="1.0" encoding="utf-8"?>
<resources>
  <string name="app_name">${LABEL}</string>
</resources>
EOF

  cat > "${DIR}/res/values/styles.xml" <<EOF
<?xml version="1.0" encoding="utf-8"?>
<resources>
  <style name="AppTheme" parent="@android:style/Theme.Material.Light.NoActionBar">
    <item name="android:colorPrimary">${COLOR}</item>
    <item name="android:colorPrimaryDark">${COLOR}</item>
    <item name="android:statusBarColor">${COLOR}</item>
    <item name="android:navigationBarColor">#FAF7F2</item>
    <item name="android:windowBackground">#FAF7F2</item>
  </style>
</resources>
EOF

  cat > "${DIR}/res/drawable/ic_launcher_bg.xml" <<EOF
<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
  <path android:fillColor="${COLOR}" android:pathData="M0,0h108v108h-108z"/>
</vector>
EOF

  cat > "${DIR}/res/drawable/ic_launcher_fg.xml" <<EOF
<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
  <group android:translateX="24" android:translateY="24" android:scaleX="2.5" android:scaleY="2.5">
    ${ICON_PATH_DATA}
  </group>
</vector>
EOF

  cat > "${DIR}/res/mipmap-anydpi-v26/ic_launcher.xml" <<EOF
<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
  <background android:drawable="@drawable/ic_launcher_bg"/>
  <foreground android:drawable="@drawable/ic_launcher_fg"/>
</adaptive-icon>
EOF

  cat > "${DIR}/AndroidManifest.xml" <<EOF
<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="${PKG}"
    android:versionCode="1"
    android:versionName="1.0.0">

  <uses-sdk android:minSdkVersion="26" android:targetSdkVersion="35" />

  <uses-permission android:name="android.permission.INTERNET" />
  <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
  <uses-permission android:name="android.permission.CAMERA" />
  <uses-permission android:name="android.permission.RECORD_AUDIO" />
  <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />

  <uses-feature android:name="android.hardware.camera" android:required="false" />
  <uses-feature android:name="android.hardware.microphone" android:required="false" />

  <queries>
    <intent>
      <action android:name="android.media.action.IMAGE_CAPTURE" />
    </intent>
    <intent>
      <action android:name="android.intent.action.VIEW" />
      <data android:scheme="https" />
    </intent>
  </queries>

  <application
      android:label="@string/app_name"
      android:icon="@mipmap/ic_launcher"
      android:roundIcon="@mipmap/ic_launcher"
      android:supportsRtl="true"
      android:hardwareAccelerated="true"
      android:usesCleartextTraffic="false"
      android:allowBackup="true"
      android:theme="@style/AppTheme">
    <activity
        android:name=".MainActivity"
        android:exported="true"
        android:configChanges="orientation|screenSize|keyboardHidden|locale|layoutDirection">
      <intent-filter>
        <action android:name="android.intent.action.MAIN" />
        <category android:name="android.intent.category.LAUNCHER" />
      </intent-filter>
    </activity>
  </application>
</manifest>
EOF

  cat > "${DIR}/src/${PKG//./\/}/MainActivity.java" <<EOF
package ${PKG};

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
import android.provider.MediaStore;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

public class MainActivity extends Activity {
    private static final String START_URL = "${TARGET_URL}";
    private static final String ALLOWED_HOST = "islamdaoud2023.github.io";
    private static final int FILE_CHOOSER_CODE = 1001;
    private static final int CAMERA_PERM_CODE = 2001;
    private static final boolean KEEP_SCREEN_ON = ${KEEP_ON};

    private WebView webView;
    private ProgressBar progressBar;
    private LinearLayout offlineView;
    private ValueCallback<Uri[]> fileCallback;
    private Uri cameraImageUri;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (KEEP_SCREEN_ON) {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        }

        getWindow().setStatusBarColor(Color.parseColor("${COLOR}"));

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#FAF7F2"));
        root.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);

        webView = new WebView(this);
        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setSupportZoom(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setTextZoom(100);

        progressBar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progressBar.setMax(100);
        progressBar.setVisibility(View.GONE);
        FrameLayout.LayoutParams pbParams = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, dp(4), Gravity.TOP);

        offlineView = buildOfflineView();
        offlineView.setVisibility(View.GONE);

        root.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        root.addView(offlineView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        root.addView(progressBar, pbParams);

        setContentView(root);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String host = uri.getHost();
                if (host != null && host.equalsIgnoreCase(ALLOWED_HOST)) {
                    return false;
                }
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                } catch (Exception ignored) {}
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                progressBar.setVisibility(View.GONE);
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) {
                    webView.setVisibility(View.GONE);
                    offlineView.setVisibility(View.VISIBLE);
                    progressBar.setVisibility(View.GONE);
                }
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                if (newProgress < 100) {
                    progressBar.setVisibility(View.VISIBLE);
                    progressBar.setProgress(newProgress);
                } else {
                    progressBar.setVisibility(View.GONE);
                }
            }

            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(() -> request.grant(request.getResources()));
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) {
                    fileCallback.onReceiveValue(null);
                }
                fileCallback = callback;
                cameraImageUri = null;

                Intent contentIntent = new Intent(Intent.ACTION_GET_CONTENT);
                contentIntent.addCategory(Intent.CATEGORY_OPENABLE);
                contentIntent.setType("image/*");

                Intent chooser = Intent.createChooser(contentIntent, "اختر أو صوّر قطعة لبس");

                try {
                    if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                        ContentValues values = new ContentValues();
                        values.put(MediaStore.Images.Media.TITLE, "dolabi_" + System.currentTimeMillis());
                        values.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
                        cameraImageUri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
                        if (cameraImageUri != null) {
                            Intent camIntent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                            camIntent.putExtra(MediaStore.EXTRA_OUTPUT, cameraImageUri);
                            chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{camIntent});
                        }
                    } else {
                        requestPermissions(new String[]{Manifest.permission.CAMERA}, CAMERA_PERM_CODE);
                    }
                } catch (Exception ignored) {
                    cameraImageUri = null;
                }

                try {
                    startActivityForResult(chooser, FILE_CHOOSER_CODE);
                } catch (Exception e) {
                    fileCallback = null;
                    return false;
                }
                return true;
            }
        });

        webView.loadUrl(START_URL);
    }

    private LinearLayout buildOfflineView() {
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setGravity(Gravity.CENTER);
        layout.setBackgroundColor(Color.parseColor("#FAF7F2"));
        int pad = dp(28);
        layout.setPadding(pad, pad, pad, pad);

        TextView title = new TextView(this);
        title.setText("لا يوجد اتصال بالإنترنت");
        title.setTextColor(Color.parseColor("#221E1A"));
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 22);
        title.setTypeface(null, Typeface.BOLD);
        title.setGravity(Gravity.CENTER);

        TextView desc = new TextView(this);
        desc.setText("اتأكد من الواي فاي أو باقة الموبايل وجرّب تاني.");
        desc.setTextColor(Color.parseColor("#5F564D"));
        desc.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        desc.setGravity(Gravity.CENTER);
        desc.setPadding(0, dp(10), 0, dp(22));

        Button retry = new Button(this);
        retry.setText("إعادة المحاولة");
        retry.setTextColor(Color.WHITE);
        retry.setBackgroundColor(Color.parseColor("${COLOR}"));
        retry.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
        retry.setPadding(dp(28), dp(14), dp(28), dp(14));
        retry.setOnClickListener(v -> {
            offlineView.setVisibility(View.GONE);
            webView.setVisibility(View.VISIBLE);
            webView.loadUrl(START_URL);
        });

        layout.addView(title);
        layout.addView(desc);
        layout.addView(retry);
        return layout;
    }

    private int dp(int val) {
        return Math.round(TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP, val, getResources().getDisplayMetrics()));
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == FILE_CHOOSER_CODE && fileCallback != null) {
            Uri[] results = null;
            if (resultCode == Activity.RESULT_OK) {
                if (data != null && data.getData() != null) {
                    results = new Uri[]{data.getData()};
                } else if (cameraImageUri != null) {
                    results = new Uri[]{cameraImageUri};
                }
            }
            fileCallback.onReceiveValue(results);
            fileCallback = null;
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
EOF

  "${AAPT2}" compile --dir "${DIR}/res" -o "${DIR}/compiled_res.zip"
  "${AAPT2}" link \
    -o "${DIR}/base.apk" \
    -I "${PLATFORM_JAR}" \
    --manifest "${DIR}/AndroidManifest.xml" \
    --java "${DIR}/src" \
    "${DIR}/compiled_res.zip" \
    --auto-add-overlay

  javac --release 11 \
    -classpath "${PLATFORM_JAR}" \
    -d "${DIR}/obj" \
    "${DIR}/src/${PKG//./\/}/MainActivity.java" \
    "${DIR}/src/${PKG//./\/}/R.java"

  "${D8}" \
    --lib "${PLATFORM_JAR}" \
    --min-api 26 \
    --output "${DIR}/dex" \
    $(find "${DIR}/obj" -name "*.class")

  cp "${DIR}/base.apk" "${DIR}/unsigned.apk"
  (cd "${DIR}/dex" && zip -q -j "${DIR}/unsigned.apk" classes.dex)

  "${ZIPALIGN}" -f -p 4 "${DIR}/unsigned.apk" "${DIR}/aligned.apk"
  "${APKSIGNER}" sign \
    --ks "${KEYSTORE}" \
    --ks-key-alias "${KEY_ALIAS}" \
    --ks-pass "pass:${KS_PASS}" \
    --key-pass "pass:${KS_PASS}" \
    --out "${OUT_DIR}/${SLUG}.apk" \
    "${DIR}/aligned.apk"

  "${APKSIGNER}" verify --verbose "${OUT_DIR}/${SLUG}.apk" | head -n 5
}

# Build all three Egyptian cloud-driven APKs
build_apk \
  "dolabi" \
  "eg.cloudapps.dolabi" \
  "دولابي" \
  "#9A4E2A" \
  "https://islamdaoud2023.github.io/egypt-smart-apps/dolabi/?apk=1" \
  "false" \
  '<path android:fillColor="#FFFFFF" android:pathData="M12,3c1.66,0 3,1.34 3,3 0,1.31 -0.84,2.42 -2,2.83V10l8.2,5.6c0.8,0.55 0.42,1.9 -0.55,1.9H3.35c-0.97,0 -1.35,-1.35 -0.55,-1.9L11,10V7.83c0.58,-0.21 1,-0.76 1,-1.41 0,-0.83 -0.67,-1.5 -1.5,-1.5S9,5.59 9,6.42H7C7,4.53 8.53,3 10.5,3H12zM6.2,15.5h11.6L12,11.53 6.2,15.5z"/>'

build_apk \
  "safarty" \
  "eg.cloudapps.safarty" \
  "سفرتي" \
  "#196A75" \
  "https://islamdaoud2023.github.io/egypt-smart-apps/safarty/?apk=1" \
  "false" \
  '<path android:fillColor="#FFFFFF" android:pathData="M21,16v-2l-8,-5V3.5c0,-0.83 -0.67,-1.5 -1.5,-1.5S10,2.67 10,3.5V9l-8,5v2l8,-2.5V19l-2,1.5V22l3.5,-1 3.5,1v-1.5L13,19v-5.5l8,2.5z"/>'

build_apk \
  "matbakhy" \
  "eg.cloudapps.matbakhy" \
  "مطبخي" \
  "#B84721" \
  "https://islamdaoud2023.github.io/egypt-smart-apps/matbakhy/?apk=1" \
  "true" \
  '<path android:fillColor="#FFFFFF" android:pathData="M9,4h6v2H9zM3,9h18v2h-1v6c0,2.21 -1.79,4 -4,4H8c-2.21,0 -4,-1.79 -4,-4v-6H3V9zm3,2v6c0,1.1 0.9,2 2,2h8c1.1,0 2,-0.9 2,-2v-6H6zm1,7h10v-1H7v1zM12,6c-3.87,0 -7,1.34 -7,3h14c0,-1.66 -3.13,-3 -7,-3z"/>'

ls -lh "${OUT_DIR}"/*.apk
