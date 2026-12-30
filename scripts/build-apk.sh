#!/usr/bin/env bash
# Compile l'APK Android à partir de l'export statique Next.js, sans Gradle :
#   export statique -> assets -> aapt2 -> javac -> d8 -> zipalign -> apksigner.
# Prérequis : bash scripts/setup-android.sh (JDK 17 + SDK Android dans /tmp/tools).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TOOLS="${TOOLS:-/tmp/tools}"
JAVA_HOME="$TOOLS/jdk"
SDK="$TOOLS/android-sdk"
BT="$SDK/build-tools/34.0.0"
PLATFORM_JAR="$SDK/platforms/android-34/android.jar"
VERSION_NAME="${VERSION_NAME:-1.0.0}"
VERSION_CODE="${VERSION_CODE:-1}"
KEYSTORE="${KEYSTORE:-$TOOLS/keys/xkiro-chat.keystore}"
KEYSTORE_PASS="${KEYSTORE_PASS:-xkirochat}"
KEY_ALIAS="${KEY_ALIAS:-xkirochat}"
OUT_APK="$ROOT/dist/xkiro-chat-$VERSION_NAME.apk"

[ -x "$JAVA_HOME/bin/javac" ] || { echo "JDK absent : lance d'abord scripts/setup-android.sh"; exit 1; }
[ -f "$PLATFORM_JAR" ] || { echo "SDK Android absent : lance d'abord scripts/setup-android.sh"; exit 1; }
export JAVA_HOME
export PATH="$JAVA_HOME/bin:$PATH"

echo "[1/5] Export statique Next.js"
cd "$ROOT"
API_MOVED=0
restore_api() {
  if [ "$API_MOVED" = "1" ] && [ -d app/_api_disabled ]; then mv app/_api_disabled app/api; fi
}
trap restore_api EXIT
if [ -d app/api ]; then
  mv app/api app/_api_disabled
  API_MOVED=1
fi
# Les types générés par `next dev` référencent la route API absente de l'export : on les régénère.
rm -rf .next/dev .next/types out
BUILD_MOBILE=1 pnpm exec next build
restore_api
API_MOVED=0

echo "[2/5] Copie des assets web dans le projet Android"
rm -rf android/assets/www
mkdir -p android/assets/www
cp -R out/. android/assets/www/

echo "[3/5] Ressources + manifeste (aapt2)"
cd "$ROOT/android"
rm -rf build
mkdir -p build/classes build/gen build/dex build/apk
"$BT/aapt2" compile --dir res -o build/res.zip
"$BT/aapt2" link -o build/base.apk \
  -I "$PLATFORM_JAR" \
  --manifest AndroidManifest.xml \
  -A assets \
  --java build/gen \
  --min-sdk-version 24 \
  --target-sdk-version 34 \
  --version-code "$VERSION_CODE" \
  --version-name "$VERSION_NAME" \
  build/res.zip

echo "[4/5] Compilation Java + dex (javac, d8)"
find src build/gen -name '*.java' > build/sources.txt
"$JAVA_HOME/bin/javac" --release 11 -encoding UTF-8 -classpath "$PLATFORM_JAR" -d build/classes @build/sources.txt
"$BT/d8" --release --lib "$PLATFORM_JAR" --min-api 24 --output build/dex $(find build/classes -name '*.class')
cp build/base.apk build/unsigned.apk
(cd build/dex && zip -q ../unsigned.apk classes.dex)
"$BT/zipalign" -f 4 build/unsigned.apk build/aligned.apk

echo "[5/5] Signature (apksigner)"
mkdir -p "$(dirname "$KEYSTORE")" "$ROOT/dist"
if [ ! -f "$KEYSTORE" ]; then
  "$JAVA_HOME/bin/keytool" -genkeypair -keystore "$KEYSTORE" -alias "$KEY_ALIAS" \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass "$KEYSTORE_PASS" -keypass "$KEYSTORE_PASS" \
    -dname "CN=xKiro Chat, O=Personal, C=FR"
fi
"$BT/apksigner" sign --ks "$KEYSTORE" --ks-key-alias "$KEY_ALIAS" \
  --ks-pass "pass:$KEYSTORE_PASS" --key-pass "pass:$KEYSTORE_PASS" \
  --out "$OUT_APK" build/aligned.apk
"$BT/apksigner" verify --print-certs "$OUT_APK" | head -n 4
ls -lh "$OUT_APK"
