# The APK signing identity

The app is signed with a self-signed key. Android will only install an update that carries the
**same** certificate, so this identity has to survive every agent and every workspace.

## Current certificate (public, safe to record)

- Owner: `CN=AYOUB Ai, OU=Hussam Ayoub, O=AYOUB Ai, L=Cairo, C=EG`
- Valid: 15 Dec 2026 → 2 May 2054
- **SHA-256: `0C:85:31:D1:3F:98:6F:74:C2:C9:5E:B3:3B:F2:51:29:6A:B5:40:1B:FB:2A:6B:D4:66:51:64:33:52:AE:CB:A8`**

Any build must verify against that fingerprint:

    apksigner verify --print-certs AYOUB-Ai-<ver>.apk | grep 'SHA-256'

## The keystore file and its passphrase

- Keystore: `~/keys/ayoubai.keystore` (PKCS12, 2,714 bytes, mode 0600), alias `ayoubai`, in the build
  workspace. It is deliberately **not** in this repository: the repo is public, and a signing key
  with its passphrase here would let anyone sign an update as him.
- Passphrase: `~/keys/ayoubai.pass` (mode 0600), same workspace. Read it with
  `PASS=$(cat ~/keys/ayoubai.pass)`; never print it, never put it in a message, a commit or a chat.
- If the workspace is ever replaced, the two files go with it: move them together, and never let one
  travel without the other.

## The key changed on 15 Dec 2026

Versions up to **1.60 (code 61)** were signed with the earlier key
(`73:F9:ED:63:43:B6:39:BC:67:6E:CF:1D:BC:39:67:00:A2:70:72:D2:F9:64:61:C6:C5:7C:A0:6E:C5:27:5F:C7`,
keystore sha256 `70920d4b…7fedf`) that lived only in a previous agent's throwaway workspace. From
**1.61 (code 62)** onward the app is signed with the key above.

Consequence, and it is the reason he had to do one manual step: Android will not install an APK
signed with a different key over an existing install (`INSTALL_FAILED_UPDATE_INCOMPATIBLE`), so
moving from 1.60 to 1.61+ needed **one uninstall and reinstall**. The uninstall cleared app-local
state (drafts, the offline queue, saved site session cookies, the vault's device key, the theme);
Firestore data, chat history and settings came back on sign-in.

From 1.61 onward updates install normally again, in-app, because the key is stable and recorded here.

## Verifying a build

    BT=$HOME/sdk/bt/android-14
    $BT/apksigner verify --print-certs app/AYOUB-Ai.apk | head -3
    $BT/aapt2 dump badging app/AYOUB-Ai.apk | head -1
    sha256sum app/AYOUB-Ai.apk        # must equal app/version.json "sha256"
