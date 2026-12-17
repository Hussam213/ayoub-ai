# AYOUB Ai — native Android app

The same account, the same server (`POST https://ayoub-ai-wa.vercel.app/api/appchat`), the same
streaming contract as the web app, in native Java views. No WebView anywhere in the UI: the chat,
the sign-in screen, the vault, settings and the about screen are ordinary Android layouts.

- Package `com.ayoub.ai.app` (installs beside the WebView build, which stays on `com.ayoub.ai`).
- `minSdk 24`, `targetSdk 34`, Java 8 source, no AndroidX, no third-party libraries.
- Signed with the same key as the WebView app (`CN=AYOUB Ai`, SHA-256 `73:f9:ed:63…:c5:27:5f:c7`).
- Frosted chrome: `Frost.java` blurs what scrolls behind the header and the composer on Android 12+
  (`RenderEffect`), and draws the translucent cream scrim everywhere else.

## Build (no Gradle needed)

```sh
BT=$ANDROID_HOME/build-tools/<ver>; PLAT=$ANDROID_HOME/platforms/android-34/android.jar
rm -rf out && mkdir -p out/flat out/gen out/cls
$BT/aapt2 compile --dir res -o out/flat
$BT/aapt2 link -o out/base.apk -I $PLAT --manifest AndroidManifest.xml --java out/gen \
    --min-sdk-version 24 --target-sdk-version 34 out/flat/*.flat
javac -encoding UTF-8 -source 8 -target 8 -bootclasspath $PLAT -d out/cls $(find java out/gen -name '*.java')
$BT/d8 --min-api 24 --lib $PLAT --output out $(find out/cls -name '*.class')
cp out/base.apk out/app.apk && (cd out && zip -q app.apk classes.dex)
$BT/zipalign -f -p 4 out/app.apk out/aligned.apk
$BT/apksigner sign --ks <keystore> --out out/ayoub-native.apk out/aligned.apk
```

Note: the package path is `com.ayoub.ai.app`, not `...native` — `native` is a Java keyword and
breaks javac.

## Screens

`SignInActivity` (first run only) → `MainActivity` (chat, streaming, images, mic, model chip,
bottom nav) → `VaultActivity`, `SettingsActivity`, `AboutActivity`, each with a back button.

The vault stores a site and the account name only, never a password: the server's browser signs in
with the account that is already saved there.
