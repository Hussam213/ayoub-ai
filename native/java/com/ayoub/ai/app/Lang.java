package com.ayoub.ai.app;

import android.content.Context;
import android.content.res.Configuration;

import java.util.Calendar;
import java.util.Locale;

/** The app's language: one saved choice, and every screen built in it. */
public final class Lang {

    private static Context ctx;
    private static String code = "ar";

    /** Every Activity goes through here before it inflates anything. */
    static Context wrap(Context base) {
        String want = base.getSharedPreferences("ayoub", Context.MODE_PRIVATE).getString("lang", "ar");
        code = "en".equals(want) ? "en" : "ar";
        Locale l = new Locale(code);
        Locale.setDefault(l);
        Configuration c = new Configuration(base.getResources().getConfiguration());
        c.setLocale(l);
        c.setLayoutDirection(l);
        ctx = base.createConfigurationContext(c);
        return ctx;
    }

    static boolean rtl() { return !"en".equals(code); }

    static String code() { return code; }

    static void set(Context c, String want) {
        c.getSharedPreferences("ayoub", Context.MODE_PRIVATE).edit()
            .putString("lang", "en".equals(want) ? "en" : "ar").apply();
    }

    /** A string for the code that has no Activity in hand. */
    static String t(int id) { return ctx == null ? "" : ctx.getString(id); }

    static String t(int id, Object... args) { return ctx == null ? "" : ctx.getString(id, args); }

    /** 9:41 م in Arabic, 9:41 PM in English. */
    static String clock(long at) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(at);
        int h = c.get(Calendar.HOUR_OF_DAY);
        int h12 = h % 12;
        if (h12 == 0) h12 = 12;
        return h12 + ":" + String.format(Locale.US, "%02d", c.get(Calendar.MINUTE)) + " "
            + t(h < 12 ? R.string.time_am : R.string.time_pm);
    }
}
