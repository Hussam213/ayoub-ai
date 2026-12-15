package com.ayoub.ai;

/* loaded from: classes.dex */
public class AssistLaunch extends android.app.Activity {
    static final boolean LIVE_BAR = false;

    @Override // android.app.Activity
    protected void onCreate(android.os.Bundle bundle) {
        super.onCreate(bundle);
        try {
            android.content.Intent intent = new android.content.Intent(this, (java.lang.Class<?>) com.ayoub.ai.MainActivity.class);
            intent.addFlags(805306368);
            intent.putExtra("voice", true);
            intent.putExtra("note", true);
            startActivity(intent);
        } catch (java.lang.Throwable th) {
        }
        finish();
        overridePendingTransition(0, 0);
    }
}
