package com.ayoub.ai;

/* loaded from: classes.dex */
public class SignIn {
    public static void start(final android.content.Context context, final java.lang.String str, final java.lang.String str2, final java.lang.String str3, java.lang.String str4) {
        if (str4 == null) {
            str4 = "";
        }
        final java.lang.String str5 = str4;
        if (str == null || str.isEmpty() || str2 == null || str2.isEmpty() || str3 == null || str3.isEmpty()) {
            com.ayoub.ai.MainActivity.siteFact("nocreds", str5);
        } else {
            final android.os.Handler handler = new android.os.Handler(android.os.Looper.getMainLooper());
            handler.post(new java.lang.Runnable() { // from class: com.ayoub.ai.SignIn$$ExternalSyntheticLambda3
                @Override // java.lang.Runnable
                public final void run() {
                    com.ayoub.ai.SignIn.lambda$start$2(context, str5, str2, str3, handler, str);
                }
            });
        }
    }

    static /* synthetic */ void lambda$start$2(android.content.Context context, final java.lang.String str, final java.lang.String str2, final java.lang.String str3, final android.os.Handler handler, java.lang.String str4) {
        final java.lang.Runnable runnable;
        try {
            final android.webkit.WebView webView = new android.webkit.WebView(context.getApplicationContext());
            final boolean[] zArr = {false};
            final int[] iArr = {0};
            final int[] iArr2 = {0};
            final java.lang.Runnable runnable2 = new java.lang.Runnable() { // from class: com.ayoub.ai.SignIn$$ExternalSyntheticLambda0
                @Override // java.lang.Runnable
                public final void run() {
                    com.ayoub.ai.SignIn.lambda$start$0(webView);
                }
            };
            try {
                android.webkit.WebSettings settings = webView.getSettings();
                settings.setJavaScriptEnabled(true);
                settings.setDomStorageEnabled(true);
                try {
                    webView.setWebViewClient(new android.webkit.WebViewClient() { // from class: com.ayoub.ai.SignIn.1
                        @Override // android.webkit.WebViewClient
                        public void onPageFinished(android.webkit.WebView webView2, java.lang.String str5) {
                            boolean[] zArr2 = zArr;
                            if (zArr2[0]) {
                                return;
                            }
                            com.ayoub.ai.SignIn.poll(webView2, str, str2, str3, handler, zArr2, iArr, iArr2, runnable2);
                        }

                        @Override // android.webkit.WebViewClient
                        public void onReceivedError(android.webkit.WebView webView2, int i, java.lang.String str5, java.lang.String str6) {
                            boolean[] zArr2 = zArr;
                            if (zArr2[0]) {
                                return;
                            }
                            zArr2[0] = true;
                            java.lang.String str7 = str;
                            if (str5 == null) {
                                str5 = "";
                            }
                            com.ayoub.ai.MainActivity.siteFact("checkfail", str7 + "|الصفحة مفتحتش: " + str5);
                            runnable2.run();
                        }
                    });
                    webView.loadUrl(str4);
                    runnable = runnable2;
                    try {
                        handler.postDelayed(new java.lang.Runnable() { // from class: com.ayoub.ai.SignIn$$ExternalSyntheticLambda1
                            @Override // java.lang.Runnable
                            public final void run() {
                                com.ayoub.ai.SignIn.lambda$start$1(zArr, str, runnable);
                            }
                        }, 35000L);
                    } catch (java.lang.Throwable th) {
                        th = th;
                        zArr[0] = true;
                        com.ayoub.ai.MainActivity.siteFact("checkfail", str + "|" + com.ayoub.ai.MainActivity.why(th));
                        runnable.run();
                    }
                } catch (java.lang.Throwable th2) {
                    th = th2;
                    runnable = runnable2;
                }
            } catch (java.lang.Throwable th3) {
                th = th3;
                runnable = runnable2;
            }
        } catch (java.lang.Throwable th4) {
            com.ayoub.ai.MainActivity.siteFact("checkfail", str + "|" + com.ayoub.ai.MainActivity.why(th4));
        }
    }

    static /* synthetic */ void lambda$start$0(android.webkit.WebView webView) {
        try {
            android.webkit.CookieManager.getInstance().flush();
        } catch (java.lang.Throwable th) {
        }
        try {
            webView.stopLoading();
            webView.destroy();
        } catch (java.lang.Throwable th2) {
        }
    }

    static /* synthetic */ void lambda$start$1(boolean[] zArr, java.lang.String str, java.lang.Runnable runnable) {
        if (zArr[0]) {
            return;
        }
        zArr[0] = true;
        com.ayoub.ai.MainActivity.siteFact("checkfail", str + "|الفحص مخلصش في ٣٥ ثانية");
        runnable.run();
    }

    /* JADX INFO: Access modifiers changed from: package-private */
    public static void poll(final android.webkit.WebView webView, final java.lang.String str, final java.lang.String str2, final java.lang.String str3, final android.os.Handler handler, final boolean[] zArr, final int[] iArr, final int[] iArr2, final java.lang.Runnable runnable) {
        if (zArr[0]) {
            return;
        }
        iArr[0] = iArr[0] + 1;
        try {
            webView.evaluateJavascript(probe(), new android.webkit.ValueCallback() { // from class: com.ayoub.ai.SignIn$$ExternalSyntheticLambda6
                @Override // android.webkit.ValueCallback
                public final void onReceiveValue(java.lang.Object obj) {
                    com.ayoub.ai.SignIn.lambda$poll$6(zArr, iArr, handler, webView, str, str2, str3, iArr2, runnable, (java.lang.String) obj);
                }
            });
        } catch (java.lang.Throwable th) {
            zArr[0] = true;
            com.ayoub.ai.MainActivity.siteFact("checkfail", str + "|" + com.ayoub.ai.MainActivity.why(th));
            runnable.run();
        }
    }

    static /* synthetic */ void lambda$poll$6(final boolean[] zArr, final int[] iArr, final android.os.Handler handler, final android.webkit.WebView webView, final java.lang.String str, final java.lang.String str2, final java.lang.String str3, final int[] iArr2, final java.lang.Runnable runnable, java.lang.String str4) {
        java.lang.String str5;
        if (zArr[0]) {
            return;
        }
        final java.lang.String replace = str4 != null ? str4.replace("\\\"", "").replace("\"", "") : "";
        boolean contains = replace.contains("pw=1");
        boolean contains2 = replace.contains("out=1");
        boolean contains3 = replace.contains("otp=1");
        int num = num(replace, "len=");
        if (!(contains || contains2 || contains3 || num > 250 || replace.contains("url=/dash") || replace.contains("url=/home")) && iArr[0] < 25) {
            handler.postDelayed(new java.lang.Runnable() { // from class: com.ayoub.ai.SignIn$$ExternalSyntheticLambda4
                @Override // java.lang.Runnable
                public final void run() {
                    com.ayoub.ai.SignIn.poll(webView, str, str2, str3, handler, zArr, iArr, iArr2, runnable);
                }
            }, 700L);
            return;
        }
        java.lang.String str6 = "unknown";
        if (iArr2[0] == 0) {
            if (contains2 && !contains) {
                zArr[0] = true;
                com.ayoub.ai.MainActivity.siteFact("signedin", str + "|" + replace);
                runnable.run();
                return;
            } else if (contains3) {
                zArr[0] = true;
                com.ayoub.ai.MainActivity.siteFact("otherfactor", str + "|" + replace);
                runnable.run();
                return;
            } else if (!contains) {
                zArr[0] = true;
                com.ayoub.ai.MainActivity.siteFact("unknown", str + "|" + replace);
                runnable.run();
                return;
            } else {
                iArr2[0] = 1;
                iArr[0] = 0;
                webView.evaluateJavascript(com.ayoub.ai.BrowserActivity.fillScript(str2, str3), new android.webkit.ValueCallback() { // from class: com.ayoub.ai.SignIn$$ExternalSyntheticLambda5
                    @Override // android.webkit.ValueCallback
                    public final void onReceiveValue(java.lang.Object obj) {
                        com.ayoub.ai.SignIn.lambda$poll$5(str, zArr, replace, runnable, handler, webView, str2, str3, iArr, iArr2, (java.lang.String) obj);
                    }
                });
                return;
            }
        }
        zArr[0] = true;
        java.lang.String lowerCase = field(replace, "url=").toLowerCase();
        boolean z = lowerCase.contains("/login") || lowerCase.contains("/signin") || lowerCase.contains("/sign-in") || lowerCase.contains("/auth");
        boolean z2 = lowerCase.contains("course") || lowerCase.contains("portal") || lowerCase.contains("dashboard") || lowerCase.contains("home") || lowerCase.contains("student") || lowerCase.contains("profile") || lowerCase.contains("account") || lowerCase.contains("learn") || lowerCase.contains("lesson");
        if (contains && z) {
            str5 = "password_field_on_login_route";
            str6 = "needslogin";
        } else if (!z && z2) {
            str5 = "authenticated_route";
            str6 = "signedin";
        } else if (contains2) {
            str5 = "logout_present";
            str6 = "signedin";
        } else if (!z && !contains && num > 250) {
            str5 = "left_the_login_route";
            str6 = "signedin";
        } else if (contains) {
            str5 = "password_field";
            str6 = "needslogin";
        } else {
            str5 = "no_signal";
        }
        com.ayoub.ai.MainActivity.siteFact(str6, str + "|" + replace + ";why=" + str5);
        runnable.run();
    }

    static /* synthetic */ void lambda$poll$5(final java.lang.String str, final boolean[] zArr, java.lang.String str2, final java.lang.Runnable runnable, final android.os.Handler handler, final android.webkit.WebView webView, final java.lang.String str3, final java.lang.String str4, final int[] iArr, final int[] iArr2, java.lang.String str5) {
        java.lang.String replace = str5 != null ? str5.replace("\"", "") : "";
        if (replace.startsWith("ok")) {
            com.ayoub.ai.MainActivity.siteFact("submitted", str);
        } else if (replace.startsWith("email")) {
            com.ayoub.ai.MainActivity.siteFact("filled", str);
        } else if (replace.startsWith("noform")) {
            zArr[0] = true;
            com.ayoub.ai.MainActivity.siteFact("unknown", str + "|" + str2);
            runnable.run();
            return;
        }
        handler.postDelayed(new java.lang.Runnable() { // from class: com.ayoub.ai.SignIn$$ExternalSyntheticLambda2
            @Override // java.lang.Runnable
            public final void run() {
                com.ayoub.ai.SignIn.poll(webView, str, str3, str4, handler, zArr, iArr, iArr2, runnable);
            }
        }, 1800L);
    }

    static java.lang.String field(java.lang.String str, java.lang.String str2) {
        try {
            int indexOf = str.indexOf(str2);
            if (indexOf < 0) {
                return "";
            }
            int length = indexOf + str2.length();
            int indexOf2 = str.indexOf(";", length);
            return indexOf2 < 0 ? str.substring(length) : str.substring(length, indexOf2);
        } catch (java.lang.Throwable th) {
            return "";
        }
    }

    static int num(java.lang.String str, java.lang.String str2) {
        try {
            int indexOf = str.indexOf(str2);
            if (indexOf < 0) {
                return 0;
            }
            java.lang.StringBuilder sb = new java.lang.StringBuilder();
            for (int length = indexOf + str2.length(); length < str.length() && java.lang.Character.isDigit(str.charAt(length)); length++) {
                sb.append(str.charAt(length));
            }
            return sb.length() != 0 ? java.lang.Integer.parseInt(sb.toString()) : 0;
        } catch (java.lang.Throwable th) {
            return 0;
        }
    }

    static java.lang.String probe() {
        return "(function(){try{var b=(document.body?document.body.innerText:'');var l=b.toLowerCase();var pw=document.querySelectorAll('input[type=password]').length>0?1:0;var lo=(/log\\\\s*out|sign\\\\s*out|تسجيل الخروج|تسجيل خروج|خروج من/.test(l)||document.querySelector('a[href*=logout i],a[href*=signout i],a[href*=sign-out i],button[class*=logout i]'))?1:0;var otp=(document.querySelectorAll('input[autocomplete=one-time-code],input[name*=otp i],input[name*=code i]').length>0||/رمز التحقق|كود التحقق|verification code|one-time/.test(l))?1:0;var t=(document.title||'').replace(/[;|]/g,' ').slice(0,60);var u=(location.pathname||'/').replace(/[;|]/g,' ').slice(0,80);return 'pw='+pw+';out='+lo+';otp='+otp+';len='+b.length+';url='+u+';title='+t;}catch(e){return 'err='+e.message;}})()";
    }
}
