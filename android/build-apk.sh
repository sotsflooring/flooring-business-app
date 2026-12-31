#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ANDROID_DIR="$ROOT/android"
SDK="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-/workspace/android-sdk}}"
PACKAGING_PLATFORM="$SDK/platforms/android-28/android.jar"
JAVA_PLATFORM="$SDK/platforms/android-35/android.jar"
BUILD_TOOLS="$SDK/build-tools/35.0.0"
AAPT_BIN="${AAPT:-$(command -v aapt || true)}"
OUT_DIR="$ANDROID_DIR/build/outputs/apk/debug"
WORK="$ANDROID_DIR/build/work"
ASSETS="$ANDROID_DIR/app/src/main/assets/www"

for path in "$PACKAGING_PLATFORM" "$JAVA_PLATFORM" "$BUILD_TOOLS/d8" "$BUILD_TOOLS/lib/apksigner.jar"; do
  if [[ ! -e "$path" ]]; then echo "Missing Android SDK component: $path" >&2; exit 2; fi
done
if [[ -z "$AAPT_BIN" ]]; then echo 'Missing aapt; install an ARM-compatible Android Asset Packaging Tool.' >&2; exit 2; fi

rm -rf "$WORK" "$ASSETS"
mkdir -p "$WORK/generated" "$WORK/classes" "$WORK/dex" "$WORK/apk" "$ASSETS" "$OUT_DIR"
for asset in index.html styles.css ui-overhaul.css access-gate.js pricing-data.js job-message.js business-migrations.js business-systems.js company-assistant.js app.js logo.webp manifest.webmanifest; do
  cp "$ROOT/$asset" "$ASSETS/$asset"
done
mkdir -p "$ASSETS/icons"
cp "$ROOT/icons/icon-192.png" "$ASSETS/icons/icon-192.png"
cp "$ROOT/icons/icon-512.png" "$ASSETS/icons/icon-512.png"

python3 - "$ASSETS/index.html" <<'PY'
from pathlib import Path
import re
import sys
path = Path(sys.argv[1])
text = path.read_text()
text, count = re.subn(r'  <script>\s*// Register before app scripts:.*?  </script>\n', '', text, count=1, flags=re.S)
if count != 1:
    raise SystemExit('Expected PWA service-worker bootstrap was not found in index.html')
text = text.replace('Browser profile only · no cloud sync', 'This app on this phone · no cloud sync')
text = text.replace('This phone’s browser stores your workspace. Export a backup before clearing browser data or changing devices.', 'This app stores your workspace on this phone. Export a backup before clearing app data or changing phones.')
path.write_text(text)
PY

"$AAPT_BIN" package -f -m \
  -M "$ANDROID_DIR/AndroidManifest.xml" \
  -S "$ANDROID_DIR/app/src/main/res" \
  -A "$ANDROID_DIR/app/src/main/assets" \
  -I "$PACKAGING_PLATFORM" \
  -J "$WORK/generated" \
  --min-sdk-version 23 --target-sdk-version 35 \
  -F "$WORK/base.apk"

javac -source 8 -target 8 -Xlint:-options \
  -classpath "$JAVA_PLATFORM:$WORK/generated" \
  -d "$WORK/classes" \
  "$ANDROID_DIR/app/src/main/java/com/sotsflooring/companyos/MainActivity.java" \
  "$WORK/generated/com/sotsflooring/companyos/R.java"

mapfile -t CLASS_FILES < <(find "$WORK/classes" -name '*.class' -type f)
"$BUILD_TOOLS/d8" --lib "$JAVA_PLATFORM" --min-api 23 --output "$WORK/dex" "${CLASS_FILES[@]}"
cp "$WORK/base.apk" "$WORK/unsigned.apk"
(cd "$WORK/dex" && zip -q -u "$WORK/unsigned.apk" classes.dex)

KEYSTORE="$ANDROID_DIR/build/debug.keystore"
if [[ ! -f "$KEYSTORE" ]]; then
  keytool -genkeypair -noprompt -v \
    -keystore "$KEYSTORE" -storepass android -keypass android \
    -alias androiddebugkey -dname 'CN=Android Debug,O=Android,C=US' \
    -keyalg RSA -keysize 2048 -validity 10000 >/dev/null 2>&1
fi
OUTPUT="$OUT_DIR/SOTS-Company-OS-debug.apk"
java -jar "$BUILD_TOOLS/lib/apksigner.jar" sign \
  --ks "$KEYSTORE" --ks-key-alias androiddebugkey \
  --ks-pass pass:android --key-pass pass:android \
  --out "$OUTPUT" "$WORK/unsigned.apk"
java -jar "$BUILD_TOOLS/lib/apksigner.jar" verify --verbose "$OUTPUT"
printf '\nAPK written to %s\n' "$OUTPUT"
ls -lh "$OUTPUT"
