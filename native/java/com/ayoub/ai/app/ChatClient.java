package com.ayoub.ai.app;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.util.List;

/** Same contract as the web app: POST /api/appchat, read the data: frames, hand each one back. */
final class ChatClient {
    interface Sink {
        void onText(String delta);
        void onImage(String base64);
        void onDone();
        /** The stream stopped before its last frame: what arrived is all there is. */
        void onCut();
        void onError(String message);
        /** The stored login cannot be renewed: the app must show the sign-in screen again. */
        void onSignedOut();
    }

    static final String ENDPOINT = "https://ayoub-ai-wa.vercel.app/api/appchat";

    private static volatile HttpURLConnection live;
    private static volatile boolean stopped;

    /** He pressed stop: drop the connection, and say nothing more about that turn. */
    static void cancel() {
        stopped = true;
        HttpURLConnection c = live;
        if (c != null) { try { c.disconnect(); } catch (Exception ignored) { } }
        live = null;
    }

    static void send(final Context ctx, final List<String[]> history, final String said, final Sink sink) {
        send(ctx, history, said, null, sink);
    }

    /** The same turn, with pictures or PDFs riding along as the files themselves. */
    static void send(final Context ctx, final List<String[]> history, final String said,
                     final java.util.List<Files.Att> files, final Sink sink) {
        stopped = false;
        new Thread(new Runnable() {
            @Override public void run() {
                String token = Auth.token(ctx);
                if (token.length() == 0 || Auth.stale(ctx)) {
                    String fresh = renew(ctx);
                    if (fresh != null) token = fresh;
                }
                int code = post(token, history, said, files, sink);
                if (code == 401) {
                    // A signed-in hour is all a Firebase token lasts. Renew once, then retry the same turn.
                    String fresh = renew(ctx);
                    if (fresh != null && fresh.length() > 0 && !fresh.equals(token)) {
                        post(fresh, history, said, files, sink);
                    } else {
                        Auth.clear(ctx);
                        sink.onSignedOut();
                    }
                }
            }
        }).start();
    }

    /** Trades the stored refresh token for a new id token. Null when the login is gone for good. */
    /**
     * One short request to the same endpoint for the actions that are not a chat turn: the task
     * list, a cancel, an open being logged. Returns the server's JSON, or null when it did not
     * answer at all. A 401 is renewed once and retried, exactly like a chat turn.
     */
    static JSONObject call(Context ctx, JSONObject body) {
        String token = Auth.token(ctx);
        if (token.length() == 0 || Auth.stale(ctx)) {
            String fresh = renew(ctx);
            if (fresh != null) token = fresh;
        }
        JSONObject r = postJson(body, token);
        if (r != null && r.optInt("_status", 200) == 401) {
            String fresh = renew(ctx);
            if (fresh != null && fresh.length() > 0) {
                r = postJson(body, fresh);
            } else {
                Auth.clear(ctx);
            }
        }
        return r;
    }

    private static JSONObject postJson(JSONObject body, String token) {
        HttpURLConnection c = null;
        try {
            if (token != null && token.length() > 0) body.put("token", token);
            c = (HttpURLConnection) new URL(ENDPOINT).openConnection();
            c.setRequestMethod("POST");
            c.setRequestProperty("Content-Type", "application/json");
            c.setDoOutput(true);
            c.setConnectTimeout(15000);
            c.setReadTimeout(20000);
            OutputStream os = c.getOutputStream();
            os.write(body.toString().getBytes("UTF-8"));
            os.close();
            int code = c.getResponseCode();
            String raw = read(code == 200 ? c.getInputStream() : c.getErrorStream());
            JSONObject j;
            try { j = new JSONObject(raw); } catch (Exception e) { j = new JSONObject(); }
            j.put("_status", code);
            return j;
        } catch (Exception e) {
            return null;
        } finally {
            if (c != null) c.disconnect();
        }
    }
    /** The same token trade, for the other calls that need a fresh one. */
    static String renewPublic(Context ctx) { return renew(ctx); }

    private static String renew(Context ctx) {
        String rt = Auth.refreshToken(ctx);
        if (rt.length() == 0) return null;
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(
                "https://securetoken.googleapis.com/v1/token?key=" + Auth.API_KEY).openConnection();
            c.setRequestMethod("POST");
            c.setRequestProperty("Content-Type", "application/x-www-form-urlencoded");
            c.setDoOutput(true);
            c.setConnectTimeout(20000);
            c.setReadTimeout(30000);
            OutputStream os = c.getOutputStream();
            os.write(("grant_type=refresh_token&refresh_token=" + URLEncoder.encode(rt, "UTF-8")).getBytes("UTF-8"));
            os.close();
            if (c.getResponseCode() != 200) return null;
            JSONObject j = new JSONObject(read(c.getInputStream()));
            String id = j.optString("id_token");
            String next = j.optString("refresh_token", rt);
            if (id.length() == 0) return null;
            Auth.save(ctx, id, next);
            return id;
        } catch (Exception e) {
            return null;
        } finally {
            if (c != null) c.disconnect();
        }
    }

    /** One request. Returns the HTTP status, or -1 when the network itself failed. */
    private static int post(String token, List<String[]> history, String said,
                            java.util.List<Files.Att> files, Sink sink) {
        HttpURLConnection c = null;
        try {
            JSONArray msgs = new JSONArray();
            for (String[] m : history) msgs.put(new JSONObject().put("role", m[0]).put("text", m[1]));
            msgs.put(new JSONObject().put("role", "user").put("text", said));
            JSONObject body = new JSONObject().put("client", "app").put("messages", msgs);
            if (files != null && !files.isEmpty()) {
                JSONArray carry = new JSONArray();
                for (Files.Att a : files) {
                    if (a == null || a.data == null || a.data.length() == 0) continue;
                    carry.put(new JSONObject().put("mime", a.mime).put("data", a.data).put("name", a.name));
                }
                if (carry.length() > 0) body.put("files", carry);
            }
            if (token != null && token.length() > 0) body.put("token", token);

            c = (HttpURLConnection) new URL(ENDPOINT).openConnection();
            live = c;
            c.setRequestMethod("POST");
            c.setRequestProperty("Content-Type", "application/json");
            c.setRequestProperty("Accept", "text/event-stream");
            c.setDoOutput(true);
            c.setConnectTimeout(20000);
            // A stream that says nothing for this long is over, whatever the socket thinks.
            c.setReadTimeout(45000);
            OutputStream os = c.getOutputStream();
            os.write(body.toString().getBytes("UTF-8"));
            os.close();

            int code = c.getResponseCode();
            if (code != 200) {
                // The server explains itself in Arabic; that line is worth more than a status code.
                String raw = read(c.getErrorStream());
                String msg = "";
                try { msg = new JSONObject(raw).optString("msg"); } catch (Exception e) { }
                if (code != 401) sink.onError(msg.length() > 0 ? msg : Lang.t(R.string.chat_err_reply, code));
                return code;
            }
            BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream(), "UTF-8"));
            String line;
            boolean sawDone = false;
            while ((line = r.readLine()) != null) {
                if (!line.startsWith("data:")) continue;
                String payload = line.substring(5).trim();
                if (payload.length() == 0) continue;
                JSONObject j;
                try { j = new JSONObject(payload); } catch (Exception e) { continue; }
                if (stopped) return 200;
                if (j.has("t")) sink.onText(j.optString("t"));
                if (j.has("shot")) sink.onImage(j.optString("shot"));
                if (j.has("error")) { sink.onError(j.optString("msg", Lang.t(R.string.chat_err_problem))); return 200; }
                if (j.has("done")) sawDone = true;
            }
            r.close();
            // The server always ends a turn with a done frame. No frame means the stream was cut,
            // and saying nothing there is what leaves him looking at half a sentence.
            if (stopped) return 200;
            if (sawDone) sink.onDone(); else sink.onCut();
            return 200;
        } catch (java.net.SocketTimeoutException e) {
            if (!stopped) sink.onCut();
            return 0;
        } catch (Exception e) {
            if (!stopped) sink.onError(Lang.t(R.string.chat_err_offline));
            return -1;
        } finally {
            live = null;
            if (c != null) c.disconnect();
        }
    }

    private static String read(java.io.InputStream in) {
        if (in == null) return "";
        try {
            BufferedReader r = new BufferedReader(new InputStreamReader(in, "UTF-8"));
            StringBuilder b = new StringBuilder();
            String l;
            while ((l = r.readLine()) != null) b.append(l);
            r.close();
            return b.toString();
        } catch (Exception e) { return ""; }
    }

    /** Firebase REST sign-in, same project as the web app. Returns {idToken, refreshToken} or null. */
    static String[] signIn(String email, String password) {
        try {
            JSONObject body = new JSONObject().put("email", email).put("password", password).put("returnSecureToken", true);
            HttpURLConnection c = (HttpURLConnection) new URL(
                "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=" + Auth.API_KEY).openConnection();
            c.setRequestMethod("POST");
            c.setRequestProperty("Content-Type", "application/json");
            c.setDoOutput(true);
            OutputStream os = c.getOutputStream();
            os.write(body.toString().getBytes("UTF-8"));
            os.close();
            if (c.getResponseCode() != 200) return null;
            JSONObject j = new JSONObject(read(c.getInputStream()));
            return new String[] { j.optString("idToken"), j.optString("refreshToken") };
        } catch (Exception e) { return null; }
    }
}
