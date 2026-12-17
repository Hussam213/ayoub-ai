package com.ayoub.ai.app;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * The shape every sign-in screen shares: a round back arrow, a scrolling body, a labelled field,
 * one button that cannot be pressed twice, and a line under it that says what really happened.
 */
abstract class AuthScreen extends Activity {
    static final int BAD = 0xFF49372D;
    protected LinearLayout box;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        setContentView(R.layout.activity_plain);
        getWindow().getDecorView().setLayoutDirection(Lang.rtl() ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
        box = (LinearLayout) findViewById(R.id.box);
        Ui.back(this);
        build();
    }

    protected abstract void build();

    /** One background call, then the truth on screen. */
    protected interface Job {
        Account.Res run();
        void done(Account.Res r, TextView say);
    }

    protected void work(final TextView button, final String label, final TextView say, final Job job) {
        button.setEnabled(false);
        button.setText(R.string.wait);
        say.setText("");
        new Thread(new Runnable() { @Override public void run() {
            Account.Res got;
            try { got = job.run(); }
            catch (Throwable t) { got = Account.Res.bad(Account.GENERIC()); }
            final Account.Res r = got;
            runOnUiThread(new Runnable() { @Override public void run() {
                button.setEnabled(true);
                button.setText(label);
                job.done(r, say);
            }});
        }}).start();
    }

    protected EditText field(LinearLayout card, String label, boolean password, int hint, String value) {
        TextView l = new TextView(this);
        l.setText(label);
        l.setTextColor(getColor(R.color.muted));
        l.setTextSize(12);
        l.setGravity(Gravity.START);
        l.setPaddingRelative(0, Ui.dp(this, 12), 0, Ui.dp(this, 5));
        card.addView(l);
        EditText e = Ui.input(this, hint == 0 ? "" : getString(hint));
        e.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
        e.setTextSize(15);
        e.setInputType(password
            ? InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD
            : InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        // A field that scrolls sideways lays its text out at its own full length, which pushes
        // right-aligned text off the field. Keeping it inside the field width keeps it visible.
        e.setHorizontallyScrolling(false);
        if (value != null && value.length() > 0) e.setText(value);
        LinearLayout.LayoutParams p = (LinearLayout.LayoutParams) e.getLayoutParams();
        p.topMargin = 0;
        card.addView(e);
        return e;
    }

    protected TextView status(LinearLayout card) {
        TextView t = new TextView(this);
        t.setId(R.id.say);
        t.setTextSize(12);
        t.setTextColor(BAD);
        t.setGravity(Gravity.START);
        t.setLineSpacing(Ui.dp(this, 2), 1f);
        t.setPaddingRelative(0, Ui.dp(this, 10), 0, 0);
        card.addView(t);
        return t;
    }

    protected void fail(TextView say, String why) {
        say.setVisibility(View.VISIBLE);
        say.setTextColor(BAD);
        say.setText(why);
    }

    protected void note(TextView say, int res) {
        say.setVisibility(View.VISIBLE);
        say.setTextColor(getColor(R.color.ink));
        say.setText(res);
    }

    /**
     * Signed in: store the session, then open the chat and take this screen off the back stack.
     * The chat decides its first screen from the stored session, so the session has to be written
     * here or the app comes straight back to sign-in. False means nothing was stored: the caller
     * must say so on screen instead of navigating into a loop.
     */
    protected boolean enter(String email, String id, String refresh) {
        if (id == null || id.length() == 0) return false;
        Auth.save(this, id, refresh == null ? "" : refresh);
        if (!Auth.signedIn(this)) return false;
        Auth.prefs(this).edit().putString("lastEmail", email).apply();
        startActivity(new Intent(this, MainActivity.class));
        finish();
        return true;
    }

    /** The address he used last time, or his own address the first time. */
    protected String known() {
        return Auth.prefs(this).getString("lastEmail", getString(R.string.default_email));
    }
}
