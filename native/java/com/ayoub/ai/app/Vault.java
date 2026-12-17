package com.ayoub.ai.app;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/** The sites saved on this phone, kept here so the app can open one for him. No passwords stored. */
final class Vault {
    private static final String KEY = "sites";

    static List<String[]> all(Context c) {
        List<String[]> out = new ArrayList<String[]>();
        try {
            JSONArray a = new JSONArray(prefs(c).getString(KEY, "[]"));
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.getJSONObject(i);
                out.add(new String[] { o.optString("site"), o.optString("user") });
            }
        } catch (Exception e) { }
        return out;
    }

    static void add(Context c, String site, String user) {
        List<String[]> list = all(c);
        JSONArray a = new JSONArray();
        try {
            boolean replaced = false;
            for (String[] row : list) {
                JSONObject o = new JSONObject();
                if (row[0].equalsIgnoreCase(site)) { o.put("site", site); o.put("user", user); replaced = true; }
                else { o.put("site", row[0]); o.put("user", row[1]); }
                a.put(o);
            }
            if (!replaced) a.put(new JSONObject().put("site", site).put("user", user));
            prefs(c).edit().putString(KEY, a.toString()).apply();
        } catch (Exception e) { }
    }

    static void remove(Context c, String site) {
        JSONArray a = new JSONArray();
        try {
            for (String[] row : all(c)) {
                if (row[0].equalsIgnoreCase(site)) continue;
                a.put(new JSONObject().put("site", row[0]).put("user", row[1]));
            }
            prefs(c).edit().putString(KEY, a.toString()).apply();
        } catch (Exception e) { }
    }

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("vault", Context.MODE_PRIVATE); }
}
