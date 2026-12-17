package com.ayoub.ai.app;

import android.app.Activity;
import android.content.Context;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

/** One place for the look: cream ground, brown type, white cards with a hairline border. */
final class Ui {
    /** His own messages stay on the right in both languages, the way he knows them. */
    static int own() { return Lang.rtl() ? Gravity.START : Gravity.END; }

    /** Everything that comes back from the app sits on the other side. */
    static int other() { return Lang.rtl() ? Gravity.END : Gravity.START; }

    /** Which way this screen runs: right to left in Arabic, left to right in English. */
    static void dir(View v) {
        if (v == null) return;
        v.setLayoutDirection(Lang.rtl() ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
    }

    static int dp(Context c, int v) {
        return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, c.getResources().getDisplayMetrics());
    }

    static TextView title(Context c, LinearLayout box, String text) {
        TextView t = new TextView(c);
        t.setText(text);
        t.setTextColor(c.getColor(R.color.ink));
        t.setTextSize(22);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setGravity(Gravity.START);
        t.setPaddingRelative(0, 0, 0, dp(c, 12));
        box.addView(t);
        return t;
    }

    static LinearLayout card(Context c, LinearLayout box, String head, String sub) {
        LinearLayout l = new LinearLayout(c);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setBackgroundResource(R.drawable.bg_card);
        l.setPaddingRelative(dp(c, 16), dp(c, 14), dp(c, 16), dp(c, 14));
        if (head != null && head.length() > 0) {
            TextView h = new TextView(c);
            h.setText(head);
            h.setTextColor(c.getColor(R.color.ink));
            h.setTextSize(15);
            h.setTypeface(Typeface.DEFAULT_BOLD);
            h.setGravity(Gravity.START);
            l.addView(h);
        }
        if (sub != null && sub.length() > 0) {
            TextView s = new TextView(c);
            s.setText(sub);
            s.setTextColor(c.getColor(R.color.muted));
            s.setTextSize(13);
            s.setGravity(Gravity.START);
            s.setPaddingRelative(0, dp(c, 6), 0, 0);
            l.addView(s);
        }
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        p.topMargin = dp(c, 10);
        box.addView(l, p);
        return l;
    }

    static TextView button(Context c, String label) {
        TextView t = new TextView(c);
        t.setText(label);
        t.setGravity(Gravity.CENTER);
        t.setTextColor(c.getColor(R.color.ground));
        t.setTextSize(15);
        GradientDrawable g = new GradientDrawable();
        g.setColor(c.getColor(R.color.brown));
        g.setCornerRadius(dp(c, 26));
        t.setBackground(g);
        t.setPaddingRelative(0, dp(c, 14), 0, dp(c, 14));
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        p.topMargin = dp(c, 16);
        t.setLayoutParams(p);
        return t;
    }

    static EditText input(Context c, String hint) {
        EditText e = new EditText(c);
        e.setHint(hint);
        e.setTextColor(c.getColor(R.color.ink));
        e.setHintTextColor(c.getColor(R.color.muted));
        e.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
        e.setHorizontallyScrolling(false);
        e.setTextSize(14);
        e.setBackgroundResource(R.drawable.bg_pill);
        e.setPaddingRelative(dp(c, 16), dp(c, 12), dp(c, 16), dp(c, 12));
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        p.topMargin = dp(c, 10);
        e.setLayoutParams(p);
        return e;
    }

    /** Every plain screen carries the same round back button, so nothing is a dead end. */
    static void back(final Activity a) {
        View v = a.findViewById(R.id.back);
        if (v == null) return;
        v.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View x) { a.finish(); }
        });
    }

    /** A second action that must not compete with the main one: outline, muted type. */
    static TextView buttonQuiet(Context c, String label) {
        TextView t = new TextView(c);
        t.setText(label);
        t.setGravity(Gravity.CENTER);
        t.setTextColor(c.getColor(R.color.muted));
        t.setTextSize(15);
        t.setBackgroundResource(R.drawable.bg_quiet);
        t.setPaddingRelative(0, dp(c, 13), 0, dp(c, 13));
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        p.topMargin = dp(c, 16);
        t.setLayoutParams(p);
        return t;
    }

    /** Small, medium, large: the chat text only, remembered between launches. */
    static int textSize(Context c) {
        return c.getSharedPreferences("ayoub", Context.MODE_PRIVATE).getInt("textSize", 1);
    }
    static void setTextSize(Context c, int v) {
        c.getSharedPreferences("ayoub", Context.MODE_PRIVATE).edit().putInt("textSize", v).apply();
    }
    static float bubbleSp(Context c) {
        int v = textSize(c);
        return v == 0 ? 14f : (v == 2 ? 17f : 15f);
    }

    /** A copy to the clipboard, said out loud so he knows it landed. */
    static void copy(Activity a, String text) {
        android.content.ClipboardManager cm =
            (android.content.ClipboardManager) a.getSystemService(Context.CLIPBOARD_SERVICE);
        if (cm != null) cm.setPrimaryClip(android.content.ClipData.newPlainText("AYOUB Ai", text));
        android.widget.Toast.makeText(a, a.getString(R.string.md_copied), android.widget.Toast.LENGTH_SHORT).show();
    }

    static String version(Activity a) {
        try {
            android.content.pm.PackageInfo pi = a.getPackageManager().getPackageInfo(a.getPackageName(), 0);
            return pi.versionName + " (" + pi.versionCode + ")";
        } catch (Exception e) { return "—"; }
    }

    /** One confirmation, in the app's own clothes: a card, a plain question, and two actions. */
    static void confirm(final Activity a, String title, String body, String yes, final Runnable run) {
        final android.app.Dialog d = new android.app.Dialog(a);
        d.requestWindowFeature(android.view.Window.FEATURE_NO_TITLE);
        LinearLayout box = new LinearLayout(a);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setBackgroundResource(R.drawable.bg_card);
        box.setPaddingRelative(dp(a, 18), dp(a, 18), dp(a, 18), dp(a, 18));
        TextView t = new TextView(a);
        t.setText(title);
        t.setTextColor(a.getColor(R.color.ink));
        t.setTextSize(16);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setGravity(Gravity.START);
        box.addView(t);
        if (body != null && body.length() > 0) {
            TextView b = new TextView(a);
            b.setText(body);
            b.setTextColor(a.getColor(R.color.muted));
            b.setTextSize(13);
            b.setGravity(Gravity.START);
            b.setLineSpacing(dp(a, 2), 1f);
            b.setPaddingRelative(0, dp(a, 8), 0, 0);
            box.addView(b);
        }
        TextView go = button(a, yes);
        box.addView(go);
        TextView no = buttonQuiet(a, a.getString(R.string.cancel));
        box.addView(no);
        d.setContentView(box);
        go.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { d.dismiss(); run.run(); } });
        no.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { d.dismiss(); } });
        d.show();
    }
}
