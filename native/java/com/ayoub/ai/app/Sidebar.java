package com.ayoub.ai.app;

import android.app.Activity;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.animation.DecelerateInterpolator;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * The sidebar: the app's one way around, sliding in over the chat from the reading edge.
 * Every row leads somewhere that exists today. The conversation list, the search across saved
 * chats and the profile arrive with their own milestones; until then they are not printed here
 * as decoration.
 */
final class Sidebar {

    interface Pick {
        void onNewChat();
        void onVault();
        void onSettings();
        void onAbout();
        void onSignOut();
    }

    private static final int SLIDE_MS = 240;

    private final Activity act;
    private final FrameLayout layer;
    private final View panel;
    private final View scrim;
    private boolean open;

    static Sidebar attach(Activity a, Pick pick) {
        return new Sidebar(a, pick);
    }

    private Sidebar(Activity a, final Pick pick) {
        act = a;
        layer = new FrameLayout(a);
        layer.setVisibility(View.GONE);

        scrim = new View(a);
        scrim.setBackgroundColor(0x66140E0A);   // the warm brown, darkened, at 40%
        layer.addView(scrim, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        scrim.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { hide(); }
        });

        panel = build(pick);
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(width(),
            ViewGroup.LayoutParams.MATCH_PARENT);
        lp.gravity = Gravity.RIGHT;             // the reading edge in Arabic
        layer.addView(panel, lp);
    }

    View view() { return layer; }

    boolean isOpen() { return open; }

    /** Slide in. The scrim fades with it, so the chat behind recedes instead of vanishing. */
    void show() {
        if (open) return;
        open = true;
        layer.setVisibility(View.VISIBLE);
        final int from = panel.getWidth() > 0 ? panel.getWidth() : width();
        panel.setTranslationX(from);
        panel.animate().translationX(0f).setDuration(SLIDE_MS)
            .setInterpolator(new DecelerateInterpolator(1.7f)).start();
        scrim.setAlpha(0f);
        scrim.animate().alpha(1f).setDuration(SLIDE_MS).start();
    }

    void hide() {
        if (!open) return;
        open = false;
        final int to = panel.getWidth() > 0 ? panel.getWidth() : width();
        panel.animate().translationX(to).setDuration(SLIDE_MS - 60)
            .setInterpolator(new DecelerateInterpolator(1.4f))
            .withEndAction(new Runnable() {
                @Override public void run() {
                    if (!open) layer.setVisibility(View.GONE);
                }
            }).start();
        scrim.animate().alpha(0f).setDuration(SLIDE_MS - 60).start();
    }

    /** The settled state without the slide, for a render. */
    void showNow() {
        open = true;
        layer.setVisibility(View.VISIBLE);
        panel.setTranslationX(0f);
        scrim.setAlpha(1f);
    }

    void hideNow() {
        open = false;
        layer.setVisibility(View.GONE);
    }

    private int width() {
        int screen = act.getResources().getDisplayMetrics().widthPixels;
        return Math.min(Ui.dp(act, 300), (int) (screen * 0.84f));
    }

    private View build(final Pick pick) {
        LinearLayout p = new LinearLayout(act);
        p.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(0xFFFFFFFF);
        float r = Ui.dp(act, 26);
        // rounded on the side that faces the chat: top-left and bottom-left in Arabic
        bg.setCornerRadii(new float[] { r, r, 0, 0, 0, 0, r, r });
        p.setBackground(bg);
        p.setPadding(Ui.dp(act, 18), Ui.dp(act, 30), Ui.dp(act, 18), Ui.dp(act, 20));
        p.setElevation(Ui.dp(act, 18));

        p.addView(header());
        p.addView(rule(Ui.dp(act, 18)));

        p.addView(row(R.drawable.ic_pen, act.getString(R.string.hub_new), new View.OnClickListener() {
            @Override public void onClick(View v) { pick.onNewChat(); }
        }));
        p.addView(row(R.drawable.ic_lock, act.getString(R.string.hub_vault), new View.OnClickListener() {
            @Override public void onClick(View v) { pick.onVault(); }
        }));

        p.addView(rule(Ui.dp(act, 14)));

        p.addView(row(R.drawable.ic_gear, act.getString(R.string.nav_settings), new View.OnClickListener() {
            @Override public void onClick(View v) { pick.onSettings(); }
        }));
        p.addView(row(R.drawable.ic_info, act.getString(R.string.set_about), new View.OnClickListener() {
            @Override public void onClick(View v) { pick.onAbout(); }
        }));

        View air = new View(act);
        p.addView(air, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        p.addView(rule(Ui.dp(act, 14)));
        p.addView(row(R.drawable.ic_out, act.getString(R.string.set_signout), new View.OnClickListener() {
            @Override public void onClick(View v) { pick.onSignOut(); }
        }));

        TextView build = new TextView(act);
        build.setText(act.getString(R.string.drawer_version, Ui.version(act)));
        build.setTextColor(act.getColor(R.color.muted));
        build.setTextSize(11);
        build.setGravity(Gravity.RIGHT);
        build.setPadding(0, Ui.dp(act, 10), 0, 0);
        p.addView(build);
        return p;
    }

    /** Who is signed in: the account the app already holds, with the mark as the app's face. */
    private View header() {
        LinearLayout h = new LinearLayout(act);
        h.setOrientation(LinearLayout.HORIZONTAL);
        h.setGravity(Gravity.RIGHT | Gravity.CENTER_VERTICAL);
        h.setPadding(0, 0, 0, Ui.dp(act, 4));

        ImageView mark = new ImageView(act);
        mark.setImageResource(R.drawable.ic_mark);
        LinearLayout.LayoutParams mp = new LinearLayout.LayoutParams(Ui.dp(act, 42), Ui.dp(act, 42));
        h.addView(mark, mp);

        LinearLayout col = new LinearLayout(act);
        col.setOrientation(LinearLayout.VERTICAL);
        LinearLayout.LayoutParams cp = new LinearLayout.LayoutParams(0,
            ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        cp.setMarginStart(Ui.dp(act, 12));
        h.addView(col, cp);

        TextView name = new TextView(act);
        name.setText(R.string.app_name);
        name.setTextColor(act.getColor(R.color.brown));
        name.setTextSize(17);
        name.setTypeface(Typeface.DEFAULT_BOLD);
        name.setGravity(Gravity.RIGHT);
        col.addView(name);

        String mail = Auth.prefs(act).getString("lastEmail", "");
        TextView sub = new TextView(act);
        sub.setText(mail.length() > 0 ? mail : act.getString(R.string.set_signed_in));
        sub.setTextColor(act.getColor(R.color.muted));
        sub.setTextSize(12);
        sub.setGravity(Gravity.RIGHT);
        sub.setPadding(0, Ui.dp(act, 3), 0, 0);
        sub.setMaxLines(1);
        col.addView(sub);
        return h;
    }

    private View row(int icon, String label, View.OnClickListener click) {
        LinearLayout r = new LinearLayout(act);
        r.setOrientation(LinearLayout.HORIZONTAL);
        r.setGravity(Gravity.RIGHT | Gravity.CENTER_VERTICAL);
        r.setMinimumHeight(Ui.dp(act, 50));
        r.setClickable(true);
        TypedValue tv = new TypedValue();
        act.getTheme().resolveAttribute(android.R.attr.selectableItemBackground, tv, true);
        if (tv.resourceId != 0) r.setBackgroundResource(tv.resourceId);

        ImageView i = new ImageView(act);
        i.setImageResource(icon);
        r.addView(i, new LinearLayout.LayoutParams(Ui.dp(act, 21), Ui.dp(act, 21)));

        TextView t = new TextView(act);
        t.setText(label);
        t.setTextColor(act.getColor(R.color.ink));
        t.setTextSize(15);
        t.setGravity(Gravity.RIGHT);
        LinearLayout.LayoutParams tp = new LinearLayout.LayoutParams(0,
            ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        tp.setMarginStart(Ui.dp(act, 14));
        r.addView(t, tp);

        ImageView chev = new ImageView(act);
        chev.setImageResource(R.drawable.ic_chev);
        r.addView(chev, new LinearLayout.LayoutParams(Ui.dp(act, 15), Ui.dp(act, 15)));

        r.setOnClickListener(click);
        return r;
    }

    private View rule(int margin) {
        View v = new View(act);
        v.setBackgroundColor(0x1F49372D);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, Ui.dp(act, 1));
        p.topMargin = margin;
        p.bottomMargin = margin;
        v.setLayoutParams(p);
        return v;
    }
}
