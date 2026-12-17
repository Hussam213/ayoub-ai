package com.ayoub.ai.app;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * The sites saved on this phone, kept here so the app can open one for him. No passwords stored:
 * only the site, the user name, and whether its access has been revoked.
 *
 * Revoking is not deleting. Delete takes the row away. Revoke keeps the row, drops the password and
 * the site's saved session, and marks it unusable until he sets a password again.
 */
final class Vault {
    private static final String KEY = "sites";

    static List<String[]> all(Context c) {
        List<String[]> out = new ArrayList<String[]>();
        try {
            JSONArray a = new JSONArray(prefs(c).getString(KEY, "[]"));
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.getJSONObject(i);
                out.add(new String[] { o.optString("site"), o.optString("user"), o.optLong("revoked", 0) > 0 ? "1" : "0" });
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
                if (row.length > 2 && "1".equals(row[2])) o.put("revoked", System.currentTimeMillis());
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

    /** Keeps the row and marks its access as revoked. The row itself stays where it is. */
    static void revoke(Context c, String site) {
        flag(c, site, true);
    }

    /** A new password brings the access back. */
    static void restore(Context c, String site) {
        flag(c, site, false);
    }

    static boolean revoked(Context c, String site) {
        for (String[] row : all(c)) if (row[0].equalsIgnoreCase(site)) return row.length > 2 && "1".equals(row[2]);
        return false;
    }

    private static void flag(Context c, String site, boolean on) {
        JSONArray a = new JSONArray();
        try {
            for (String[] row : all(c)) {
                JSONObject o = new JSONObject().put("site", row[0]).put("user", row[1]);
                boolean hit = row[0].equalsIgnoreCase(site);
                if (hit ? on : (row.length > 2 && "1".equals(row[2]))) o.put("revoked", System.currentTimeMillis());
                a.put(o);
            }
            prefs(c).edit().putString(KEY, a.toString()).apply();
        } catch (Exception e) { }
    }

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("vault", Context.MODE_PRIVATE); }
}
