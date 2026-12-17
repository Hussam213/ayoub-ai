package com.ayoub.ai.app;

import android.content.Context;

import android.content.Intent;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.RippleDrawable;
import android.os.Build;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import com.google.android.gms.auth.api.signin.GoogleSignIn;
import com.google.android.gms.auth.api.signin.GoogleSignInAccount;
import com.google.android.gms.auth.api.signin.GoogleSignInClient;
import com.google.android.gms.auth.api.signin.GoogleSignInOptions;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.tasks.Task;

/**
 * First run only: a chooser, restrained. One white card for Google, one gold rule, one filled
 * button for the code on his email, one outlined sibling, and a quiet link. Nothing decorated.
 */
public class SignInActivity extends AuthScreen {

    @Override protected void attachBaseContext(Context base) {
        super.attachBaseContext(Lang.wrap(base));
    }
    /** The project's Web client. The Android client for this package and key is registered beside it. */
    private static final String WEB_CLIENT = "194864494610-pih3ecvniolus57hmae8civ2rm6ko9s7.apps.googleusercontent.com";
    private static final int RC_GOOGLE = 12;

    private GoogleSignInClient google;
    private TextView say;
    private View googleButton;

    @Override protected void build() {
        // The first screen of the app has nothing behind it, so it carries no back arrow.
        View back = findViewById(R.id.back);
        if (back != null) back.setVisibility(View.GONE);
        box.setPaddingRelative(Ui.dp(this, 24), box.getPaddingTop(), Ui.dp(this, 24), box.getPaddingBottom());

        ImageView mark = new ImageView(this);
        mark.setImageResource(R.drawable.ic_mark);
        LinearLayout.LayoutParams mp = new LinearLayout.LayoutParams(Ui.dp(this, 84), Ui.dp(this, 84));
        mp.gravity = Gravity.CENTER_HORIZONTAL;
        mp.topMargin = Ui.dp(this, 96);
        box.addView(mark, mp);

        TextView name = new TextView(this);
        name.setText(R.string.wordmark);
        name.setTextColor(getColor(R.color.brown));
        name.setTextSize(22);
        name.setTypeface(Typeface.DEFAULT_BOLD);
        name.setGravity(Gravity.CENTER);
        name.setLetterSpacing(-0.03f);
        LinearLayout.LayoutParams np = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        np.topMargin = Ui.dp(this, 16);
        box.addView(name, np);

        TextView line = new TextView(this);
        line.setText(R.string.choose_line);
        line.setTextColor(getColor(R.color.muted));
        line.setTextSize(13);
        line.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = Ui.dp(this, 8);
        lp.bottomMargin = Ui.dp(this, 30);
        box.addView(line, lp);

        // Google first: the phone's own account picker, then the same Firebase session the app uses.
        googleButton = googleCard(R.string.choose_google);
        box.addView(googleButton, tall(0));
        googleButton.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { openGoogle(); }
        });
        say = new TextView(this);
        say.setId(R.id.say);
        say.setTextSize(12);
        say.setTextColor(BAD);
        say.setGravity(Gravity.CENTER);
        say.setLineSpacing(Ui.dp(this, 2), 1f);
        say.setPaddingRelative(0, Ui.dp(this, 8), 0, 0);
        say.setVisibility(View.GONE);
        box.addView(say);

        box.addView(goldRule(), ruleGap());

        TextView code = primaryButton(R.string.choose_code);
        code.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { startActivity(new Intent(SignInActivity.this, CodeSignInActivity.class)); }
        });
        box.addView(code, tall(0));

        TextView create = outlineButton(R.string.choose_new);
        create.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { startActivity(new Intent(SignInActivity.this, CreateAccountActivity.class)); }
        });
        box.addView(create, tall(14));

        TextView reset = linkButton(R.string.choose_reset);
        reset.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { startActivity(new Intent(SignInActivity.this, ResetPasswordActivity.class)); }
        });
        LinearLayout.LayoutParams rp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        rp.topMargin = Ui.dp(this, 22);
        box.addView(reset, rp);

        // Said once, quietly, because he will look for it: the Telegram code is gone from the server.
        TextView note = new TextView(this);
        note.setText(R.string.phone_off);
        note.setTextColor(getColor(R.color.muted));
        note.setTextSize(11);
        note.setGravity(Gravity.CENTER);
        note.setLineSpacing(Ui.dp(this, 2), 1f);
        LinearLayout.LayoutParams op = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        op.topMargin = Ui.dp(this, 18);
        box.addView(note, op);

        try {
            GoogleSignInOptions o = new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
                .requestIdToken(WEB_CLIENT)
                .requestEmail()
                .build();
            google = GoogleSignIn.getClient(this, o);
        } catch (Throwable t) {
            google = null;   // no Play Services: the button says so instead of doing nothing
        }
    }

    private LinearLayout.LayoutParams tall(int gap) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, Ui.dp(this, 56));
        p.topMargin = Ui.dp(this, gap);
        return p;
    }

    private LinearLayout.LayoutParams ruleGap() {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        p.topMargin = Ui.dp(this, 18);
        p.bottomMargin = Ui.dp(this, 18);
        return p;
    }

    private Drawable ripple(int bg) {
        return new RippleDrawable(ColorStateList.valueOf(getColor(R.color.border)), getDrawable(bg), null);
    }

    /** The primary: white card, hairline border, Google's own four-colour mark on the leading edge. */
    private LinearLayout googleCard(int label) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setBackground(ripple(R.drawable.bg_btn_white));
        row.setElevation(Ui.dp(this, 2));
        row.setClickable(true);
        ImageView g = new ImageView(this);
        g.setImageResource(R.drawable.ic_google);
        LinearLayout.LayoutParams gp = new LinearLayout.LayoutParams(Ui.dp(this, 22), Ui.dp(this, 22));
        gp.setMarginStart(Ui.dp(this, 18));
        row.addView(g, gp);
        TextView t = new TextView(this);
        t.setText(label);
        t.setTextColor(getColor(R.color.ink));
        t.setTextSize(16);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams tp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f);
        tp.setMarginEnd(Ui.dp(this, 40));
        row.addView(t, tp);
        return row;
    }

    /** One gold hairline, broken by a small «أو» on a cream pill. The single premium cue on this screen. */
    private LinearLayout goldRule() {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        View left = new View(this);
        left.setBackgroundColor(0x2E49372D);
        LinearLayout.LayoutParams lpl = new LinearLayout.LayoutParams(0, Ui.dp(this, 1), 1f);
        row.addView(left, lpl);
        TextView or = new TextView(this);
        or.setText(R.string.or_word);
        or.setTextColor(getColor(R.color.muted));
        or.setTextSize(12);
        or.setGravity(Gravity.CENTER);
        or.setBackgroundResource(R.drawable.bg_pill);
        or.setPaddingRelative(Ui.dp(this, 12), Ui.dp(this, 4), Ui.dp(this, 12), Ui.dp(this, 4));
        LinearLayout.LayoutParams op = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        op.setMarginStart(Ui.dp(this, 12));
        op.setMarginEnd(Ui.dp(this, 12));
        row.addView(or, op);
        View right = new View(this);
        right.setBackgroundColor(0x2E49372D);
        LinearLayout.LayoutParams rpl = new LinearLayout.LayoutParams(0, Ui.dp(this, 1), 1f);
        row.addView(right, rpl);
        return row;
    }

    /** The one that does the work today: soft gradient, hairline sheen, cream type. */
    private TextView primaryButton(int label) {
        TextView t = new TextView(this);
        t.setText(label);
        t.setTextColor(getColor(R.color.ground));
        t.setTextSize(15);
        t.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        t.setLetterSpacing(0.02f);
        t.setGravity(Gravity.CENTER);
        t.setBackground(ripple(R.drawable.bg_btn_primary));
        t.setElevation(Ui.dp(this, 6));
        if (Build.VERSION.SDK_INT >= 28) {
            t.setOutlineAmbientShadowColor(0x2E49372D);
            t.setOutlineSpotShadowColor(0x2E49372D);
        }
        t.setClickable(true);
        return t;
    }

    private TextView outlineButton(int label) {
        TextView t = new TextView(this);
        t.setText(label);
        t.setTextColor(getColor(R.color.ink));
        t.setTextSize(15);
        t.setGravity(Gravity.CENTER);
        t.setBackground(ripple(R.drawable.bg_btn_outline));
        t.setClickable(true);
        return t;
    }

    private TextView linkButton(int label) {
        TextView t = new TextView(this);
        t.setText(label);
        t.setTextColor(getColor(R.color.muted));
        t.setTextSize(14);
        t.setGravity(Gravity.CENTER);
        t.setPaddingRelative(0, Ui.dp(this, 10), 0, Ui.dp(this, 10));
        return t;
    }

    private void openGoogle() {
        if (google == null) {
            fail(say, getString(R.string.google_unavailable));
            return;
        }
        say.setVisibility(View.VISIBLE);
        say.setTextColor(getColor(R.color.muted));
        say.setText(R.string.google_opening);
        try {
            startActivityForResult(google.getSignInIntent(), RC_GOOGLE);
        } catch (Throwable t) {
            fail(say, getString(R.string.google_unavailable));
        }
    }

    @Override protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req != RC_GOOGLE) return;
        final GoogleSignInAccount account;
        try {
            Task<GoogleSignInAccount> t = GoogleSignIn.getSignedInAccountFromIntent(data);
            account = t.getResult();
        } catch (Throwable e) {
            // 12501 is him backing out of the picker: that is a choice, not a failure, so nothing is said.
            int status = e instanceof ApiException ? ((ApiException) e).getStatusCode() : 0;
            if (status == 12501 || status == 16) { say.setVisibility(View.GONE); return; }
            fail(say, getString(status == 10 ? R.string.google_misconfigured : R.string.google_unavailable));
            return;
        }
        final String idToken = account != null ? account.getIdToken() : null;
        final String mail = account != null && account.getEmail() != null ? account.getEmail() : "";
        if (idToken == null) { fail(say, getString(R.string.google_unavailable)); return; }
        say.setVisibility(View.VISIBLE);
        say.setTextColor(getColor(R.color.muted));
        say.setText(R.string.google_working);
        googleButton.setEnabled(false);
        new Thread(new Runnable() { @Override public void run() {
            final Account.Res r = Account.googleSignIn(idToken);
            runOnUiThread(new Runnable() { @Override public void run() {
                googleButton.setEnabled(true);
                if (r.ok && enter(mail, r.id, r.refresh)) return;
                fail(say, r.ok ? Account.GENERIC() : r.error);
            }});
        }}).start();
    }
}
