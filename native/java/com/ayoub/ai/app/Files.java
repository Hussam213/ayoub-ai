package com.ayoub.ai.app;

import android.content.Context;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.provider.OpenableColumns;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * One attachment, ready to travel with a message. Pictures and PDFs go up as the file itself, so
 * the model reads the page instead of guessing from a name; text and Word documents are turned
 * into words on the phone, because that is all the model needs from them.
 */
final class Files {

    static final class Att {
        String name = "";
        String mime = "";
        long size;
        boolean image;
        boolean pdf;
        String data;      // base64 of the file, for pictures and PDFs
        String words;     // extracted text, for txt/md/csv/docx
        Bitmap thumb;
        String path = ""; // where the app kept a copy of it, once it was sent
    }

    /** The ceiling for one file: past this the turn stops fitting through the door. */
    private static final int MAX_BYTES = 6 * 1024 * 1024;
    private static final int MAX_WORDS = 14000;

    private Files() { }

    static Att read(Context c, Uri uri) {
        Att a = new Att();
        a.name = nameOf(c, uri);
        a.mime = String.valueOf(c.getContentResolver().getType(uri));
        byte[] raw = bytes(c, uri);
        if (raw == null) return null;
        a.size = raw.length;
        String mime = a.mime == null ? "" : a.mime;
        String lower = a.name.toLowerCase();
        a.image = mime.startsWith("image/");
        a.pdf = mime.equals("application/pdf") || lower.endsWith(".pdf");

        if (a.image || a.pdf) {
            a.data = android.util.Base64.encodeToString(raw, android.util.Base64.NO_WRAP);
            if (a.image) a.thumb = small(raw);
        } else if (lower.endsWith(".docx")) {
            a.words = docxText(raw);
        } else {
            a.words = new String(raw, java.nio.charset.Charset.forName("UTF-8"));
        }
        if (a.words != null && a.words.length() > MAX_WORDS) a.words = a.words.substring(0, MAX_WORDS);
        return a;
    }

    /** What the message carries to the server as words, under the file's own name. */
    static String words(Att a) {
        if (a == null || a.words == null || a.words.trim().length() == 0) return "";
        return "\n\n[" + a.name + "]\n" + a.words.trim();
    }

    static String size(long bytes) {
        if (bytes < 1024) return bytes + Lang.t(R.string.size_bytes);
        if (bytes < 1024 * 1024) return (bytes / 1024) + Lang.t(R.string.size_kb);
        return String.format(java.util.Locale.US, "%.1f", bytes / 1048576.0) + Lang.t(R.string.size_mb);
    }

    private static String nameOf(Context c, Uri uri) {
        String name = "";
        try {
            Cursor cur = c.getContentResolver().query(uri, null, null, null, null);
            if (cur != null) {
                int idx = cur.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (cur.moveToFirst() && idx >= 0) name = cur.getString(idx);
                cur.close();
            }
        } catch (Exception ignored) { }
        if (name == null || name.length() == 0) {
            String path = uri.getLastPathSegment();
            name = path == null ? Lang.t(R.string.file_word) : path.substring(path.lastIndexOf('/') + 1);
        }
        return name;
    }

    private static byte[] bytes(Context c, Uri uri) {
        InputStream in = null;
        try {
            in = c.getContentResolver().openInputStream(uri);
            if (in == null) return null;
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) {
                out.write(buf, 0, n);
                if (out.size() > MAX_BYTES) return null;
            }
            return out.toByteArray();
        } catch (Exception e) {
            return null;
        } finally {
            try { if (in != null) in.close(); } catch (Exception ignored) { }
        }
    }

    private static Bitmap small(byte[] raw) {
        try {
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inSampleSize = 4;
            return BitmapFactory.decodeByteArray(raw, 0, raw.length, o);
        } catch (Exception e) {
            return null;
        }
    }

    /**
     * Word documents are a zip with the words in one XML file, so the text comes out without a
     * library: unzip, keep the paragraph breaks, drop the tags.
     */
    private static String docxText(byte[] raw) {
        ZipInputStream zip = null;
        try {
            zip = new ZipInputStream(new java.io.ByteArrayInputStream(raw));
            ZipEntry e;
            while ((e = zip.getNextEntry()) != null) {
                if (!"word/document.xml".equals(e.getName())) continue;
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                int n;
                while ((n = zip.read(buf)) > 0) out.write(buf, 0, n);
                String xml = new String(out.toByteArray(), java.nio.charset.Charset.forName("UTF-8"));
                xml = xml.replaceAll("</w:p>", "\n");
                xml = xml.replaceAll("<w:tab[^>]*/>", "\t");
                xml = xml.replaceAll("<[^>]+>", "");
                xml = xml.replace("&amp;", "&").replace("&lt;", "<").replace("&gt;", ">")
                         .replace("&quot;", "\"").replace("&apos;", "'");
                return xml.trim();
            }
        } catch (Exception ignored) {
        } finally {
            try { if (zip != null) zip.close(); } catch (Exception ignored) { }
        }
        return "";
    }
}
