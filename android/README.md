# Android APK wrapper

The APK bundles the current Swords of the Spirit Flooring Office HTML, CSS, and JavaScript under a native Android WebView. It can open the workspace without a network connection after installation; saved records are isolated in this APK’s app storage on that phone. It does not automatically copy data from Chrome or another browser.

Google Drive sync and Gmail integration are paused in both the APK and hosted browser build. The APK and browser keep separate local workspaces on the phone.

The generated APK is a debug-signed sideload package targeting Android 15/API 35, not a Play Store release. Android may ask the owner to allow installation from the app used to download the file. This workspace has no attached Android phone/emulator, so the APK can be build-verified here but cannot be physically installed or exercised on the owner’s phone. Updates must be signed with the same key as the installed APK.

To build on Linux with Java 17 or later, Android platforms 28 and 35, build-tools 35.0.0, and the `aapt` command available:

```sh
ANDROID_SDK_ROOT=/path/to/android-sdk ./android/build-apk.sh
```

The APK targets API 35 and uses API 35 for Java/DEX compilation. The API 28 platform is used only with system `aapt` for resource packaging because that ARM-native packager cannot read newer SDK resource tables; the official build-tools AAPT binary is x86-64 and cannot execute on this ARM64 workspace. This side-load build is for device evaluation, not a Play Store release.
