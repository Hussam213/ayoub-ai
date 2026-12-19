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

1.1.0 adds:

- Screen off clears the unlocked state (ACTION_SCREEN_OFF), and the grace period applies only when moving
  straight from one locked app to another, never after leaving to the launcher.
- A decoy cover: the lock screen can show a plausible "app has stopped" card or a blank loading screen
  instead of the padlock; the real unlock appears after a long press or five taps on the icon.
- Guest mode: a switch that also locks every app marked private (long-press a row to mark it).
- Hide the launcher icon (activity-alias .Launcher disabled). Ways back: the Sitr Quick Settings tile,
  dialing *#*#7487#*#*, or Android Settings > Accessibility > Sitr > Settings.
- A local log of failed unlock attempts with timestamps, shown in Settings after unlocking.
- Front-camera photo on a failed unlock (Capture.java, Camera2 with an ImageReader and no preview
  surface). One shot per failed PIN and one per lock session after a failed biometric; the file lands in
  files/shots and the attempt is logged with its timestamp. Camera permission is requested from the
  settings row, the feature stays off if it is refused, and the app works without it. Photos are pruned
  by the retention setting (7/30/90/365 days) and only ever shown in Settings, behind the unlock.
- Warm brown palette.

1.1.1 adds the persistence stack and the health line:

- Battery: `Power.exempt` reads `PowerManager.isIgnoringBatteryOptimizations` live; the row fires
  ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, then the optimization list, then the app info page.
- Autostart: `Power.openAutostart` tries the OEM components it knows (Transsion/XOS, MediaTek, ColorOS,
  MIUI, EMUI, One UI) and falls back to the app info page. Nothing is hardcoded to resolve.
- `KeeperService`: a foreground service with an IMPORTANCE_MIN notification that refreshes every minute
  and states whether the accessibility service is on. Toggle in settings, default on, POST_NOTIFICATIONS
  requested when it is switched on. `BootReceiver` restarts it after a reboot.
1.1.2 fixes the lock appearing late:

- The cover window is created once in onServiceConnected and added synchronously on the event thread, so
  the screen is hidden before the lock activity is even launched; the activity is only what draws the
  card behind it. The cover is removed when LockActivity resumes.
- `Usage.foreground` polls the real foreground package every 400 ms through UsageStatsManager when the
  user grants usage access, as a second detector for ROMs that deliver the window event late.
- Settings has a "test the lock screen" row and an in-memory event log (Diag) showing every package the
  service saw, with the cover and start timings.

- Dashboard health card: accessibility, battery exemption, autostart (unknown), keeper, each on/off, with
  a plain line for what is missing. No screen claims the lock cannot be stopped.
