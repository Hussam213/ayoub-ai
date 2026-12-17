package com.ayoub.ai.app;

import android.content.Context;

import org.json.JSONObject;

import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.regex.Pattern;

/** Pictures made from a description. The model and its key stay on the server. */
final class Draw {

    static final String ENDPOINT = "https://ayoub-ai-wa.vercel.app/api/image";

    /** "ارسم قطة" or "draw a cat": the words are a description, not a question. */
    private static final Pattern ASK = Pattern.compile(
        "^\\s*(?:/image\\s+|ارسم(?:لي)?\\s+|اعمل(?:لي)?\\s+صورة\\s+|صمم(?:لي)?\\s+صورة\\s+|"
        + "generate\\s+an?\\s+image\\s+(?:of\\s+)?|draw\\s+|imagine\\s+)([\\s\\S]{2,600})$",
        Pattern.CASE_INSENSITIVE);

    /** The description inside the message, or "" when it is an ordinary message. */
    static String prompt(String text) {
        if (text == null) return "";
        java.util.regex.Matcher m = ASK.matcher(text);
        return m.matches() ? m.group(1).trim() : "";
    }

    interface Got { void on(String base64, String error); }

    static void make(final Context ctx, final String prompt, final Got got) {
        new Thread(new Runnable() { @Override public void run() {
            String token = Auth.token(ctx);
            String out = null, err = null;
            for (int attempt = 0; attempt < 2 && out == null; attempt++) {
                HttpURLConnection c = null;
                try {
                    c = (HttpURLConnection) new URL(ENDPOINT).openConnection();
                    c.setRequestMethod("POST");
                    c.setRequestProperty("Content-Type", "application/json");
                    c.setRequestProperty("Authorization", "Bearer " + token);
                    c.setDoOutput(true);
                    c.setConnectTimeout(20000);
                    c.setReadTimeout(90000);
                    JSONObject body = new JSONObject();
                    body.put("prompt", prompt);
                    OutputStream os = c.getOutputStream();
                    os.write(body.toString().getBytes("UTF-8"));
                    os.close();
                    int code = c.getResponseCode();
                    String raw = read(code == 200 ? c.getInputStream() : c.getErrorStream());
                    JSONObject j = new JSONObject(raw.length() > 0 ? raw : "{}");
                    if (code == 200 && j.optString("image").length() > 100) {
                        out = j.optString("image");
                    } else if (code == 401 || code == 403) {
                        token = ChatClient.renewPublic(ctx);
                        if (token == null) { err = Lang.t(R.string.draw_failed); break; }
                    } else {
                        err = j.optString("msg", Lang.t(R.string.draw_failed));
                        break;
                    }
                } catch (Exception e) {
                    err = Lang.t(R.string.draw_failed);
                    break;
                } finally {
                    if (c != null) c.disconnect();
                }
            }
            got.on(out, out == null ? (err == null ? Lang.t(R.string.draw_failed) : err) : null);
        }}).start();
    }

    private static String read(InputStream in) {
        if (in == null) return "";
        try {
            java.io.ByteArrayOutputStream b = new java.io.ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
            in.close();
            return b.toString("UTF-8");
        } catch (Exception e) { return ""; }
    }
}
