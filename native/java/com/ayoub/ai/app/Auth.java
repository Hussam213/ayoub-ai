package com.ayoub.ai.app;

import android.content.Context;
import android.content.SharedPreferences;

/** The same Firebase project the web app uses, so the server validates the same tokens. */
final class Auth {
    static final String API_KEY = "AIzaSyBB6gTydP47VYblq908oT0VxBRTABX6938";
    private static final String PREFS = "ayoub";
    private static final String K_TOKEN = "idToken";
    private static final String K_REFRESH = "refreshToken";
    private static final String K_AT = "tokenAt";

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }
    static String token(Context c) { return prefs(c).getString(K_TOKEN, ""); }
    static String refreshToken(Context c) { return prefs(c).getString(K_REFRESH, ""); }

    /** A Firebase id token lasts an hour; anything older than 50 minutes is renewed before it is used. */
    static boolean stale(Context c) {
        return System.currentTimeMillis() - prefs(c).getLong(K_AT, 0L) > 50L * 60L * 1000L;
    }
    static boolean signedIn(Context c) { return token(c).length() > 0; }
    static void save(Context c, String id, String refresh) {
        prefs(c).edit().putString(K_TOKEN, id).putString(K_REFRESH, refresh)
            .putLong(K_AT, System.currentTimeMillis()).apply();
    }
    static void clear(Context c) { prefs(c).edit().remove(K_TOKEN).remove(K_REFRESH).remove(K_AT).apply(); }
}
