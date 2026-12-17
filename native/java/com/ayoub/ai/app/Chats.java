package com.ayoub.ai.app;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;

/**
 * Conversations on this device. One small JSON file, written the moment a message lands, so a
 * conversation survives the app being closed, the phone dying or the process being killed.
 * Text only: an image answer is not worth the megabytes, and nothing leaves the phone.
 */
final class Chats {

    static final class Conv {
        String id = "";
        String title = "";
        long at;
        boolean pin, fav;
        final List<String[]> msgs = new ArrayList<String[]>();   // {role, text, time}

        /** What the list shows when nobody has renamed it. */
        String label(Context c) {
            return title.length() > 0 ? title : c.getString(R.string.conv_untitled);
        }
    }

    private static final String FILE = "chats.json";

    private Chats() { }

    // ---- reading ------------------------------------------------------------

    private static JSONObject read(Context c) {
        File f = new File(c.getFilesDir(), FILE);
        if (!f.exists()) return new JSONObject();
        BufferedReader r = null;
        try {
            r = new BufferedReader(new InputStreamReader(new FileInputStream(f), "UTF-8"));
            StringBuilder b = new StringBuilder();
            String line;
            while ((line = r.readLine()) != null) b.append(line);
            return new JSONObject(b.toString());
        } catch (Exception e) {
            return new JSONObject();
        } finally {
            try { if (r != null) r.close(); } catch (Exception ignored) { }
        }
    }

    private static void write(Context c, JSONObject o) {
        OutputStreamWriter w = null;
        try {
            File tmp = new File(c.getFilesDir(), FILE + ".tmp");
            w = new OutputStreamWriter(new FileOutputStream(tmp), "UTF-8");
            w.write(o.toString());
            w.close();
            w = null;
            File dst = new File(c.getFilesDir(), FILE);
            if (!tmp.renameTo(dst)) {
                // Rename can fail if the destination is locked; the content still has to land.
                FileOutputStream out = new FileOutputStream(dst);
                out.write(o.toString().getBytes("UTF-8"));
                out.close();
                tmp.delete();
            }
        } catch (Exception e) {
            // A full disk must never take the chat down with it.
        } finally {
            try { if (w != null) w.close(); } catch (Exception ignored) { }
        }
    }

    static String current(Context c) {
        return read(c).optString("current", "");
    }

    static void setCurrent(Context c, String id) {
        JSONObject o = read(c);
        try { o.put("current", id); } catch (Exception ignored) { }
        write(c, o);
    }

    static Conv get(Context c, String id) {
        JSONArray arr = read(c).optJSONArray("convs");
        if (arr == null) return null;
        for (int i = 0; i < arr.length(); i++) {
            JSONObject o = arr.optJSONObject(i);
            if (o != null && id.equals(o.optString("id"))) return conv(o);
        }
        return null;
    }

    /** Pinned first, then the favourites, then the newest — which is the order the list shows. */
    static List<Conv> all(Context c) {
        List<Conv> out = new ArrayList<Conv>();
        JSONArray arr = read(c).optJSONArray("convs");
        if (arr != null) {
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.optJSONObject(i);
                if (o == null) continue;
                Conv cv = conv(o);
                if (!cv.msgs.isEmpty()) out.add(cv);
            }
        }
        Collections.sort(out, new Comparator<Conv>() {
            @Override public int compare(Conv a, Conv b) {
                if (a.pin != b.pin) return a.pin ? -1 : 1;
                if (a.fav != b.fav) return a.fav ? -1 : 1;
                return a.at == b.at ? 0 : (a.at > b.at ? -1 : 1);
            }
        });
        return out;
    }

    /** Titles and message text, so an old conversation is found by what was said in it. */
    static List<Conv> search(Context c, String words) {
        String needle = words == null ? "" : words.trim();
        List<Conv> all = all(c);
        if (needle.length() == 0) return all;
        List<Conv> out = new ArrayList<Conv>();
        for (Conv cv : all) {
            if (cv.title.contains(needle)) { out.add(cv); continue; }
            for (String[] m : cv.msgs) {
                if (m.length > 1 && m[1].contains(needle)) { out.add(cv); break; }
            }
        }
        return out;
    }

    private static Conv conv(JSONObject o) {
        Conv c = new Conv();
        c.id = o.optString("id", "");
        c.title = o.optString("title", "");
        c.at = o.optLong("at", 0L);
        c.pin = o.optBoolean("pin", false);
        c.fav = o.optBoolean("fav", false);
        JSONArray ms = o.optJSONArray("msgs");
        if (ms != null) {
            for (int i = 0; i < ms.length(); i++) {
                JSONObject m = ms.optJSONObject(i);
                if (m == null) continue;
                c.msgs.add(new String[] { m.optString("r", "user"), m.optString("t", ""), m.optString("ts", ""), m.optString("a", "") });
            }
        }
        return c;
    }

    private static JSONObject json(Conv c) {
        JSONObject o = new JSONObject();
        try {
            o.put("id", c.id);
            o.put("title", c.title);
            o.put("at", c.at);
            o.put("pin", c.pin);
            o.put("fav", c.fav);
            JSONArray ms = new JSONArray();
            for (String[] m : c.msgs) {
                JSONObject j = new JSONObject();
                j.put("r", m[0]);
                j.put("t", m[1]);
                j.put("ts", m.length > 2 ? m[2] : "");
                if (m.length > 3 && m[3] != null && m[3].length() > 0) j.put("a", m[3]);
                ms.put(j);
            }
            o.put("msgs", ms);
        } catch (Exception ignored) { }
        return o;
    }

    // ---- writing ------------------------------------------------------------

    /** A new, empty conversation, already current: the chat screen always has somewhere to write. */
    static String start(Context c) {
        JSONObject root = read(c);
        String cur = root.optString("current", "");
        JSONArray have = root.optJSONArray("convs");
        if (cur.length() > 0 && have != null) {
            for (int i = 0; i < have.length(); i++) {
                JSONObject o = have.optJSONObject(i);
                if (o == null || !cur.equals(o.optString("id"))) continue;
                JSONArray ms = o.optJSONArray("msgs");
                if (ms == null || ms.length() == 0) return cur;   // still blank: keep it
                break;
            }
        }
        String id = "c" + System.currentTimeMillis();
        Conv conv = new Conv();
        conv.id = id;
        conv.at = System.currentTimeMillis();
        JSONArray arr = root.optJSONArray("convs");
        if (arr == null) arr = new JSONArray();
        arr.put(json(conv));
        try {
            root.put("convs", arr);
            root.put("current", id);
        } catch (Exception ignored) { }
        write(c, root);
        return id;
    }

    static void append(Context c, String id, String role, String text) {
        append(c, id, role, text, "");
    }

    /** The same, carrying what the message kept on the phone: its files or its picture. */
    static void append(Context c, String id, String role, String text, String att) {
        if (id == null || id.length() == 0 || text == null || text.length() == 0) return;
        JSONObject root = read(c);
        JSONArray arr = root.optJSONArray("convs");
        if (arr == null) return;
        boolean found = false;
        for (int i = 0; i < arr.length(); i++) {
            JSONObject o = arr.optJSONObject(i);
            if (o == null || !id.equals(o.optString("id"))) continue;
            found = true;
            Conv conv = conv(o);
            conv.msgs.add(new String[] { role, text, clock(), att == null ? "" : att });
            conv.at = System.currentTimeMillis();
            if ("user".equals(role) && conv.title.length() == 0) conv.title = title(text);
            try { arr.put(i, json(conv)); } catch (Exception ignored) { }
            break;
        }
        if (!found) return;
        write(c, root);
    }

    /** Keeps the first n messages and drops the rest, which is what editing a message does. */
    static void truncate(Context c, String id, int keep) {
        JSONObject root = read(c);
        JSONArray arr = root.optJSONArray("convs");
        if (arr == null) return;
        for (int i = 0; i < arr.length(); i++) {
            JSONObject o = arr.optJSONObject(i);
            if (o == null || !id.equals(o.optString("id"))) continue;
            JSONArray ms = o.optJSONArray("msgs");
            if (ms == null) return;
            JSONArray keepArr = new JSONArray();
            for (int k = 0; k < ms.length() && k < keep; k++) keepArr.put(ms.optJSONObject(k));
            try { o.put("msgs", keepArr); o.put("at", System.currentTimeMillis()); } catch (Exception ignored) { }
            break;
        }
        write(c, root);
    }

    static void rename(Context c, String id, String title) {
        update(c, id, new Edit() { @Override public void on(Conv cv) { cv.title = title.trim(); } });
    }

    /** Everything gone, on purpose: the file itself, and the conversation he was in. */
    static void wipe(Context c) {
        File f = new File(c.getFilesDir(), FILE);
        f.delete();
        new File(c.getFilesDir(), FILE + ".tmp").delete();
    }

    static void delete(Context c, String id) {
        JSONObject root = read(c);
        JSONArray arr = root.optJSONArray("convs");
        if (arr == null) return;
        JSONArray keep = new JSONArray();
        for (int i = 0; i < arr.length(); i++) {
            JSONObject o = arr.optJSONObject(i);
            if (o != null && !id.equals(o.optString("id"))) keep.put(o);
        }
        try {
            root.put("convs", keep);
            if (id.equals(root.optString("current", ""))) root.put("current", "");
        } catch (Exception ignored) { }
        write(c, root);
    }

    static void togglePin(Context c, String id) {
        update(c, id, new Edit() { @Override public void on(Conv cv) { cv.pin = !cv.pin; } });
    }

    static void toggleFav(Context c, String id) {
        update(c, id, new Edit() { @Override public void on(Conv cv) { cv.fav = !cv.fav; } });
    }

    private interface Edit { void on(Conv cv); }

    private static void update(Context c, String id, Edit edit) {
        JSONObject root = read(c);
        JSONArray arr = root.optJSONArray("convs");
        if (arr == null) return;
        for (int i = 0; i < arr.length(); i++) {
            JSONObject o = arr.optJSONObject(i);
            if (o == null || !id.equals(o.optString("id"))) continue;
            Conv cv = conv(o);
            edit.on(cv);
            try { arr.put(i, json(cv)); } catch (Exception ignored) { }
            break;
        }
        write(c, root);
    }

    /** The line the list shows: his own words, cut where they stop being a title. */
    private static String title(String text) {
        String t = text.replace('\n', ' ').trim();
        if (t.length() > 44) t = t.substring(0, 44).trim() + "…";
        return t;
    }

    private static String clock() {
        java.util.Calendar c = java.util.Calendar.getInstance();
        int h = c.get(java.util.Calendar.HOUR_OF_DAY);
        int h12 = h % 12;
        if (h12 == 0) h12 = 12;
        return h12 + ":" + String.format("%02d", c.get(java.util.Calendar.MINUTE)) + " " + (h < 12 ? Lang.t(R.string.time_am) : Lang.t(R.string.time_pm));
    }
}
