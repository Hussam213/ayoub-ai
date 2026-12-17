package com.ayoub.ai.app;

import android.content.Context;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.ColorStateList;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.CompoundButton;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.Switch;
import android.widget.TextView;

/**
 * Settings, in groups: who is signed in, the one notification and the size of the chat text, the
 * conversation on this device, the build he is running, and signing out on its own at the end.
 * Signing out and wiping the conversation are the only two that ask first.
 */
public class SettingsActivity extends Activity {

    @Override protected void attachBaseContext(Context base) {
        super.attachBaseContext(Lang.wrap(base));
    }
    private LinearLayout box;
    private boolean cleared;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        setContentView(R.layout.activity_plain);
        getWindow().getDecorView().setLayoutDirection(Lang.rtl() ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
        Ui.back(this);
        box = (LinearLayout) findViewById(R.id.box);
        paint();
    }

    private void paint() {
        box.removeAllViews();
        identity();
        account();
        preferences();
        appearance();
        conversation();
        data();
        about();
        signOut();
    }

    /** Who he is, in the app's own words: his name, his initial as his face, his account under it. */
    private void identity() {
        final LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setGravity(Gravity.CENTER_HORIZONTAL);
        card.setPaddingRelative(Ui.dp(this, 16), Ui.dp(this, 22), Ui.dp(this, 16), Ui.dp(this, 18));

        TextView face = new TextView(this);
        String name = displayName();
        face.setText(initial(name));
        face.setTextColor(getColor(R.color.ground));
        face.setTextSize(24);
        face.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        face.setGravity(Gravity.CENTER);
        android.graphics.drawable.GradientDrawable circle = new android.graphics.drawable.GradientDrawable();
        circle.setShape(android.graphics.drawable.GradientDrawable.OVAL);
        circle.setColor(getColor(R.color.brown));
        face.setBackground(circle);
        card.addView(face, new LinearLayout.LayoutParams(Ui.dp(this, 64), Ui.dp(this, 64)));

        TextView who = new TextView(this);
        who.setText(name);
        who.setTextColor(getColor(R.color.ink));
        who.setTextSize(18);
        who.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        who.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams wp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        wp.topMargin = Ui.dp(this, 10);
        card.addView(who, wp);

        String mail = Auth.prefs(this).getString("lastEmail", "");
        if (mail.length() > 0) {
            TextView sub = new TextView(this);
            sub.setText(mail);
            sub.setTextColor(getColor(R.color.muted));
            sub.setTextSize(12);
            sub.setGravity(Gravity.CENTER);
            sub.setPaddingRelative(0, Ui.dp(this, 4), 0, 0);
            card.addView(sub);
        }
        card.setClickable(true);
        card.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { askName(); }
        });
        box.addView(card);
    }

    /** His name: what he typed, or the front of his email until he does. */
    private String displayName() {
        String set = Auth.prefs(this).getString("displayName", "");
        if (set.length() > 0) return set;
        String mail = Auth.prefs(this).getString("lastEmail", "");
        int at = mail.indexOf('@');
        return at > 0 ? mail.substring(0, at) : getString(R.string.app_name);
    }

    private String initial(String name) {
        String t = name == null ? "" : name.trim();
        return t.length() > 0 ? t.substring(0, 1).toUpperCase() : "A";
    }

    private void askName() {
        final android.app.Dialog d = new android.app.Dialog(this);
        d.requestWindowFeature(android.view.Window.FEATURE_NO_TITLE);
        LinearLayout sheet = new LinearLayout(this);
        sheet.setOrientation(LinearLayout.VERTICAL);
        sheet.setBackgroundResource(R.drawable.bg_card);
        sheet.setPaddingRelative(Ui.dp(this, 18), Ui.dp(this, 16), Ui.dp(this, 18), Ui.dp(this, 10));
        TextView t = new TextView(this);
        t.setText(R.string.set_name_q);
        t.setTextColor(getColor(R.color.ink));
        t.setTextSize(15);
        t.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        t.setGravity(Gravity.START);
        sheet.addView(t);
        final android.widget.EditText field = new android.widget.EditText(this);
        field.setText(displayName());
        field.setSingleLine(true);
        field.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
        field.setTextColor(getColor(R.color.ink));
        field.setTextSize(14);
        field.setBackgroundResource(R.drawable.bg_search);
        field.setPaddingRelative(Ui.dp(this, 14), 0, Ui.dp(this, 14), 0);
        LinearLayout.LayoutParams fp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, Ui.dp(this, 44));
        fp.topMargin = Ui.dp(this, 10);
        sheet.addView(field, fp);
        TextView save = new TextView(this);
        save.setText(R.string.conv_save);
        save.setTextColor(getColor(R.color.brown));
        save.setTextSize(14);
        save.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
        save.setMinHeight(Ui.dp(this, 44));
        save.setClickable(true);
        save.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                Auth.prefs(SettingsActivity.this).edit()
                    .putString("displayName", field.getText().toString().trim()).apply();
                d.dismiss();
                paint();
            }
        });
        sheet.addView(save);
        d.setContentView(sheet);
        d.show();
    }

    /** Light, dark, or whatever the phone is doing. */
    private void appearance() {
        LinearLayout g = group();
        row(g, R.drawable.ic_type, getString(R.string.set_appearance), themeLabel(), false,
            new View.OnClickListener() {
                @Override public void onClick(View v) { chooseTheme(); }
            });
        row(g, R.drawable.ic_lang, getString(R.string.set_language), langLabel(), true,
            new View.OnClickListener() {
                @Override public void onClick(View v) { chooseLanguage(); }
            });
    }

    private String langLabel() {
        return "en".equals(Lang.code()) ? getString(R.string.set_lang_en) : getString(R.string.set_lang_ar);
    }

    /** Arabic or English, and the app rebuilds itself in the one he picked. */
    private void chooseLanguage() {
        final android.app.Dialog d = new android.app.Dialog(this);
        d.requestWindowFeature(android.view.Window.FEATURE_NO_TITLE);
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setBackgroundResource(R.drawable.bg_card);
        card.setPaddingRelative(Ui.dp(this, 18), Ui.dp(this, 16), Ui.dp(this, 18), Ui.dp(this, 10));
        TextView title = new TextView(this);
        title.setText(R.string.set_language);
        title.setTextColor(getColor(R.color.ink));
        title.setTextSize(15);
        title.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        title.setGravity(Gravity.START);
        card.addView(title);
        final String[] codes = { "ar", "en" };
        String[] labels = { getString(R.string.set_lang_ar), getString(R.string.set_lang_en) };
        for (int i = 0; i < codes.length; i++) {
            final String code = codes[i];
            TextView t = new TextView(this);
            t.setText(labels[i]);
            t.setTextColor(getColor(code.equals(Lang.code()) ? R.color.brown : R.color.ink));
            t.setTextSize(14);
            t.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
            t.setMinHeight(Ui.dp(this, 44));
            t.setClickable(true);
            t.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) {
                    d.dismiss();
                    if (code.equals(Lang.code())) return;
                    Lang.set(SettingsActivity.this, code);
                    restart();
                }
            });
            card.addView(t);
        }
        d.setContentView(card);
        d.show();
    }

    /** A new language means new text in every view, so the app starts again clean. */
    private void restart() {
        android.content.Intent i = new android.content.Intent(this, MainActivity.class);
        i.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK | android.content.Intent.FLAG_ACTIVITY_CLEAR_TASK);
        startActivity(i);
        finish();
    }

    private int themeMode() {
        return Auth.prefs(this).getInt("themeMode", 0);   // 0 follows the phone, 1 light, 2 dark
    }

    private String themeLabel() {
        int m = themeMode();
        return getString(m == 1 ? R.string.set_theme_light
            : m == 2 ? R.string.set_theme_dark : R.string.set_theme_auto);
    }

    private void chooseTheme() {
        final android.app.Dialog d = new android.app.Dialog(this);
        d.requestWindowFeature(android.view.Window.FEATURE_NO_TITLE);
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setBackgroundResource(R.drawable.bg_card);
        card.setPaddingRelative(Ui.dp(this, 18), Ui.dp(this, 16), Ui.dp(this, 18), Ui.dp(this, 10));
        TextView title = new TextView(this);
        title.setText(R.string.set_appearance);
        title.setTextColor(getColor(R.color.ink));
        title.setTextSize(15);
        title.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        title.setGravity(Gravity.START);
        card.addView(title);
        String[] labels = { getString(R.string.set_theme_auto), getString(R.string.set_theme_light),
            getString(R.string.set_theme_dark) };
        for (int i = 0; i < labels.length; i++) {
            final int mode = i;
            TextView t = new TextView(this);
            t.setText(labels[i]);
            t.setTextColor(getColor(mode == themeMode() ? R.color.brown : R.color.ink));
            t.setTextSize(14);
            t.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
            t.setMinHeight(Ui.dp(this, 44));
            t.setClickable(true);
            t.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) {
                    Auth.prefs(SettingsActivity.this).edit().putInt("themeMode", mode).apply();
                    d.dismiss();
                    applyTheme(mode);
                    paint();
                }
            });
            card.addView(t);
        }
        d.setContentView(card);
        d.show();
    }

    /** Android 12+ switches the app's own night mode without restarting it. */
    private void applyTheme(int mode) {
        if (Build.VERSION.SDK_INT < 31) {
            android.widget.Toast.makeText(this, R.string.set_theme_old, android.widget.Toast.LENGTH_SHORT).show();
            return;
        }
        try {
            android.app.UiModeManager m = (android.app.UiModeManager) getSystemService(UI_MODE_SERVICE);
            if (m != null) m.setApplicationNightMode(
                mode == 1 ? android.app.UiModeManager.MODE_NIGHT_NO
                : mode == 2 ? android.app.UiModeManager.MODE_NIGHT_YES
                : android.app.UiModeManager.MODE_NIGHT_AUTO);
        } catch (Throwable ignored) { }
    }

    /** What the app keeps on the phone, and the one way to take all of it away. */
    private void data() {
        LinearLayout g = group();
        row(g, R.drawable.ic_note, getString(R.string.keep_clear), getString(R.string.keep_clear_sub), null, false, false,
            new View.OnClickListener() {
                @Override public void onClick(View v) {
                    Keep.clear(SettingsActivity.this);
                    android.widget.Toast.makeText(SettingsActivity.this, R.string.keep_cleared,
                        android.widget.Toast.LENGTH_SHORT).show();
                }
            });
        row(g, R.drawable.ic_trash, getString(R.string.set_clear_all), getString(R.string.set_clear_all_sub), null, true, false,
            new View.OnClickListener() {
                @Override public void onClick(View v) {
                    Ui.confirm(SettingsActivity.this, getString(R.string.set_clear_all_q),
                        getString(R.string.set_clear_all_body), getString(R.string.set_clear_all),
                        new Runnable() { @Override public void run() {
                            Chats.wipe(SettingsActivity.this);
                            Auth.prefs(SettingsActivity.this).edit().putBoolean("clearChat", true).apply();
                            android.widget.Toast.makeText(SettingsActivity.this, R.string.set_cleared_all,
                                android.widget.Toast.LENGTH_SHORT).show();
                            paint();
                        }});
                }
            });
    }


    private void account() {
        String mail = Auth.prefs(this).getString("lastEmail", "");
        String value = Auth.signedIn(this)
            ? (mail.length() > 0 ? mail : getString(R.string.set_signed_in))
            : getString(R.string.set_signed_out);
        LinearLayout g = group();
        row(g, R.drawable.ic_person, getString(R.string.set_account), value, false, null);
    }

    private void preferences() {
        LinearLayout g = group();
        switchRow(g, getString(R.string.set_notes));
        final String[] sizes = { getString(R.string.set_small), getString(R.string.set_medium), getString(R.string.set_large) };
        int cur = Ui.textSize(this);
        row(g, R.drawable.ic_type, getString(R.string.set_text),
            sizes[Math.max(0, Math.min(2, cur))], true, new View.OnClickListener() {
                @Override public void onClick(View v) { chooseSize(); }
            });
    }

    private void conversation() {
        LinearLayout g = group();
        row(g, R.drawable.ic_trash, getString(R.string.set_clear), getString(R.string.set_clear_sub),
            cleared ? getString(R.string.set_cleared) : null, false, false, new View.OnClickListener() {
                @Override public void onClick(View v) {
                    Ui.confirm(SettingsActivity.this, getString(R.string.set_clear_q), getString(R.string.set_clear_body),
                        getString(R.string.set_clear), new Runnable() { @Override public void run() {
                            // The chat reads this when it next comes forward: the account is untouched.
                            Auth.prefs(SettingsActivity.this).edit().putBoolean("clearChat", true).apply();
                            cleared = true;
                            paint();
                        }});
                }
            });
    }

    private void about() {
        LinearLayout g = group();
        row(g, R.drawable.ic_info, getString(R.string.set_about), Ui.version(this), false, new View.OnClickListener() {
            @Override public void onClick(View v) {
                startActivity(new Intent(SettingsActivity.this, AboutActivity.class));
            }
        });
        Update.check(this, new Update.Got() { @Override public void on(final int code, final String link) {
            if (code <= Update.installed(SettingsActivity.this) || link == null || link.length() == 0) return;
            row(g, R.drawable.ic_bell, getString(R.string.set_update), null, true, new View.OnClickListener() {
                @Override public void onClick(View v) { Update.open(SettingsActivity.this, link); }
            });
        }});
    }

    private void signOut() {
        LinearLayout g = group();
        row(g, R.drawable.ic_out, getString(R.string.set_signout), null, null, false, true, new View.OnClickListener() {
            @Override public void onClick(View v) {
                Ui.confirm(SettingsActivity.this, getString(R.string.set_signout_q), getString(R.string.set_signout_body),
                    getString(R.string.set_signout), new Runnable() { @Override public void run() {
                        Auth.clear(SettingsActivity.this);
                        startActivity(new Intent(SettingsActivity.this, SignInActivity.class));
                        finish();
                    }});
            }
        });
    }

    // ---- the pieces ---------------------------------------------------------

    private LinearLayout group() {
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setBackgroundResource(R.drawable.bg_card);
        Ui.dir(l);
        l.setPaddingRelative(Ui.dp(this, 16), Ui.dp(this, 2), Ui.dp(this, 16), Ui.dp(this, 2));
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        p.topMargin = Ui.dp(this, 10);
        box.addView(l, p);
        return l;
    }

    /** One row: the icon, the words, an optional value, and the chevron when it leads somewhere. */
    private void row(LinearLayout card, int icon, String label, String value, boolean last, View.OnClickListener click) {
        row(card, icon, label, null, value, last, false, click);
    }

    /** The same row with a second, quieter line under the label, and an optional accent label. */
    private void row(LinearLayout card, int icon, String label, String sub, String value, boolean last,
                     boolean accent, View.OnClickListener click) {
        if (!last && card.getChildCount() > 0) card.addView(divider());
        LinearLayout r = new LinearLayout(this);
        r.setOrientation(LinearLayout.HORIZONTAL);
        r.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
        Ui.dir(r);
        r.setMinimumHeight(Ui.dp(this, 56));
        ImageView i = new ImageView(this);
        i.setImageResource(icon);
        r.addView(i, new LinearLayout.LayoutParams(Ui.dp(this, 20), Ui.dp(this, 20)));
        TextView t = new TextView(this);
        t.setText(label);
        t.setTextColor(getColor(accent ? R.color.brown : R.color.ink));
        t.setTextSize(15);
        t.setGravity(Gravity.START);
        LinearLayout.LayoutParams tp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        tp.setMarginStart(Ui.dp(this, 14));
        if (sub == null || sub.length() == 0) {
            r.addView(t, tp);
        } else {
            LinearLayout words = new LinearLayout(this);
            words.setOrientation(LinearLayout.VERTICAL);
            words.setGravity(Gravity.START);
            words.addView(t);
            TextView s2 = new TextView(this);
            s2.setText(sub);
            s2.setTextColor(getColor(R.color.muted));
            s2.setTextSize(12);
            s2.setGravity(Gravity.START);
            s2.setPaddingRelative(0, Ui.dp(this, 3), 0, 0);
            words.addView(s2);
            r.addView(words, tp);
        }
        View gap = new View(this);
        r.addView(gap, new LinearLayout.LayoutParams(0, 1, 1f));
        if (value != null && value.length() > 0) {
            TextView v = new TextView(this);
            v.setText(value);
            v.setTextColor(getColor(R.color.muted));
            v.setTextSize(13);
            // The row measures this text with no width limit, so the words sit at the visual
            // left of their own layout whatever the language. Anything relative drifts off-screen.
            v.setGravity(Gravity.LEFT);
            v.setSingleLine(true);
            r.addView(v, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        }
        if (click != null) {
            ImageView chev = new ImageView(this);
            chev.setImageResource(R.drawable.ic_chev);
            LinearLayout.LayoutParams cp = new LinearLayout.LayoutParams(Ui.dp(this, 16), Ui.dp(this, 16));
            cp.setMarginStart(Ui.dp(this, 8));
            r.addView(chev, cp);
            r.setClickable(true);
            r.setOnClickListener(click);
        }
        card.addView(r);
    }

    private void switchRow(LinearLayout card, String label) {
        if (card.getChildCount() > 0) card.addView(divider());
        LinearLayout r = new LinearLayout(this);
        r.setOrientation(LinearLayout.HORIZONTAL);
        r.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
        r.setMinimumHeight(Ui.dp(this, 56));
        ImageView i = new ImageView(this);
        i.setImageResource(R.drawable.ic_bell);
        r.addView(i, new LinearLayout.LayoutParams(Ui.dp(this, 20), Ui.dp(this, 20)));
        TextView t = new TextView(this);
        t.setText(label);
        t.setTextColor(getColor(R.color.ink));
        t.setTextSize(15);
        t.setGravity(Gravity.START);
        LinearLayout.LayoutParams tp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        tp.setMarginStart(Ui.dp(this, 14));
        r.addView(t, tp);
        final boolean allowed = Update.systemAllows(this);
        final boolean on = Update.notesOn(this) && allowed;
        final Switch sw = new Switch(this);
        sw.setChecked(on);
        sw.setThumbTintList(ColorStateList.valueOf(on ? getColor(R.color.brown) : getColor(R.color.muted)));
        sw.setTrackTintList(ColorStateList.valueOf(getColor(on ? R.color.border : R.color.bubble_in)));
        r.addView(sw);
        card.addView(r);
        sw.setOnCheckedChangeListener(new CompoundButton.OnCheckedChangeListener() {
            @Override public void onCheckedChanged(CompoundButton cb, boolean checked) {
                Update.setNotes(SettingsActivity.this, checked);
                if (checked && Build.VERSION.SDK_INT >= 33
                    && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[] { "android.permission.POST_NOTIFICATIONS" }, Update.REQ_NOTIFY);
                }
                paint();   // the switch always shows what the phone actually allows
            }
        });
        if (!allowed) {
            TextView off = new TextView(this);
            off.setText(R.string.set_notes_off);
            off.setTextColor(getColor(R.color.muted));
            off.setTextSize(11);
            off.setGravity(Gravity.START);
            off.setPaddingRelative(0, 0, Ui.dp(this, 34), Ui.dp(this, 8));
            card.addView(off);
        }
    }

    private View divider() {
        View v = new View(this);
        v.setBackgroundColor(getColor(R.color.border));
        v.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, Ui.dp(this, 1)));
        return v;
    }

    private void chooseSize() {
        final android.app.Dialog d = new android.app.Dialog(this);
        d.requestWindowFeature(android.view.Window.FEATURE_NO_TITLE);
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setBackgroundResource(R.drawable.bg_card);
        card.setPaddingRelative(Ui.dp(this, 18), Ui.dp(this, 18), Ui.dp(this, 18), Ui.dp(this, 18));
        TextView title = new TextView(this);
        title.setText(R.string.set_text);
        title.setTextColor(getColor(R.color.ink));
        title.setTextSize(16);
        title.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        title.setGravity(Gravity.START);
        card.addView(title);
        final String[] labels = { getString(R.string.set_small), getString(R.string.set_medium), getString(R.string.set_large) };
        final int cur = Ui.textSize(this);
        for (int i = 0; i < labels.length; i++) {
            final int idx = i;
            boolean sel = i == cur;
            TextView t = new TextView(this);
            t.setText(labels[i]);
            t.setGravity(Gravity.CENTER);
            t.setTextSize(14);
            t.setTextColor(sel ? getColor(R.color.ground) : getColor(R.color.ink));
            t.setBackgroundResource(sel ? R.drawable.bg_btn_primary : R.drawable.bg_quiet);
            t.setClickable(true);
            LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, Ui.dp(this, 44));
            p.topMargin = Ui.dp(this, 10);
            card.addView(t, p);
            t.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) {
                Ui.setTextSize(SettingsActivity.this, idx);
                d.dismiss();
                paint();
            }});
        }
        d.setContentView(card);
        d.show();
    }

    @Override public void onRequestPermissionsResult(int req, String[] perms, int[] res) {
        super.onRequestPermissionsResult(req, perms, res);
        if (req == Update.REQ_NOTIFY) paint();
    }
}
