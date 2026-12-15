package com.ayoub.ai;

/* loaded from: classes.dex */
public class ScreenSvc extends android.app.Service {
    static final java.lang.String CH = "ayoub_screen";
    static java.lang.Runnable ready;

    @Override // android.app.Service
    public int onStartCommand(android.content.Intent intent, int i, int i2) {
        android.app.Notification build;
        android.app.NotificationManager notificationManager;
        if (android.os.Build.VERSION.SDK_INT >= 26 && (notificationManager = (android.app.NotificationManager) getSystemService("notification")) != null && notificationManager.getNotificationChannel(CH) == null) {
            android.app.NotificationChannel notificationChannel = new android.app.NotificationChannel(CH, "لقطة الشاشة", 2);
            notificationChannel.setShowBadge(false);
            notificationManager.createNotificationChannel(notificationChannel);
        }
        android.app.PendingIntent broadcast = android.app.PendingIntent.getBroadcast(this, 91, new android.content.Intent(this, (java.lang.Class<?>) com.ayoub.ai.WatchStop.class).setAction("com.ayoub.ai.WATCH_STOP"), 67108864 | 134217728);
        if (android.os.Build.VERSION.SDK_INT >= 26) {
            build = new android.app.Notification.Builder(this, CH).setContentTitle("Aybo").setContentText("بيتابع الشاشة — دوس إيقاف لما تخلص").setSmallIcon(android.R.drawable.ic_menu_view).setOngoing(true).addAction(android.R.drawable.ic_menu_close_clear_cancel, "إيقاف", broadcast).build();
        } else {
            build = new android.app.Notification.Builder(this).setContentTitle("Aybo").setContentText("بيبص على الشاشة عشان يرد عليك").setSmallIcon(android.R.drawable.ic_menu_view).addAction(android.R.drawable.ic_menu_close_clear_cancel, "إيقاف", broadcast).build();
        }
        try {
            if (android.os.Build.VERSION.SDK_INT >= 29) {
                startForeground(7801, build, 32);
            } else {
                startForeground(7801, build);
            }
            java.lang.Runnable runnable = ready;
            if (runnable != null) {
                ready = null;
                runnable.run();
            }
        } catch (java.lang.Throwable th) {
            if (ready != null) {
                ready = null;
            }
            if (com.ayoub.ai.MainActivity.live != null) {
                com.ayoub.ai.MainActivity.live.js("window.onScreenShot && window.onScreenShot('', " + org.json.JSONObject.quote("خدمة الشاشة ماشتغلتش: " + th.getClass().getSimpleName()) + ")");
            }
            stopSelf();
        }
        return 2;
    }

    @Override // android.app.Service
    public android.os.IBinder onBind(android.content.Intent intent) {
        return null;
    }
}
