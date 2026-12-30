#!/usr/bin/env bash
# Installe un JDK 17 + le SDK Android (platform 34, build-tools 34.0.0) dans /tmp/tools.
# Utilisé par scripts/build-apk.sh ; sans effet si déjà installé.
set -euo pipefail
TOOLS=${TOOLS:-/tmp/tools}
mkdir -p "$TOOLS"
cd "$TOOLS"

echo "[1/4] JDK 17"
if [ ! -x "$TOOLS/jdk/bin/java" ]; then
  curl -fsSL -o jdk.tar.gz "https://api.adoptium.net/v3/binary/latest/17/ga/linux/x64/jdk/hotspot/normal/eclipse"
  rm -rf jdk && mkdir -p jdk
  tar -xzf jdk.tar.gz -C jdk --strip-components=1
  rm -f jdk.tar.gz
fi
export JAVA_HOME="$TOOLS/jdk"
export PATH="$JAVA_HOME/bin:$PATH"
java -version

echo "[2/4] cmdline-tools"
if [ ! -d "$TOOLS/android-sdk/cmdline-tools/latest" ]; then
  curl -fsSL -o cmdtools.zip "https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip"
  rm -rf "$TOOLS/android-sdk/cmdline-tools"
  mkdir -p "$TOOLS/android-sdk/cmdline-tools"
  unzip -q -o cmdtools.zip -d "$TOOLS/android-sdk/cmdline-tools"
  mv "$TOOLS/android-sdk/cmdline-tools/cmdline-tools" "$TOOLS/android-sdk/cmdline-tools/latest"
  rm -f cmdtools.zip
fi

echo "[3/4] licences + packages SDK"
SDKM="$TOOLS/android-sdk/cmdline-tools/latest/bin/sdkmanager"
yes | "$SDKM" --sdk_root="$TOOLS/android-sdk" --licenses >"$TOOLS/licenses.log" 2>&1 || true
"$SDKM" --sdk_root="$TOOLS/android-sdk" "platforms;android-34" "build-tools;34.0.0"

echo "[4/4] terminé"
ls "$TOOLS/android-sdk/build-tools/34.0.0"
ls -l "$TOOLS/android-sdk/platforms/android-34/android.jar"
