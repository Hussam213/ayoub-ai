package com.ayoub.ai.app;

import android.app.Activity;
import android.os.Bundle;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.TextView;

/** What the app is and where its work happens. Every line here is true of the build it ships in. */
public class AboutActivity extends Activity {
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        setContentView(R.layout.activity_plain);
        getWindow().getDecorView().setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        Ui.back(this);
        LinearLayout box = (LinearLayout) findViewById(R.id.box);
        Ui.title(this, box, "عن أيبو");
        Ui.card(this, box, "أيبو من تطوير HUSSAM AYOUB", "بيفتح المواقع ويقراها على السيرفر، مش على شاشتك.");
        Ui.card(this, box, "الإصدار", Ui.version(this));
        Ui.card(this, box, "التصفح", "بيحصل على متصفح على السيرفر، وكل دوسة بترجع بصورة الصفحة.");
    }
}
