package com.ayoub.ai.app;

import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * The published build, checked quietly. A newer one puts a single slim line at the top of the chat
 * with a download action. Anything that goes wrong on the way is silence, never an error, and
 * nothing here can block the chat or the sign-in screen.
 */
final class Update {
    static final String VERSION = "https://hussam213.github.io/ayoub-ai/native/version.json";
    private static volatile boolean dismissed;
    private static volatile int known;          // the published code, once fetched in this process
    private static volatile String apk = "";
    private static volatile String sha = "";   // the published hash, checked before anything is installed

    private static final String CHANNEL = "updates";
    static final int REQ_NOTIFY = 31;

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("ayoub", Context.MODE_PRIVATE);
    }

    static boolean dismissed() { return dismissed; }

    /** Pins the answer so a render never waits on the network. Tests only. */
    static void pin(int code, String link) { known = code; apk = link == null ? "" : link; sha = ""; }

    static void dismiss() { dismissed = true; }

    /** Dismissing the line also silences the notification for that version. */
    static void dismissVersion(Context c, int code) {
        dismissed = true;
        if (code > 0) prefs(c).edit().putInt("dismissedCode", code).apply();
    }

    // ---- the notification --------------------------------------------------
    // One per version, only when the switch is on and the system allows it. A refusal is not an
    // error and never repeats: the line in the chat carries on doing the job on its own.

    static boolean notesOn(Context c) { return prefs(c).getBoolean("notes", true); }
    static void setNotes(Context c, boolean on) { prefs(c).edit().putBoolean("notes", on).apply(); }

    static boolean systemAllows(Context c) {
        if (Build.VERSION.SDK_INT >= 33
            && c.checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) return false;
        try {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            return nm != null && nm.areNotificationsEnabled();
        } catch (Throwable t) { return false; }
    }

    static void maybeNotify(Activity a, int code, String link) {
        if (code <= 0 || link == null || link.length() == 0) return;
        SharedPreferences p = prefs(a);
        if (!p.getBoolean("notes", true)) return;
        if (code <= p.getInt("notifiedCode", 0)) return;
        if (code <= p.getInt("dismissedCode", 0)) return;
        if (Build.VERSION.SDK_INT >= 33
            && a.checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
            // Asked for at the moment it is first needed, never on launch, and only once.
            if (!p.getBoolean("askedNotify", false)) {
                p.edit().putBoolean("askedNotify", true).apply();
                a.requestPermissions(new String[] { "android.permission.POST_NOTIFICATIONS" }, REQ_NOTIFY);
            }
            return;
        }
        if (!systemAllows(a)) return;
        post(a);
        p.edit().putInt("notifiedCode", code).apply();
    }

    private static void post(Activity a) {
        try {
            NotificationManager nm = (NotificationManager) a.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CHANNEL) == null) {
                NotificationChannel ch = new NotificationChannel(CHANNEL,
                    a.getString(R.string.channel_updates), NotificationManager.IMPORTANCE_DEFAULT);
                ch.setShowBadge(false);
                nm.createNotificationChannel(ch);
            }
            Intent open = new Intent(a, MainActivity.class);
            open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent pi = PendingIntent.getActivity(a, 0, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            Notification.Builder b = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(a, CHANNEL) : new Notification.Builder(a);
            b.setSmallIcon(R.drawable.ic_note)
             .setContentTitle(a.getString(R.string.note_title))
             .setContentText(a.getString(R.string.note_body))
             .setContentIntent(pi)
             .setAutoCancel(true);
            nm.notify(1001, b.build());
        } catch (Throwable t) { }
    }

    interface Got { void on(int code, String apk); }

    static String sha() { return sha; }

    /** Fetched once per process, off the main thread, on a short leash. */
    static void check(final Context c, final Got got) {
        if (known > 0) {
            if (got != null) got.on(known, apk);
            return;
        }
        new Thread(new Runnable() { @Override public void run() {
            HttpURLConnection h = null;
            int code = 0;
            String link = "";
            String published = "";
            try {
                h = (HttpURLConnection) new URL(VERSION).openConnection();
                h.setConnectTimeout(6000);
                h.setReadTimeout(6000);
                h.setRequestProperty("Cache-Control", "no-cache");
                if (h.getResponseCode() == 200) {
                    BufferedReader r = new BufferedReader(new InputStreamReader(h.getInputStream(), "UTF-8"));
                    StringBuilder b = new StringBuilder();
                    String l;
                    while ((l = r.readLine()) != null) b.append(l);
                    r.close();
                    JSONObject j = new JSONObject(b.toString());
                    code = j.optInt("versionCode", 0);
                    link = j.optString("apk", "");
                    published = j.optString("sha256", "");
                }
            } catch (Throwable t) {
                // A check that fails is not news: nothing is said about it, ever.
            } finally {
                if (h != null) h.disconnect();
            }
            if (code > 0) { known = code; apk = link; sha = published; }
            final int fCode = code;
            final String fLink = link;
            if (got != null) {
                new Handler(Looper.getMainLooper()).post(new Runnable() { @Override public void run() {
                    got.on(fCode, fLink);
                }});
            }
        }}).start();
    }

    static int installed(Context c) {
        try { return c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionCode; }
        catch (Exception e) { return 0; }
    }

    static void open(Context c, String link) {
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(link));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            c.startActivity(i);
        } catch (Throwable t) { }
    }
}
