# The APK signing identity

The app is signed with a self-signed key. Android will only install an update that carries the
**same** certificate, so this identity has to survive every agent and every workspace.

## Certificate (public, safe to record)

- Owner: `CN=AYOUB Ai, OU=Hussam Ayoub, O=AYOUB Ai, L=Cairo, C=EG`
- Valid: 14 Dec 2026 → 6 Dec 2056
- **SHA-256 fingerprint: `73:F9:ED:63:43:B6:39:BC:67:6E:CF:1D:BC:39:67:00:A2:70:72:D2:F9:64:61:C6:C5:7C:A0:6E:C5:27:5F:C7`**

Any build must verify against that fingerprint:

    apksigner verify --print-certs AYOUB-Ai-<ver>.apk | grep 'SHA-256'
    # must print 73f9ed6343b639bc676ecf1dbc396700a27072d2f96461c6c57ca06ec5275fc7

## The keystore file

`ayoubai.keystore` (PKCS12, 2,714 bytes, sha256 `70920d4badc2b50c8e56582e55b94529ff065a029c1e498877965925a0c7fedf`),
alias `ayoubai`. It is deliberately **not** in this repository: this repo is public, and a signing
key with its passphrase in a public repo would let anyone sign an update as him.

## The passphrase

It is a credential and does not travel in chat messages, agent messages or attachments. Get it from
the user through a vault request link, then sign:

    apksigner sign --ks ayoubai.keystore --ks-pass pass:<pass> --key-pass pass:<pass> \
      --ks-key-alias ayoubai --out AYOUB-Ai-<ver>.apk al.apk

`keytool` refuses an empty password on this keystore (`New password must be at least 6 characters`),
so "the file alone is the credential" is not an option here.

## If the passphrase is ever lost

A new key means one uninstall on his phone. What that costs today: the conversation is in Firestore
and comes back on sign-in; saved messages and the offline queue are device-local and small; and the
vault key for a PIN-less vault lives only on the device, so **saved logins would not come back** —
check the vault is empty before accepting that trade.
