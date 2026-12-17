package com.ayoub.ai.app;

import android.app.Activity;
import android.app.Dialog;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.text.InputType;
import android.text.TextUtils;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.animation.DecelerateInterpolator;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.util.List;

/**
 * The sidebar: the app's one way around, sliding in over the chat from the reading edge.
 * It holds the conversations themselves — every one saved as it is written, searchable by what
 * was said in it, renameable, deletable, pinnable and keepable — and then the few doors out.
 */
final class Sidebar {

    interface Pick {
        void onNewChat();
        void onOpen(String id);
        void onVault();
        void onTasks();
        void onSettings();
        void onAbout();
        void onSignOut();
        void onVoiceMode();
        /** A conversation was deleted or renamed: the chat may be showing something that moved. */
        void onChanged();
    }

    private static final int SLIDE_MS = 240;

    private final Activity act;
    private final FrameLayout layer;
    private final View panel;
    private final View scrim;
    private boolean open;

    private LinearLayout list;
    private EditText search;
    private TextView voiceState;

    static Sidebar attach(Activity a, Pick pick) {
        return new Sidebar(a, pick);
    }

    private Sidebar(Activity a, final Pick pick) {
        act = a;
        this.pick = pick;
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
        lp.gravity = Gravity.START;             // the reading edge in Arabic
        layer.addView(panel, lp);
    }

    View view() { return layer; }

    boolean isOpen() { return open; }

    /** Slide in. The scrim fades with it, so the chat behind recedes instead of vanishing. */
    void show() {
        if (open) return;
        open = true;
        refresh();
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
        refresh();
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

    // ---- the panel ----------------------------------------------------------

    private View build(final Pick pick) {
        LinearLayout p = new LinearLayout(act);
        p.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(act.getColor(R.color.card));
        float r = Ui.dp(act, 26);
        // rounded on the side that faces the chat: top-left and bottom-left in Arabic
        bg.setCornerRadii(new float[] { r, r, 0, 0, 0, 0, r, r });
        p.setBackground(bg);
        p.setPaddingRelative(Ui.dp(act, 16), Ui.dp(act, 28), Ui.dp(act, 16), Ui.dp(act, 16));
        p.setElevation(Ui.dp(act, 18));

        p.addView(header());
        p.addView(rule(Ui.dp(act, 14)));

        FrameLayout field = new FrameLayout(act);
        field.setBackgroundResource(R.drawable.bg_search);
        LinearLayout.LayoutParams sp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, Ui.dp(act, 42));
        p.addView(field, sp);

        search = new EditText(act);
        search.setSingleLine(true);
        search.setBackgroundColor(0x00000000);
        search.setPaddingRelative(Ui.dp(act, 16), 0, Ui.dp(act, 52), 0);
        search.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
        search.setTextColor(act.getColor(R.color.ink));
        search.setTextSize(13);
        search.setInputType(InputType.TYPE_CLASS_TEXT);
        field.addView(search, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        // The words that tell him what the field is for: a real view, so it reads the same
        // everywhere, and it steps aside the moment he types.
        final TextView hint = new TextView(act);
        hint.setText(R.string.conv_search);
        hint.setTextColor(act.getColor(R.color.muted));
        hint.setTextSize(13);
        hint.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
        hint.setClickable(false);
        hint.setFocusable(false);
        FrameLayout.LayoutParams hp = new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
        hp.setMarginEnd(Ui.dp(act, 52));
        field.addView(hint, hp);

        ImageView lens = new ImageView(act);
        lens.setImageResource(R.drawable.ic_search);
        FrameLayout.LayoutParams lp2 = new FrameLayout.LayoutParams(Ui.dp(act, 15), Ui.dp(act, 15));
        lp2.gravity = Gravity.START | Gravity.CENTER_VERTICAL;
        lp2.setMarginEnd(Ui.dp(act, 15));
        field.addView(lens, lp2);
        search.addTextChangedListener(new android.text.TextWatcher() {
            @Override public void afterTextChanged(android.text.Editable e) {
                hint.setVisibility(e.length() > 0 ? View.GONE : View.VISIBLE);
                fill();
            }
            @Override public void beforeTextChanged(CharSequence s, int a, int b, int c) { }
            @Override public void onTextChanged(CharSequence s, int a, int b, int c) { }
        });

        View fresh = row(R.drawable.ic_pen, act.getString(R.string.hub_new), new View.OnClickListener() {
            @Override public void onClick(View v) { pick.onNewChat(); }
        });
        LinearLayout.LayoutParams fp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        fp.topMargin = Ui.dp(act, 8);
        p.addView(fresh, fp);

        ScrollView sc = new ScrollView(act);
        sc.setVerticalScrollBarEnabled(false);
        list = new LinearLayout(act);
        list.setOrientation(LinearLayout.VERTICAL);
        list.setPaddingRelative(0, Ui.dp(act, 2), 0, Ui.dp(act, 2));
        sc.addView(list);
        p.addView(sc, new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        p.addView(rule(Ui.dp(act, 12)));
        p.addView(row(R.drawable.ic_tasks, act.getString(R.string.nav_tasks), new View.OnClickListener() {
            @Override public void onClick(View v) { pick.onTasks(); }
        }));
        p.addView(row(R.drawable.ic_lock, act.getString(R.string.hub_vault), new View.OnClickListener() {
            @Override public void onClick(View v) { pick.onVault(); }
        }));
        p.addView(voiceRow(pick));
        p.addView(row(R.drawable.ic_gear, act.getString(R.string.nav_settings), new View.OnClickListener() {
            @Override public void onClick(View v) { pick.onSettings(); }
        }));
        p.addView(row(R.drawable.ic_info, act.getString(R.string.set_about), new View.OnClickListener() {
            @Override public void onClick(View v) { pick.onAbout(); }
        }));
        p.addView(row(R.drawable.ic_out, act.getString(R.string.set_signout), new View.OnClickListener() {
            @Override public void onClick(View v) { pick.onSignOut(); }
        }));

        TextView build = new TextView(act);
        build.setText(act.getString(R.string.drawer_version, Ui.version(act)));
        build.setTextColor(act.getColor(R.color.muted));
        build.setTextSize(11);
        build.setGravity(Gravity.START);
        build.setPaddingRelative(0, Ui.dp(act, 6), 0, 0);
        p.addView(build);
        return p;
    }

    /** The voice conversation: one row that says whether it is on, and turns it on. */
    private View voiceRow(final Pick pick) {
        LinearLayout r = new LinearLayout(act);
        r.setOrientation(LinearLayout.HORIZONTAL);
        r.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
        r.setMinimumHeight(Ui.dp(act, 48));
        r.setClickable(true);
        TypedValue tv = new TypedValue();
        act.getTheme().resolveAttribute(android.R.attr.selectableItemBackground, tv, true);
        if (tv.resourceId != 0) r.setBackgroundResource(tv.resourceId);

        ImageView i = new ImageView(act);
        i.setImageResource(R.drawable.ic_mic);
        r.addView(i, new LinearLayout.LayoutParams(Ui.dp(act, 20), Ui.dp(act, 20)));

        TextView t = new TextView(act);
        t.setText(R.string.voice_mode);
        t.setTextColor(act.getColor(R.color.ink));
        t.setTextSize(15);
        t.setGravity(Gravity.START);
        LinearLayout.LayoutParams tp = new LinearLayout.LayoutParams(0,
            ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        tp.setMarginStart(Ui.dp(act, 14));
        r.addView(t, tp);

        voiceState = new TextView(act);
        voiceState.setText(voiceOn() ? R.string.voice_on : R.string.voice_off);
        voiceState.setTextColor(act.getColor(R.color.muted));
        voiceState.setTextSize(12);
        r.addView(voiceState);

        r.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { pick.onVoiceMode(); }
        });
        return r;
    }

    private boolean voiceOn() {
        return Auth.prefs(act).getBoolean("voiceMode", false);
    }

    void refreshVoice() {
        if (voiceState != null) voiceState.setText(voiceOn() ? R.string.voice_on : R.string.voice_off);
    }

    /** Who is signed in: the account the app already holds, with the mark as the app's face. */
    private View header() {
        LinearLayout h = new LinearLayout(act);
        h.setOrientation(LinearLayout.HORIZONTAL);
        h.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
        h.setPaddingRelative(0, 0, 0, Ui.dp(act, 4));

        ImageView mark = new ImageView(act);
        mark.setImageResource(R.drawable.ic_mark);
        h.addView(mark, new LinearLayout.LayoutParams(Ui.dp(act, 40), Ui.dp(act, 40)));

        LinearLayout col = new LinearLayout(act);
        col.setOrientation(LinearLayout.VERTICAL);
        LinearLayout.LayoutParams cp = new LinearLayout.LayoutParams(0,
            ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        cp.setMarginStart(Ui.dp(act, 12));
        h.addView(col, cp);

        TextView name = new TextView(act);
        name.setText(R.string.wordmark);
        name.setTextColor(act.getColor(R.color.brown));
        name.setTextSize(16);
        name.setTypeface(Typeface.DEFAULT_BOLD);
        name.setGravity(Gravity.START);
        col.addView(name);

        String mail = Auth.prefs(act).getString("lastEmail", "");
        TextView sub = new TextView(act);
        sub.setText(mail.length() > 0 ? mail : act.getString(R.string.set_signed_in));
        sub.setTextColor(act.getColor(R.color.muted));
        sub.setTextSize(11);
        sub.setGravity(Gravity.START);
        sub.setPaddingRelative(0, Ui.dp(act, 2), 0, 0);
        sub.setMaxLines(1);
        sub.setEllipsize(TextUtils.TruncateAt.END);
        col.addView(sub);
        return h;
    }

    // ---- the conversation list ----------------------------------------------

    /** Redraws the list from what is on disk, so it never shows a conversation that is gone. */
    void refresh() {
        if (list == null) return;
        list.removeAllViews();
        String q = search == null ? "" : search.getText().toString();
        List<Chats.Conv> convs = Chats.search(act, q);
        if (convs.isEmpty()) {
            TextView empty = new TextView(act);
            empty.setText(act.getString(q.trim().length() > 0 ? R.string.conv_no_match : R.string.conv_empty));
            empty.setTextColor(act.getColor(R.color.muted));
            empty.setTextSize(12);
            empty.setGravity(Gravity.CENTER);
            empty.setPaddingRelative(Ui.dp(act, 8), Ui.dp(act, 22), Ui.dp(act, 8), Ui.dp(act, 8));
            list.addView(empty);
            return;
        }
        for (Chats.Conv c : convs) list.addView(convRow(c));
    }

    private void fill() {
        refresh();
    }

    private View convRow(final Chats.Conv c) {
        LinearLayout r = new LinearLayout(act);
        r.setOrientation(LinearLayout.HORIZONTAL);
        r.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
        r.setMinimumHeight(Ui.dp(act, 54));
        r.setPaddingRelative(0, Ui.dp(act, 4), 0, Ui.dp(act, 4));

        LinearLayout col = new LinearLayout(act);
        col.setOrientation(LinearLayout.VERTICAL);
        LinearLayout.LayoutParams cp = new LinearLayout.LayoutParams(0,
            ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        r.addView(col, cp);

        TextView t = new TextView(act);
        t.setText(c.label(act));
        t.setTextColor(act.getColor(R.color.ink));
        t.setTextSize(13.5f);
        t.setMaxLines(1);
        t.setEllipsize(TextUtils.TruncateAt.END);
        t.setGravity(Gravity.START);
        col.addView(t);

        String meta = when(c.at);
        if (c.pin) meta = act.getString(R.string.conv_pinned) + " · " + meta;
        else if (c.fav) meta = act.getString(R.string.conv_saved) + " · " + meta;
        TextView s = new TextView(act);
        s.setText(meta);
        s.setTextColor(act.getColor(R.color.muted));
        s.setTextSize(10.5f);
        s.setGravity(Gravity.START);
        s.setPaddingRelative(0, Ui.dp(act, 2), 0, 0);
        col.addView(s);

        TextView more = new TextView(act);
        more.setText("⋯");
        more.setTextSize(18);
        more.setTextColor(act.getColor(R.color.brown));
        more.setGravity(Gravity.CENTER);
        r.addView(more, new LinearLayout.LayoutParams(Ui.dp(act, 34), Ui.dp(act, 34)));
        more.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { menu(c); }
        });

        final Pick pick = this.pick;
        r.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                if (pick != null) pick.onOpen(c.id);
            }
        });
        return r;
    }

    private Pick pick;

    /** «دلوقتي», «امبارح», a time today, or the day it was. */
    private String when(long at) {
        java.util.Calendar then = java.util.Calendar.getInstance();
        then.setTimeInMillis(at);
        java.util.Calendar now = java.util.Calendar.getInstance();
        boolean today = then.get(java.util.Calendar.YEAR) == now.get(java.util.Calendar.YEAR)
            && then.get(java.util.Calendar.DAY_OF_YEAR) == now.get(java.util.Calendar.DAY_OF_YEAR);
        if (today) {
            int h = then.get(java.util.Calendar.HOUR_OF_DAY);
            int h12 = h % 12;
            if (h12 == 0) h12 = 12;
            return h12 + ":" + String.format("%02d", then.get(java.util.Calendar.MINUTE)) + " " + (h < 12 ? Lang.t(R.string.time_am) : Lang.t(R.string.time_pm));
        }
        now.add(java.util.Calendar.DAY_OF_YEAR, -1);
        boolean yesterday = then.get(java.util.Calendar.YEAR) == now.get(java.util.Calendar.YEAR)
            && then.get(java.util.Calendar.DAY_OF_YEAR) == now.get(java.util.Calendar.DAY_OF_YEAR);
        if (yesterday) return act.getString(R.string.conv_yesterday);
        return then.get(java.util.Calendar.DAY_OF_MONTH) + "/" + (then.get(java.util.Calendar.MONTH) + 1);
    }

    // ---- what a conversation can become ------------------------------------

    private void menu(final Chats.Conv c) {
        final Dialog d = sheet(c.label(act));
        final LinearLayout box = sheetBox;

        box.addView(action(R.string.conv_rename, new View.OnClickListener() {
            @Override public void onClick(View v) { d.dismiss(); rename(c); }
        }));
        box.addView(action(c.pin ? R.string.conv_unpin : R.string.conv_pin, new View.OnClickListener() {
            @Override public void onClick(View v) {
                d.dismiss();
                Chats.togglePin(act, c.id);
                refresh();
            }
        }));
        box.addView(action(c.fav ? R.string.conv_unfav : R.string.conv_fav, new View.OnClickListener() {
            @Override public void onClick(View v) {
                d.dismiss();
                Chats.toggleFav(act, c.id);
                refresh();
            }
        }));
        box.addView(action(R.string.conv_delete, new View.OnClickListener() {
            @Override public void onClick(View v) { d.dismiss(); remove(c); }
        }));
        d.show();
    }

    private void rename(final Chats.Conv c) {
        final Dialog d = sheet(act.getString(R.string.conv_rename));
        LinearLayout box = sheetBox;
        final EditText field = new EditText(act);
        field.setText(c.title);
        field.setSingleLine(true);
        field.setBackgroundResource(R.drawable.bg_pill_white);
        field.setPaddingRelative(Ui.dp(act, 14), 0, Ui.dp(act, 14), 0);
        field.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
        field.setTextColor(act.getColor(R.color.ink));
        field.setTextSize(14);
        box.addView(field, new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, Ui.dp(act, 44)));
        TextView save = action(R.string.conv_save, new View.OnClickListener() {
            @Override public void onClick(View v) {
                d.dismiss();
                Chats.rename(act, c.id, field.getText().toString());
                refresh();
                if (pick != null) pick.onChanged();
            }
        });
        box.addView(save);
        d.show();
        field.requestFocus();
    }

    private void remove(final Chats.Conv c) {
        Ui.confirm(act, act.getString(R.string.conv_delete_q), act.getString(R.string.conv_delete_body),
            act.getString(R.string.conv_delete), new Runnable() {
                @Override public void run() {
                    Chats.delete(act, c.id);
                    Keep.clearConv(act, c.id);
                    refresh();
                    if (pick != null) pick.onChanged();
                }
            });
    }

    private LinearLayout sheetBox;

    /** A small card that comes up from nowhere, with the rows that fit what this conversation is. */
    private Dialog sheet(String title) {
        Dialog d = new Dialog(act);
        d.requestWindowFeature(Window.FEATURE_NO_TITLE);
        LinearLayout box = new LinearLayout(act);
        sheetBox = box;
        box.setOrientation(LinearLayout.VERTICAL);
        box.setBackgroundResource(R.drawable.bg_card);
        box.setPaddingRelative(Ui.dp(act, 18), Ui.dp(act, 16), Ui.dp(act, 18), Ui.dp(act, 10));

        TextView t = new TextView(act);
        t.setText(title);
        t.setTextColor(act.getColor(R.color.ink));
        t.setTextSize(14);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setGravity(Gravity.START);
        t.setMaxLines(2);
        t.setEllipsize(TextUtils.TruncateAt.END);
        box.addView(t);

        d.setContentView(box);
        return d;
    }

    private TextView action(int label, View.OnClickListener click) {
        TextView t = new TextView(act);
        t.setText(label);
        t.setTextColor(act.getColor(R.color.ink));
        t.setTextSize(14);
        t.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
        t.setMinHeight(Ui.dp(act, 44));
        t.setClickable(true);
        t.setOnClickListener(click);
        return t;
    }

    // ---- the plain rows -----------------------------------------------------

    private View row(int icon, String label, View.OnClickListener click) {
        LinearLayout r = new LinearLayout(act);
        r.setOrientation(LinearLayout.HORIZONTAL);
        r.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
        r.setMinimumHeight(Ui.dp(act, 48));
        r.setClickable(true);
        TypedValue tv = new TypedValue();
        act.getTheme().resolveAttribute(android.R.attr.selectableItemBackground, tv, true);
        if (tv.resourceId != 0) r.setBackgroundResource(tv.resourceId);

        ImageView i = new ImageView(act);
        i.setImageResource(icon);
        r.addView(i, new LinearLayout.LayoutParams(Ui.dp(act, 20), Ui.dp(act, 20)));

        TextView t = new TextView(act);
        t.setText(label);
        t.setTextColor(act.getColor(R.color.ink));
        t.setTextSize(15);
        t.setGravity(Gravity.START);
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
        v.setBackgroundColor(act.getColor(R.color.border));
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, Ui.dp(act, 1));
        p.topMargin = margin;
        p.bottomMargin = margin;
        v.setLayoutParams(p);
        return v;
    }
}
