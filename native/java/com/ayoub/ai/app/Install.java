package com.ayoub.ai.app;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;

/**
 * The update file: downloaded inside the app, checked against the published sha256, then handed
 * straight to the system installer. A download that fails, is cancelled or does not match leaves
 * nothing behind, and the old build keeps running.
 */
final class Install {

    static final int REQ_INSTALL = 32;

    interface Progress {
        void on(int percent);
        void failed(String line);
        void ready();
    }

    private Install() { }

    /** The finished file only ever exists at this name; a download in flight is a .part next to it. */
    private static File apk(Context c) { return new File(c.getCacheDir(), "aybo-update.apk"); }
    private static File part(Context c) { return new File(c.getCacheDir(), "aybo-update.apk.part"); }

    /** A checked file already sits in the cache, ready to hand to the installer. */
    static boolean hasChecked(Context c) { return apk(c).exists(); }

    /** Whether this Android will let Aybo open an installer at all. */
    static boolean allowed(Context c) {
        if (Build.VERSION.SDK_INT < 26) return true;
        try { return c.getPackageManager().canRequestPackageInstalls(); } catch (Throwable t) { return false; }
    }

    /** The exact page for Aybo, not the general list: he grants it once and comes back. */
    static void ask(Activity a) {
        if (Build.VERSION.SDK_INT < 26) return;
        try {
            Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + a.getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            a.startActivityForResult(i, REQ_INSTALL);
        } catch (Throwable t) {
            try { a.startActivityForResult(new Intent(Settings.ACTION_SECURITY_SETTINGS), REQ_INSTALL); } catch (Throwable t2) { }
        }
    }

    /** Downloads, verifies, and opens the installer. Never throws at the caller. */
    static void start(final Activity a, final String link, final String sha, final Progress p) {
        final Context c = a.getApplicationContext();
        new Thread(new Runnable() { @Override public void run() {
            HttpURLConnection h = null;
            FileOutputStream out = null;
            boolean ok = false;
            String why = "";
            try {
                File tmp = part(c);
                if (tmp.exists()) tmp.delete();
                h = (HttpURLConnection) new URL(link).openConnection();
                h.setConnectTimeout(15000);
                h.setReadTimeout(20000);
                h.setRequestProperty("Cache-Control", "no-cache");
                int code = h.getResponseCode();
                if (code != 200) { why = "http " + code; }
                else {
                    long total = h.getContentLength();
                    InputStream in = h.getInputStream();
                    out = new FileOutputStream(tmp);
                    byte[] buf = new byte[16 * 1024];
                    long got = 0;
                    int n, last = -1;
                    while ((n = in.read(buf)) > 0) {
                        out.write(buf, 0, n);
                        got += n;
                        int pct = total > 0 ? (int) (got * 100 / total) : -1;
                        if (pct != last) { last = pct; say(p, pct); }
                    }
                    out.flush();
                    out.close();
                    out = null;
                    String have = sha256(tmp);
                    if (sha != null && sha.length() == 64 && !sha.equalsIgnoreCase(have)) {
                        why = "sha " + have;
                    } else if (tmp.length() < 100000) {
                        why = "small " + tmp.length();
                    } else {
                        File done = apk(c);
                        if (done.exists()) done.delete();
                        ok = tmp.renameTo(done);
                        if (!ok) why = "rename";
                    }
                }
            } catch (Throwable t) {
                why = String.valueOf(t.getMessage());
            } finally {
                try { if (out != null) out.close(); } catch (Throwable t) { }
                if (h != null) h.disconnect();
                if (!ok) { try { part(c).delete(); } catch (Throwable t) { } }
            }
            final boolean good = ok;
            final String note = why;
            a.runOnUiThread(new Runnable() { @Override public void run() {
                if (good) {
                    if (p != null) p.ready();
                    open(a);
                } else if (p != null) {
                    p.failed(note);
                }
            }});
        }}).start();
    }

    private static void say(final Progress p, final int pct) {
        if (p == null) return;
        new Handler(Looper.getMainLooper()).post(new Runnable() { @Override public void run() { p.on(pct); }});
    }

    /** The system installer, for the file already verified in the app's own cache. */
    static void open(Activity a) {
        try {
            File f = apk(a);
            if (!f.exists()) return;
            Uri u = FileProvider.getUriForFile(a, a.getPackageName() + ".files", f);
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(u, "application/vnd.android.package-archive");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            a.startActivity(i);
        } catch (Throwable t) {
            // Nothing to install is not an error worth a screen: the line in the chat stays.
        }
    }

    static void clear(Context c) {
        try { apk(c).delete(); } catch (Throwable t) { }
        try { part(c).delete(); } catch (Throwable t) { }
    }

    private static String sha256(File f) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            InputStream in = new java.io.FileInputStream(f);
            byte[] buf = new byte[32 * 1024];
            int n;
            while ((n = in.read(buf)) > 0) md.update(buf, 0, n);
            in.close();
            StringBuilder sb = new StringBuilder();
            for (byte b : md.digest()) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (Throwable t) { return ""; }
    }
}
