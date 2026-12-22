# Morich OTT Universal App v2.0 (Android Mobile + Android Smart TV)

- **Default Server URL:** `https://morichott.insatelbd.com/home`
- **Universal APK:** Works on Android Phones, Tablets, Android TV, Google TV, and Android TV Boxes (with Leanback TV Banner + D-Pad Remote Navigation + Fullscreen Video + Google OAuth / YouTube Support).

## Option 1: Free 1-Click Cloud APK Build (No Android Studio Needed)
1. Create a new private/public repository on GitHub (e.g. `morich-ott-app`).
2. Upload the contents of this folder (`Morich_OTT_Mobile_TV_App/`) to the repo.
3. Open the **Actions** tab -> click **Build Morich OTT Universal APK (Mobile + TV)** -> **Run workflow**.
4. Wait ~2 minutes, then download **`Morich-OTT-Mobile-TV-v2.apk`** from **Artifacts**.

## Option 2: Build on PC with Android Studio
1. Open the `Morich_OTT_Mobile_TV_App` folder in **Android Studio**.
2. Wait for Gradle Sync to finish.
3. Click **Build -> Build Bundle(s) / APK(s) -> Build APK(s)**.
4. Copy `app/build/outputs/apk/debug/app-debug.apk` and upload it in **Morich OTT Admin -> Server Settings -> Mobile & TV App APK**.

---
Morich OTT - © 2026 InsaSoft System. All rights reserved.
