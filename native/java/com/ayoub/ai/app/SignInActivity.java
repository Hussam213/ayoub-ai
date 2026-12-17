package com.ayoub.ai.app;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * First run only: the three ways in that the server actually supports — an email and password he
 * already has, a new account with a password he picks, and a reset link for a forgotten password.
 * Every button says what happened afterwards; nothing here claims a success it did not get.
 */
public class SignInActivity extends Activity {
    private static final int BAD = 0xFF8A3B2E;
    private View codeStep;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        setContentView(R.layout.activity_signin);
        getWindow().getDecorView().setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        LinearLayout box = (LinearLayout) findViewById(R.id.box);
        String known = Auth.prefs(this).getString("lastEmail", "");

        ImageView mark = new ImageView(this);
        mark.setImageResource(R.drawable.ic_mark);
        LinearLayout.LayoutParams mp = new LinearLayout.LayoutParams(Ui.dp(this, 74), Ui.dp(this, 74));
        mp.gravity = Gravity.CENTER_HORIZONTAL;
        box.addView(mark, mp);

        TextView name = new TextView(this);
        name.setText(R.string.app_name);
        name.setTextColor(getColor(R.color.brown));
        name.setTextSize(26);
        name.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        name.setGravity(Gravity.CENTER);
        name.setLetterSpacing(-0.02f);
        LinearLayout.LayoutParams np = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        np.topMargin = Ui.dp(this, 12);
        box.addView(name, np);

        TextView line = new TextView(this);
        line.setText(R.string.signin_line);
        line.setTextColor(getColor(R.color.muted));
        line.setTextSize(13);
        line.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = Ui.dp(this, 8);
        lp.bottomMargin = Ui.dp(this, 10);
        box.addView(line, lp);

        // 1. A code on his own email: no password to remember, no SMS, nothing paid.
        LinearLayout one = Ui.card(this, box, getString(R.string.code_in), getString(R.string.code_in_sub));
        final EditText mail0 = field(one, getString(R.string.email), false, known);
        final TextView send = Ui.button(this, getString(R.string.send_code));
        one.addView(send);
        final LinearLayout step2 = new LinearLayout(this);
        step2.setOrientation(LinearLayout.VERTICAL);
        final EditText code = field(step2, getString(R.string.code_label), false, "");
        code.setInputType(InputType.TYPE_CLASS_NUMBER);
        code.setHint(R.string.code_hint);
        final TextView go = Ui.button(this, getString(R.string.login_go));
        step2.addView(go);
        step2.setVisibility(View.GONE);
        one.addView(step2);
        codeStep = step2;
        final TextView say1 = status(one);
        send.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                final String m = mail0.getText().toString().trim();
                if (m.length() == 0) { fail(say1, "اكتب إيميلك الأول."); return; }
                work(send, getString(R.string.send_code), say1, new Job() {
                    @Override public Account.Res run() { return Account.sendCode(m); }
                    @Override public void done(Account.Res r, TextView say) {
                        if (!r.ok) { fail(say, r.error); return; }
                        step2.setVisibility(View.VISIBLE);
                        say.setTextColor(getColor(R.color.brown));
                        say.setText(R.string.code_sent);
                        code.requestFocus();
                    }
                });
            }
        });
        go.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                final String m = mail0.getText().toString().trim();
                final String c = code.getText().toString().trim();
                if (c.length() == 0) { fail(say1, "اكتب الكود اللي وصلك."); return; }
                work(go, getString(R.string.login_go), say1, new Job() {
                    @Override public Account.Res run() { return Account.codeSignIn(m, c); }
                    @Override public void done(Account.Res r, TextView say) {
                        if (r.ok) enter(m); else fail(say, r.error);
                    }
                });
            }
        });

        // 2. A new account, with a password he chooses here.
        LinearLayout two = Ui.card(this, box, getString(R.string.signin_new), getString(R.string.signin_new_sub));
        final EditText mail2 = field(two, getString(R.string.email), false, known);
        final EditText pass2 = field(two, getString(R.string.password), true, "");
        final TextView make = Ui.button(this, getString(R.string.make_account));
        two.addView(make);
        final TextView say2 = status(two);
        make.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                final String m = mail2.getText().toString().trim(), p = pass2.getText().toString();
                if (!need(m, p, say2)) return;
                work(make, getString(R.string.make_account), say2, new Job() {
                    @Override public Account.Res run() { return Account.signUp(m, p); }
                    @Override public void done(Account.Res r, TextView say) {
                        if (r.ok) enter(m); else fail(say, r.error);
                    }
                });
            }
        });

        // 3. A reset link for a password he does not have.
        LinearLayout three = Ui.card(this, box, getString(R.string.signin_reset), getString(R.string.signin_reset_sub));
        final EditText mail3 = field(three, getString(R.string.email), false, known);
        final TextView link = Ui.buttonQuiet(this, getString(R.string.send_link));
        three.addView(link);
        final TextView say3 = status(three);
        link.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                final String m = mail3.getText().toString().trim();
                if (m.length() == 0) { fail(say3, getString(R.string.reset_need_email)); return; }
                work(link, getString(R.string.send_link), say3, new Job() {
                    @Override public Account.Res run() { return Account.reset(m); }
                    @Override public void done(Account.Res r, TextView say) {
                        if (r.ok) {
                            say.setTextColor(getColor(R.color.brown));
                            say.setText(R.string.reset_sent);
                        } else {
                            fail(say, r.error);
                        }
                    }
                });
            }
        });

        // Said plainly, once, so he does not go looking for a button that the server no longer serves.
        TextView note = new TextView(this);
        note.setText(R.string.phone_off);
        note.setTextColor(getColor(R.color.muted));
        note.setTextSize(12);
        note.setGravity(Gravity.CENTER);
        note.setLineSpacing(Ui.dp(this, 2), 1f);
        LinearLayout.LayoutParams op = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        op.topMargin = Ui.dp(this, 20);
        box.addView(note, op);
    }

    /** Opens the code field the way a delivered code does, so the state can be looked at. */
    void showCodeStep() {
        if (codeStep != null) codeStep.setVisibility(View.VISIBLE);
    }

    /** One background call, one button that cannot be pressed twice, one line that reports the truth. */
    private interface Job {
        Account.Res run();
        void done(Account.Res r, TextView say);
    }

    private void work(final TextView button, final String label, final TextView say, final Job job) {
        button.setEnabled(false);
        button.setText(R.string.wait);
        say.setText("");
        new Thread(new Runnable() { @Override public void run() {
            final Account.Res r = job.run();
            runOnUiThread(new Runnable() { @Override public void run() {
                button.setEnabled(true);
                button.setText(label);
                job.done(r, say);
            }});
        }}).start();
    }

    private boolean need(String mail, String pass, TextView say) {
        if (mail.length() == 0) { fail(say, "اكتب الإيميل الأول."); return false; }
        if (pass.length() == 0) { fail(say, "اكتب كلمة السر."); return false; }
        return true;
    }

    private void fail(TextView say, String why) {
        say.setTextColor(BAD);
        say.setText(why);
    }

    private void enter(String email) {
        Auth.prefs(this).edit().putString("lastEmail", email).apply();
        startActivity(new Intent(this, MainActivity.class));
        finish();
    }

    private EditText field(LinearLayout card, String label, boolean password, String value) {
        TextView l = new TextView(this);
        l.setText(label);
        l.setTextColor(getColor(R.color.muted));
        l.setTextSize(12);
        l.setPadding(0, Ui.dp(this, 12), 0, Ui.dp(this, 5));
        card.addView(l);
        EditText e = Ui.input(this, password ? "" : "name@mail.com");
        e.setTextSize(15);
        e.setInputType(password
            ? InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD
            : InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        if (value.length() > 0) e.setText(value);
        LinearLayout.LayoutParams p = (LinearLayout.LayoutParams) e.getLayoutParams();
        p.topMargin = 0;
        card.addView(e);
        return e;
    }

    private TextView status(LinearLayout card) {
        TextView t = new TextView(this);
        t.setTextSize(12);
        t.setTextColor(BAD);
        t.setLineSpacing(Ui.dp(this, 2), 1f);
        t.setPadding(0, Ui.dp(this, 10), 0, 0);
        card.addView(t);
        return t;
    }
}
