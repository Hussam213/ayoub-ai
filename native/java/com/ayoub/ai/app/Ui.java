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
    static int dp(Context c, int v) {
        return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, c.getResources().getDisplayMetrics());
    }

    static TextView title(Context c, LinearLayout box, String text) {
        TextView t = new TextView(c);
        t.setText(text);
        t.setTextColor(c.getColor(R.color.brown));
        t.setTextSize(22);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setGravity(Gravity.RIGHT);
        t.setPadding(0, 0, 0, dp(c, 12));
        box.addView(t);
        return t;
    }

    static LinearLayout card(Context c, LinearLayout box, String head, String sub) {
        LinearLayout l = new LinearLayout(c);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setBackgroundResource(R.drawable.bg_card);
        l.setPadding(dp(c, 16), dp(c, 14), dp(c, 16), dp(c, 14));
        if (head != null && head.length() > 0) {
            TextView h = new TextView(c);
            h.setText(head);
            h.setTextColor(c.getColor(R.color.brown));
            h.setTextSize(15);
            h.setTypeface(Typeface.DEFAULT_BOLD);
            h.setGravity(Gravity.RIGHT);
            l.addView(h);
        }
        if (sub != null && sub.length() > 0) {
            TextView s = new TextView(c);
            s.setText(sub);
            s.setTextColor(c.getColor(R.color.muted));
            s.setTextSize(13);
            s.setGravity(Gravity.RIGHT);
            s.setPadding(0, dp(c, 6), 0, 0);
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
        t.setPadding(0, dp(c, 14), 0, dp(c, 14));
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        p.topMargin = dp(c, 16);
        t.setLayoutParams(p);
        return t;
    }

    static EditText input(Context c, String hint) {
        EditText e = new EditText(c);
        e.setHint(hint);
        e.setTextColor(c.getColor(R.color.brown));
        e.setHintTextColor(c.getColor(R.color.muted));
        e.setGravity(Gravity.RIGHT | Gravity.CENTER_VERTICAL);
        e.setHorizontallyScrolling(false);
        e.setTextSize(14);
        e.setBackgroundResource(R.drawable.bg_pill);
        e.setPadding(dp(c, 16), dp(c, 12), dp(c, 16), dp(c, 12));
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
        t.setPadding(0, dp(c, 13), 0, dp(c, 13));
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        p.topMargin = dp(c, 16);
        t.setLayoutParams(p);
        return t;
    }

    static String version(Activity a) {
        try {
            android.content.pm.PackageInfo pi = a.getPackageManager().getPackageInfo(a.getPackageName(), 0);
            return pi.versionName + " (" + pi.versionCode + ")";
        } catch (Exception e) { return "—"; }
    }
}
