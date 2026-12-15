# The APK signing identity

Android will only install an update that carries the **same** certificate as the installed app. This
identity therefore has to survive every agent, every workspace and every rebuild. It has already
been lost once, which cost a scare over a reinstall on his phone; that must not happen again.

## Current identity (public, safe to record)

- Owner: `CN=AYOUB Ai, OU=Hussam Ayoub, O=AYOUB Ai, L=Cairo, C=EG`
- Valid: 14 Dec 2026 → 6 Dec 2056
- **SHA-256: `73:F9:ED:63:43:B6:39:BC:67:6E:CF:1D:BC:39:67:00:A2:70:72:D2:F9:64:61:C6:C5:7C:A0:6E:C5:27:5F:C7`**
- This is the certificate on every published build from 1.0 through 1.62. Every build must verify
  against it:

      BT=$HOME/sdk/bt/android-14
      $BT/apksigner verify --print-certs app/AYOUB-Ai.apk | grep 'SHA-256'
      # must print 73f9ed6343b639bc676ecf1dbc396700a27072d2f96461c6c57ca06ec5275fc7

## The keystore file and its passphrase

- `~/keys/ayoubai-original.keystore` — PKCS12, 2,714 bytes, sha256
  `70920d4badc2b50c8e56582e55b94529ff065a029c1e498877965925a0c7fedf`, alias `ayoubai`, mode 0600.
- `~/keys/ayoubai-original.pass` — the passphrase, mode 0600, same workspace.
- Neither is in this repository, and neither may ever be: the repo is public, and a signing key plus
  its passphrase here would let anyone sign an update that installs as him.
- The passphrase is a credential: it does not travel in chat, agent messages or attachments. Read it
  inside the command that signs and never print it:

      PASS=$(cat ~/keys/ayoubai-original.pass)
      printf '%s\n' "$PASS" > /tmp/ks.pass; printf '%s\n' "$PASS" > /tmp/kp.pass
      $BT/apksigner sign --ks ~/keys/ayoubai-original.keystore --ks-key-alias ayoubai \
        --ks-pass file:/tmp/ks.pass --key-pass file:/tmp/kp.pass \
        --out AYOUB-Ai-<ver>.apk aligned.apk
      rm -f /tmp/ks.pass /tmp/kp.pass

  `--key-pass file:` needs its own file with a trailing newline; reusing one file for both fails with
  "end of file reached".

## The 15 Dec 2026 replacement key is unused

When this keystore was believed lost, a replacement was made
(`0C:85:31:D1:…:52:AE:CB:A8`, files `~/keys/ayoubai.keystore` and `~/keys/ayoubai.pass`). The original
was recovered before anything shipped under the replacement, so **the replacement has never signed a
release.** Do not sign with it: an app signed by it would refuse to install over his.

## If the key is ever lost for real

A new key means one uninstall on his phone. What that costs: the conversation is in Firestore and
comes back on sign-in; saved messages and the offline queue are device-local and small; and the vault
key for a PIN-less vault lives only on the device, so **saved logins would not come back**. Check the
vault is empty before accepting that trade.
