# Remind Later deployment

Remind Later is an Android app with no server deployment. Build and sign on Viktor’s Mac from `/Users/Viktor/Clones/remind-later`. Publish source to `origin/main` on GitHub at `nagy135/remind-later`. Fetch and verify that the intended commit matches `origin/main` before distributing the APK.

With Node.js, JDK 17 and Android SDK 36 installed, run from the repository root:

```sh
export ANDROID_HOME="$HOME/Library/Android/sdk"
npm ci
npm run typecheck
node --test tests/*.test.ts
npx expo prebuild --platform android --no-install
(cd android && NODE_ENV=production ./gradlew :app:assembleRelease)
```

Sign `android/app/build/outputs/apk/release/app-release.apk` using `$ANDROID_HOME/build-tools/36.0.0/apksigner` with the existing `remind-later` alias in the local PKCS#12 signing key under `~/Library/Application Support/Remind Later/`. Keep the key and its passphrase outside Git. Write the signed artifact to `dist/Remind-Later.apk`. Reuse the signing key and increment Android's version code for upgrades.

Verify the signature with `apksigner verify`, install with `adb install -r dist/Remind-Later.apk` on the Android emulator, and launch `tech.infiniter.remindlater/.MainActivity`. Smoke-test the changed workflow and confirm the installed package version. Distribute the signed APK through file-relay when requested. Confirm the relay responds successfully for the returned download URL and that its reported byte count and expiry match the upload.
