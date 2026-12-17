package com.ayoub.ai.app;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * The account actions the sign-in screen offers, all against the same Firebase project the web app
 * uses: sign in with an email and password, make a new account, or send a password-reset link.
 * Nothing here invents a password or pretends an action worked: every answer is the server's.
 */
final class Account {
    /** The code that reaches the person's own inbox. Free, no SMS, no storage: the server derives it. */
    static final String EMAILCODE = "https://ayoub-ai-wa.vercel.app/api/emailcode";

    static final class Res {
        final boolean ok;
        final String id, refresh, error;
        Res(boolean ok, String id, String refresh, String error) {
            this.ok = ok; this.id = id; this.refresh = refresh; this.error = error;
        }
        static Res bad(String why) { return new Res(false, "", "", why); }
    }

    static Res signIn(String email, String password) {
        try {
            return token("accounts:signInWithPassword",
                body().put("email", email).put("password", password).put("returnSecureToken", true));
        } catch (Exception e) { return Res.bad(GENERIC); }
    }

    static Res signUp(String email, String password) {
        try {
            return token("accounts:signUp",
                body().put("email", email).put("password", password).put("returnSecureToken", true));
        } catch (Exception e) { return Res.bad(GENERIC); }
    }

    /** Firebase mails a link to set a new password. Works for a Google-made account too. */
    static Res reset(String email) {
        HttpURLConnection c = null;
        try {
            c = open("accounts:sendOobCode");
            JSONObject b = body();
            b.put("requestType", "PASSWORD_RESET");
            b.put("email", email);
            write(c, b);
            int code = c.getResponseCode();
            String raw = read(code == 200 ? c.getInputStream() : c.getErrorStream());
            if (code == 200) return new Res(true, "", "", "");
            return Res.bad(arabic(firebaseCode(raw)));
        } catch (Exception e) {
            return Res.bad(NET);
        } finally {
            if (c != null) c.disconnect();
        }
    }

    /** A code on the person's email, then the account behind it. */
    static Res sendCode(String email) {
        Reply r = post(EMAILCODE, put(put(new JSONObject(), "action", "start"), "email", email));
        return r.ok() ? new Res(true, "", "", "") : Res.bad(r.code < 0 ? NET : r.msg(GENERIC));
    }

    static Res codeSignIn(String email, String code) {
        Reply r = post(EMAILCODE, put(put(put(new JSONObject(), "action", "verify"), "email", email), "code", code));
        if (!r.ok()) return Res.bad(r.code < 0 ? NET : r.msg(GENERIC));
        String acct = r.json.optString("email"), pw = r.json.optString("password");
        if (acct.length() == 0 || pw.length() == 0) return Res.bad(GENERIC);
        Res in = signIn(acct, pw);
        if (in.ok) return in;
        // The first sign-in on an address is also where that account comes into being.
        Res made = signUp(acct, pw);
        return made.ok ? made : in;
    }

    /** A Google id token from the phone's own picker, exchanged for a Firebase session. */
    static Res googleSignIn(String idToken) {
        try {
            JSONObject b = body();
            b.put("postBody", "id_token=" + java.net.URLEncoder.encode(idToken, "UTF-8") + "&providerId=google.com");
            b.put("requestUri", "http://localhost");
            b.put("returnIdpCredential", true);
            b.put("returnSecureToken", true);
            return token("accounts:signInWithIdp", b);
        } catch (Exception e) { return Res.bad(GENERIC); }
    }

    private static final class Reply {
        final int code; final JSONObject json;
        Reply(int code, JSONObject json) { this.code = code; this.json = json; }
        boolean ok() { return code >= 200 && code < 300 && json != null && !json.has("error"); }
        String msg(String fallback) {
            String m = json != null ? json.optString("msg") : "";
            return m.length() > 0 ? m : fallback;
        }
    }

    private static JSONObject put(JSONObject o, String k, String v) {
        try { return o.put(k, v); } catch (Exception e) { return o; }
    }

    private static Reply post(String url, JSONObject body) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(url).openConnection();
            c.setRequestMethod("POST");
            c.setRequestProperty("Content-Type", "application/json");
            c.setDoOutput(true);
            c.setConnectTimeout(20000);
            c.setReadTimeout(30000);
            OutputStream os = c.getOutputStream();
            os.write(body.toString().getBytes("UTF-8"));
            os.close();
            int code = c.getResponseCode();
            String raw = read(code == 200 ? c.getInputStream() : c.getErrorStream());
            JSONObject j = null;
            try { j = new JSONObject(raw); } catch (Exception e) { }
            return new Reply(code, j);
        } catch (Exception e) {
            return new Reply(-1, null);
        } finally {
            if (c != null) c.disconnect();
        }
    }

    private static Res token(String path, JSONObject b) {
        HttpURLConnection c = null;
        try {
            c = open(path);
            write(c, b);
            int code = c.getResponseCode();
            String raw = read(code == 200 ? c.getInputStream() : c.getErrorStream());
            if (code != 200) return Res.bad(arabic(firebaseCode(raw)));
            JSONObject j = new JSONObject(raw);
            String id = j.optString("idToken"), rt = j.optString("refreshToken");
            if (id.length() == 0) return Res.bad(GENERIC);
            return new Res(true, id, rt, "");
        } catch (Exception e) {
            return Res.bad(NET);
        } finally {
            if (c != null) c.disconnect();
        }
    }

    private static HttpURLConnection open(String path) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(
            "https://identitytoolkit.googleapis.com/v1/" + path + "?key=" + Auth.API_KEY).openConnection();
        c.setRequestMethod("POST");
        c.setRequestProperty("Content-Type", "application/json");
        c.setDoOutput(true);
        c.setConnectTimeout(20000);
        c.setReadTimeout(30000);
        return c;
    }

    private static JSONObject body() { return new JSONObject(); }

    private static void write(HttpURLConnection c, JSONObject b) throws Exception {
        OutputStream os = c.getOutputStream();
        os.write(b.toString().getBytes("UTF-8"));
        os.close();
    }

    private static String firebaseCode(String raw) {
        try { return new JSONObject(raw).getJSONObject("error").optString("message"); }
        catch (Exception e) { return ""; }
    }

    static final String NET = "مش قادر أوصل للسيرفر. اتأكد من النت.";
    static final String GENERIC = "حصلت مشكلة، جرّب تاني.";

    /** Firebase's codes in words he can act on. */
    static String arabic(String code) {
        String c = code == null ? "" : code.toUpperCase();
        if (c.contains("EMAIL_EXISTS")) return "الإيميل ده معمول بيه حساب قبل كده. استخدم «نسيت كلمة السر» وهنبعتلك لينك تحدّد بيه كلمة سر.";
        if (c.contains("EMAIL_NOT_FOUND")) return "مفيش حساب بالإيميل ده. اضغط «اعمل الحساب».";
        if (c.contains("INVALID_PASSWORD") || c.contains("INVALID_LOGIN_CREDENTIALS")) return "الإيميل أو كلمة السر مش صح.";
        if (c.contains("INVALID_EMAIL") || c.contains("MISSING_EMAIL")) return "اكتب إيميل صح.";
        if (c.contains("WEAK_PASSWORD")) return "كلمة السر قصيرة، خليها ٦ حروف على الأقل.";
        if (c.contains("TOO_MANY_ATTEMPTS")) return "محاولات كتير، استنى شوية وجرّب تاني.";
        if (c.contains("OPERATION_NOT_ALLOWED")) return "الدخول بالإيميل مش مفعّل على المشروع ده.";
        if (c.contains("MISSING_PASSWORD")) return "اكتب كلمة السر.";
        if (c.contains("INVALID_IDP_RESPONSE") || c.contains("INVALID_ID_TOKEN")) return "جوجل مش راضي يكمّل دلوقتي. جرّب تاني أو ادخل بالإيميل تحت.";
        return GENERIC;
    }

    private static String read(InputStream in) {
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
}
