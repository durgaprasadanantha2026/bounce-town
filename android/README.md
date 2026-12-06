# Bounce Town – Android APK

This is an Android app that opens the Bounce Town game full screen. The game is bundled inside the app (`app/src/main/assets/index.html`), so it works offline. Only the Google Fonts need internet.

Requirements: Android 8.0 (API 26) or newer.

## 1. Build a test APK (installs directly on any Android phone)

1. Install **Android Studio** (free) from https://developer.android.com/studio
2. Open Android Studio, choose **Open**, and select this `bounce-town-android` folder.
3. Wait for the Gradle sync to finish. If Studio asks about the Gradle wrapper, accept it.
4. Menu: **Build > Build App Bundle(s) / APK(s) > Build APK(s)**
5. The file is at `app/build/outputs/apk/debug/app-debug.apk`

## 2. Build a release APK for sharing with anybody

Release builds must be signed with a key you keep private. Keep the keystore file and its passwords safe: every future update must be signed with the same key.

Create the key once (run in a terminal inside this folder):

    keytool -genkeypair -v -keystore bouncetown-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias bouncetown

Create a file named `keystore.properties` in this folder (do not share it):

    storeFile=bouncetown-release.jks
    storePassword=YOUR_STORE_PASSWORD
    keyAlias=bouncetown
    keyPassword=YOUR_KEY_PASSWORD

Build:

    ./gradlew assembleRelease        (Windows: gradlew.bat assembleRelease)

Output: `app/build/outputs/apk/release/app-release.apk`. Upload this file to Google Drive, your website, or GitHub Releases so anyone can download it.

## 3. Installing the APK on a phone

1. Download `app-release.apk` on the phone.
2. Open it. Android asks to allow installs from this source; allow it once.
3. Tap **Install**.

Android will show a "may harm your device" warning for any APK not from the Play Store. This is normal for sideloaded apps.

## 4. Google Play Store (optional)

Play needs an Android App Bundle instead of an APK, plus a one-time developer account fee (about USD 25):

    ./gradlew bundleRelease

Output: `app/build/outputs/bundle/release/app-release.aab`

## Changing the game

Replace `app/src/main/assets/index.html` with a new version of the game, increase `versionCode` and `versionName` in `app/build.gradle`, and rebuild.

## Project layout

- `app/src/main/java/com/bouncetown/game/MainActivity.java` – the WebView that shows the game
- `app/src/main/AndroidManifest.xml` – app name, icon, permissions (INTERNET only)
- `app/src/main/assets/index.html` – the game
- `app/src/main/res/` – app icon and strings
- `app/build.gradle` – package name `com.bouncetown.game`, version, signing
