# Remind Later deployment

Remind Later is an Android app with no server deployment. Build and sign locally on Viktor’s Mac from `/Users/Viktor/Clones/remind-later`. Publish source directly to `origin/main` on GitHub at `nagy135/remind-later`. After pushing, run `git pull --ff-only origin main` and verify that both `HEAD` and `origin/main` match the intended commit before building the release.

With Node.js, JDK 17 and Android SDK 36 installed, run from the repository root:

```sh
export ANDROID_HOME="$HOME/Library/Android/sdk"
npm ci
npm run typecheck
node --test tests/*.test.ts
npx expo prebuild --platform android --no-install
(cd android && NODE_ENV=production ./gradlew :app:assembleRelease)
```

Sign `android/app/build/outputs/apk/release/app-release.apk` using `$ANDROID_HOME/build-tools/36.0.0/apksigner` with the existing `remind-later` alias in the local PKCS#12 signing key under `~/Library/Application Support/Remind Later/`. Use `--ks-pass file:<passphrase-file>` to read the local passphrase without exposing it in the command line. Keep the key and passphrase outside Git. Write the signed artifact to `dist/Remind-Later.apk`. Reuse the signing key and increment Android's version code for upgrades.

Use the `remind_later_check` AVD with the API 36 ARM64 system image. The emulator executable must also be ARM64. If the SDK contains an x86_64 emulator, use the existing ARM64 copy at `/private/tmp/remind-later-arm-sdk/emulator/emulator` when available:

```sh
/private/tmp/remind-later-arm-sdk/emulator/emulator -avd remind_later_check \
  -no-window -no-audio -no-boot-anim -no-snapshot-save -gpu swiftshader_indirect
```

Verify the signature with `apksigner verify`, install with `adb install -r dist/Remind-Later.apk` on the Android emulator, and launch `tech.infiniter.remindlater/.MainActivity`. Smoke-test the changed workflow and confirm the installed package version with `adb shell dumpsys package tech.infiniter.remindlater`. Distribute the signed APK through file-relay when requested. Confirm the relay responds successfully for the returned download URL and that its reported byte count and expiry match the upload.
