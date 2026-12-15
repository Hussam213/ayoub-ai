package com.ayoub.ai;

/* loaded from: classes.dex */
public class BrowserActivity extends android.app.Activity {
    static final java.lang.String EXTRA_LABEL = "label";
    static final java.lang.String EXTRA_PASS = "pass";
    static final java.lang.String EXTRA_URL = "url";
    static final java.lang.String EXTRA_USER = "user";
    int fills;
    boolean handedOff;
    java.lang.String label;
    java.lang.String lastUrl;
    java.lang.String pass;
    boolean reportedOpen;
    java.lang.String url;
    java.lang.String user;
    boolean verified;
    android.webkit.WebView web;

    @Override // android.app.Activity
    protected void onCreate(android.os.Bundle bundle) {
        java.lang.String hostOf;
        super.onCreate(bundle);
        try {
            this.url = getIntent().getStringExtra(EXTRA_URL);
            this.user = getIntent().getStringExtra(EXTRA_USER);
            this.pass = getIntent().getStringExtra(EXTRA_PASS);
            this.label = getIntent().getStringExtra(EXTRA_LABEL);
            java.lang.String str = this.url;
            if (str != null && !str.trim().isEmpty()) {
                if (!this.url.startsWith("http")) {
                    this.url = "https://" + this.url;
                }
                android.widget.LinearLayout linearLayout = new android.widget.LinearLayout(this);
                linearLayout.setOrientation(1);
                linearLayout.setBackgroundColor(-856349);
                android.widget.LinearLayout linearLayout2 = new android.widget.LinearLayout(this);
                linearLayout2.setOrientation(0);
                linearLayout2.setGravity(16);
                linearLayout2.setBackgroundColor(-856349);
                int i = (int) (getResources().getDisplayMetrics().density * 10.0f);
                linearLayout2.setPadding(i, i, i, i);
                android.widget.TextView textView = new android.widget.TextView(this);
                java.lang.String str2 = this.label;
                if (str2 != null && !str2.isEmpty()) {
                    hostOf = this.label;
                    textView.setText(hostOf);
                    textView.setTextColor(-12898778);
                    textView.setTextSize(15.0f);
                    textView.setSingleLine(true);
                    textView.setLayoutParams(new android.widget.LinearLayout.LayoutParams(0, -2, 1.0f));
                    linearLayout2.addView(textView);
                    android.widget.Button button = new android.widget.Button(this);
                    button.setText("✕");
                    button.setBackgroundColor(0);
                    button.setTextColor(-12898778);
                    button.setOnClickListener(new android.view.View.OnClickListener() { // from class: com.ayoub.ai.BrowserActivity$$ExternalSyntheticLambda3
                        @Override // android.view.View.OnClickListener
                        public final void onClick(android.view.View view) {
                            com.ayoub.ai.BrowserActivity.this.lambda$onCreate$0(view);
                        }
                    });
                    button.setOnClickListener(new android.view.View.OnClickListener() { // from class: com.ayoub.ai.BrowserActivity$$ExternalSyntheticLambda4
                        @Override // android.view.View.OnClickListener
                        public final void onClick(android.view.View view) {
                            com.ayoub.ai.BrowserActivity.this.lambda$onCreate$1(view);
                        }
                    });
                    linearLayout2.addView(button);
                    linearLayout.addView(linearLayout2);
                    android.webkit.WebView webView = new android.webkit.WebView(this);
                    this.web = webView;
                    android.webkit.WebSettings settings = webView.getSettings();
                    settings.setJavaScriptEnabled(true);
                    settings.setDomStorageEnabled(true);
                    settings.setLoadWithOverviewMode(true);
                    settings.setUseWideViewPort(true);
                    android.webkit.CookieManager.getInstance().setAcceptThirdPartyCookies(this.web, true);
                    this.web.setWebChromeClient(new android.webkit.WebChromeClient());
                    this.web.setWebViewClient(new com.ayoub.ai.BrowserActivity.AnonymousClass1());
                    linearLayout.addView(this.web, new android.widget.LinearLayout.LayoutParams(-1, 0, 1.0f));
                    setContentView(linearLayout);
                    this.web.setWebViewClient(new android.webkit.WebViewClient() { // from class: com.ayoub.ai.BrowserActivity.2
                        @Override // android.webkit.WebViewClient
                        public void onReceivedError(android.webkit.WebView webView2, int i2, java.lang.String str3, java.lang.String str4) {
                            if (str3 == null) {
                                str3 = "خطأ";
                            }
                            if (str4 == null) {
                                str4 = "";
                            }
                            com.ayoub.ai.MainActivity.siteFact("loadfail", str3 + " " + str4);
                        }
                    });
                    this.web.loadUrl(this.url);
                    return;
                }
                hostOf = hostOf(this.url);
                textView.setText(hostOf);
                textView.setTextColor(-12898778);
                textView.setTextSize(15.0f);
                textView.setSingleLine(true);
                textView.setLayoutParams(new android.widget.LinearLayout.LayoutParams(0, -2, 1.0f));
                linearLayout2.addView(textView);
                android.widget.Button button2 = new android.widget.Button(this);
                button2.setText("✕");
                button2.setBackgroundColor(0);
                button2.setTextColor(-12898778);
                button2.setOnClickListener(new android.view.View.OnClickListener() { // from class: com.ayoub.ai.BrowserActivity$$ExternalSyntheticLambda3
                    @Override // android.view.View.OnClickListener
                    public final void onClick(android.view.View view) {
                        com.ayoub.ai.BrowserActivity.this.lambda$onCreate$0(view);
                    }
                });
                button2.setOnClickListener(new android.view.View.OnClickListener() { // from class: com.ayoub.ai.BrowserActivity$$ExternalSyntheticLambda4
                    @Override // android.view.View.OnClickListener
                    public final void onClick(android.view.View view) {
                        com.ayoub.ai.BrowserActivity.this.lambda$onCreate$1(view);
                    }
                });
                linearLayout2.addView(button2);
                linearLayout.addView(linearLayout2);
                android.webkit.WebView webView2 = new android.webkit.WebView(this);
                this.web = webView2;
                android.webkit.WebSettings settings2 = webView2.getSettings();
                settings2.setJavaScriptEnabled(true);
                settings2.setDomStorageEnabled(true);
                settings2.setLoadWithOverviewMode(true);
                settings2.setUseWideViewPort(true);
                android.webkit.CookieManager.getInstance().setAcceptThirdPartyCookies(this.web, true);
                this.web.setWebChromeClient(new android.webkit.WebChromeClient());
                this.web.setWebViewClient(new com.ayoub.ai.BrowserActivity.AnonymousClass1());
                linearLayout.addView(this.web, new android.widget.LinearLayout.LayoutParams(-1, 0, 1.0f));
                setContentView(linearLayout);
                this.web.setWebViewClient(new android.webkit.WebViewClient() { // from class: com.ayoub.ai.BrowserActivity.2
                    @Override // android.webkit.WebViewClient
                    public void onReceivedError(android.webkit.WebView webView22, int i2, java.lang.String str3, java.lang.String str4) {
                        if (str3 == null) {
                            str3 = "خطأ";
                        }
                        if (str4 == null) {
                            str4 = "";
                        }
                        com.ayoub.ai.MainActivity.siteFact("loadfail", str3 + " " + str4);
                    }
                });
                this.web.loadUrl(this.url);
                return;
            }
            finish();
        } catch (java.lang.Throwable th) {
            finish();
        }
    }

    /* JADX INFO: Access modifiers changed from: private */
    public /* synthetic */ void lambda$onCreate$0(android.view.View view) {
        finish();
    }

    /* JADX INFO: Access modifiers changed from: private */
    public /* synthetic */ void lambda$onCreate$1(android.view.View view) {
        if (!this.verified) {
            verifySession(this, this.lastUrl);
        }
        finish();
    }

    /* renamed from: com.ayoub.ai.BrowserActivity$1, reason: invalid class name */
    class AnonymousClass1 extends android.webkit.WebViewClient {
        AnonymousClass1() {
        }

        @Override // android.webkit.WebViewClient
        public void onPageFinished(android.webkit.WebView webView, final java.lang.String str) {
            try {
                com.ayoub.ai.BrowserActivity.this.lastUrl = str;
                if (!com.ayoub.ai.BrowserActivity.this.reportedOpen) {
                    com.ayoub.ai.BrowserActivity.this.reportedOpen = true;
                    com.ayoub.ai.MainActivity.siteFact("opened", com.ayoub.ai.BrowserActivity.hostOf(str));
                }
                if (com.ayoub.ai.BrowserActivity.this.isGoogleBlock(str)) {
                    com.ayoub.ai.BrowserActivity.this.handOff(str);
                } else {
                    webView.evaluateJavascript(com.ayoub.ai.BrowserActivity.googleProbe(), new android.webkit.ValueCallback() { // from class: com.ayoub.ai.BrowserActivity$1$$ExternalSyntheticLambda0
                        @Override // android.webkit.ValueCallback
                        public final void onReceiveValue(java.lang.Object obj) {
                            com.ayoub.ai.BrowserActivity.AnonymousClass1.this.lambda$onPageFinished$3(str, (java.lang.String) obj);
                        }
                    });
                }
            } catch (java.lang.Throwable th) {
            }
        }

        /* JADX INFO: Access modifiers changed from: private */
        public /* synthetic */ void lambda$onPageFinished$3(final java.lang.String str, java.lang.String str2) {
            if (str2 != null) {
                try {
                    if (str2.contains("google")) {
                        com.ayoub.ai.BrowserActivity.this.handOff(str);
                        return;
                    }
                } catch (java.lang.Throwable th) {
                    return;
                }
            }
            if (com.ayoub.ai.BrowserActivity.this.fills < 3 && com.ayoub.ai.BrowserActivity.this.user != null && com.ayoub.ai.BrowserActivity.this.pass != null && !com.ayoub.ai.BrowserActivity.this.user.isEmpty() && !com.ayoub.ai.BrowserActivity.this.pass.isEmpty()) {
                com.ayoub.ai.BrowserActivity.this.fills++;
                com.ayoub.ai.BrowserActivity.this.web.evaluateJavascript(com.ayoub.ai.BrowserActivity.fillScript(com.ayoub.ai.BrowserActivity.this.user, com.ayoub.ai.BrowserActivity.this.pass), new android.webkit.ValueCallback() { // from class: com.ayoub.ai.BrowserActivity$1$$ExternalSyntheticLambda1
                    @Override // android.webkit.ValueCallback
                    public final void onReceiveValue(java.lang.Object obj) {
                        com.ayoub.ai.BrowserActivity.AnonymousClass1.this.lambda$onPageFinished$2(str, (java.lang.String) obj);
                    }
                });
            }
        }

        /* JADX INFO: Access modifiers changed from: private */
        public /* synthetic */ void lambda$onPageFinished$2(final java.lang.String str, java.lang.String str2) {
            java.lang.String replace = str2 != null ? str2.replace("\"", "") : "";
            if (replace.startsWith("ok")) {
                com.ayoub.ai.MainActivity.siteFact("submitted", com.ayoub.ai.BrowserActivity.hostOf(str));
                com.ayoub.ai.BrowserActivity.this.verified = true;
                new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(new java.lang.Runnable() { // from class: com.ayoub.ai.BrowserActivity$1$$ExternalSyntheticLambda2
                    @Override // java.lang.Runnable
                    public final void run() {
                        com.ayoub.ai.BrowserActivity.AnonymousClass1.this.lambda$onPageFinished$0(str);
                    }
                }, 4500L);
            } else if (replace.startsWith("email")) {
                com.ayoub.ai.MainActivity.siteFact("filled", com.ayoub.ai.BrowserActivity.hostOf(str));
                com.ayoub.ai.BrowserActivity.this.verified = true;
                new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(new java.lang.Runnable() { // from class: com.ayoub.ai.BrowserActivity$1$$ExternalSyntheticLambda3
                    @Override // java.lang.Runnable
                    public final void run() {
                        com.ayoub.ai.BrowserActivity.AnonymousClass1.this.lambda$onPageFinished$1(str);
                    }
                }, 4500L);
            } else if (replace.startsWith("noform")) {
                com.ayoub.ai.MainActivity.siteFact("noform", com.ayoub.ai.BrowserActivity.hostOf(str));
            } else {
                com.ayoub.ai.MainActivity.siteFact("fillerr", replace);
            }
        }

        /* JADX INFO: Access modifiers changed from: private */
        public /* synthetic */ void lambda$onPageFinished$0(java.lang.String str) {
            com.ayoub.ai.BrowserActivity.verifySession(com.ayoub.ai.BrowserActivity.this, str);
        }

        /* JADX INFO: Access modifiers changed from: private */
        public /* synthetic */ void lambda$onPageFinished$1(java.lang.String str) {
            com.ayoub.ai.BrowserActivity.verifySession(com.ayoub.ai.BrowserActivity.this, str);
        }
    }

    static void verifySession(final android.content.Context context, final java.lang.String str) {
        if (str == null || str.isEmpty()) {
            return;
        }
        final android.os.Handler handler = new android.os.Handler(android.os.Looper.getMainLooper());
        handler.post(new java.lang.Runnable() { // from class: com.ayoub.ai.BrowserActivity$$ExternalSyntheticLambda0
            @Override // java.lang.Runnable
            public final void run() {
                com.ayoub.ai.BrowserActivity.lambda$verifySession$4(context, str, handler);
            }
        });
    }

    static /* synthetic */ void lambda$verifySession$4(android.content.Context context, java.lang.String str, android.os.Handler handler) {
        try {
            final android.webkit.WebView webView = new android.webkit.WebView(context.getApplicationContext());
            final boolean[] zArr = {false};
            final java.lang.Runnable[] runnableArr = {new java.lang.Runnable() { // from class: com.ayoub.ai.BrowserActivity$$ExternalSyntheticLambda1
                @Override // java.lang.Runnable
                public final void run() {
                    com.ayoub.ai.BrowserActivity.lambda$verifySession$2(webView);
                }
            }};
            try {
                android.webkit.WebSettings settings = webView.getSettings();
                settings.setJavaScriptEnabled(true);
                settings.setDomStorageEnabled(true);
                webView.setWebViewClient(new com.ayoub.ai.BrowserActivity.AnonymousClass3(zArr, runnableArr));
                webView.loadUrl(str);
                handler.postDelayed(new java.lang.Runnable() { // from class: com.ayoub.ai.BrowserActivity$$ExternalSyntheticLambda2
                    @Override // java.lang.Runnable
                    public final void run() {
                        com.ayoub.ai.BrowserActivity.lambda$verifySession$3(zArr, runnableArr);
                    }
                }, 12000L);
            } catch (java.lang.Throwable th) {
                com.ayoub.ai.MainActivity.siteFact("checkfail", com.ayoub.ai.MainActivity.why(th));
                runnableArr[0].run();
            }
        } catch (java.lang.Throwable th2) {
            com.ayoub.ai.MainActivity.siteFact("checkfail", "مش قادر أفتح فحص مخفي: " + com.ayoub.ai.MainActivity.why(th2));
        }
    }

    static /* synthetic */ void lambda$verifySession$2(android.webkit.WebView webView) {
        try {
            webView.stopLoading();
            webView.destroy();
        } catch (java.lang.Throwable th) {
        }
    }

    /* renamed from: com.ayoub.ai.BrowserActivity$3, reason: invalid class name */
    class AnonymousClass3 extends android.webkit.WebViewClient {
        final /* synthetic */ java.lang.Runnable[] val$cleanup;
        final /* synthetic */ boolean[] val$done;

        AnonymousClass3(boolean[] zArr, java.lang.Runnable[] runnableArr) {
            this.val$done = zArr;
            this.val$cleanup = runnableArr;
        }

        @Override // android.webkit.WebViewClient
        public void onPageFinished(android.webkit.WebView webView, final java.lang.String str) {
            boolean[] zArr = this.val$done;
            if (zArr[0]) {
                return;
            }
            zArr[0] = true;
            try {
                java.lang.String sessionProbe = com.ayoub.ai.BrowserActivity.sessionProbe();
                final java.lang.Runnable[] runnableArr = this.val$cleanup;
                webView.evaluateJavascript(sessionProbe, new android.webkit.ValueCallback() { // from class: com.ayoub.ai.BrowserActivity$3$$ExternalSyntheticLambda0
                    @Override // android.webkit.ValueCallback
                    public final void onReceiveValue(java.lang.Object obj) {
                        com.ayoub.ai.BrowserActivity.AnonymousClass3.lambda$onPageFinished$0(str, runnableArr, (java.lang.String) obj);
                    }
                });
            } catch (java.lang.Throwable th) {
                com.ayoub.ai.MainActivity.siteFact("checkfail", com.ayoub.ai.MainActivity.why(th));
                this.val$cleanup[0].run();
            }
        }

        static /* synthetic */ void lambda$onPageFinished$0(java.lang.String str, java.lang.Runnable[] runnableArr, java.lang.String str2) {
            java.lang.String replace = str2 != null ? str2.replace("\"", "").replace("\\", "") : "";
            com.ayoub.ai.MainActivity.siteFact(replace.startsWith("in") ? "signedin" : replace.startsWith("out") ? "needslogin" : replace.startsWith("err") ? "checkfail" : "unknown", com.ayoub.ai.BrowserActivity.hostOf(str) + "|" + replace);
            runnableArr[0].run();
        }

        @Override // android.webkit.WebViewClient
        public void onReceivedError(android.webkit.WebView webView, int i, java.lang.String str, java.lang.String str2) {
            boolean[] zArr = this.val$done;
            if (zArr[0]) {
                return;
            }
            zArr[0] = true;
            if (str == null) {
                str = "";
            }
            com.ayoub.ai.MainActivity.siteFact("checkfail", "الصفحة مفتحتش في الفحص: " + str);
            this.val$cleanup[0].run();
        }
    }

    static /* synthetic */ void lambda$verifySession$3(boolean[] zArr, java.lang.Runnable[] runnableArr) {
        if (zArr[0]) {
            return;
        }
        zArr[0] = true;
        com.ayoub.ai.MainActivity.siteFact("checkfail", "الفحص مخلصش في ١٢ ثانية");
        runnableArr[0].run();
    }

    static java.lang.String sessionProbe() {
        return "(function(){try{var b=(document.body?document.body.innerText:'').toLowerCase();var pw=!!document.querySelector('input[type=password]');var lo=/log\\s*out|sign\\s*out|تسجيل الخروج|تسجيل خروج|خروج من/.test(b)||!!document.querySelector('a[href*=logout i],a[href*=signout i],a[href*=sign-out i],a[href*=sign-out i],button[class*=logout i]');var u=(location.href||'').toLowerCase();var lp=/(\\/login|\\/signin|\\/sign-in|\\/auth)/.test(u);if(pw||lp)return 'out|'+(pw?'خانة كلمة سر':'لينك تسجيل دخول')+'|'+location.pathname;if(lo)return 'in|زرار خروج|'+location.pathname;return 'none|مفيش خانة كلمة سر ولا زرار خروج|'+location.pathname;}catch(e){return 'err|'+e.message;}})()";
    }

    static java.lang.String hostOf(java.lang.String str) {
        try {
            return android.net.Uri.parse(str).getHost();
        } catch (java.lang.Throwable th) {
            return str;
        }
    }

    boolean isGoogleBlock(java.lang.String str) {
        return java.lang.String.valueOf(str).contains("accounts.google.com");
    }

    void handOff(java.lang.String str) {
        if (this.handedOff) {
            return;
        }
        this.handedOff = true;
        com.ayoub.ai.MainActivity.siteFact("google", hostOf(str));
        try {
            android.content.Intent intent = new android.content.Intent("android.intent.action.VIEW", android.net.Uri.parse(str));
            intent.addFlags(268435456);
            startActivity(intent);
        } catch (java.lang.Throwable th) {
        }
        finish();
    }

    static java.lang.String fillScript(java.lang.String str, java.lang.String str2) {
        java.lang.String jsQuote = jsQuote(str);
        return "(function(){try{var f=document.querySelector('input[type=password]');var anyText=document.querySelector('input[type=email],input[type=text],input[name*=user i],input[name*=email i],input[id*=user i],input[id*=email i]');if(!f&&anyText){  var d0=Object.getOwnPropertyDescriptor(anyText.__proto__,'value');  if(d0&&d0.set){d0.set.call(anyText," + jsQuote + ");}else{anyText.value=" + jsQuote + ";}  anyText.dispatchEvent(new Event('input',{bubbles:true}));  anyText.dispatchEvent(new Event('change',{bubbles:true}));  var b0=(anyText.form||document).querySelector('button[type=submit],input[type=submit]');  if(b0){b0.click();}else{anyText.form&&anyText.form.submit();}  return 'email';}if(!f)return 'noform';var form=f.form||document.body;var ui=form.querySelector('input[type=email],input[type=text],input[name*=user i],input[name*=email i],input[id*=user i],input[id*=email i]');function set(el,val){ if(!el)return; var d=Object.getOwnPropertyDescriptor(el.__proto__,'value'); if(d&&d.set){d.set.call(el,val);} else {el.value=val;} el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); }set(ui," + jsQuote + ");set(f," + jsQuote(str2) + ");var btn=form.querySelector('button[type=submit],input[type=submit]');if(btn){btn.click();} else if(f.form){f.form.submit();} else {f.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',keyCode:13,bubbles:true}));}return 'ok';}catch(e){return 'err '+e.message;}})()";
    }

    static java.lang.String googleProbe() {
        return "(function(){try{var s=location.hostname||'';if(s.indexOf('google.com')>=0||s.indexOf('gstatic.com')>=0)return 'google';var a=document.querySelectorAll('iframe[src*=accounts\\.google\\.com],a[href*=accounts\\.google\\.com]');if(a&&a.length)return 'google';var t=(document.body?document.body.innerText:'').toLowerCase();if(t.indexOf('sign in with google')>=0||t.indexOf('دخول باستخدام google')>=0)return 'google';return 'ok';}catch(e){return 'ok';}})()";
    }

    static java.lang.String jsQuote(java.lang.String str) {
        java.lang.StringBuilder sb = new java.lang.StringBuilder("\"");
        for (char c : java.lang.String.valueOf(str).toCharArray()) {
            if (c == '\"' || c == '\\') {
                sb.append('\\').append(c);
            } else if (c == '\n') {
                sb.append("\\n");
            } else if (c < ' ') {
                sb.append(' ');
            } else {
                sb.append(c);
            }
        }
        return sb.append('\"').toString();
    }

    @Override // android.app.Activity
    public void onBackPressed() {
        try {
            android.webkit.WebView webView = this.web;
            if (webView != null && webView.canGoBack()) {
                this.web.goBack();
                return;
            }
        } catch (java.lang.Throwable th) {
        }
        super.onBackPressed();
    }

    @Override // android.app.Activity
    protected void onDestroy() {
        try {
            android.webkit.WebView webView = this.web;
            if (webView != null) {
                webView.stopLoading();
                this.web.destroy();
            }
        } catch (java.lang.Throwable th) {
        }
        super.onDestroy();
    }
}
