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

    private void paint() {
        box.removeAllViews();
        Ui.title(this, box, getString(R.string.nav_vault));
        List<String[]> rows = Vault.all(this);
        if (rows.isEmpty()) {
            Ui.card(this, box, getString(R.string.vault_empty), getString(R.string.vault_empty_sub));
        } else {
            for (final String[] row : rows) {
                LinearLayout card = Ui.card(this, box, row[0], row[1].length() > 0 ? row[1] : null);
                LinearLayout actions = new LinearLayout(this);
                actions.setOrientation(LinearLayout.HORIZONTAL);
                actions.setPaddingRelative(0, Ui.dp(this, 10), 0, 0);
                TextView open = Ui.button(this, getString(R.string.vault_open));
                LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
                open.setLayoutParams(p);
                TextView del = Ui.buttonQuiet(this, getString(R.string.vault_remove));
                LinearLayout.LayoutParams p2 = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
                p2.setMarginStart(Ui.dp(this, 10));
                del.setLayoutParams(p2);
                actions.addView(open); actions.addView(del);
                card.addView(actions);
                open.setOnClickListener(new View.OnClickListener() {
                    @Override public void onClick(View v) {
                        Intent i = new Intent(VaultActivity.this, MainActivity.class);
                        i.putExtra("ask", Lang.t(R.string.vault_open_ask, row[0]));
                        i.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP);
                        startActivity(i);
                        finish();
                    }
                });
                del.setOnClickListener(new View.OnClickListener() {
                    @Override public void onClick(View v) { Vault.remove(VaultActivity.this, row[0]); paint(); }
                });
            }
        }

        Ui.title(this, box, getString(R.string.vault_add));
        final EditText site = Ui.input(this, getString(R.string.vault_site));
        final EditText user = Ui.input(this, getString(R.string.vault_user));
        box.addView(site); box.addView(user);
        TextView add = Ui.button(this, getString(R.string.vault_save));
        box.addView(add);
        add.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                String s = site.getText().toString().trim().replaceAll("^https?://", "").replaceAll("/.*$", "");
                if (s.length() == 0) return;
                Vault.add(VaultActivity.this, s, user.getText().toString().trim());
                paint();
            }
        });
    }
}
