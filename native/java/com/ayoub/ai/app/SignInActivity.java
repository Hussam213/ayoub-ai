package com.ayoub.ai.app;

import android.content.Intent;
import android.graphics.Typeface;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * First run only, and it is nothing but a chooser: the three ways in, one button each, and a line
 * saying where the Telegram code went. Each choice opens its own screen.
 */
public class SignInActivity extends AuthScreen {
    @Override protected void build() {
        // The first screen of the app has nothing behind it, so it carries no back arrow.
        View back = findViewById(R.id.back);
        if (back != null) back.setVisibility(View.GONE);

        ImageView mark = new ImageView(this);
        mark.setImageResource(R.drawable.ic_mark);
        LinearLayout.LayoutParams mp = new LinearLayout.LayoutParams(Ui.dp(this, 74), Ui.dp(this, 74));
        mp.gravity = Gravity.CENTER_HORIZONTAL;
        mp.topMargin = Ui.dp(this, 10);
        box.addView(mark, mp);

        TextView name = new TextView(this);
        name.setText(R.string.app_name);
        name.setTextColor(getColor(R.color.brown));
        name.setTextSize(26);
        name.setTypeface(Typeface.DEFAULT_BOLD);
        name.setGravity(Gravity.CENTER);
        name.setLetterSpacing(-0.02f);
        LinearLayout.LayoutParams np = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        np.topMargin = Ui.dp(this, 12);
        box.addView(name, np);

        TextView line = new TextView(this);
        line.setText(R.string.choose_line);
        line.setTextColor(getColor(R.color.muted));
        line.setTextSize(13);
        line.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = Ui.dp(this, 8);
        lp.bottomMargin = Ui.dp(this, 16);
        box.addView(line, lp);

        box.addView(choice(R.string.choose_code, CodeSignInActivity.class, 0));
        box.addView(choice(R.string.choose_new, CreateAccountActivity.class, 12));
        box.addView(choice(R.string.choose_reset, ResetPasswordActivity.class, 12));

        // Said once, quietly, because he will look for it: the Telegram code is gone from the server.
        TextView note = new TextView(this);
        note.setText(R.string.phone_off);
        note.setTextColor(getColor(R.color.muted));
        note.setTextSize(12);
        note.setGravity(Gravity.CENTER);
        note.setLineSpacing(Ui.dp(this, 2), 1f);
        LinearLayout.LayoutParams op = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        op.topMargin = Ui.dp(this, 22);
        box.addView(note, op);
    }

    private TextView choice(int label, final Class<?> screen, int gap) {
        TextView b = Ui.button(this, getString(label));
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        p.topMargin = Ui.dp(this, gap);
        b.setLayoutParams(p);
        b.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { startActivity(new Intent(SignInActivity.this, screen)); }
        });
        return b;
    }
}
