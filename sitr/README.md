# Sitr (سِتر): app lock

Locks the apps he chooses and covers them with a glass lock screen until a fingerprint, face or
4-digit PIN unlocks them. No root, no internet permission, nothing leaves the phone.

- Install: https://hussam213.github.io/ayoub-ai/sitr/
- APK: https://hussam213.github.io/ayoub-ai/sitr/Sitr.apk
- Feed: https://hussam213.github.io/ayoub-ai/sitr/version.json

Source lives in the agent workspace at `~/apps/sitr` (AndroidManifest, res/, java/com/hussam/sitr,
build.sh). How it works:

- `LockerAccessibilityService` listens for `TYPE_WINDOW_STATE_CHANGED`. When a locked package comes to
  the foreground it drops a full-screen `TYPE_ACCESSIBILITY_OVERLAY` cover immediately (so the app's
  content is never visible) and starts `LockActivity` on top.
- `LockActivity` is translucent, `FLAG_SECURE`, excluded from recents, and asks for
  `BiometricPrompt` (BIOMETRIC_WEAK, so face works where the device exposes it) with the app's own PIN
  as fallback. Back does nothing but go home; the lock is never dismissed without authentication.
- The PIN is PBKDF2-HMAC-SHA256, 60,000 iterations, 16-byte random salt, stored locally only.
- Forgetting the PIN is recoverable with a biometric check (then a new PIN) or by clearing the app
  data; there is no guessable security question.
- Settings, the dialer, system UI, the launcher, Hyper Shell and Sitr itself are never lockable.
