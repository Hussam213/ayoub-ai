package com.ayoub.ai;

import android.app.Activity;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import android.util.DisplayMetrics;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.ValueCallback;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayOutputStream;

/* One picture of a page, taken inside the app and posted into the chat.

   Three things make this harder than it looks, and all three are handled here:
   - a WebView that was never attached to a window has no layout, so drawing it gives a blank
     bitmap: this one is added to the activity's content view at real screen size and moved off the
     visible area, so it lays out and paints while he sees nothing;
   - drawing must not be transparent, so the view is fully opaque and only its position hides it;
   - the first frame of a slow page is a splash or a placeholder, so nothing is captured until the
     page reports it is done and its text has stopped growing, and a frame that is still blank or
     still the placeholder is rejected and retried.

   Every failure is one short sentence in the chat. */
public class Shot {
    private static final int MAXW = 720;
    private static final String PROBE =
        "(function(){try{var t=(document.body?document.body.innerText:'');"
        + "return (document.readyState||'?')+'\\u0001'+t.length+'\\u0001'+(location.href||'')+'\\u0001'+"
        + "((/just a preview/i.test(t))?1:0);}catch(e){return 'e\\u00010\\u0001\\u00010';}})()";

    public static void start(final Context ctx, final String url, final String label) {
        final Handler h = new Handler(Looper.getMainLooper());
        h.post(new Runnable() {
            public void run() {
                try { go(ctx, url, label, h); }
                catch (Throwable t) { fail(label, "مش قادر أبدأ"); }
            }
        });
    }

    private static void say(String s) {
        try { if (MainActivity.live != null) MainActivity.live.js(s); } catch (Throwable t) {}
    }

    private static void fail(String label, String why) {
        say("window.onSiteShot && window.onSiteShot('', '', " + q(label) + ", " + q(why) + ", '')");
    }

    private static String q(String s) { return org.json.JSONObject.quote(s == null ? "" : s); }

    private static void go(final Context ctx, final String url, final String label, final Handler h) {
        final Activity act = MainActivity.live;
        if (act == null) { fail(label, "التطبيق مش جاهز"); return; }
        final WebView w = new WebView(act);
        final int[] size = {0, 0};
        final boolean[] done = {false};
        final int[] tries = {0};
        final int[] polls = {0};
        final int[] lastLen = {-1};
        final int[] stable = {0};
        final String[] text = {""};
        try {
            WebSettings st = w.getSettings();
            st.setJavaScriptEnabled(true);
            st.setDomStorageEnabled(true);
            st.setDatabaseEnabled(true);
            st.setUseWideViewPort(true);
            st.setLoadWithOverviewMode(true);
            try { CookieManager.getInstance().setAcceptCookie(true); } catch (Throwable t) {}
            try { CookieManager.getInstance().setAcceptThirdPartyCookies(w, true); } catch (Throwable t) {}
            w.setLayerType(View.LAYER_TYPE_SOFTWARE, null);
            w.setBackgroundColor(0xFFFFFFFF);
            DisplayMetrics dm = act.getResources().getDisplayMetrics();
            size[0] = Math.max(320, dm.widthPixels);
            size[1] = Math.max(480, dm.heightPixels);
            act.addContentView(w, new ViewGroup.LayoutParams(size[0], size[1]));
            // Fully opaque (a transparent view draws nothing into the bitmap) but parked well off
            // the visible area, so he never sees it.
            w.setAlpha(1f);
            w.setTranslationX(-size[0] * 3f);
            w.setTranslationY(-size[1] * 3f);
            w.setClickable(false);
            w.setFocusable(false);
        } catch (Throwable t) {
            cleanup(w);
            fail(label, "معرفت أفتح المتصفح المخفي");
            return;
        }
        final Runnable[] pollRef = new Runnable[1];
        pollRef[0] = new Runnable() {
            public void run() {
                if (done[0]) return;
                if (polls[0]++ > 28) { grab(w, url, label, h, done, tries, size, text[0]); return; }
                try {
                    w.evaluateJavascript(PROBE, new ValueCallback<String>() {
                        public void onReceiveValue(String v) {
                            if (done[0]) return;
                            String s = v == null ? "" : v.replace("\"", "");
                            s = s.replace("\\u0001", "\u0001");
                            String[] p = s.split("\u0001");
                            String rs = p.length > 0 ? p[0] : "?";
                            int len = 0;
                            try { len = p.length > 1 ? Integer.parseInt(p[1].trim()) : 0; } catch (Throwable t) {}
                            boolean placeholder = p.length > 3 && p[3].trim().equals("1");
                            if (p.length > 3) text[0] = "";
                            if (len == lastLen[0]) stable[0]++; else stable[0] = 0;
                            lastLen[0] = len;
                            boolean ready = !rs.equals("loading") && len >= 120 && !placeholder;
                            // two consecutive equal readings, or a long enough page that stopped growing
                            if (ready && (stable[0] >= 1 || polls[0] >= 6)) { grab(w, url, label, h, done, tries, size, ""); return; }
                            h.postDelayed(pollRef[0], 900);
                        }
                    });
                } catch (Throwable t) { grab(w, url, label, h, done, tries, size, ""); }
            }
        };
        w.setWebViewClient(new WebViewClient() {
            public void onPageFinished(WebView v, String u) {
                // The page finishing is not the page being ready: on his connection the app behind
                // it still has to boot. Wait a floor, then poll until it settles.
                h.postDelayed(pollRef[0], 3500);
            }
        });
        h.postDelayed(new Runnable() {
            public void run() {
                if (done[0]) return;
                done[0] = true;
                cleanup(w);
                fail(label, "معرفت أصوّر الصفحة");
            }
        }, 45000);
        try { w.loadUrl(url); }
        catch (Throwable t) { done[0] = true; cleanup(w); fail(label, "معرفت أفتح الصفحة"); }
    }

    private static void grab(final WebView w, final String url, final String label, final Handler h,
                             final boolean[] done, final int[] tries, final int[] size, final String unused) {
        if (done[0]) return;
        tries[0]++;
        // Check the page's own text immediately before drawing: a redirect can land on the site's
        // "just a preview" placeholder after the settle check already passed.
        try {
            w.evaluateJavascript("(function(){try{return (document.body?document.body.innerText:'').slice(0,3000)}catch(e){return ''}})()",
                new ValueCallback<String>() {
                    public void onReceiveValue(String v) {
                        String t = v == null ? "" : v.toLowerCase();
                        boolean placeholder = t.contains("just a preview") || t.length() < 20;
                        if (placeholder && tries[0] < 5) {
                            h.postDelayed(new Runnable() {
                                public void run() { grab(w, url, label, h, done, tries, size, ""); }
                            }, 2200);
                            return;
                        }
                        draw(w, url, label, h, done, tries, size, placeholder);
                    }
                });
            return;
        } catch (Throwable t) {}
        draw(w, url, label, h, done, tries, size, false);
    }

    private static void draw(final WebView w, final String url, final String label, final Handler h,
                             final boolean[] done, final int[] tries, final int[] size, final boolean placeholder) {
        if (done[0]) return;
        String b64 = null;
        try { b64 = snap(w, size[0], size[1]); } catch (Throwable t) { b64 = null; }
        if (b64 == null && tries[0] < 4) {
            h.postDelayed(new Runnable() {
                public void run() { grab(w, url, label, h, done, tries, size, ""); }
            }, 2200);
            return;
        }
        if (b64 == null) {
            done[0] = true;
            cleanup(w);
            fail(label, "معرفت أصوّر الصفحة");
            return;
        }
        final String shot = b64;
        try {
            w.evaluateJavascript("(function(){try{return (document.body?document.body.innerText:'').slice(0,4000)}catch(e){return ''}})()",
                new ValueCallback<String>() {
                    public void onReceiveValue(String v) {
                        done[0] = true;
                        String title = "";
                        try { title = w.getTitle() == null ? "" : w.getTitle(); } catch (Throwable t) {}
                        cleanup(w);
                        String name = (label == null || label.isEmpty()) ? title : label;
                        String txt = (v == null || v.equals("null")) ? "''" : v;
                        say("window.onSiteShot && window.onSiteShot(" + q(shot) + ", " + q(url) + ", " + q(name) + ", '', " + txt + ")");
                    }
                });
        } catch (Throwable t) {
            done[0] = true;
            cleanup(w);
            say("window.onSiteShot && window.onSiteShot(" + q(shot) + ", " + q(url) + ", " + q(label == null ? "" : label) + ", '', '')");
        }
    }

    /* A frame worth sending has real content: not one flat colour, not a splash, not a placeholder. */
    private static String snap(WebView w, int wid, int hei) {
        String cur = "";
        try { cur = w.getUrl() == null ? "" : w.getUrl(); } catch (Throwable t) {}
        if (cur.isEmpty() || cur.startsWith("about:")) return null;
        Bitmap full = Bitmap.createBitmap(wid, hei, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(full);
        w.draw(c);
        int total = 0, diff = 0;
        int base = full.getPixel(3, 3);
        for (int y = 6; y < hei - 6; y += 23) {
            for (int x = 6; x < wid - 6; x += 23) {
                total++;
                if (full.getPixel(x, y) != base) diff++;
            }
        }
        boolean real = total > 0 && diff > 0 && (diff * 100 / total) >= 3;
        if (!real) { full.recycle(); return null; }
        Bitmap outBmp = full;
        if (wid > MAXW) {
            int h2 = Math.max(1, Math.round(hei * (MAXW / (float) wid)));
            outBmp = Bitmap.createScaledBitmap(full, MAXW, h2, true);
            full.recycle();
        }
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        outBmp.compress(Bitmap.CompressFormat.JPEG, 62, out);
        outBmp.recycle();
        byte[] bytes = out.toByteArray();
        if (bytes.length < 2500) return null;
        return Base64.encodeToString(bytes, Base64.NO_WRAP);
    }

    private static void cleanup(WebView w) {
        try { ViewGroup p = (ViewGroup) w.getParent(); if (p != null) p.removeView(w); } catch (Throwable t) {}
        try { w.stopLoading(); } catch (Throwable t) {}
        try { w.destroy(); } catch (Throwable t) {}
    }
}
