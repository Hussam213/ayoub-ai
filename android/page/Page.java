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
    private static final int CAP_PX = 3000;

    /* How tall a capture this phone can afford, and the arithmetic behind it. The old version
       divided the heap by four and still returned the 8000 ceiling on a phone that could not
       draw it: the process died mid-draw, so no failure line was ever written. Now it takes a
       sixth of what is actually available and never more than 3000 rows, and every input is
       logged, so the number can be checked instead of trusted. */
    private static int capPx(StringBuilder why) {
        try {
            Runtime r = Runtime.getRuntime();
            long max = r.maxMemory(), tot = r.totalMemory(), free = r.freeMemory();
            long avail = max - (tot - free);
            long rowsByHeap = (avail / 6) / (720 * 4);
            int rows = (int) Math.max(600, Math.min(CAP_PX, rowsByHeap));
            if (why != null) why.append(" max=").append(max / 1048576).append("MB used=").append((tot - free) / 1048576)
                .append("MB avail=").append(avail / 1048576).append("MB rows=").append(rows);
            return rows;
        } catch (Throwable t) { if (why != null) why.append(" heapfail=").append(t.getClass().getSimpleName()); return 1600; }
    }   // a page taller than this is captured in slices down to here
    private static WebView view;
    private static Activity act;
    private static final Handler h = new Handler(Looper.getMainLooper());
    private static int wid = 720, hei = 1280;
    private static long seq = 0;

    private static final String PROBE =
        "(function(){try{var t=(document.body?document.body.innerText:'');"
        + "var n=document.querySelectorAll('a,button,input,select,textarea,[role=button],[onclick]').length;"
        + "return (document.readyState||'?')+'\\u0001'+t.length+'\\u0001'+(location.href||'')+'\\u0001'+n;}catch(e){return 'e\\u00010\\u0001\\u00010';}})()";

    private static final String TEXT_JS =
        "(function(){try{return (document.body?document.body.innerText:'').slice(0,24000)}catch(e){return ''}})()";

    /* The interactive surface, compact: kind and label, deduplicated, in page order. The model
       gets this with every answer, so it can name a button instead of describing one. */
    private static final String ELEMENTS_JS =
        "(function(){try{var sel='a,button,input,select,textarea,summary,label,[role=button],[role=link],[role=tab],[onclick]';"
        + "var CAP=" + CAP_PX + ";var els=document.querySelectorAll(sel),out=[],seen={};"
        + "for(var i=0;i<els.length&&out.length<120;i++){var e=els[i];"
        + "var r=e.getBoundingClientRect?e.getBoundingClientRect():{width:0,height:0};"
        + "if(r.width<4||r.height<4)continue;"
        // Where it is on the page: below the fold is a fact the loop can act on.
        + "var off=(r.top>=(window.innerHeight||800))?' [تحت الشاشة]':'';"
        + "var st=null;try{st=window.getComputedStyle(e);}catch(x){}"
        + "if(st&&(st.display==='none'||st.visibility==='hidden'||st.opacity==='0'))continue;"
        + "var t=(e.innerText||e.value||e.getAttribute('aria-label')||e.getAttribute('placeholder')||e.title||'').replace(/\\s+/g,' ').trim();"
        + "if(!t)t=e.tagName.toLowerCase();t=t.slice(0,60);"
        + "var kind=e.tagName==='INPUT'?(e.type||'field'):(e.tagName==='A'?'link':(e.tagName==='BUTTON'?'button':'button'));"
        + "var k=kind+'|'+t;if(seen[k])continue;seen[k]=1;out.push(kind+': '+t+off);}"
        // A chooser built inside a frame, or rendered a beat late, is still the page: the frames are
        // read too, and the count says so, so an empty list is never mistaken for an empty page.
        + "var frames=document.querySelectorAll('iframe,frame'),fcount=frames.length,fin=0;"
        + "for(var fi=0;fi<frames.length&&out.length<160;fi++){try{var fd=frames[fi].contentDocument;if(!fd)continue;fin++;"
        + "var fe=fd.querySelectorAll(sel);for(var fj=0;fj<fe.length&&out.length<160;fj++){var fx=fe[fj];"
        + "var ft=(fx.innerText||fx.value||fx.getAttribute('aria-label')||fx.getAttribute('placeholder')||fx.title||'').replace(/\\s+/g,' ').trim();"
        + "if(!ft)continue;var fk='frame: '+ft.slice(0,60);if(seen[fk])continue;seen[fk]=1;out.push(fk);}}catch(x){}}"
        + "var dh=Math.round((document.body?document.body.scrollHeight:0)||0);var sc='scroll='+(Math.round(window.scrollY||0))+'/'+dh+' view='+(window.innerHeight||0)+' full='+(dh>CAP?1:0)+' els='+out.length+' frames='+fcount+' read='+fin+' ready='+(document.readyState||'');"
        + "return sc+'\\n'+out.join('\\n');}catch(e){return 'err:'+String(e&&e.message||e)}})()";

    public static void cmd(final Context ctx, final String cmd, final String arg) {
        h.post(new Runnable() {
            public void run() {
                try { dispatch(ctx, cmd == null ? "" : cmd.trim(), arg == null ? "" : arg); }
                catch (Throwable t) { out(cmd, false, "المتصفح المخفي مش جاهز", "", "", "", "", ""); }
            }
        });
    }

    /* An intent is launched from whatever context really exists: the hidden page's Activity is
       null until that page is opened, and calling startActivity on it is what crashed the
       settings button. Anything that fails writes a line instead of throwing. */
    private static boolean launch(android.content.Intent i) {
        try { i.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK); } catch (Throwable t) { }
        android.content.Context c = null;
        try { if (act != null) c = act; } catch (Throwable t) { }
        if (c == null) { try { if (MainActivity.live != null) c = MainActivity.live; } catch (Throwable t) { } }
        if (c == null) { try { if (TapSvc.ready()) { } } catch (Throwable t) { } }
        if (c == null) { diag("launch-fail", "no context"); return false; }
        try { c.startActivity(i); diag("launch", String.valueOf(i.getAction())); return true; }
        catch (Throwable t) { diag("launch-fail", t.getClass().getSimpleName() + ": " + String.valueOf(t.getMessage())); return false; }
    }

    private static void diag(String kind, String detail) {
        say("window.onDiag && window.onDiag(" + q(kind) + "," + q(detail) + ")");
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
        // The accessibility route: read the active window's controls, and tap one for real.
        // The switch he must turn, raised where he will see it: a notification with a button that
        // opens this app's accessibility screen. It clears itself the moment the service is on.
        if (cmd.equals("anotify")) {
            boolean on = (act != null ? TapSvc.ready(act) : TapSvc.ready());
            boolean ok = false;
            try {
                android.content.Context c = (act != null) ? act : MainActivity.live;
                if (c != null) {
                    android.app.NotificationManager nm = (android.app.NotificationManager) c.getSystemService(android.content.Context.NOTIFICATION_SERVICE);
                    if (on) { nm.cancel(4101); ok = true; }
                    else {
                        String ch = "ayoub_acc";
                        if (android.os.Build.VERSION.SDK_INT >= 26) {
                            android.app.NotificationChannel nc = new android.app.NotificationChannel(ch, "إمكانية الوصول", android.app.NotificationManager.IMPORTANCE_DEFAULT);
                            nm.createNotificationChannel(nc);
                        }
                        android.content.Intent i = new android.content.Intent(android.provider.Settings.ACTION_ACCESSIBILITY_SETTINGS);
                        i.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK);
                        int flags = android.os.Build.VERSION.SDK_INT >= 23 ? android.app.PendingIntent.FLAG_UPDATE_CURRENT | android.app.PendingIntent.FLAG_IMMUTABLE : android.app.PendingIntent.FLAG_UPDATE_CURRENT;
                        android.app.PendingIntent pi = android.app.PendingIntent.getActivity(c, 4101, i, flags);
                        android.app.Notification.Builder b = android.os.Build.VERSION.SDK_INT >= 26
                            ? new android.app.Notification.Builder(c, ch)
                            : new android.app.Notification.Builder(c);
                        b.setSmallIcon(android.R.drawable.ic_menu_manage)
                            .setContentTitle("شغّل إمكانية الوصول")
                            .setContentText("من غيرها التطبيق مش بيقدر يقرا الشاشة ولا يدوس زرار.")
                            .setContentIntent(pi)
                            .setAutoCancel(true)
                            .addAction(android.R.drawable.ic_menu_manage, "افتح الإعدادات", pi);
                        nm.notify(4101, b.build());
                        ok = true;
                    }
                }
            } catch (Throwable t) { diag("anotify-fail", t.getClass().getSimpleName() + ": " + String.valueOf(t.getMessage())); }
            out("anotify", ok, ok ? "" : "معرفت أطلّع الإشعار", "", "", "", "", "");
            return;
        }
        if (cmd.equals("aready")) {
            android.content.Context c = (act != null) ? act : MainActivity.live;
            boolean on = c != null && TapSvc.ready(c);
            String st = c == null ? "no-context" : TapSvc.status(c);
            diag("aready", st);
            out("aready", on, on ? "" : "خدمة الوصول مقفولة", "", "", "", "", "");
            return;
        }
        // Straight to this app's accessibility screen, not the top of Settings.
        // This app's own info page, where Android 13+ keeps "Allow restricted settings".
        if (cmd.equals("ainfo")) {
            boolean ok = false;
            try {
                android.content.Intent i = new android.content.Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                i.setData(android.net.Uri.parse("package:" + (act != null ? act.getPackageName() : "com.ayoub.ai")));
                i.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK);
                ok = launch(i);
            } catch (Throwable t) { diag("ainfo-fail", String.valueOf(t.getMessage())); }
            out("ainfo", ok, ok ? "" : "معرفت أفتح صفحة التطبيق", "", "", "", "", "");
            return;
        }
        if (cmd.equals("aset")) {
            boolean ok = false;
            try {
                android.content.Intent i = new android.content.Intent(android.provider.Settings.ACTION_ACCESSIBILITY_SETTINGS);
                i.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK);
                ok = launch(i);
            } catch (Throwable t) { diag("aset-fail", String.valueOf(t.getMessage())); }
            out("aset", ok, ok ? "" : "معرفت أفتح إعدادات إمكانية الوصول", "", "", "", "", "");
            return;
        }
        if (cmd.equals("atree")) {
            String t = TapSvc.dump();
            diag("atree", t.length() > 500 ? t.substring(0, 500) : t);
            out("atree", t.indexOf("service=off") < 0, "", url(), title(), t, "", "");
            return;
        }
        if (cmd.equals("atype")) {
            int idx = 0; String val = "";
            try {
                org.json.JSONObject o = new org.json.JSONObject(String.valueOf(arg));
                idx = o.optInt("i", 0);
                val = o.optString("t", "");
            } catch (Throwable x) { }
            String r = TapSvc.type(idx, val);
            diag("atype", "i=" + idx + " " + r);
            out("atype", r.startsWith("typed=1"), r, url(), title(), "", "", "");
            return;
        }
        if (cmd.equals("atap")) {
            int idx = 0;
            try { idx = Integer.parseInt(String.valueOf(arg).trim()); } catch (Throwable x) { idx = 0; }
            String r = TapSvc.tap(idx);
            diag("atap", "i=" + idx + " " + r);
            out("atap", r.startsWith("tapped=1"), r, url(), title(), "", "", "");
            return;
        }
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
            evalClick(arg, id);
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
                + "var els=document.querySelectorAll('input,textarea,select,[contenteditable=true]');"
                + "var best=null,bs=0;"
                + "for(var i=0;i<els.length;i++){var e=els[i];var r=e.getBoundingClientRect?e.getBoundingClientRect():{width:1,height:1};"
                + "if(r.width<2||r.height<2)continue;if((e.type||'')==='hidden')continue;"
                + "var s=norm((e.getAttribute('aria-label')||'')+' '+(e.getAttribute('placeholder')||'')+' '+(e.name||'')+' '+(e.id||'')+' '+(e.labels&&e.labels[0]?e.labels[0].innerText:''));"
                + "var sc=0;if(!f)sc=1;else{for(var z=0;z<terms.length;z++){var t=terms[z];if(!t)continue;if(s.indexOf(t)>=0){sc=3;break;}if(t.indexOf(s)>=0&&s.length>1){sc=2;}}}"
                + "if(sc>bs){bs=sc;best=e;}}"
                // Nothing matched by name: a dropdown that offers the value, or an empty date field,
                // is what he means. Otherwise it really is not there.
                + "if(!best){for(var i2=0;i2<els.length;i2++){var e2=els[i2];var r2=e2.getBoundingClientRect?e2.getBoundingClientRect():{width:1,height:1};if(r2.width<2||r2.height<2)continue;"
                + "if(e2.tagName==='SELECT'){var nv=norm(val);for(var oi2=0;oi2<e2.options.length;oi2++){var tx2=norm(e2.options[oi2].textContent||e2.options[oi2].value);if(tx2&&(tx2===nv||tx2.indexOf(nv)>=0)){best=e2;break;}}}"
                + "if(!best&&(e2.type||'')==='date'&&!e2.value){best=e2;}if(best)break;}}"
                + "if(!best)return 'none';"
                // A dropdown is chosen by its option text; a date field takes the date as it is.
                + "if(best.tagName==='SELECT'){var opt=null,ot='';for(var oi=0;oi<best.options.length;oi++){var o=best.options[oi];var tx=norm(o.textContent||o.value);if(tx===norm(val)||tx.indexOf(norm(val))>=0){opt=o;ot=o.value;break;}}if(!opt)return 'none';best.value=ot;try{best.dispatchEvent(new Event('input',{bubbles:true}));}catch(x){}try{best.dispatchEvent(new Event('change',{bubbles:true}));}catch(x){}return 'ok';}"
                + "if((best.type||'')==='date'&&/^\\d{4}-\\d{2}-\\d{2}$/.test(String(val))){try{var ds=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value');if(ds&&ds.set)ds.set.call(best,val);else best.value=val;}catch(x){best.value=val;}try{best.dispatchEvent(new Event('input',{bubbles:true}));}catch(x){}try{best.dispatchEvent(new Event('change',{bubbles:true}));}catch(x){}return 'ok';}"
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
                        if (s.startsWith("ok")) { h.postDelayed(new Runnable() { public void run() { if (id == seq) settled(id, "press", ""); } }, 400); }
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
        if (cmd.equals("forward")) {
            try { view.goForward(); } catch (Throwable t) {}
            h.postDelayed(new Runnable() { public void run() { if (id == seq) settled(id, "forward", ""); } }, 400);
            return;
        }
        if (cmd.equals("back")) {
            try { view.goBack(); } catch (Throwable t) {}
            h.postDelayed(new Runnable() { public void run() { if (id == seq) settled(id, "back", ""); } }, 400);
            return;
        }
        if (cmd.equals("find")) {
            // Scroll until the word is on screen, or say it is not there. His "below the fold" is
            // something the app can go and check instead of guessing.
            findWord(id, arg, System.currentTimeMillis(), 0);
            return;
        }
        if (cmd.equals("wait")) {
            waitFor(id, arg, System.currentTimeMillis());
            return;
        }
        if (cmd.equals("shot")) {
            snapFull(new PicCb() { public void onPic(final String pics) {
                eval(TEXT_JS, new ValueCallback<String>() {
                    public void onReceiveValue(String v) {
                        final String text = unq(v);
                        eval(ELEMENTS_JS, new ValueCallback<String>() {
                            public void onReceiveValue(String v2) {
                                boolean has = pics != null && pics.length() > 0;
                                // No picture is not no answer: the page's words and controls still go back.
                                out("shot", has, has ? "" : "مقدرتش أصوّر، دي قراية الصفحة", url(), title(), text, unq(v2), has ? pics : "");
                            }
                        });
                    }
                });
            }});
            return;
        }
        if (cmd.equals("elements")) {
            elementsRetry(id, 0);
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
    private static void findWord(final long id, final String needle, final long started, final int screen) {
        eval("(function(w){try{var t=(document.body?document.body.innerText:'');"
            + "if(!w)return 'none';if(t.toLowerCase().indexOf(w.toLowerCase())>=0){"
            + "var els=document.querySelectorAll('a,button,input,select,textarea,summary,label,[role=button]');"
            + "for(var i=0;i<els.length;i++){var e=els[i];var s=(e.innerText||e.value||e.getAttribute('aria-label')||'');"
            + "if(s&&s.toLowerCase().indexOf(w.toLowerCase())>=0){try{e.scrollIntoView({block:'center'});}catch(x){}return 'ok';}}}"
            + "return 'down';}catch(e){return 'none';}})(" + q(needle) + ")",
            new ValueCallback<String>() {
                public void onReceiveValue(String v) {
                    String s = unq(v);
                    if (s.startsWith("ok")) { h.postDelayed(new Runnable() { public void run() { if (id == seq) settled(id, "find", needle); } }, 400); return; }
                    if (s.startsWith("down") && screen < 8 && System.currentTimeMillis() - started < 20000) {
                        eval("(function(){try{window.scrollBy(0,(window.innerHeight||600)*0.85);return 'ok';}catch(e){return 'no';}})()", new ValueCallback<String>() {
                            public void onReceiveValue(String x) {
                                h.postDelayed(new Runnable() { public void run() { if (id == seq) findWord(id, needle, started, screen + 1); } }, 700);
                            }
                        });
                        return;
                    }
                    out("find", false, "مش لاقي الكلمة دي في الصفحة", url(), title(), "", "", "");
                }
            });
    }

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
                if (polls[0]++ > 30) { finish(id, cmd, note, false); return; }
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
                            int els = 0;
                            try { els = p.length > 3 ? Integer.parseInt(p[3].trim()) : 0; } catch (Throwable t) {}
                            // A client-rendered site is an empty shell until its bundle runs: real
                            // text and at least one control are the gate for every action and capture.
                            boolean ready = !rs.equals("loading") && len >= 60 && els > 0;
                            if (ready && (stable[0] >= 1 || polls[0] >= 5)) { finish(id, cmd, note, true); return; }
                            h.postDelayed(tick[0], 500);
                        }
                    });
                } catch (Throwable t) { finish(id, cmd, note, false); }
            }
        };
        h.postDelayed(tick[0], 350);
    }

    private static void finish(final long id, final String cmd, final String note, final boolean ok) {
        eval(TEXT_JS, new ValueCallback<String>() {
            public void onReceiveValue(String v) {
                final String text = unq(v);
                eval(ELEMENTS_JS, new ValueCallback<String>() {
                    public void onReceiveValue(String v2) {
                        final String els = unq(v2);
                        // The picture rides with every step, not on request only.
                        snapFull(new PicCb() { public void onPic(String pics) {
                            out(cmd, true, note, url(), title(), text, els, pics == null ? "" : pics);
                        }});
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

    private interface PicCb { void onPic(String pics); }

    /* The picture covers the page, not the first screen, in slices of one screen each: a slice
       can never be too big, and a page taller than the cap is cropped instead of killing the
       process. The slices arrive joined by \u0001 in reading order, and this is asynchronous --
       the old version returned the field before the JavaScript callback could ever fill it, so
       every capture came back empty no matter how well the draw went. */
    private static void snapFull(final PicCb cb) {
        if (view == null) { diag("cap-reject", "view=null"); cb.onPic(""); return; }
        final StringBuilder why = new StringBuilder();
        final int cap = capPx(why);
        diag("cap-start", "url=" + url() + " wid=" + wid + " hei=" + hei + " cap=" + cap + why);
        try {
            view.evaluateJavascript("(function(){try{return String(Math.round((document.body?document.body.scrollHeight:0)||0));}catch(e){return '0';}})()",
                new ValueCallback<String>() {
                    public void onReceiveValue(String v) {
                        try {
                            int doc = 0;
                            try { doc = Integer.parseInt(unq(v).trim()); } catch (Throwable t) {}
                            if (doc <= 0) doc = hei;
                            captureSlices(cb, doc, cap, 0);
                        } catch (Throwable t) {
                            diag("cap-reject", t.getClass().getSimpleName() + ": " + String.valueOf(t.getMessage()));
                            cb.onPic("");
                        }
                    }
                });
        } catch (Throwable t) {
            diag("cap-fail", t.getClass().getSimpleName() + ": " + String.valueOf(t.getMessage()));
            cb.onPic("");
        }
    }

    /* A frame is only a picture once the renderer has actually painted it: the same page came back
       with diff=0 pixels a minute after it painted fine, because the draw ran before the frame
       existed. So a blank slice is retried, four times, with the view nudged to force a paint;
       only after four blank attempts does the capture give up and send the page's words instead. */
    private static void captureSlices(final PicCb cb, final int doc, final int cap, final int attempt) {
        if (view == null) { diag("cap-reject", "view=null"); cb.onPic(""); return; }
        int total = Math.min(cap, Math.max(hei, doc));
        int n = Math.min(6, Math.max(1, (int) Math.ceil(total / (double) hei)));
        int startY = 0;
        try { startY = view.getScrollY(); } catch (Throwable t) {}
        StringBuilder all = new StringBuilder();
        int got = 0, kb = 0;
        for (int i = 0; i < n; i++) {
            int y = Math.min(i * hei, Math.max(0, total - hei));
            try { view.scrollTo(0, y); view.invalidate(); } catch (Throwable t) {}
            String one = null;
            try { one = snap(hei); } catch (Throwable t) { diag("cap-fail", t.getClass().getSimpleName() + ": " + String.valueOf(t.getMessage())); }
            if (one == null) continue;
            if (all.length() > 0) all.append('\u0001');
            all.append(one);
            got++; kb += one.length() / 1024;
        }
        if (got == 0) {
            if (attempt < 3) {
                diag("cap-retry", "attempt=" + (attempt + 1) + " doc=" + doc + " cap=" + cap + " n=" + n);
                try { view.scrollTo(0, attempt % 2 == 0 ? 1 : 0); view.invalidate(); } catch (Throwable t) {}
                h.postDelayed(new Runnable() { public void run() { captureSlices(cb, doc, cap, attempt + 1); } }, 400);
                return;
            }
            diag("cap-reject", "blank after " + (attempt + 1) + " attempts doc=" + doc + " cap=" + cap);
            cb.onPic("");
            return;
        }
        try { view.scrollTo(0, startY); } catch (Throwable t) {}
        diag("cap-done", "doc=" + doc + " cap=" + cap + " slices=" + got + "/" + n + " kb=" + kb + " try=" + (attempt + 1));
        cb.onPic(all.toString());
    }

    /* A click that reports success and changes nothing is a lie the page tells for us: the chooser
       page took the click on «انتقل إلى تسجيل الدخول للتعلم» every time and stayed exactly where it
       was. So a click is now verified against the page before and after, and only a page that
       actually changed counts as done. When it does not change, the alternatives are tried in
       order -- the link's own route, then a click on the anchor, then the innermost element with
       the words -- and the one that worked is named. */
    private static final String SIG_JS = "(function(){try{var t=document.body?document.body.innerText:'';return String(location.href)+'|'+String(document.title)+'|'+t.length+'|'+String(t).slice(0,120).replace(/\\s+/g,' ');}catch(e){return '';}})()";

    private static final String CLICK_JS =
        "(function(want,phase){try{"
        + "function fold(s){return String(s||'').toLowerCase()"
        + ".replace(/[\\u064b-\\u0652\\u0640]/g,'')"
        + ".replace(/[\\u0623\\u0625\\u0622]/g,'\\u0627')"
        + ".replace(/\\u0629/g,'\\u0647').replace(/[\\u0649\\u064a]/g,'\\u064a')"
        + ".replace(/\\u0621/g,'')"
        + ".replace(/[^0-9a-z\\u0600-\\u06ff]+/g,' ').trim();}"
        + "function toks(s){var f=fold(s);if(!f)return [];return f.split(' ').map(function(t){return t.replace(/^(وال|بال|كال|فال|ال|لل)/,'');}).filter(function(t){return t.length>0;});}"
        + "var want=toks(want);if(!want.length)return 'none';"
        + "var sel='a,button,input,select,textarea,summary,label,[role=button],[role=link],[role=tab],[onclick],[tabindex]';"
        + "var cand=[],i,e,all=document.querySelectorAll(sel);"
        + "for(i=0;i<all.length;i++){e=all[i];var r=e.getBoundingClientRect?e.getBoundingClientRect():{width:1,height:1};"
        + "if(r.width<2||r.height<2)continue;cand.push(e);}"
        + "var best=null,bs=0,bl=1e9;"
        + "for(i=0;i<cand.length;i++){e=cand[i];"
        + "var label=(e.innerText||e.value||e.getAttribute('aria-label')||e.getAttribute('title')||e.getAttribute('alt')||e.getAttribute('placeholder')||'');"
        + "var have=toks(label);if(!have.length)continue;"
        + "var hit=0;for(var w=0;w<want.length;w++){var t=want[w];for(var h=0;h<have.length;h++){var u=have[h];"
        + "if(u===t||(t.length>2&&u.indexOf(t)>=0)||(u.length>2&&t.indexOf(u)>=0)){hit++;break;}}}"
        + "var score=hit/want.length;if(score<0.6)continue;"
        + "var ln=String(label).length;"
        + "if(score>bs||(score===bs&&ln<bl)){bs=score;bl=ln;best=e;}}"
        + "if(!best)return 'none';"
        + "var node=best;for(i=0;i<5&&node;i++){var tg=node.tagName;"
        + "if(tg==='A'||tg==='BUTTON'||tg==='INPUT'||tg==='LABEL'||tg==='SELECT'||node.onclick||node.getAttribute('role')==='button'||node.getAttribute('tabindex')!==null)break;"
        + "node=node.parentElement;}"
        + "var el=node||best;var label=String((el.innerText||el.value||'').slice(0,50));"
        + "var href='';try{var n=el;while(n&&n.tagName){if(n.tagName==='A'&&n.href){href=String(n.href);break;}n=n.parentElement;}}catch(x){}"
        + "try{el.scrollIntoView({block:'center'});}catch(x){}"
        + "if(phase===0){if(href)return 'nav|'+label+'|'+href;}"
        + "if(phase===0||phase===1){"
        // A React button listens to the pointer/touch sequence, not to a bare click: a synthetic
        // el.click() can land and do nothing. So the full sequence is dispatched at the element's
        // centre for every element, and el.click() follows as the last resort.
        + "var rr=el.getBoundingClientRect();var cx=rr.left+rr.width/2,cy=rr.top+rr.height/2;"
        + "var opts={bubbles:true,cancelable:true,clientX:cx,clientY:cy,view:window};"
        + "['pointerover','pointerenter','pointerdown','mousedown','pointerup','mouseup','click'].forEach(function(n){try{el.dispatchEvent(new MouseEvent(n,opts));}catch(x){}});"
        + "try{var t=new Touch({identifier:1,target:el,clientX:cx,clientY:cy});var te={bubbles:true,cancelable:true,touches:[t],targetTouches:[t],changedTouches:[t]};"
        + "el.dispatchEvent(new TouchEvent('touchstart',te));el.dispatchEvent(new TouchEvent('touchend',te));}catch(x){}"
        + "try{el.click();}catch(x){}"
        + "if(el.tagName!=='A'&&el.tagName!=='BUTTON'&&el.tagName!=='INPUT'&&el.tagName!=='LABEL'&&el.tagName!=='SUMMARY'){try{var be=document.elementFromPoint(cx,cy);if(be&&be!==el){be.click();}}catch(x){}}"
        + "return 'ok|'+label+'|'+href+'|'+el.tagName;}"
        + "if(phase===2){var a=el;while(a&&a.tagName){if(a.tagName==='A'){try{a.click();}catch(x){}return 'ok|'+label+'|'+href+'|A';}a=a.parentElement;}return 'none';}"
        + "if(phase===3){try{best.click();}catch(x){}return 'ok|'+String((best.innerText||'').slice(0,50))+'|'+href+'|'+best.tagName;}"
        + "return 'none';}catch(e){return 'none';}})(";

    private static void evalClick(final String arg, final long id) {
        eval(SIG_JS, new ValueCallback<String>() {
            public void onReceiveValue(String v) {
                clickPhase(arg, id, unq(v), 0, "");
            }
        });
    }

    private static void clickPhase(final String arg, final long id, final String before, final int phase, final String used) {
        if (phase > 3) {
            // Clicked, and the page is exactly as it was: its own answer, not a success.
            eval(ELEMENTS_JS, new ValueCallback<String>() {
                public void onReceiveValue(String e) {
                    out("click", false, "دوست على «" + used + "» بس الصفحة مغيرتش", url(), title(), "", unq(e), "");
                }
            });
            return;
        }
        eval(CLICK_JS + q(arg) + "," + phase + ")", new ValueCallback<String>() {
            public void onReceiveValue(String v) {
                String r = unq(v);
                if (r.startsWith("none")) {
                    if (phase == 0) {
                        eval(ELEMENTS_JS, new ValueCallback<String>() {
                            public void onReceiveValue(String e) {
                                out("click", false, "مفيش حاجة على الصفحة بالاسم ده", url(), title(), "", unq(e), "");
                            }
                        });
                    } else { clickPhase(arg, id, before, phase + 1, used); }
                    return;
                }
                final String[] p = r.split("\\|", -1);
                final String label = p.length > 1 && p[1].length() > 0 ? p[1] : used;
                String href = p.length > 2 ? p[2] : "";
                if (r.startsWith("nav") && href.length() > 0) {
                    diag("click-nav", "href=" + href);
                    try { view.loadUrl(href); } catch (Throwable t) { diag("click-nav-fail", String.valueOf(t.getMessage())); }
                }
                h.postDelayed(new Runnable() { public void run() {
                    eval(SIG_JS, new ValueCallback<String>() {
                        public void onReceiveValue(String v2) {
                            String nowSig = unq(v2);
                            if (!nowSig.isEmpty() && !nowSig.equals(before)) {
                                diag("click-done", "phase=" + phase + " label=" + label);
                                settled(id, "click", label);
                                return;
                            }
                            diag("click-same", "phase=" + phase + " label=" + label);
                            clickPhase(arg, id, before, phase + 1, label);
                        }
                    });
                } }, 1200);
            }
        });
    }

    /* A page that renders late is not an empty page: an empty control list is retried a few times
       before it is reported, and the line always carries the counts and the frames. */
    private static void elementsRetry(final long id, final int attempt) {
        eval(ELEMENTS_JS, new ValueCallback<String>() {
            public void onReceiveValue(String v) {
                final String text = unq(v);
                boolean empty = text.indexOf('\n') < 0 || text.indexOf('\n') == text.length() - 1;
                if (empty && attempt < 3) {
                    diag("els-retry", "attempt=" + (attempt + 1) + " " + text);
                    h.postDelayed(new Runnable() { public void run() { elementsRetry(id, attempt + 1); } }, 700);
                    return;
                }
                diag("els", url() + " :: " + (text.length() > 700 ? text.substring(0, 700) : text));
                out("elements", true, "", url(), title(), "", text, "");
            }
        });
    }

    public static String SNAP_DIAG = "";

    private static String snap(int height) {
        if (view == null) return null;
        String cur = url();
        if (cur.isEmpty() || cur.startsWith("about:")) return null;
        int useH = Math.max(240, height);
        // Draw straight into a 720-wide bitmap: a tall page would otherwise need a bitmap big
        // enough to run the phone out of memory before it was ever scaled down.
        float sc = wid > 720 ? (720f / wid) : 1f;
        int outW = Math.max(1, Math.round(wid * sc));
        int outH = Math.max(1, Math.round(useH * sc));
        Bitmap full = Bitmap.createBitmap(outW, outH, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(full);
        c.scale(sc, sc);
        view.draw(c);
        int total = 0, diff = 0;
        int base = full.getPixel(3, 3);
        for (int y = 4; y < outH - 4; y += 17) {
            for (int x = 4; x < outW - 4; x += 17) {
                total++;
                if (full.getPixel(x, y) != base) diff++;
            }
        }
        boolean real = total > 0 && diff > 0 && (diff * 100 / total) >= 3;
        if (!real) { diag("cap-blank", "h=" + hei + " diff=" + diff + "/" + total + " cur=" + cur); full.recycle(); return null; }
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        full.compress(Bitmap.CompressFormat.JPEG, 62, o);
        full.recycle();
        byte[] bytes = o.toByteArray();
        if (bytes.length < 2500) return null;
        return Base64.encodeToString(bytes, Base64.NO_WRAP);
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
        if (!real) { diag("cap-blank", "h=" + hei + " diff=" + diff + "/" + total + " cur=" + cur); full.recycle(); return null; }
        Bitmap outBmp = full;
        if (wid > 720) {
            int h2 = Math.max(1, Math.round(hei * (720 / (float) wid)));
            outBmp = Bitmap.createScaledBitmap(full, 720, h2, true);
            full.recycle();
        }
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        full.compress(Bitmap.CompressFormat.JPEG, 62, out);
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
