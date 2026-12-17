package com.ayoub.ai.app;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;

/**
 * What the app keeps on the phone: the files he sends and the pictures the app draws, so an old
 * conversation still shows its cards and pictures after a restart. The store is capped, and the app
 * never deletes anything by itself: when the cap is reached he is asked first.
 */
final class Keep {

    /** 200 MB for everything kept. A picture is downscaled first, so this holds a lot of them. */
    static final long CAP = 200L * 1024 * 1024;

    private Keep() { }

    static File dir(Context c) {
        File d = new File(c.getFilesDir(), "kept");
        if (!d.exists()) d.mkdirs();
        return d;
    }

    private static String safe(String s) {
        if (s == null) return "file";
        String t = s.replaceAll("[^A-Za-z0-9._-]", "_");
        if (t.length() > 60) t = t.substring(t.length() - 60);
        return t.length() == 0 ? "file" : t;
    }

    /** Stores the bytes of one attachment and returns the path kept in the conversation. */
    static String save(Context c, String convId, byte[] raw, String name) {
        if (raw == null || raw.length == 0) return "";
        try {
            File f = new File(dir(c), safe(convId) + "_" + System.currentTimeMillis() + "_" + safe(name));
            FileOutputStream out = new FileOutputStream(f);
            out.write(raw);
            out.close();
            return f.getAbsolutePath();
        } catch (Exception e) { return ""; }
    }

    /** A picture as it will be kept: downscaled and JPEG when it is bigger than a phone needs. */
    static byte[] shrink(byte[] raw) {
        if (raw == null || raw.length == 0) return null;
        try {
            Bitmap bm = BitmapFactory.decodeByteArray(raw, 0, raw.length);
            if (bm == null) return raw;
            int max = 1600;
            if (bm.getWidth() <= max && bm.getHeight() <= max && raw.length <= 900 * 1024) return raw;
            float scale = Math.min(1f, Math.min((float) max / bm.getWidth(), (float) max / bm.getHeight()));
            Bitmap small = Bitmap.createScaledBitmap(bm,
                Math.max(1, Math.round(bm.getWidth() * scale)), Math.max(1, Math.round(bm.getHeight() * scale)), true);
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            small.compress(Bitmap.CompressFormat.JPEG, 82, bo);
            return bo.toByteArray();
        } catch (Exception e) { return raw; }
    }

    static byte[] bytes(String path) {
        if (path == null || path.length() == 0) return null;
        try {
            File f = new File(path);
            if (!f.exists() || f.length() == 0) return null;
            byte[] raw = new byte[(int) f.length()];
            InputStream in = new java.io.FileInputStream(f);
            int off = 0, n;
            while (off < raw.length && (n = in.read(raw, off, raw.length - off)) > 0) off += n;
            in.close();
            return off == raw.length ? raw : null;
        } catch (Exception e) { return null; }
    }

    static boolean exists(String path) { return bytes(path) != null; }

    /** How much is kept right now. */
    static long total(Context c) {
        long sum = 0;
        File[] all = dir(c).listFiles();
        if (all != null) for (File f : all) sum += f.length();
        return sum;
    }

    /** Whether one more file of this size still fits. A file bigger than the whole cap never does. */
    static boolean fits(Context c, long size) {
        return size > 0 && size <= CAP && total(c) + size <= CAP;
    }

    /** Makes room for one more file, oldest first. Only ever called after he said yes. */
    static void trimTo(Context c, long size) {
        try {
            File[] all = dir(c).listFiles();
            if (all == null) return;
            long total = 0;
            for (File f : all) total += f.length();
            if (total + size <= CAP) return;
            java.util.Arrays.sort(all, new java.util.Comparator<File>() {
                @Override public int compare(File a, File b) { return Long.compare(a.lastModified(), b.lastModified()); }
            });
            for (File f : all) {
                if (total + size <= CAP) break;
                long len = f.length();
                if (f.delete()) total -= len;
            }
        } catch (Exception ignored) { }
    }

    static void clear(Context c) {
        try {
            File[] all = dir(c).listFiles();
            if (all != null) for (File f : all) f.delete();
        } catch (Exception ignored) { }
    }

    /** A conversation taking its files with it. */
    static void clearConv(Context c, String convId) {
        try {
            String prefix = safe(convId) + "_";
            File[] all = dir(c).listFiles();
            if (all != null) for (File f : all) if (f.getName().startsWith(prefix)) f.delete();
        } catch (Exception ignored) { }
    }
}
