package com.ayoub.ai.app;

import android.content.Context;

import android.app.Activity;
import android.os.Bundle;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.TextView;

/** What the app is and where its work happens. Every line here is true of the build it ships in. */
public class AboutActivity extends Activity {

    @Override protected void attachBaseContext(Context base) {
        super.attachBaseContext(Lang.wrap(base));
    }
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        setContentView(R.layout.activity_plain);
        getWindow().getDecorView().setLayoutDirection(Lang.rtl() ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
        Ui.back(this);
        LinearLayout box = (LinearLayout) findViewById(R.id.box);
        Ui.title(this, box, getString(R.string.about_title));
        Ui.card(this, box, getString(R.string.about_by), getString(R.string.about_browsing_sub));
        Ui.card(this, box, getString(R.string.about_version), Ui.version(this));
        Ui.card(this, box, getString(R.string.about_browsing), getString(R.string.about_browsing_body));
    }
}
