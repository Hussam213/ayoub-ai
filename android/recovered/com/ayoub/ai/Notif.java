package com.ayoub.ai;

/* loaded from: classes.dex */
public class Notif {
    static final java.lang.String CH_APPROVE = "approvals";
    static final java.lang.String CH_REPLY = "replies";
    static android.content.Context CTX = null;
    static final java.lang.String KEY_TEXT = "reply_text";
    static final java.lang.String PREFS = "ayoubai";
    static final java.lang.String QKEY = "queued_replies";

    static android.content.Context appCtx(android.content.Context context) {
        if (context == null) {
            return null;
        }
        return context.getApplicationContext();
    }

    static void ensureChannel(android.content.Context context) {
        android.app.NotificationManager notificationManager;
        if (android.os.Build.VERSION.SDK_INT >= 26 && (notificationManager = (android.app.NotificationManager) context.getSystemService("notification")) != null) {
            android.app.NotificationChannel notificationChannel = new android.app.NotificationChannel(CH_REPLY, "ردود Aybo", 4);
            notificationChannel.setDescription("ردود المساعد في الشات");
            android.app.NotificationChannel notificationChannel2 = new android.app.NotificationChannel(CH_APPROVE, "طلبات محتاجة موافقتك", 4);
            notificationChannel2.setDescription("طلبات بتستنى موافقتك");
            notificationManager.createNotificationChannel(notificationChannel);
            notificationManager.createNotificationChannel(notificationChannel2);
        }
    }

    static void show(android.content.Context context, java.lang.String str, java.lang.String str2, java.lang.String str3) {
        android.app.Notification.Builder priority;
        ensureChannel(context);
        android.app.NotificationManager notificationManager = (android.app.NotificationManager) context.getSystemService("notification");
        if (notificationManager == null) {
            return;
        }
        java.lang.String str4 = CH_APPROVE;
        if (!CH_APPROVE.equals(str3)) {
            str4 = CH_REPLY;
        }
        android.content.Intent intent = new android.content.Intent(context, (java.lang.Class<?>) com.ayoub.ai.MainActivity.class);
        intent.setFlags(603979776);
        android.app.PendingIntent activity = android.app.PendingIntent.getActivity(context, 0, intent, 67108864 | 134217728);
        if (android.os.Build.VERSION.SDK_INT >= 26) {
            priority = new android.app.Notification.Builder(context, str4);
        } else {
            priority = new android.app.Notification.Builder(context).setPriority(1);
        }
        if (str == null) {
            str = "Aybo";
        }
        android.app.Notification.Builder smallIcon = priority.setContentTitle(str).setContentText(str2 == null ? "" : str2).setSmallIcon(android.R.drawable.ic_dialog_email);
        android.app.Notification.BigTextStyle bigTextStyle = new android.app.Notification.BigTextStyle();
        if (str2 == null) {
            str2 = "";
        }
        smallIcon.setStyle(bigTextStyle.bigText(str2)).setContentIntent(activity).setAutoCancel(true);
        android.app.RemoteInput build = new android.app.RemoteInput.Builder(KEY_TEXT).setLabel("رد").build();
        android.content.Intent intent2 = new android.content.Intent(context, (java.lang.Class<?>) com.ayoub.ai.Notif.ReplyReceiver.class);
        intent2.putExtra("tag", str3);
        priority.addAction(new android.app.Notification.Action.Builder(android.R.drawable.ic_menu_send, "رد", android.app.PendingIntent.getBroadcast(context, 1, intent2, 67108864 | 134217728)).addRemoteInput(build).build());
        if (str3 == null) {
            str3 = "reply";
        }
        try {
            notificationManager.notify(str3, 7, priority.build());
        } catch (java.lang.Exception e) {
        }
    }

    static void queueReply(android.content.Context context, java.lang.String str) {
        if (context == null || str == null) {
            return;
        }
        android.content.SharedPreferences sharedPreferences = context.getSharedPreferences(PREFS, 0);
        try {
            org.json.JSONArray jSONArray = new org.json.JSONArray(sharedPreferences.getString(QKEY, "[]"));
            jSONArray.put(str);
            sharedPreferences.edit().putString(QKEY, jSONArray.toString()).apply();
        } catch (java.lang.Exception e) {
            sharedPreferences.edit().putString(QKEY, "[\"" + str.replace("\"", "'") + "\"]").apply();
        }
    }

    static java.lang.String takeQueueJson(android.content.Context context) {
        return context == null ? "[]" : context.getSharedPreferences(PREFS, 0).getString(QKEY, "[]");
    }

    static void clearQueue(android.content.Context context) {
        if (context == null) {
            return;
        }
        context.getSharedPreferences(PREFS, 0).edit().remove(QKEY).apply();
    }

    public static class ReplyReceiver extends android.content.BroadcastReceiver {
        @Override // android.content.BroadcastReceiver
        public void onReceive(android.content.Context context, android.content.Intent intent) {
            android.os.Bundle resultsFromIntent = android.app.RemoteInput.getResultsFromIntent(intent);
            java.lang.CharSequence charSequence = resultsFromIntent != null ? resultsFromIntent.getCharSequence(com.ayoub.ai.Notif.KEY_TEXT) : null;
            if (charSequence == null || charSequence.length() == 0) {
                return;
            }
            android.app.NotificationManager notificationManager = (android.app.NotificationManager) context.getSystemService("notification");
            if (notificationManager != null) {
                notificationManager.cancel("reply", 7);
            }
            com.ayoub.ai.MainActivity.deliverReply(charSequence.toString());
        }
    }
}
