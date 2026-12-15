package com.ayoub.ai;

/* loaded from: classes.dex */
public class BgPoll extends android.content.BroadcastReceiver {
    static final java.lang.String API_KEY = "AIzaSyBB6gTydP47VYblq908oT0VxBRTABX6938";
    static final java.lang.String ENDPOINT = "https://ayoub-ai-wa.vercel.app/api/appchat";
    static final long EVERY_MS = 900000;
    static final java.lang.String KEY_LAST = "last";
    static final java.lang.String KEY_RT = "rt";
    static final java.lang.String PREFS = "ayoub-auth";
    static final int REQ = 4711;
    static final java.lang.String TOKEN_URL = "https://securetoken.googleapis.com/v1/token?key=AIzaSyBB6gTydP47VYblq908oT0VxBRTABX6938";

    static android.content.SharedPreferences prefs(android.content.Context context) {
        return context.getSharedPreferences(PREFS, 0);
    }

    static void saveAuth(android.content.Context context, java.lang.String str) {
        java.lang.String trim;
        if (str == null) {
            trim = "";
        } else {
            try {
                trim = str.trim();
            } catch (java.lang.Throwable th) {
                return;
            }
        }
        if (!trim.isEmpty()) {
            prefs(context).edit().putString(KEY_RT, trim).apply();
        } else {
            prefs(context).edit().remove(KEY_RT).apply();
        }
    }

    static boolean hasAuth(android.content.Context context) {
        try {
            return !prefs(context).getString(KEY_RT, "").isEmpty();
        } catch (java.lang.Throwable th) {
            return false;
        }
    }

    static android.app.PendingIntent pending(android.content.Context context) {
        return android.app.PendingIntent.getBroadcast(context, REQ, new android.content.Intent(context, (java.lang.Class<?>) com.ayoub.ai.BgPoll.class), 201326592);
    }

    static void schedule(android.content.Context context, long j) {
        android.app.AlarmManager alarmManager;
        try {
            if (hasAuth(context) && (alarmManager = (android.app.AlarmManager) context.getSystemService("alarm")) != null) {
                alarmManager.setAndAllowWhileIdle(0, java.lang.System.currentTimeMillis() + java.lang.Math.max(30000L, j), pending(context));
            }
        } catch (java.lang.Throwable th) {
        }
    }

    static void schedule(android.content.Context context) {
        schedule(context, 60000L);
    }

    @Override // android.content.BroadcastReceiver
    public void onReceive(android.content.Context context, android.content.Intent intent) {
        final android.content.Context applicationContext = context.getApplicationContext();
        final android.content.BroadcastReceiver.PendingResult goAsync = goAsync();
        new java.lang.Thread(new java.lang.Runnable() { // from class: com.ayoub.ai.BgPoll$$ExternalSyntheticLambda0
            @Override // java.lang.Runnable
            public final void run() {
                com.ayoub.ai.BgPoll.lambda$onReceive$0(applicationContext, goAsync);
            }
        }, "aybo-bgpoll").start();
    }

    static /* synthetic */ void lambda$onReceive$0(android.content.Context context, android.content.BroadcastReceiver.PendingResult pendingResult) {
        try {
            try {
                work(context);
                try {
                    schedule(context, EVERY_MS);
                } catch (java.lang.Throwable th) {
                }
                pendingResult.finish();
            } catch (java.lang.Throwable th2) {
                try {
                    schedule(context, EVERY_MS);
                } catch (java.lang.Throwable th3) {
                }
                pendingResult.finish();
            }
        } catch (java.lang.Throwable th4) {
        }
    }

    static void work(android.content.Context context) {
        java.lang.String str;
        org.json.JSONObject post;
        try {
            str = prefs(context).getString(KEY_RT, "");
        } catch (java.lang.Throwable th) {
            str = "";
        }
        if (str.isEmpty()) {
            return;
        }
        java.lang.String refresh = refresh(context, str);
        if (refresh.isEmpty() || (post = post(ENDPOINT, body(new java.lang.String[]{"action", "note-due", "token", refresh}))) == null) {
            return;
        }
        org.json.JSONArray optJSONArray = post.optJSONArray("items");
        if (optJSONArray == null || optJSONArray.length() == 0) {
            try {
                prefs(context).edit().putLong(KEY_LAST, java.lang.System.currentTimeMillis()).apply();
                return;
            } catch (java.lang.Throwable th2) {
                return;
            }
        }
        org.json.JSONArray jSONArray = new org.json.JSONArray();
        for (int i = 0; i < optJSONArray.length(); i++) {
            org.json.JSONObject optJSONObject = optJSONArray.optJSONObject(i);
            if (optJSONObject != null) {
                java.lang.String optString = optJSONObject.optString("text", "");
                if (!optString.isEmpty()) {
                    try {
                        com.ayoub.ai.Notif.show(context, "تذكير من Aybo", optString, "reminder");
                    } catch (java.lang.Throwable th3) {
                    }
                    jSONArray.put(optJSONObject.optString("id", ""));
                }
            }
        }
        if (jSONArray.length() > 0) {
            org.json.JSONObject jSONObject = new org.json.JSONObject();
            try {
                jSONObject.put("action", "note-seen");
                jSONObject.put("token", refresh);
                jSONObject.put("ids", jSONArray);
            } catch (java.lang.Throwable th4) {
            }
            post(ENDPOINT, jSONObject.toString());
        }
        try {
            prefs(context).edit().putLong(KEY_LAST, java.lang.System.currentTimeMillis()).apply();
        } catch (java.lang.Throwable th5) {
        }
    }

    static java.lang.String body(java.lang.String[] strArr) {
        try {
            org.json.JSONObject jSONObject = new org.json.JSONObject();
            int i = 0;
            while (true) {
                int i2 = i + 1;
                if (i2 >= strArr.length) {
                    return jSONObject.toString();
                }
                jSONObject.put(strArr[i], strArr[i2]);
                i += 2;
            }
        } catch (java.lang.Throwable th) {
            return "{}";
        }
    }

    static java.lang.String refresh(android.content.Context context, java.lang.String str) {
        java.net.HttpURLConnection httpURLConnection = null;
        try {
            java.lang.String str2 = "grant_type=refresh_token&refresh_token=" + java.net.URLEncoder.encode(str, "UTF-8");
            java.net.HttpURLConnection httpURLConnection2 = (java.net.HttpURLConnection) new java.net.URL(TOKEN_URL).openConnection();
            try {
                httpURLConnection2.setRequestMethod("POST");
                httpURLConnection2.setConnectTimeout(12000);
                httpURLConnection2.setReadTimeout(12000);
                httpURLConnection2.setDoOutput(true);
                httpURLConnection2.setRequestProperty("content-type", "application/x-www-form-urlencoded");
                java.io.OutputStream outputStream = httpURLConnection2.getOutputStream();
                outputStream.write(str2.getBytes("UTF-8"));
                outputStream.close();
                int responseCode = httpURLConnection2.getResponseCode();
                java.lang.String read = read(responseCode >= 400 ? httpURLConnection2.getErrorStream() : httpURLConnection2.getInputStream());
                if (responseCode >= 400) {
                    if (responseCode == 400 || responseCode == 401) {
                        saveAuth(context, "");
                    }
                    if (httpURLConnection2 != null) {
                        try {
                            httpURLConnection2.disconnect();
                        } catch (java.lang.Throwable th) {
                        }
                    }
                    return "";
                }
                java.lang.String optString = new org.json.JSONObject(read).optString("id_token", "");
                if (httpURLConnection2 != null) {
                    try {
                        httpURLConnection2.disconnect();
                    } catch (java.lang.Throwable th2) {
                    }
                }
                return optString;
            } catch (java.lang.Throwable th3) {
                httpURLConnection = httpURLConnection2;
                if (httpURLConnection != null) {
                    try {
                        httpURLConnection.disconnect();
                    } catch (java.lang.Throwable th4) {
                    }
                }
                return "";
            }
        } catch (java.lang.Throwable th5) {
        }
    }

    static org.json.JSONObject post(java.lang.String str, java.lang.String str2) {
        java.net.HttpURLConnection httpURLConnection;
        try {
            httpURLConnection = (java.net.HttpURLConnection) new java.net.URL(str).openConnection();
            try {
                httpURLConnection.setRequestMethod("POST");
                httpURLConnection.setConnectTimeout(12000);
                httpURLConnection.setReadTimeout(15000);
                httpURLConnection.setDoOutput(true);
                httpURLConnection.setRequestProperty("content-type", "application/json");
                java.io.OutputStream outputStream = httpURLConnection.getOutputStream();
                outputStream.write(str2.getBytes("UTF-8"));
                outputStream.close();
                int responseCode = httpURLConnection.getResponseCode();
                java.lang.String read = read(responseCode >= 400 ? httpURLConnection.getErrorStream() : httpURLConnection.getInputStream());
                if (responseCode < 400) {
                    org.json.JSONObject jSONObject = new org.json.JSONObject(read);
                    if (httpURLConnection != null) {
                        try {
                            httpURLConnection.disconnect();
                        } catch (java.lang.Throwable th) {
                        }
                    }
                    return jSONObject;
                }
                if (httpURLConnection != null) {
                    try {
                        httpURLConnection.disconnect();
                    } catch (java.lang.Throwable th2) {
                    }
                }
                return null;
            } catch (java.lang.Throwable th3) {
                if (httpURLConnection != null) {
                    try {
                        httpURLConnection.disconnect();
                    } catch (java.lang.Throwable th4) {
                    }
                }
                return null;
            }
        } catch (java.lang.Throwable th5) {
            httpURLConnection = null;
        }
    }

    static java.lang.String read(java.io.InputStream inputStream) {
        if (inputStream == null) {
            return "";
        }
        try {
            java.io.BufferedReader bufferedReader = new java.io.BufferedReader(new java.io.InputStreamReader(inputStream, "UTF-8"));
            java.lang.StringBuilder sb = new java.lang.StringBuilder();
            while (true) {
                java.lang.String readLine = bufferedReader.readLine();
                if (readLine == null) {
                    bufferedReader.close();
                    return sb.toString();
                }
                sb.append(readLine);
            }
        } catch (java.lang.Throwable th) {
            return "";
        }
    }

    public static class Boot extends android.content.BroadcastReceiver {
        @Override // android.content.BroadcastReceiver
        public void onReceive(android.content.Context context, android.content.Intent intent) {
            try {
                com.ayoub.ai.BgPoll.schedule(context, 90000L);
            } catch (java.lang.Throwable th) {
            }
        }
    }
}
