package com.ayoub.ai.app;

import android.content.Context;

import android.text.InputType;
import android.view.View;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

/** A six-digit code on his own email, then in. No password to remember and nothing paid. */
public class CodeSignInActivity extends AuthScreen {

    @Override protected void attachBaseContext(Context base) {
        super.attachBaseContext(Lang.wrap(base));
    }
    private View codeStep;

    @Override protected void build() {
        Ui.title(this, box, getString(R.string.choose_code));
        LinearLayout card = Ui.card(this, box, "", getString(R.string.code_screen_sub));
        final EditText mail = field(card, getString(R.string.email), false, R.string.email_hint, known());
        final TextView send = Ui.button(this, getString(R.string.send_code));
        card.addView(send);

        final LinearLayout step = new LinearLayout(this);
        step.setOrientation(LinearLayout.VERTICAL);
        final EditText code = field(step, getString(R.string.code_label), false, R.string.code_hint, "");
        code.setInputType(InputType.TYPE_CLASS_NUMBER);
        code.setHorizontallyScrolling(false);
        final TextView go = Ui.button(this, getString(R.string.login_go));
        step.addView(go);
        step.setVisibility(View.GONE);
        card.addView(step);
        codeStep = step;

        final TextView say = status(card);

        send.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                final String m = mail.getText().toString().trim();
                if (m.length() == 0) { fail(say, getString(R.string.code_need_email)); return; }
                work(send, getString(R.string.send_code), say, new Job() {
                    @Override public Account.Res run() { return Account.sendCode(m); }
                    @Override public void done(Account.Res r, TextView s) {
                        if (!r.ok) { fail(s, r.error); return; }
                        step.setVisibility(View.VISIBLE);
                        note(s, R.string.code_sent);
                        code.requestFocus();
                    }
                });
            }
        });

        go.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                final String m = mail.getText().toString().trim();
                final String c = code.getText().toString().trim();
                if (c.length() == 0) { fail(say, getString(R.string.code_need_code)); return; }
                work(go, getString(R.string.login_go), say, new Job() {
                    @Override public Account.Res run() { return Account.codeSignIn(m, c); }
                    @Override public void done(Account.Res r, TextView s) {
                        if (r.ok && enter(m, r.id, r.refresh)) return;
                        fail(s, r.ok ? Account.GENERIC() : r.error);
                    }
                });
            }
        });
    }

    /** Opens the code field the way a delivered code does, so that state can be looked at. */
    void showCodeStep() {
        if (codeStep != null) codeStep.setVisibility(View.VISIBLE);
    }
}
