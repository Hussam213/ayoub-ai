package com.ayoub.ai.app;

import android.content.Context;

import android.view.View;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

/** A reset link to his email, and a plain line afterwards saying it went. */
public class ResetPasswordActivity extends AuthScreen {

    @Override protected void attachBaseContext(Context base) {
        super.attachBaseContext(Lang.wrap(base));
    }
    @Override protected void build() {
        Ui.title(this, box, getString(R.string.choose_reset));
        LinearLayout card = Ui.card(this, box, "", getString(R.string.reset_screen_sub));
        final EditText mail = field(card, getString(R.string.email), false, R.string.email_hint, known());
        final TextView link = Ui.buttonQuiet(this, getString(R.string.send_link));
        card.addView(link);
        final TextView say = status(card);

        link.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                final String m = mail.getText().toString().trim();
                if (m.length() == 0) { fail(say, getString(R.string.reset_need_email)); return; }
                work(link, getString(R.string.send_link), say, new Job() {
                    @Override public Account.Res run() { return Account.reset(m); }
                    @Override public void done(Account.Res r, TextView s) {
                        if (r.ok) note(s, R.string.reset_sent); else fail(s, r.error);
                    }
                });
            }
        });
    }
}
