# Remind Later

An Android app for reminders from the share sheet. Share a link, image, video, document, or text to Remind Later, or start with an idea in the app. Set a time and Android will show a local notification that opens the saved reminder.

Files are copied into app storage. The agenda shows how long until each reminder is due. Swipe left past halfway to settle a reminder and cancel its notification. Open Settled to find it again. Swipe left there to restore it. Restoring an upcoming reminder schedules its original alert again. Tap a reminder to focus it and reveal a preview, when available. The chevron opens the reminder details, and the link icon opens its URL directly. Previews support shared images, videos, readable PDFs, and public Instagram posts that provide a cover image. Reminders and files are stored on the device. Android’s **Alarms & reminders** permission enables precise timing.

## Build locally

Install Node.js, JDK 17, and the Android SDK. Set `ANDROID_HOME` to the SDK directory.

```sh
npm ci
npm run typecheck
npx expo prebuild --platform android
cd android
./gradlew :app:assembleRelease
```

The standalone APK is built at `android/app/build/outputs/apk/release/app-release.apk`. The generated Gradle configuration uses the development signing key. Sign distribution builds with your own key and reuse it for upgrades.
