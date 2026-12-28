# AfterHours M16 · Android owner test

The pilot installs as an Android app (package in.afterhours.pilot, Android 9 or newer). The Android screen embeds the existing private HTTPS service. Changes to hosted screens usually need only a web deployment. Changes to Android code require a new APK. This is an online debug build for one owner. Do not publish or send it, the password or an OTP to classmates.

## Before the first build on Windows

1. Install Android Studio from https://developer.android.com/studio using the standard setup. You do not need to create a new Android project or install an emulator to use a physical phone.
2. Open Android Studio. Choose More Actions → SDK Manager from the welcome screen, or Tools → SDK Manager in an open project.
3. Under SDK Platforms, select Android 16 (API 36, Android SDK Platform 36). Under SDK Tools enable Show Package Details, expand Android SDK Build-Tools and select 35.0.0. Keep any newer versions installed. Click Apply, review the terms and finish setup.
4. If you installed the SDK or JDK outside the defaults, set ANDROID_HOME to the SDK location shown in SDK Manager and JAVA_HOME to a JDK 17 or 21 installation directory. Reopen PowerShell after changing environment variables. Use Node 24 as for the web project.
5. Make sure the Android target in app/src/main/java/in/afterhours/pilot/PilotSite.java agrees with the domain of your existing service shown in Render. This pilot uses afterhours-7kml.onrender.com. If the domain differs, stop before entering credentials and request a corrected build.

## Make and test the APK

Open PowerShell in AfterHours-MAIN FOLDER, the directory containing package.json. Run just this command.

```powershell
node .\android-pilot\build.cjs
```

The first build downloads Gradle and Android build dependencies. The helper checks the wrapper against the Gradle 8.13 checksum, uses the pinned Gradle distribution, runs assembleDebug and verifies the APK signature before copying the output. See https://gradle.org/release-checksums/ and https://developer.android.com/build/building-cmdline. If it reports STOP, do not install an older APK by mistake. Share only the first error, with identifiers and secrets removed.

1. After “APK ready”, open the android-pilot folder. Copy AfterHours-Pilot.apk via USB File Transfer to Downloads on your own Android test phone. Open Files → Downloads and tap the APK. If needed, allow that file manager to install this APK, then turn the permission back off. Keep Play Protect on. If the phone is managed or blocks installation, stop and check the device message.
2. Open AfterHours Pilot. Enter the existing private pilot password in the Android dialog only on the expected domain. Then use the existing verified owner email and code inside AfterHours. The app has its own session. No server secrets, email, or database keys belong in the app.
3. Tap Private pilot. Look for release M16 and Android pilot. Switch between the four tabs, including quick taps. Scroll the Wall, visit Scene, then return. Check Back, rotation, keyboard and resuming after backgrounding. Check the photo picker by selecting a non-sensitive test image and cancelling before saving. Test cancel separately.
4. In Profile → Notifications → Test campus, switch fictional people and try a match or Wall reply. Exit the simulator and check normal navigation. Nothing in the simulation should persist on reload.
5. Launch with airplane mode enabled. Reconnect and use Open AfterHours again. On a failed tab change, retry only the navigation. After an interrupted write, reload to see whether it succeeded before trying again.
6. Sign out. Test Back and relaunch. Protected screens should require sign-in. Check the existing iPhone Home Screen version separately. If finished, uninstall AfterHours Pilot on Android. This leaves the server and account unchanged.

## Release boundary

No Play release key, Play listing, App Store account or student access is required here. Never share a debug build or use owner credentials to onboard students. Before a college test, verify the APK on hardware, review authentication, abuse handling, data deletion and moderation with isolated test users, then prepare an independently signed release and a limited opt-in trial with explicit approval. Keep public registration closed throughout this milestone. Gradle files, APKs and signing material generated locally are ignored by Git.
