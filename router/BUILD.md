# Building the router app

Sources: `/workspace/routerapp` in the build workspace (src/com/ayoub/router/{core,app}, assets/login.js,
res/, AndroidManifest.xml, build.sh). No Gradle, no paid services.

1. Toolchain: build-tools 34 (`sdk/android-14`: aapt2, d8, apksigner, zipalign), platform 35
   (`sdk/android-35/android.jar`), JDK 17.
2. `./build.sh <versionName> <versionCode>` -> `dist/router-<version>.apk`, signed with `keystore.jks`.
3. Tests (run before publishing):
   - `javac` core -> `build/core`, then `java -cp ... SelfTest` (test/SelfTest.java + test/Mocks.java):
     61 checks against in-process fake routers (TP-Link old/luci, Tenda, Huawei, generic), an FTP server and
     a web file listing.
   - `node test/login_test.js` (needs `npm install jsdom` in test/): 11 checks on the exact
     `assets/login.js` the app ships, including "password never appears in the page source".
4. Publish: copy the APK + version.json + index.html to `router/` in this repo and push.
   The app reads `https://hussam213.github.io/ayoub-ai/router/version.json`.
