package com.ayoub.ai;

/* loaded from: classes.dex */
public class Remind extends android.content.BroadcastReceiver {
    static final java.lang.String EXTRA_EVERY = "every";
    static final java.lang.String EXTRA_ID = "id";
    static final java.lang.String EXTRA_TEXT = "text";
    static final java.lang.String KEY = "items";
    static final java.lang.String PREFS = "ayoub-reminders";

    @Override // android.content.BroadcastReceiver
    public void onReceive(android.content.Context context, android.content.Intent intent) {
        java.lang.String stringExtra;
        java.lang.String str = "";
        if (intent == null) {
            stringExtra = "";
        } else {
            try {
                stringExtra = intent.getStringExtra(EXTRA_TEXT);
            } catch (java.lang.Throwable th) {
                return;
            }
        }
        if (intent != null) {
            str = intent.getStringExtra(EXTRA_ID);
        }
        java.lang.String str2 = str;
        if (stringExtra != null && !stringExtra.trim().isEmpty()) {
            com.ayoub.ai.Notif.show(context, "تذكير من Aybo", stringExtra, "reminder");
        }
        boolean z = false;
        if (intent != null && intent.getIntExtra(EXTRA_EVERY, 0) == 1) {
            z = true;
        }
        if (z) {
            try {
                add(context, str2, 86400000 + java.lang.System.currentTimeMillis(), stringExtra, 1);
            } catch (java.lang.Throwable th2) {
            }
        } else {
            drop(context, str2);
        }
    }

    static android.content.SharedPreferences prefs(android.content.Context context) {
        return context.getSharedPreferences(PREFS, 0);
    }

    static org.json.JSONArray items(android.content.Context context) {
        try {
            return new org.json.JSONArray(prefs(context).getString(KEY, "[]"));
        } catch (java.lang.Throwable th) {
            return new org.json.JSONArray();
        }
    }

    static void write(android.content.Context context, org.json.JSONArray jSONArray) {
        try {
            prefs(context).edit().putString(KEY, jSONArray.toString()).apply();
        } catch (java.lang.Throwable th) {
        }
    }

    static android.app.PendingIntent pending(android.content.Context context, java.lang.String str, java.lang.String str2, int i) {
        android.content.Intent intent = new android.content.Intent(context, (java.lang.Class<?>) com.ayoub.ai.Remind.class);
        intent.putExtra(EXTRA_ID, str);
        intent.putExtra(EXTRA_TEXT, str2);
        intent.putExtra(EXTRA_EVERY, i);
        return android.app.PendingIntent.getBroadcast(context, str.hashCode(), intent, 201326592);
    }

    static java.lang.String add(android.content.Context context, java.lang.String str, long j, java.lang.String str2) {
        return add(context, str, j, str2, 0);
    }

    static java.lang.String add(android.content.Context context, java.lang.String str, long j, java.lang.String str2, int i) {
        boolean z;
        try {
            if (j <= java.lang.System.currentTimeMillis() + 500) {
                return "past";
            }
            android.app.AlarmManager alarmManager = (android.app.AlarmManager) context.getSystemService("alarm");
            if (alarmManager == null) {
                return "fail";
            }
            android.app.PendingIntent pending = pending(context, str, str2, i);
            int i2 = 0;
            if (android.os.Build.VERSION.SDK_INT < 31) {
                z = true;
            } else {
                try {
                    z = alarmManager.canScheduleExactAlarms();
                } catch (java.lang.Throwable th) {
                    z = false;
                }
            }
            try {
                if (z) {
                    alarmManager.setExactAndAllowWhileIdle(0, j, pending);
                } else {
                    alarmManager.setAndAllowWhileIdle(0, j, pending);
                }
                i2 = z;
            } catch (java.lang.Throwable th2) {
                try {
                    alarmManager.set(i2, j, pending);
                } catch (java.lang.Throwable th3) {
                    return "fail";
                }
            }
            org.json.JSONArray items = items(context);
            org.json.JSONObject jSONObject = new org.json.JSONObject();
            jSONObject.put(EXTRA_ID, str);
            jSONObject.put("at", j);
            jSONObject.put(EXTRA_TEXT, str2);
            jSONObject.put(EXTRA_EVERY, i);
            items.put(jSONObject);
            write(context, items);
            return i2 != 0 ? "exact" : "window";
        } catch (java.lang.Throwable th4) {
            return "fail";
        }
    }

    static void cancel(android.content.Context context, java.lang.String str) {
        try {
            android.app.AlarmManager alarmManager = (android.app.AlarmManager) context.getSystemService("alarm");
            if (alarmManager != null) {
                alarmManager.cancel(pending(context, str, "", 0));
            }
            drop(context, str);
        } catch (java.lang.Throwable th) {
        }
    }

    static void drop(android.content.Context context, java.lang.String str) {
        try {
            org.json.JSONArray items = items(context);
            org.json.JSONArray jSONArray = new org.json.JSONArray();
            for (int i = 0; i < items.length(); i++) {
                org.json.JSONObject optJSONObject = items.optJSONObject(i);
                if (optJSONObject != null && !str.equals(optJSONObject.optString(EXTRA_ID))) {
                    jSONArray.put(optJSONObject);
                }
            }
            write(context, jSONArray);
        } catch (java.lang.Throwable th) {
        }
    }

    static java.lang.String list(android.content.Context context) {
        try {
            return items(context).toString();
        } catch (java.lang.Throwable th) {
            return "[]";
        }
    }

    static void rescheduleAll(android.content.Context context) {
        try {
            org.json.JSONArray items = items(context);
            for (int i = 0; i < items.length(); i++) {
                org.json.JSONObject optJSONObject = items.optJSONObject(i);
                if (optJSONObject != null) {
                    long optLong = optJSONObject.optLong("at");
                    java.lang.String optString = optJSONObject.optString(EXTRA_ID);
                    java.lang.String optString2 = optJSONObject.optString(EXTRA_TEXT);
                    if (optLong <= java.lang.System.currentTimeMillis()) {
                        drop(context, optString);
                    } else {
                        add(context, optString, optLong, optString2, optJSONObject.optInt(EXTRA_EVERY, 0));
                    }
                }
            }
        } catch (java.lang.Throwable th) {
        }
    }

    public static class Boot extends android.content.BroadcastReceiver {
        @Override // android.content.BroadcastReceiver
        public void onReceive(android.content.Context context, android.content.Intent intent) {
            try {
                com.ayoub.ai.Remind.rescheduleAll(context);
            } catch (java.lang.Throwable th) {
            }
        }
    }
}
