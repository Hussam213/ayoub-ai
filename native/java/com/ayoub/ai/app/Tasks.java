package com.ayoub.ai.app;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The task records: what the assistant really did on a site, held on the server so the screen and
 * the work share one list. The only thing this app writes here is the fact that he opened a page,
 * which is a task he asked for like any other.
 *
 * Nothing in this class ever invents a row. When the server cannot be reached the list is null and
 * the screen says so; the last list it did get is kept so the screen is not blank meanwhile.
 */
final class Tasks {

    private static final String CACHE = "tasksCache";

    private Tasks() { }

    /** One open: the site and the address, nothing else. Never blocks the page from opening. */
    static void log(final Context c, final String url) {
        final String site = host(url);
        if (site.length() == 0) return;
        new Thread(new Runnable() {
            @Override public void run() {
                try {
                    ChatClient.call(c, new JSONObject().put("action", "tasklog").put("site", site).put("url", url));
                } catch (Exception e) { }
            }
        }).start();
    }

    static String host(String url) {
        String s = String.valueOf(url == null ? "" : url);
        s = s.replaceAll("^[a-zA-Z][a-zA-Z0-9+.-]*://", "").replaceAll("/.*$", "").replaceAll("^www\\.", "");
        return s.length() > 120 ? s.substring(0, 120) : s;
    }

    /** The last list the server gave, or null when it never gave one. */
    static JSONArray cached(Context c) {
        String raw = prefs(c).getString(CACHE, "");
        if (raw.length() == 0) return null;
        try { return new JSONArray(raw); } catch (Exception e) { return null; }
    }

    static void cache(Context c, JSONArray rows) {
        if (rows == null) return;
        prefs(c).edit().putString(CACHE, rows.toString()).apply();
    }

    /** The server's list, newest first. Null means the server did not answer. */
    static JSONArray list(Context c) {
        try {
            JSONObject r = ChatClient.call(c, new JSONObject().put("action", "tasks").put("limit", 30));
            if (r == null || !r.optBoolean("ok")) return null;
            return r.optJSONArray("tasks");
        } catch (Exception e) { return null; }
    }

    /** True when the server took the cancel. */
    static boolean cancel(Context c, String id) {
        if (id == null || id.length() == 0) return false;
        try {
            JSONObject r = ChatClient.call(c, new JSONObject().put("action", "taskcancel").put("id", id));
            return r != null && r.optBoolean("ok");
        } catch (Exception e) { return false; }
    }

    /** The Arabic word for every state the server can report. */
    static int statusLabel(String s) {
        if ("running".equals(s)) return R.string.task_st_running;
        if ("queued".equals(s)) return R.string.task_st_queued;
        if ("done".equals(s)) return R.string.task_st_done;
        if ("failed".equals(s)) return R.string.task_st_failed;
        if ("needs_approval".equals(s)) return R.string.task_st_approval;
        if ("paused".equals(s)) return R.string.task_st_paused;
        if ("canceled".equals(s)) return R.string.task_st_canceled;
        return R.string.task_st_unknown;
    }

    /** Still going, so it is the one state that can be stopped. */
    static boolean live(String s) {
        return "running".equals(s) || "queued".equals(s);
    }

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("tasks", Context.MODE_PRIVATE);
    }
}
