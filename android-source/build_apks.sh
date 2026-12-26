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
  local BG_COLOR="$5"
  local TARGET_URL="$6"
  local KEEP_ON="$7"
  local ICON_BG="${8:-$COLOR}"

  echo "==> Building ${SLUG}.apk (${PKG})"
  local DIR="${WORK_ROOT}/${SLUG}"
  rm -rf "${DIR}"
  mkdir -p "${DIR}/src/${PKG//./\/}" \
           "${DIR}/res/drawable" \
           "${DIR}/res/drawable-nodpi" \
           "${DIR}/res/values" \
           "${DIR}/res/mipmap-mdpi" \
           "${DIR}/res/mipmap-hdpi" \
           "${DIR}/res/mipmap-xhdpi" \
           "${DIR}/res/mipmap-xxhdpi" \
           "${DIR}/res/mipmap-xxxhdpi" \
           "${DIR}/res/mipmap-anydpi-v26" \
           "${DIR}/obj" \
           "${DIR}/dex"

  # Generate PNG mipmaps from official icon-512.png and adaptive foreground from logo-full.png
  python3 - "${REPO_ROOT}/${SLUG}/icons/icon-512.png" "${REPO_ROOT}/${SLUG}/icons/logo-full.png" "${DIR}/res" <<'PYEOF'
import sys, os
from PIL import Image

icon_path, logo_path, res_dir = sys.argv[1], sys.argv[2], sys.argv[3]
icon = Image.open(icon_path).convert("RGBA")
for folder, size in [
    ("mipmap-mdpi", 48),
    ("mipmap-hdpi", 72),
    ("mipmap-xhdpi", 96),
    ("mipmap-xxhdpi", 144),
    ("mipmap-xxxhdpi", 192),
]:
    out = icon.resize((size, size), Image.LANCZOS)
    out.save(os.path.join(res_dir, folder, "ic_launcher.png"), "PNG")

# Adaptive icon foreground: 432x432 canvas with logo safely centred inside 264x264 (within 288px safe zone)
logo = Image.open(logo_path).convert("RGBA")
bbox = logo.getbbox()
if bbox:
    logo = logo.crop(bbox)
logo.thumbnail((264, 264), Image.LANCZOS)
canvas = Image.new("RGBA", (432, 432), (0, 0, 0, 0))
offset = ((432 - logo.width) // 2, (432 - logo.height) // 2)
canvas.paste(logo, offset, logo)
canvas.save(os.path.join(res_dir, "drawable-nodpi", "ic_launcher_fg.png"), "PNG")
PYEOF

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
    <item name="android:navigationBarColor">${BG_COLOR}</item>
    <item name="android:windowBackground">${BG_COLOR}</item>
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
    android:versionCode="2"
    android:versionName="1.0.0">

  <uses-sdk android:minSdkVersion="26" android:targetSdkVersion="35" />

  <uses-permission android:name="android.permission.INTERNET" />
  <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
  <uses-permission android:name="android.permission.CAMERA" />
  <uses-permission android:name="android.permission.RECORD_AUDIO" />
  <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
  <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />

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
    <intent>
      <action android:name="android.intent.action.VIEW" />
      <data android:scheme="whatsapp" />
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
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Bundle;
import android.provider.MediaStore;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.webkit.DownloadListener;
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

    private boolean isOnline() {
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) return true;
            Network net = cm.getActiveNetwork();
            if (net == null) return false;
            NetworkCapabilities caps = cm.getNetworkCapabilities(net);
            return caps != null && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
        } catch (Exception e) {
            return true;
        }
    }

    private void applyCacheMode() {
        if (webView == null) return;
        webView.getSettings().setCacheMode(
                isOnline() ? WebSettings.LOAD_DEFAULT : WebSettings.LOAD_CACHE_ELSE_NETWORK
        );
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (KEEP_SCREEN_ON) {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        }

        getWindow().setStatusBarColor(Color.parseColor("${COLOR}"));
        getWindow().setNavigationBarColor(Color.parseColor("${BG_COLOR}"));

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("${BG_COLOR}"));
        root.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);

        webView = new WebView(this);
        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setTextZoom(100);
        applyCacheMode();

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

        webView.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(String url, String userAgent, String contentDisposition, String mimetype, long contentLength) {
                try {
                    if (url != null && (url.startsWith("http://") || url.startsWith("https://"))) {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                    }
                } catch (Exception ignored) {}
            }
        });

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String scheme = uri.getScheme() != null ? uri.getScheme().toLowerCase() : "";
                String host = uri.getHost() != null ? uri.getHost().toLowerCase() : "";

                if ("https".equals(scheme) && host.equals(ALLOWED_HOST)) {
                    return false;
                }
                if ("whatsapp".equals(scheme) || "mailto".equals(scheme) || "tel".equals(scheme)
                        || "http".equals(scheme) || "https".equals(scheme)) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    } catch (Exception ignored) {}
                    return true;
                }
                return false;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                progressBar.setVisibility(View.GONE);
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) {
                    if (isOnline()) {
                        webView.setVisibility(View.GONE);
                        offlineView.setVisibility(View.VISIBLE);
                        progressBar.setVisibility(View.GONE);
                    } else {
                        webView.getSettings().setCacheMode(WebSettings.LOAD_CACHE_ELSE_NETWORK);
                        webView.setVisibility(View.GONE);
                        offlineView.setVisibility(View.VISIBLE);
                        progressBar.setVisibility(View.GONE);
                    }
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

                Intent chooser = Intent.createChooser(contentIntent, "اختر صورة أو صوّر بالكاميرا");

                try {
                    if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                        ContentValues values = new ContentValues();
                        values.put(MediaStore.Images.Media.TITLE, "${SLUG}_" + System.currentTimeMillis());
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

    @Override
    protected void onResume() {
        super.onResume();
        applyCacheMode();
    }

    private LinearLayout buildOfflineView() {
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setGravity(Gravity.CENTER);
        layout.setBackgroundColor(Color.parseColor("${BG_COLOR}"));
        int pad = dp(28);
        layout.setPadding(pad, pad, pad, pad);

        TextView title = new TextView(this);
        title.setText("مفيش نت دلوقتي");
        title.setTextColor(Color.parseColor("#1E1B18"));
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
        retry.setText("جرّب تاني");
        retry.setTextColor(Color.WHITE);
        retry.setBackgroundColor(Color.parseColor("${COLOR}"));
        retry.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
        retry.setMinimumHeight(dp(48));
        retry.setPadding(dp(28), dp(14), dp(28), dp(14));
        retry.setOnClickListener(v -> {
            applyCacheMode();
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
  "${AAPT2}" dump badging "${OUT_DIR}/${SLUG}.apk" | grep -E "package:|application-label:|launchable-activity:" | head -n 3
}

# Build the three official apps using their approved crafted logos and palettes
build_apk \
  "albes-eh" \
  "eg.smartapps.albeseh" \
  "البس ايه" \
  "#3B1E3A" \
  "#F7F3EE" \
  "https://islamdaoud2023.github.io/egypt-smart-apps/albes-eh/?apk=1" \
  "false"

build_apk \
  "ayez-asafer" \
  "eg.smartapps.ayezasafer" \
  "عايز اسافر" \
  "#0F2233" \
  "#F5EFE5" \
  "https://islamdaoud2023.github.io/egypt-smart-apps/ayez-asafer/?apk=1" \
  "false"

build_apk \
  "nakol-eh-bokra" \
  "eg.smartapps.nakolehbokra" \
  "ناكل ايه بكرا" \
  "#B5552E" \
  "#F6EFE4" \
  "https://islamdaoud2023.github.io/egypt-smart-apps/nakol-eh-bokra/?apk=1" \
  "true" \
  "#F6EFE4"

ls -lh "${OUT_DIR}"/*.apk
