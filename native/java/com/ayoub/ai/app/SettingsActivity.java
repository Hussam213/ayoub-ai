package com.ayoub.ai.app;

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
    private LinearLayout box;
    private boolean cleared;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        setContentView(R.layout.activity_plain);
        getWindow().getDecorView().setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        Ui.back(this);
        box = (LinearLayout) findViewById(R.id.box);
        paint();
    }

    private void paint() {
        box.removeAllViews();
        identity();
        doors();
        account();
        preferences();
        conversation();
        about();
        signOut();
    }

    private void identity() {
        ImageView mark = new ImageView(this);
        mark.setImageResource(R.drawable.ic_mark);
        LinearLayout.LayoutParams mp = new LinearLayout.LayoutParams(Ui.dp(this, 54), Ui.dp(this, 54));
        mp.gravity = Gravity.CENTER_HORIZONTAL;
        mp.topMargin = Ui.dp(this, 6);
        box.addView(mark, mp);

        TextView name = new TextView(this);
        name.setText(R.string.app_name);
        name.setTextColor(getColor(R.color.brown));
        name.setTextSize(20);
        name.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        name.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams np = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        np.topMargin = Ui.dp(this, 10);
        np.bottomMargin = Ui.dp(this, 6);
        box.addView(name, np);
    }

    /** What the tab bar used to do, now one card in the hub. */
    private void doors() {
        LinearLayout g = group();
        row(g, R.drawable.ic_pen, getString(R.string.hub_new), null, false, new View.OnClickListener() {
            @Override public void onClick(View v) {
                Auth.prefs(SettingsActivity.this).edit().putBoolean("freshChat", true).apply();
                finish();
            }
        });
        row(g, R.drawable.ic_lock, getString(R.string.hub_vault), null, true, new View.OnClickListener() {
            @Override public void onClick(View v) {
                startActivity(new Intent(SettingsActivity.this, VaultActivity.class));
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
        row(g, R.drawable.ic_trash, getString(R.string.set_clear),
            cleared ? getString(R.string.set_cleared) : null, false, new View.OnClickListener() {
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
        row(g, R.drawable.ic_out, getString(R.string.set_signout), null, false, new View.OnClickListener() {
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
        l.setPadding(Ui.dp(this, 16), Ui.dp(this, 2), Ui.dp(this, 16), Ui.dp(this, 2));
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        p.topMargin = Ui.dp(this, 10);
        box.addView(l, p);
        return l;
    }

    /** One row: the icon, the words, an optional value, and the chevron when it leads somewhere. */
    private void row(LinearLayout card, int icon, String label, String value, boolean last, View.OnClickListener click) {
        if (!last && card.getChildCount() > 0) card.addView(divider());
        LinearLayout r = new LinearLayout(this);
        r.setOrientation(LinearLayout.HORIZONTAL);
        r.setGravity(Gravity.RIGHT | Gravity.CENTER_VERTICAL);
        r.setMinimumHeight(Ui.dp(this, 56));
        ImageView i = new ImageView(this);
        i.setImageResource(icon);
        r.addView(i, new LinearLayout.LayoutParams(Ui.dp(this, 20), Ui.dp(this, 20)));
        TextView t = new TextView(this);
        t.setText(label);
        t.setTextColor(getColor(R.color.brown));
        t.setTextSize(15);
        t.setGravity(Gravity.RIGHT);
        LinearLayout.LayoutParams tp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        tp.setMarginStart(Ui.dp(this, 14));
        r.addView(t, tp);
        if (value != null && value.length() > 0) {
            TextView v = new TextView(this);
            v.setText(value);
            v.setTextColor(getColor(R.color.muted));
            v.setTextSize(13);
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
        r.setGravity(Gravity.RIGHT | Gravity.CENTER_VERTICAL);
        r.setMinimumHeight(Ui.dp(this, 56));
        ImageView i = new ImageView(this);
        i.setImageResource(R.drawable.ic_bell);
        r.addView(i, new LinearLayout.LayoutParams(Ui.dp(this, 20), Ui.dp(this, 20)));
        TextView t = new TextView(this);
        t.setText(label);
        t.setTextColor(getColor(R.color.brown));
        t.setTextSize(15);
        t.setGravity(Gravity.RIGHT);
        LinearLayout.LayoutParams tp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        tp.setMarginStart(Ui.dp(this, 14));
        r.addView(t, tp);
        final boolean allowed = Update.systemAllows(this);
        final boolean on = Update.notesOn(this) && allowed;
        final Switch sw = new Switch(this);
        sw.setChecked(on);
        sw.setThumbTintList(ColorStateList.valueOf(on ? getColor(R.color.brown) : getColor(R.color.muted)));
        sw.setTrackTintList(ColorStateList.valueOf(on ? 0x2E4E2A10 : 0x1F4E2A10));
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
            off.setGravity(Gravity.RIGHT);
            off.setPadding(Ui.dp(this, 34), 0, 0, Ui.dp(this, 8));
            card.addView(off);
        }
    }

    private View divider() {
        View v = new View(this);
        v.setBackgroundColor(0x1F4E2A10);
        v.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, Ui.dp(this, 1)));
        return v;
    }

    private void chooseSize() {
        final android.app.Dialog d = new android.app.Dialog(this);
        d.requestWindowFeature(android.view.Window.FEATURE_NO_TITLE);
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setBackgroundResource(R.drawable.bg_card);
        card.setPadding(Ui.dp(this, 18), Ui.dp(this, 18), Ui.dp(this, 18), Ui.dp(this, 18));
        TextView title = new TextView(this);
        title.setText(R.string.set_text);
        title.setTextColor(getColor(R.color.brown));
        title.setTextSize(16);
        title.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        title.setGravity(Gravity.RIGHT);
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
            t.setTextColor(sel ? getColor(R.color.ground) : getColor(R.color.brown));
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
