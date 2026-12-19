# Sitr: the APK signing identity

Android only installs an update that carries the **same** certificate as the installed app, so this
identity has to survive every agent and every rebuild. Sitr is a separate app from Aybo and Hyper
Shell and has its own key; never sign Sitr with the Aybo key or the reverse.

## Current identity (public, safe to record)

- Owner: `CN=Hussam Ayoub, OU=Sitr, O=Sitr, L=Cairo, C=EG`
- Created: 19 Dec 2026, valid 12,000 days
- **SHA-256: `E7:2F:9D:8C:6C:A6:D9:EE:48:95:26:2B:CE:16:76:0D:DB:29:9C:79:EF:33:F4:D2:0C:BC:4E:00:DB:50:D4:6C`**
- Every published Sitr build must verify against it:

      BT=$HOME/android/android-14
      $BT/apksigner verify --print-certs Sitr.apk | grep SHA-256
      # must print e72f9d8c6ca6d9ee4895262bce16760ddb299c79ef33f4d20cbc4e00db50d46c

## Keystore and passphrase

- `~/keys/sitr-release.keystore`: PKCS12, 2,676 bytes, alias `sitr`, mode 0600.
- `~/keys/sitr-release.pass`: the passphrase, mode 0600, same workspace.
- Neither belongs in this repository: the repo is public, and a key plus its passphrase here would
  let anyone sign an update that installs as him. Read the passphrase inside the signing command and
  never print it:

      PASS=$(cat ~/keys/sitr-release.pass)
      $BT/apksigner sign --ks ~/keys/sitr-release.keystore --ks-key-alias sitr \
        --ks-pass env:KS_PASS --key-pass env:KS_PASS --out Sitr.apk aligned.apk   # with KS_PASS="$PASS"

- If the key is lost, a new one means one uninstall on his phone; the app has no server data, so the
  only loss is his PIN and his list of locked apps.

## How the build is made (no Gradle)

    ~/apps/sitr/build.sh     # aapt2 -> javac -> d8 -> zipalign -> apksigner
