package com.ayoub.ai.app;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Real settings: who is signed in, the app build, and sign out. Nothing here is a placeholder. */
public class SettingsActivity extends Activity {
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        setContentView(R.layout.activity_plain);
        getWindow().getDecorView().setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        Ui.back(this);
        LinearLayout box = (LinearLayout) findViewById(R.id.box);
        Ui.title(this, box, getString(R.string.nav_settings));
        Ui.card(this, box, "الحساب", Auth.signedIn(this) ? "مسجّل دخول على نفس حساب التطبيق" : "مش مسجّل دخول");
        Ui.card(this, box, "الإصدار", Ui.version(this));
        TextView about = Ui.button(this, "عن أيبو");
        box.addView(about);
        about.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { startActivity(new Intent(SettingsActivity.this, AboutActivity.class)); }
        });
        TextView out = Ui.buttonQuiet(this, "تسجيل الخروج");
        box.addView(out);
        out.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                Auth.clear(SettingsActivity.this);
                startActivity(new Intent(SettingsActivity.this, SignInActivity.class));
                finish();
            }
        });
    }
}
