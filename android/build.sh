#!/bin/bash
# Builds and signs the APK without Gradle or Android Studio.
# Needs: aapt2, zipalign, apksigner, javac; ANDROID_JAR (API 33; Robolectric android-all-13 from Maven Central works), R8_JAR; KEYSTORE and KEYPASS_FILE.
# Usage: ./build.sh <web folder> <versionCode> <versionName> <out.apk>
set -euo pipefail
JDK=$(dirname "$(dirname "$(realpath "$(which javac)")")")
WEB=$(realpath "$1") CODE=$2 NAME=$3 OUT=$(realpath -m "$4") B=$(mktemp -d)
cd "$(dirname "$0")"
trap 'rm -rf "$B"' EXIT
mkdir -p "$B"/{gen,cls,dex,assets/www}
(cd "$WEB" && cp -r index.html style.css app.js i18n.js files.js vault.js privacy.js worker.js tools vendor "$B/assets/www/")
aapt2 compile --dir res -o "$B/res.zip"
aapt2 link -o "$B/app.apk" -I "$ANDROID_JAR" --manifest AndroidManifest.xml --java "$B/gen" -A "$B/assets" \
  --min-sdk-version 24 --target-sdk-version 36 --version-code "$CODE" --version-name "$NAME" "$B/res.zip"
javac -nowarn --release 8 -encoding UTF-8 -classpath "$ANDROID_JAR" -d "$B/cls" $(find src "$B/gen" -name '*.java')
java -cp "$R8_JAR" com.android.tools.r8.D8 --release --min-api 24 --lib "$ANDROID_JAR" --lib "$JDK" --output "$B/dex" $(find "$B/cls" -name '*.class')
(cd "$B/dex" && zip -q "$B/app.apk" classes.dex)
zipalign -f -p 4 "$B/app.apk" "$B/aligned.apk"
apksigner sign --ks "$KEYSTORE" --ks-pass "file:$KEYPASS_FILE" --out "$OUT" "$B/aligned.apk"
rm -f "$OUT.idsig"
apksigner verify --verbose "$OUT" | grep -E 'Verifies|v[123] scheme'
