package com.ayoub.ai;

/* loaded from: classes.dex */
public class WatchStop extends android.content.BroadcastReceiver {
    @Override // android.content.BroadcastReceiver
    public void onReceive(android.content.Context context, android.content.Intent intent) {
        try {
            com.ayoub.ai.MainActivity.stopWatchFromNotification();
        } catch (java.lang.Throwable th) {
        }
    }
}
