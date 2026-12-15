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

/* One hidden browser that stays open while the app works through a list of steps.

   A screenshot used to be the whole story: the app opened a page, looked at it and closed it.
   An instruction like "افتح الموقع ودوس على ابدأ" needs the same page to survive between steps,
   so this class keeps one WebView alive and answers one command at a time:

     open <url>            load it (or stay if it is already there), wait for it to settle
     elements              the page's interactive surface: buttons, links, fields and their labels
     click <text>          click the element whose visible text matches, exact then fuzzy
     type <json>           type into the named field: {"field":"user","value":"..."}
     press                 submit: Enter in the focused field, else the first submit control
     scroll <up|down>      move the page
     back                  the browser's back
     wait <text>           wait until the text appears (up to 15s)
     shot                  a picture of where it ended up
     js <script>           run script and return its value
     close                 throw the page away

   Every command answers window.onPageResult({cmd,ok,why,href,title,text,elements,shot,value}).
   A page that never settles, or a name that is not on the page, is one short sentence, never
   silence. */
public class Page {
    private static WebView view;
    private static Activity act;
    private static final Handler h = new Handler(Looper.getMainLooper());
    private static int wid = 720, hei = 1280;
    private static long seq = 0;

    private static final String PROBE =
        "(function(){try{var t=(document.body?document.body.innerText:'');"
        + "return (document.readyState||'?')+'\\u0001'+t.length+'\\u0001'+(location.href||'');}catch(e){return 'e\\u00010\\u0001';}})()";

    private static final String TEXT_JS =
        "(function(){try{return (document.body?document.body.innerText:'').slice(0,4000)}catch(e){return ''}})()";

    /* The interactive surface, compact: kind and label, deduplicated, in page order. The model
       gets this with every answer, so it can name a button instead of describing one. */
    private static final String ELEMENTS_JS =
        "(function(){try{var sel='a,button,input,select,textarea,summary,label,[role=button],[role=link],[role=tab],[onclick]';"
        + "var els=document.querySelectorAll(sel),out=[],seen={};"
        + "for(var i=0;i<els.length&&out.length<40;i++){var e=els[i];"
        + "var r=e.getBoundingClientRect?e.getBoundingClientRect():{width:0,height:0};"
        + "if(r.width<4||r.height<4)continue;"
        + "var st=null;try{st=window.getComputedStyle(e);}catch(x){}"
        + "if(st&&(st.display==='none'||st.visibility==='hidden'||st.opacity==='0'))continue;"
        + "var t=(e.innerText||e.value||e.getAttribute('aria-label')||e.getAttribute('placeholder')||e.title||'').replace(/\\s+/g,' ').trim();"
        + "if(!t)t=e.tagName.toLowerCase();t=t.slice(0,60);"
        + "var kind=e.tagName==='INPUT'?(e.type||'field'):(e.tagName==='A'?'link':(e.tagName==='BUTTON'?'button':'button'));"
        + "var k=kind+'|'+t;if(seen[k])continue;seen[k]=1;out.push(kind+': '+t);}"
        + "return out.join('\\n');}catch(e){return ''}})()";

    public static void cmd(final Context ctx, final String cmd, final String arg) {
        h.post(new Runnable() {
            public void run() {
                try { dispatch(ctx, cmd == null ? "" : cmd.trim(), arg == null ? "" : arg); }
                catch (Throwable t) { out(cmd, false, "المتصفح المخفي مش جاهز", "", "", "", "", ""); }
            }
        });
    }

    private static void say(String js) {
        try { if (MainActivity.live != null) MainActivity.live.js(js); } catch (Throwable t) {}
    }

    private static String q(String s) { return org.json.JSONObject.quote(s == null ? "" : s); }

    private static void out(String cmd, boolean ok, String why, String href, String title, String text, String elements, String shot) {
        say("window.onPageResult && window.onPageResult(" + q(cmd) + "," + (ok ? "true" : "false") + "," + q(why) + ","
            + q(href) + "," + q(title) + "," + q(text) + "," + q(elements) + "," + q(shot) + ")");
    }

    private static void dispatch(final Context ctx, final String cmd, final String arg) {
        final long id = ++seq;
        if (cmd.equals("close")) { cleanup(); out("close", true, "", "", "", "", "", ""); return; }
        if (cmd.equals("open")) {
            final String url = arg.startsWith("http") ? arg : "https://" + arg;
            if (view != null && url.equals(url())) { settled(id, "open", ""); return; }
            if (!ensure(ctx)) { out("open", false, "معرفت أفتح المتصفح المخفي", "", "", "", "", ""); return; }
            try {
                view.loadUrl(url);
                h.postDelayed(new Runnable() { public void run() { if (id == seq) settled(id, "open", ""); } }, 2600);
            } catch (Throwable t) { out("open", false, "معرفت أفتح الصفحة", "", "", "", "", ""); }
            return;
        }
        if (view == null) { out(cmd, false, "مفيش صفحة مفتوحة", "", "", "", "", ""); return; }
        if (cmd.equals("click")) {
            eval("(function(want){try{"
                + "function norm(s){return String(s||'').toLowerCase()"
                + ".replace(/[\\u0623\\u0625\\u0622]/g,'\\u0627').replace(/\\u0629/g,'\\u0647').replace(/[\\u0649\\u064a]/g,'\\u064a')"
                + ".replace(/[\\u064b-\\u0652\\u0640\\u0621]/g,'').replace(/[^0-9a-z\\u0600-\\u06ff]+/g,'');}"
                + "var want=norm(want);if(!want)return 'none';"
                + "var sel='a,button,input,select,textarea,summary,label,[role=button],[role=link],[role=tab],[onclick],[tabindex]';"
                + "var cand=[];var i,e;var all=document.querySelectorAll(sel);"
                + "for(i=0;i<all.length;i++){e=all[i];var r=e.getBoundingClientRect?e.getBoundingClientRect():{width:1,height:1};"
                + "if(r.width<2||r.height<2)continue;cand.push(e);}"
                + "var best=null,bs=0;"
                + "for(i=0;i<cand.length;i++){e=cand[i];"
                + "var s=norm(e.innerText||e.value||e.getAttribute('aria-label')||e.getAttribute('placeholder')||e.title||'');"
                + "if(!s)continue;var sc=0;if(s===want)sc=4;else if(s.indexOf(want)===0)sc=3;else if(s.indexOf(want)>=0)sc=2;"
                + "else if(want.indexOf(s)===0&&s.length>2)sc=1;if(sc>bs){bs=sc;best=e;}}"
                + "if(!best)return 'none';"
                + "var node=best;for(i=0;i<5&&node;i++){var tg=node.tagName;if(tg==='A'||tg==='BUTTON'||tg==='INPUT'||tg==='LABEL'||tg==='SELECT'||node.onclick||node.getAttribute('role')==='button'||node.getAttribute('tabindex')!==null)break;node=node.parentElement;}"
                + "var el=node||best;"
                + "try{el.scrollIntoView({block:'center'});}catch(x){}"
                + "var tg2=el.tagName;"
                + "if(tg2==='A'||tg2==='BUTTON'||tg2==='INPUT'||tg2==='LABEL'||tg2==='SUMMARY'){try{el.click();}catch(x){}}"
                + "else{var rr=el.getBoundingClientRect();var opts={bubbles:true,cancelable:true,clientX:rr.left+rr.width/2,clientY:rr.top+rr.height/2};"
                + "['pointerdown','mousedown','pointerup','mouseup','click'].forEach(function(n){try{el.dispatchEvent(new MouseEvent(n,opts));}catch(x){}});}"
                + "return 'ok:'+String((el.innerText||el.value||'').slice(0,50));}catch(e){return 'none'}})(" + q(arg) + ")",
                new ValueCallback<String>() {
                    public void onReceiveValue(String v) {
                        String s = unq(v);
                        if (s.startsWith("ok")) { h.postDelayed(new Runnable() { public void run() { if (id == seq) settled(id, "click", s.substring(2)); } }, 900); }
                        else out("click", false, "مفيش حاجة على الصفحة بالاسم ده", url(), title(), "", "", "");
                    }
                });
            return;
        }
        if (cmd.equals("type")) {
            String field = "", value = "";
            try { org.json.JSONObject o = new org.json.JSONObject(arg); field = o.optString("field"); value = o.optString("value"); } catch (Throwable t) {}
            eval("(function(field,val){try{"
                + "function norm(s){return String(s||'').toLowerCase().replace(/[^0-9a-z\\u0600-\\u06ff]+/g,'');}"
                + "var f=norm(field);"
                // A field is named in his words, not the page's: "خانة الايميل" has to find an input
                // whose name or placeholder is email, and the other way round.
                + "var alias={email:['email','mail','بريد','ايميل'],password:['password','pass','باسورد','مرور','كلمه السر'],user:['user','username','اسم','مستخدم','يوزر'],phone:['phone','tel','mobile','موبايل','تليفون','هاتف']};"
                + "var terms=[f];if(f){for(var k in alias){var g=alias[k].map(norm);var hit=false;for(var z=0;z<g.length;z++){if(g[z]&&(f.indexOf(g[z])>=0||g[z].indexOf(f)>=0)){hit=true;break;}}if(hit){terms=g;break;}}}"
                + "var els=document.querySelectorAll('input,textarea,[contenteditable=true]');"
                + "var best=null,bs=0;"
                + "for(var i=0;i<els.length;i++){var e=els[i];var r=e.getBoundingClientRect?e.getBoundingClientRect():{width:1,height:1};"
                + "if(r.width<2||r.height<2)continue;if((e.type||'')==='hidden')continue;"
                + "var s=norm((e.getAttribute('aria-label')||'')+' '+(e.getAttribute('placeholder')||'')+' '+(e.name||'')+' '+(e.id||'')+' '+(e.labels&&e.labels[0]?e.labels[0].innerText:''));"
                + "var sc=0;if(!f)sc=1;else{for(var z=0;z<terms.length;z++){var t=terms[z];if(!t)continue;if(s.indexOf(t)>=0){sc=3;break;}if(t.indexOf(s)>=0&&s.length>1){sc=2;}}}"
                + "if(sc>bs){bs=sc;best=e;}}"
                + "if(!best)return 'none';"
                + "try{best.focus();}catch(x){}"
                + "try{var d=Object.getOwnPropertyDescriptor(best.tagName==='TEXTAREA'?window.HTMLTextAreaElement.prototype:window.HTMLInputElement.prototype,'value');"
                + "if(d&&d.set){d.set.call(best,val);}else{best.value=val;}}catch(x){try{best.value=val;}catch(y){return 'none';}}"
                + "try{best.dispatchEvent(new Event('input',{bubbles:true}));}catch(x){}"
                + "try{best.dispatchEvent(new Event('change',{bubbles:true}));}catch(x){}"
                + "return 'ok';}catch(e){return 'none'}})(" + q(field) + "," + q(value) + ")",
                new ValueCallback<String>() {
                    public void onReceiveValue(String v) {
                        String s = unq(v);
                        if (s.startsWith("ok")) settled(id, "type", "");
                        else out("type", false, "مفيش خانة على الصفحة بالاسم ده", url(), title(), "", "", "");
                    }
                });
            return;
        }
        if (cmd.equals("press")) {
            eval("(function(){try{var el=document.activeElement;"
                + "if(el&&(el.tagName==='INPUT'||el.tagName==='TEXTAREA')){"
                + "['keydown','keypress','keyup'].forEach(function(n){try{el.dispatchEvent(new KeyboardEvent(n,{bubbles:true,key:'Enter',keyCode:13,which:13}));}catch(x){}});}"
                + "var f=el.form;if(f&&f.requestSubmit){try{f.requestSubmit();return 'ok';}catch(x){}}"
                + "var els=document.querySelectorAll('button[type=submit],input[type=submit],button');"
                + "for(var i=0;i<els.length;i++){var t=(els[i].innerText||els[i].value||'').toLowerCase();"
                + "if(els[i].type==='submit'||/دخول|تسجيل|ارسال|إرسال|submit|sign in|log in|login|continue|next|دوس|ابدا|ابدأ/.test(t)){try{els[i].click();return 'ok';}catch(x){}}}"
                + "return 'none';}catch(e){return 'none'}})()",
                new ValueCallback<String>() {
                    public void onReceiveValue(String v) {
                        String s = unq(v);
                        if (s.startsWith("ok")) { h.postDelayed(new Runnable() { public void run() { if (id == seq) settled(id, "press", ""); } }, 1100); }
                        else out("press", false, "مفيش زرار إرسال على الصفحة", url(), title(), "", "", "");
                    }
                });
            return;
        }
        if (cmd.equals("scroll")) {
            final String dir = arg.toLowerCase().contains("up") ? "-" : "";
            eval("(function(){try{window.scrollBy(0," + (dir.isEmpty() ? "" : "-") + "(window.innerHeight||600)*0.85);return 'ok';}catch(e){return 'none'}})()",
                new ValueCallback<String>() {
                    public void onReceiveValue(String v) { h.postDelayed(new Runnable() { public void run() { if (id == seq) settled(id, "scroll", ""); } }, 500); }
                });
            return;
        }
        if (cmd.equals("back")) {
            try { view.goBack(); } catch (Throwable t) {}
            h.postDelayed(new Runnable() { public void run() { if (id == seq) settled(id, "back", ""); } }, 1800);
            return;
        }
        if (cmd.equals("wait")) {
            waitFor(id, arg, System.currentTimeMillis());
            return;
        }
        if (cmd.equals("shot")) {
            String b64 = null;
            try { b64 = snap(); } catch (Throwable t) { b64 = null; }
            if (b64 == null) { out("shot", false, "معرفت أصوّر الصفحة", url(), title(), "", "", ""); return; }
            final String s = b64;
            eval(TEXT_JS, new ValueCallback<String>() {
                public void onReceiveValue(String v) { out("shot", true, "", url(), title(), unq(v), "", s); }
            });
            return;
        }
        if (cmd.equals("elements")) {
            eval(ELEMENTS_JS, new ValueCallback<String>() {
                public void onReceiveValue(String v) { out("elements", true, "", url(), title(), "", unq(v), ""); }
            });
            return;
        }
        if (cmd.equals("js")) {
            eval(arg, new ValueCallback<String>() {
                public void onReceiveValue(String v) { out("js", true, "", url(), title(), "", "", unq(v)); }
            });
            return;
        }
        out(cmd, false, "أمر مش معروف", "", "", "", "", "");
    }

    /* Wait for a word to appear on the page. Polls the page's own text, so a form that answers
       slowly still gets its chance, and gives up with a sentence instead of hanging. */
    private static void waitFor(final long id, final String needle, final long started) {
        eval(TEXT_JS, new ValueCallback<String>() {
            public void onReceiveValue(String v) {
                String t = unq(v);
                if (needle.isEmpty() || t.toLowerCase().contains(needle.toLowerCase())) { settled(id, "wait", ""); return; }
                if (System.currentTimeMillis() - started > 15000) { out("wait", false, "اللي مستنيه مظهرش على الصفحة", url(), title(), t, "", ""); return; }
                h.postDelayed(new Runnable() { public void run() { if (id == seq) waitFor(id, needle, started); } }, 1200);
            }
        });
    }

    /* Ready means: the document finished, it has real text, and the text stopped growing. */
    private static void settled(final long id, final String cmd, final String note) {
        final int[] last = {-1};
        final int[] stable = {0};
        final int[] polls = {0};
        final Runnable[] tick = new Runnable[1];
        tick[0] = new Runnable() {
            public void run() {
                if (id != seq) return;
                if (polls[0]++ > 22) { finish(id, cmd, note, false); return; }
                try {
                    view.evaluateJavascript(PROBE, new ValueCallback<String>() {
                        public void onReceiveValue(String v) {
                            if (id != seq) return;
                            String s = unq(v);
                            String[] p = s.split("\u0001");
                            String rs = p.length > 0 ? p[0] : "?";
                            int len = 0;
                            try { len = p.length > 1 ? Integer.parseInt(p[1].trim()) : 0; } catch (Throwable t) {}
                            if (len == last[0]) stable[0]++; else stable[0] = 0;
                            last[0] = len;
                            boolean ready = !rs.equals("loading") && len >= 60;
                            if (ready && (stable[0] >= 1 || polls[0] >= 5)) { finish(id, cmd, note, true); return; }
                            h.postDelayed(tick[0], 700);
                        }
                    });
                } catch (Throwable t) { finish(id, cmd, note, false); }
            }
        };
        h.postDelayed(tick[0], 500);
    }

    private static void finish(final long id, final String cmd, final String note, final boolean ok) {
        eval(TEXT_JS, new ValueCallback<String>() {
            public void onReceiveValue(String v) {
                final String text = unq(v);
                eval(ELEMENTS_JS, new ValueCallback<String>() {
                    public void onReceiveValue(String v2) {
                        out(cmd, true, note, url(), title(), text, unq(v2), "");
                    }
                });
            }
        });
    }

    private static void eval(String js, ValueCallback<String> cb) {
        try { view.evaluateJavascript(js, cb); }
        catch (Throwable t) { try { cb.onReceiveValue("''"); } catch (Throwable x) {} }
    }

    private static String unq(String v) {
        if (v == null || v.equals("null")) return "";
        String s = v;
        if (s.length() > 1 && s.startsWith("\"") && s.endsWith("\"")) {
            try { s = new org.json.JSONTokener(s).nextValue().toString(); } catch (Throwable t) { s = s.substring(1, s.length() - 1); }
        }
        return s.replace("\\u0001", "\u0001");
    }

    private static String url() { try { return view == null ? "" : (view.getUrl() == null ? "" : view.getUrl()); } catch (Throwable t) { return ""; } }
    private static String title() { try { return view == null || view.getTitle() == null ? "" : view.getTitle(); } catch (Throwable t) { return ""; } }

    private static boolean ensure(Context ctx) {
        if (view != null) return true;
        Activity a = MainActivity.live;
        if (a == null) return false;
        act = a;
        try {
            view = new WebView(a);
            WebSettings st = view.getSettings();
            st.setJavaScriptEnabled(true);
            st.setDomStorageEnabled(true);
            st.setDatabaseEnabled(true);
            st.setUseWideViewPort(true);
            st.setLoadWithOverviewMode(true);
            try { CookieManager.getInstance().setAcceptCookie(true); } catch (Throwable t) {}
            try { CookieManager.getInstance().setAcceptThirdPartyCookies(view, true); } catch (Throwable t) {}
            view.setLayerType(View.LAYER_TYPE_SOFTWARE, null);
            view.setBackgroundColor(0xFFFFFFFF);
            DisplayMetrics dm = a.getResources().getDisplayMetrics();
            wid = Math.max(320, dm.widthPixels);
            hei = Math.max(480, dm.heightPixels);
            a.addContentView(view, new ViewGroup.LayoutParams(wid, hei));
            view.setAlpha(1f);
            view.setTranslationX(-wid * 3f);
            view.setTranslationY(-hei * 3f);
            view.setClickable(false);
            view.setFocusable(false);
            view.setWebViewClient(new WebViewClient());
            return true;
        } catch (Throwable t) { view = null; return false; }
    }

    private static String snap() {
        if (view == null) return null;
        String cur = url();
        if (cur.isEmpty() || cur.startsWith("about:")) return null;
        Bitmap full = Bitmap.createBitmap(wid, hei, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(full);
        view.draw(c);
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
        if (wid > 720) {
            int h2 = Math.max(1, Math.round(hei * (720 / (float) wid)));
            outBmp = Bitmap.createScaledBitmap(full, 720, h2, true);
            full.recycle();
        }
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        outBmp.compress(Bitmap.CompressFormat.JPEG, 62, out);
        outBmp.recycle();
        byte[] bytes = out.toByteArray();
        if (bytes.length < 2500) return null;
        return Base64.encodeToString(bytes, Base64.NO_WRAP);
    }

    private static void cleanup() {
        try { ViewGroup p = (ViewGroup) view.getParent(); if (p != null) p.removeView(view); } catch (Throwable t) {}
        try { view.stopLoading(); } catch (Throwable t) {}
        try { view.destroy(); } catch (Throwable t) {}
        view = null;
    }
}
