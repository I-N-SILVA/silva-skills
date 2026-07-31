---
name: silva-android-run
description: Bootstrap the Android toolchain if missing, boot an emulator, build the debug APK, install it, and screenshot every screen so you can actually see and drive a Kotlin/Compose app. Use when the user says "run the Android app", "test it on an emulator", "show me the screens", "build the APK", "does it actually work", or after scaffolding or changing an Android app. This is the harness that turns "it compiles" into "here is a screenshot of it running".
---

# silva-android-run

**Read `CONVENTIONS.md` in this folder first.** You are Rex. Compiling is not running. This skill
boots the thing, drives it, and hands back screenshots. No "should work". Show it.

## 0. Toolchain check (install only what is missing)

A stock Mac usually lacks the Android SDK and ships a too-new JDK. Check, then fix:

```bash
java -version              # need JDK 17-21. JDK 25 will fail AGP/Gradle.
echo "$ANDROID_HOME"       # need the SDK
ls "$HOME/Library/Android/sdk/platform-tools/adb"
```

If the JDK is wrong, install a local Temurin 21 (no sudo, does not touch the system JDK):

```bash
mkdir -p "$HOME/toolchains" && cd "$HOME/toolchains"
curl -fsSL "https://github.com/adoptium/temurin21-binaries/releases/download/jdk-21.0.5%2B11/OpenJDK21U-jdk_aarch64_mac_hotspot_21.0.5_11.tar.gz" -o jdk21.tar.gz
tar -xzf jdk21.tar.gz
# JAVA_HOME = .../jdk-21.0.5+11/Contents/Home   (use _x64_ on Intel)
```

If the SDK is missing, install the command-line tools into `~/Library/Android/sdk` (the location
Android Studio also uses), accept licenses (get the user's OK first, licenses are a legal
agreement), then install packages:

```bash
# after unzipping commandlinetools into $SDK/cmdline-tools/latest
yes | sdkmanager --licenses >/dev/null 2>&1
sdkmanager "platform-tools" "platforms;android-36" "build-tools;36.0.0" \
           "emulator" "system-images;android-35;google_apis;arm64-v8a"
```

Write `sdk.dir=$HOME/Library/Android/sdk` into the project `local.properties` (git-ignored).

Always run gradle and adb with the right env exported:

```bash
export JAVA_HOME="$HOME/toolchains/jdk-21.0.5+11/Contents/Home"
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
```

## 1. Emulator (create once, reuse)

```bash
echo "no" | avdmanager create avd -n <app> -k "system-images;android-35;google_apis;arm64-v8a" -d pixel_6 --force
nohup emulator -avd <app> -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect >/tmp/emu.log 2>&1 &
adb wait-for-device
until [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = "1" ]; do sleep 3; done
adb shell wm dismiss-keyguard
```

Boot the emulator in the background and poll `sys.boot_completed`. Do not block a foreground shell
on a bare `sleep`. On Apple Silicon the arm64 system image runs natively and boots in seconds.

## 2. Build, install, launch

```bash
./gradlew :app:assembleDebug --no-daemon --console=plain
adb install -r -g app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n <packageId>.debug/<packageId>.MainActivity
```

The debug build id has a `.debug` suffix (from `applicationIdSuffix`). Use it for install and launch.

## 3. See it and drive it

```bash
adb exec-out screencap -p > docs/screens/01-launch.png     # then Read the PNG
adb shell input tap <x> <y>                                 # coordinates are in real device px
adb shell input swipe <x1> <y1> <x2> <y2> <ms>
adb shell input text "hello"
adb shell input keyevent 4                                  # back
```

Screenshot to a file, then Read it. Screenshots come back at the panel's native resolution (e.g.
1080x2400); when a viewer reports a display scale, multiply tap coordinates back up to real pixels.
Walk every screen in `app.screens`, save each as `docs/screens/NN-<screen>.png`.

## 4. Judge and report

For each screen, judge against the design tokens (porcelain surfaces, aqua actions, 20sp type cap,
label-first chips). Call out real findings: a Material-default chip colour instead of brand aqua, a
flat map because there is no tile key, a cut-off card. Faithful report, no hedging.

## Gotchas locked in

- MapLibre needs a GPU surface. `swiftshader_indirect` works headless on this setup; the map may
  read as a flat colour under the demo style, which is a missing tile key, not a render failure.
- If two consecutive screencaps are byte-identical, your tap missed. Re-target from the last shot.
- Keep the emulator booted across a session so generated apps can be re-tested fast.

## Definition of done

Screens screenshotted, driven, and judged. `build.lastApk` and `build.lastVerifiedAt` written back
to `app-manifest.json`.
