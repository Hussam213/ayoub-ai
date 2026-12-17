package com.ayoub.ai.app;

import android.content.Context;

import android.view.View;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

/** A new account with a password he chooses here, and straight in. */
public class CreateAccountActivity extends AuthScreen {

    @Override protected void attachBaseContext(Context base) {
        super.attachBaseContext(Lang.wrap(base));
    }
    @Override protected void build() {
        Ui.title(this, box, getString(R.string.choose_new));
        LinearLayout card = Ui.card(this, box, "", getString(R.string.new_screen_sub));
        final EditText mail = field(card, getString(R.string.email), false, R.string.email_hint, known());
        final EditText pass = field(card, getString(R.string.password), true, 0, "");
        final TextView make = Ui.button(this, getString(R.string.make_account));
        card.addView(make);
        final TextView say = status(card);

        make.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                final String m = mail.getText().toString().trim(), p = pass.getText().toString();
                if (m.length() == 0) { fail(say, getString(R.string.create_need_email)); return; }
                if (p.length() == 0) { fail(say, getString(R.string.create_need_pass)); return; }
                work(make, getString(R.string.make_account), say, new Job() {
                    @Override public Account.Res run() { return Account.signUp(m, p); }
                    @Override public void done(Account.Res r, TextView s) {
                        if (r.ok && enter(m, r.id, r.refresh)) return;
                        fail(s, r.ok ? Account.GENERIC() : r.error);
                    }
                });
            }
        });
    }
}
