#!/bin/sh
set -e

cd /app
rm -rf dist
pnpm install --frozen-lockfile --store-dir /pnpm-store
pnpm build
pnpm exec cap sync android

cd /app/android
chmod +x gradlew
./gradlew bundleRelease

VERSION=$(sed -n 's/.*versionName "\(.*\)".*/\1/p' app/build.gradle)
OUTPUT_DIR=./app/build/outputs/bundle/release

jarsigner -keystore ../keys/gestsis-release-key.p12 "$OUTPUT_DIR/app-release.aab" gestsis-ks
mv "$OUTPUT_DIR/app-release.aab" "$OUTPUT_DIR/gestsis-$VERSION.aab"
chmod -R a+rw "$OUTPUT_DIR"

echo "AAB signé : android/$OUTPUT_DIR/gestsis-$VERSION.aab"
