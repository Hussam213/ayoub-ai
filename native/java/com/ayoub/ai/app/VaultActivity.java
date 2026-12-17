package com.ayoub.ai.app;

import android.content.Context;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.List;

/** The sites saved on this phone. Each row opens that site in the chat, which opens it on the server. */
public class VaultActivity extends Activity {

    @Override protected void attachBaseContext(Context base) {
        super.attachBaseContext(Lang.wrap(base));
    }
    private LinearLayout box;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        setContentView(R.layout.activity_plain);
        getWindow().getDecorView().setLayoutDirection(Lang.rtl() ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
        Ui.back(this);
        box = (LinearLayout) findViewById(R.id.box);
        paint();
    }

    /**
     * Revoke: the row stays, the access goes. The password is dropped and the site's own cookies
     * are expired, which is what ends a session a page was holding. Page storage can only be
     * cleared wholesale from the browser screen, so that stays there.
     */
    private void revokeSite(String site) {
        Secrets.remove(this, site);
        Vault.revoke(this, site);
        expireCookies(site);
        android.widget.Toast.makeText(this, Lang.t(R.string.vault_revoke_done, site), android.widget.Toast.LENGTH_SHORT).show();
        paint();
    }

    private void expireCookies(String site) {
        try {
            android.webkit.CookieManager cm = android.webkit.CookieManager.getInstance();
            String[] urls = { "https://" + site, "https://www." + site };
            for (String u : urls) {
                String have = cm.getCookie(u);
                if (have == null || have.length() == 0) continue;
                for (String pair : have.split(";")) {
                    String name = pair.split("=")[0].trim();
                    if (name.length() == 0) continue;
                    cm.setCookie(u, name + "=; Max-Age=0; Path=/");
                    cm.setCookie(u, name + "=; Max-Age=0; Path=/; Domain=." + site);
                }
            }
            cm.flush();
        } catch (Throwable t) { }
    }

    /** Adds or changes one site's password. Masked by default, with the same show/hide. */
    private void askPassword(final String site) {
        LinearLayout wrap = new LinearLayout(this);
        wrap.setOrientation(LinearLayout.VERTICAL);
        wrap.setPadding(Ui.dp(this, 20), Ui.dp(this, 8), Ui.dp(this, 20), 0);
        final EditText pass = Ui.input(this, getString(R.string.vault_pass_hint));
        pass.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD);
        final TextView eye = Ui.buttonQuiet(this, getString(R.string.vault_show));
        eye.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                boolean hidden = (pass.getInputType() & android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD) != 0;
                pass.setInputType(android.text.InputType.TYPE_CLASS_TEXT
                    | (hidden ? android.text.InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD : android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD));
                pass.setSelection(pass.getText().length());
                eye.setText(hidden ? R.string.vault_hide : R.string.vault_show);
            }
        });
        wrap.addView(pass);
        wrap.addView(eye);
        final android.app.AlertDialog d = new android.app.AlertDialog.Builder(this)
            .setTitle(Lang.t(R.string.vault_pass_title, site))
            .setView(wrap)
            .setPositiveButton(R.string.vault_save, null)
            .setNegativeButton(R.string.vault_remove, null)
            .create();
        d.setOnShowListener(new android.content.DialogInterface.OnShowListener() {
            @Override public void onShow(android.content.DialogInterface dlg) {
                d.getButton(android.app.AlertDialog.BUTTON_POSITIVE).setOnClickListener(new View.OnClickListener() {
                    @Override public void onClick(View v) {
                        if (Secrets.put(VaultActivity.this, site, pass.getText().toString())) {
                            Vault.restore(VaultActivity.this, site);
                            d.dismiss(); paint();
                        }
                    }
                });
            }
        });
        d.show();
    }

    private void paint() {
        box.removeAllViews();
        Ui.title(this, box, getString(R.string.nav_vault));
        List<String[]> rows = Vault.all(this);
        if (rows.isEmpty()) {
            Ui.card(this, box, getString(R.string.vault_empty), getString(R.string.vault_empty_sub));
        } else {
            for (final String[] row : rows) {
                boolean revoked = row.length > 2 && "1".equals(row[2]);
                String sub = (row[1].length() > 0 ? row[1] : "")
                    + (row[1].length() > 0 ? " · " : "")
                    + getString(revoked ? R.string.vault_revoked
                        : (Secrets.has(this, row[0]) ? R.string.vault_pass_saved : R.string.vault_pass_none));
                LinearLayout card = Ui.card(this, box, row[0], sub);
                LinearLayout actions = new LinearLayout(this);
                actions.setOrientation(LinearLayout.HORIZONTAL);
                actions.setPaddingRelative(0, Ui.dp(this, 10), 0, 0);
                TextView open = Ui.button(this, getString(R.string.vault_open));
                LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
                open.setLayoutParams(p);
                TextView passBtn = Ui.buttonQuiet(this, getString(R.string.vault_pass_set));
                LinearLayout.LayoutParams p3 = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
                p3.setMarginStart(Ui.dp(this, 10));
                passBtn.setLayoutParams(p3);
                actions.addView(open); actions.addView(passBtn);
                card.addView(actions);
                // Revoke and delete sit on their own line: one keeps the site and cuts the access,
                // the other takes the site away. They must never read as the same button.
                LinearLayout second = new LinearLayout(this);
                second.setOrientation(LinearLayout.HORIZONTAL);
                second.setPaddingRelative(0, Ui.dp(this, 8), 0, 0);
                TextView del = Ui.buttonQuiet(this, getString(R.string.vault_remove));
                LinearLayout.LayoutParams p2 = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
                del.setLayoutParams(p2);
                if (revoked) {
                    del.setLayoutParams(new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));
                    second.addView(del);
                } else {
                    final TextView rev = Ui.buttonQuiet(this, getString(R.string.vault_revoke));
                    LinearLayout.LayoutParams pr = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
                    pr.setMarginEnd(Ui.dp(this, 10));
                    rev.setLayoutParams(pr);
                    second.addView(rev);
                    second.addView(del);
                    rev.setOnClickListener(new View.OnClickListener() {
                        @Override public void onClick(View v) { revokeSite(row[0]); }
                    });
                }
                card.addView(second);
                open.setOnClickListener(new View.OnClickListener() {
                    @Override public void onClick(View v) {
                        Intent i = new Intent(VaultActivity.this, MainActivity.class);
                        i.putExtra("ask", Lang.t(R.string.vault_open_ask, row[0]));
                        i.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP);
                        startActivity(i);
                        finish();
                    }
                });
                passBtn.setOnClickListener(new View.OnClickListener() {
                    @Override public void onClick(View v) { askPassword(row[0]); }
                });
                del.setOnClickListener(new View.OnClickListener() {
                    @Override public void onClick(View v) { Secrets.remove(VaultActivity.this, row[0]); Vault.remove(VaultActivity.this, row[0]); paint(); }
                });
            }
        }

        Ui.title(this, box, getString(R.string.vault_add));
        final EditText site = Ui.input(this, getString(R.string.vault_site));
        final EditText user = Ui.input(this, getString(R.string.vault_user));
        final EditText pass = Ui.input(this, getString(R.string.vault_pass_hint));
        pass.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD);
        final TextView eye = Ui.buttonQuiet(this, getString(R.string.vault_show));
        eye.setPaddingRelative(Ui.dp(this, 4), Ui.dp(this, 6), Ui.dp(this, 4), 0);
        eye.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                boolean hidden = (pass.getInputType() & android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD) != 0;
                pass.setInputType(android.text.InputType.TYPE_CLASS_TEXT
                    | (hidden ? android.text.InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD : android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD));
                pass.setSelection(pass.getText().length());
                eye.setText(hidden ? R.string.vault_hide : R.string.vault_show);
            }
        });
        box.addView(site); box.addView(user); box.addView(pass); box.addView(eye);
        TextView add = Ui.button(this, getString(R.string.vault_save));
        box.addView(add);
        add.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                String s = site.getText().toString().trim().replaceAll("^https?://", "").replaceAll("/.*$", "");
                if (s.length() == 0) return;
                Vault.add(VaultActivity.this, s, user.getText().toString().trim());
                String secret = pass.getText().toString();
                if (secret.length() > 0 && !Secrets.put(VaultActivity.this, s, secret)) {
                    Ui.title(VaultActivity.this, box, getString(R.string.vault_enc_failed));
                } else if (secret.length() > 0) {
                    Vault.restore(VaultActivity.this, s);
                }
                paint();
            }
        });
    }
}
