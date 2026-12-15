package com.ayoub.ai;

/* loaded from: classes.dex */
public class MainActivity extends android.app.Activity {
    static final java.lang.String ORIGIN = "https://app.local/";
    static final int REQ_FILE = 1001;
    static final int REQ_MIC = 1005;
    static final int REQ_OVERLAY = 1007;
    static final int REQ_PERM = 1002;
    static final int REQ_SCREEN = 1004;
    static final int REQ_WATCH = 1006;
    static java.io.File crashFile;
    static java.lang.Thread.UncaughtExceptionHandler defaultHandler;
    static com.ayoub.ai.MainActivity live;
    android.webkit.ValueCallback<android.net.Uri[]> fileCb;
    java.io.ByteArrayOutputStream micBuf;
    volatile boolean micOn;
    android.media.AudioRecord micRec;
    java.lang.Thread micThread;
    android.media.projection.MediaProjectionManager mpManager;
    java.lang.String pendingNativeCall;
    android.webkit.PermissionRequest pendingWebPerm;
    android.media.projection.MediaProjection projection;
    android.media.ImageReader reader;
    int shotDpi;
    int shotH;
    android.content.Intent shotToken;
    int shotW;
    android.speech.tts.TextToSpeech tts;
    java.lang.String ttsQueue;
    volatile boolean ttsReady;
    android.hardware.display.VirtualDisplay vdisplay;
    volatile boolean wantFrame;
    int watchFrames;
    volatile boolean watchOn;
    long watchStarted;
    android.webkit.WebView web;

    @Override // android.app.Activity
    protected void onCreate(android.os.Bundle bundle) {
        super.onCreate(bundle);
        live = this;
        try {
            com.ayoub.ai.BgPoll.schedule(getApplicationContext(), 45000L);
        } catch (java.lang.Throwable th) {
        }
        try {
            crashFile = new java.io.File(getFilesDir(), "last-crash.txt");
            defaultHandler = java.lang.Thread.getDefaultUncaughtExceptionHandler();
            java.lang.Thread.setDefaultUncaughtExceptionHandler(new java.lang.Thread.UncaughtExceptionHandler() { // from class: com.ayoub.ai.MainActivity$$ExternalSyntheticLambda6
                @Override // java.lang.Thread.UncaughtExceptionHandler
                public final void uncaughtException(java.lang.Thread thread, java.lang.Throwable th2) {
                    com.ayoub.ai.MainActivity.lambda$onCreate$0(thread, th2);
                }
            });
        } catch (java.lang.Throwable th2) {
        }
        android.widget.FrameLayout frameLayout = new android.widget.FrameLayout(this);
        android.webkit.WebView webView = new android.webkit.WebView(this);
        this.web = webView;
        frameLayout.addView(webView, new android.widget.FrameLayout.LayoutParams(-1, -1));
        setContentView(frameLayout);
        android.webkit.WebSettings settings = this.web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setGeolocationEnabled(true);
        settings.setSupportMultipleWindows(false);
        settings.setUserAgentString(settings.getUserAgentString() + " AYOUBAIWrapper/1.0");
        settings.setMixedContentMode(1);
        this.web.addJavascriptInterface(new com.ayoub.ai.MainActivity.Bridge(), "Native");
        this.web.setWebViewClient(new android.webkit.WebViewClient() { // from class: com.ayoub.ai.MainActivity.1
            @Override // android.webkit.WebViewClient
            public android.webkit.WebResourceResponse shouldInterceptRequest(android.webkit.WebView webView2, android.webkit.WebResourceRequest webResourceRequest) {
                android.net.Uri url = webResourceRequest.getUrl();
                if (url == null) {
                    return null;
                }
                if (!com.ayoub.ai.MainActivity.ORIGIN.startsWith(url.getScheme() + "://" + url.getHost() + "/")) {
                    return null;
                }
                java.lang.String path = url.getPath();
                if (path == null || path.equals("/") || path.isEmpty()) {
                    path = "/index.html";
                }
                try {
                    java.io.InputStream open = com.ayoub.ai.MainActivity.this.getAssets().open(path.substring(1));
                    java.util.HashMap hashMap = new java.util.HashMap();
                    hashMap.put("Cache-Control", "no-store");
                    return new android.webkit.WebResourceResponse(com.ayoub.ai.MainActivity.mime(path), "utf-8", 200, "OK", hashMap, open);
                } catch (java.io.IOException e) {
                    return new android.webkit.WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new java.util.HashMap(), new java.io.ByteArrayInputStream("not found".getBytes()));
                }
            }

            @Override // android.webkit.WebViewClient
            public boolean shouldOverrideUrlLoading(android.webkit.WebView webView2, android.webkit.WebResourceRequest webResourceRequest) {
                android.net.Uri url = webResourceRequest.getUrl();
                if (url == null) {
                    return false;
                }
                if (url.getHost() != null && url.getHost().equals("app.local")) {
                    return false;
                }
                try {
                    com.ayoub.ai.MainActivity.this.startActivity(new android.content.Intent("android.intent.action.VIEW", url));
                    return true;
                } catch (java.lang.Exception e) {
                    return true;
                }
            }
        });
        this.web.setWebChromeClient(new com.ayoub.ai.MainActivity.AnonymousClass2());
        if (android.os.Build.VERSION.SDK_INT >= 33 && !has("android.permission.POST_NOTIFICATIONS")) {
            requestPermissions(new java.lang.String[]{"android.permission.POST_NOTIFICATIONS"}, 1003);
        }
        com.ayoub.ai.Notif.ensureChannel(this);
        this.web.loadUrl("https://app.local/?w=1");
        new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity$$ExternalSyntheticLambda7
            @Override // java.lang.Runnable
            public final void run() {
                com.ayoub.ai.MainActivity.this.reportLastCrash();
            }
        }, 2500L);
        if (wantsVoice(getIntent()) && assistantEntry(getIntent())) {
            new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity$$ExternalSyntheticLambda8
                @Override // java.lang.Runnable
                public final void run() {
                    com.ayoub.ai.MainActivity.this.summonOverlay();
                }
            }, 700L);
        } else if (wantsVoice(getIntent())) {
            final boolean booleanExtra = getIntent().getBooleanExtra("autostart", false);
            final boolean booleanExtra2 = getIntent().getBooleanExtra("screen", false);
            final boolean booleanExtra3 = getIntent().getBooleanExtra("stop", false);
            new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity$$ExternalSyntheticLambda9
                @Override // java.lang.Runnable
                public final void run() {
                    com.ayoub.ai.MainActivity.this.lambda$onCreate$1(booleanExtra, booleanExtra2, booleanExtra3);
                }
            }, 3200L);
        }
    }

    static /* synthetic */ void lambda$onCreate$0(java.lang.Thread thread, java.lang.Throwable th) {
        try {
            java.io.PrintWriter printWriter = new java.io.PrintWriter(crashFile);
            printWriter.println("thread " + thread.getName());
            th.printStackTrace(printWriter);
            printWriter.close();
        } catch (java.lang.Throwable th2) {
        }
        java.lang.Thread.UncaughtExceptionHandler uncaughtExceptionHandler = defaultHandler;
        if (uncaughtExceptionHandler != null) {
            uncaughtExceptionHandler.uncaughtException(thread, th);
        }
    }

    /* renamed from: com.ayoub.ai.MainActivity$2, reason: invalid class name */
    class AnonymousClass2 extends android.webkit.WebChromeClient {
        AnonymousClass2() {
        }

        @Override // android.webkit.WebChromeClient
        public void onPermissionRequest(final android.webkit.PermissionRequest permissionRequest) {
            com.ayoub.ai.MainActivity.this.runOnUiThread(new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity$2$$ExternalSyntheticLambda0
                @Override // java.lang.Runnable
                public final void run() {
                    com.ayoub.ai.MainActivity.AnonymousClass2.this.lambda$onPermissionRequest$0(permissionRequest);
                }
            });
        }

        /* JADX INFO: Access modifiers changed from: private */
        public /* synthetic */ void lambda$onPermissionRequest$0(android.webkit.PermissionRequest permissionRequest) {
            boolean z = false;
            boolean z2 = false;
            for (java.lang.String str : permissionRequest.getResources()) {
                if (str.equals("android.webkit.resource.VIDEO_CAPTURE")) {
                    z = true;
                }
                if (str.equals("android.webkit.resource.AUDIO_CAPTURE")) {
                    z2 = true;
                }
            }
            java.lang.String str2 = "android.permission.RECORD_AUDIO";
            if ((!z || com.ayoub.ai.MainActivity.this.has("android.permission.CAMERA")) && (!z2 || com.ayoub.ai.MainActivity.this.has("android.permission.RECORD_AUDIO"))) {
                permissionRequest.grant(permissionRequest.getResources());
                return;
            }
            com.ayoub.ai.MainActivity.this.pendingWebPerm = permissionRequest;
            com.ayoub.ai.MainActivity mainActivity = com.ayoub.ai.MainActivity.this;
            if (z && !mainActivity.has("android.permission.CAMERA")) {
                str2 = "android.permission.CAMERA";
            }
            mainActivity.ask(str2, com.ayoub.ai.MainActivity.REQ_PERM);
        }

        @Override // android.webkit.WebChromeClient
        public void onGeolocationPermissionsShowPrompt(java.lang.String str, android.webkit.GeolocationPermissions.Callback callback) {
            callback.invoke(str, com.ayoub.ai.MainActivity.this.has("android.permission.ACCESS_FINE_LOCATION"), false);
        }

        @Override // android.webkit.WebChromeClient
        public boolean onShowFileChooser(android.webkit.WebView webView, android.webkit.ValueCallback<android.net.Uri[]> valueCallback, android.webkit.WebChromeClient.FileChooserParams fileChooserParams) {
            if (com.ayoub.ai.MainActivity.this.fileCb != null) {
                com.ayoub.ai.MainActivity.this.fileCb.onReceiveValue(null);
            }
            com.ayoub.ai.MainActivity.this.fileCb = valueCallback;
            try {
                android.content.Intent createIntent = fileChooserParams.createIntent();
                createIntent.addCategory("android.intent.category.OPENABLE");
                com.ayoub.ai.MainActivity.this.startActivityForResult(createIntent, com.ayoub.ai.MainActivity.REQ_FILE);
                return true;
            } catch (java.lang.Exception e) {
                com.ayoub.ai.MainActivity.this.fileCb = null;
                return false;
            }
        }
    }

    void reportLastCrash() {
        try {
            java.io.File file = crashFile;
            if (file != null && file.exists()) {
                java.io.BufferedReader bufferedReader = new java.io.BufferedReader(new java.io.FileReader(crashFile));
                try {
                    java.lang.StringBuilder sb = new java.lang.StringBuilder();
                    int i = 0;
                    while (true) {
                        java.lang.String readLine = bufferedReader.readLine();
                        if (readLine == null || i >= 6) {
                            break;
                        }
                        sb.append(readLine).append(" | ");
                        i++;
                    }
                    java.lang.String sb2 = sb.toString();
                    bufferedReader.close();
                    crashFile.delete();
                    if (sb2.length() > 400) {
                        sb2 = sb2.substring(0, 400);
                    }
                    js("window.onCrashLog && window.onCrashLog(" + org.json.JSONObject.quote(sb2) + ")");
                } finally {
                }
            }
        } catch (java.lang.Throwable th) {
        }
    }

    static java.lang.String mime(java.lang.String str) {
        if (str.endsWith(".html")) {
            return "text/html";
        }
        if (str.endsWith(".js")) {
            return "application/javascript";
        }
        if (str.endsWith(".css")) {
            return "text/css";
        }
        if (str.endsWith(".json") || str.endsWith(".webmanifest")) {
            return "application/manifest+json";
        }
        return str.endsWith(".png") ? "image/png" : str.endsWith(".svg") ? "image/svg+xml" : "application/octet-stream";
    }

    boolean has(java.lang.String str) {
        return checkSelfPermission(str) == 0;
    }

    void ask(java.lang.String str, int i) {
        requestPermissions(new java.lang.String[]{str}, i);
    }

    static boolean assistantEntry(android.content.Intent intent) {
        java.lang.String action;
        if (intent == null) {
            action = "";
        } else {
            try {
                action = intent.getAction();
            } catch (java.lang.Throwable th) {
                return false;
            }
        }
        if (!"android.intent.action.ASSIST".equals(action)) {
            if (!"com.ayoub.ai.VOICE".equals(action)) {
                return false;
            }
        }
        return true;
    }

    void summonOverlay() {
        try {
            android.content.Intent intent = new android.content.Intent(this, (java.lang.Class<?>) com.ayoub.ai.MainActivity.class);
            intent.addFlags(805306368);
            intent.putExtra("voice", true);
            intent.putExtra("note", true);
            startActivity(intent);
        } catch (java.lang.Throwable th) {
        }
    }

    private /* synthetic */ void lambda$summonOverlay$2() {
        js("window.onOverlay && window.onOverlay('need')");
    }

    static boolean wantsVoice(android.content.Intent intent) {
        if (intent == null) {
            return false;
        }
        try {
            java.lang.String action = intent.getAction();
            if (!intent.getBooleanExtra("voice", false) && !"android.intent.action.ASSIST".equals(action)) {
                if (!"com.ayoub.ai.VOICE".equals(action)) {
                    return false;
                }
            }
            return true;
        } catch (java.lang.Throwable th) {
            return false;
        }
    }

    @Override // android.app.Activity
    protected void onNewIntent(android.content.Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (wantsVoice(intent)) {
            lambda$onCreate$1(intent.getBooleanExtra("autostart", false), intent.getBooleanExtra("screen", false), intent.getBooleanExtra("stop", false));
        }
    }

    /* JADX INFO: Access modifiers changed from: package-private */
    /* renamed from: voiceRoute, reason: merged with bridge method [inline-methods] */
    public void lambda$onCreate$1(boolean z, boolean z2, boolean z3) {
        try {
            js("window.startVoiceNote && window.startVoiceNote()");
        } catch (java.lang.Throwable th) {
        }
    }

    private /* synthetic */ void lambda$voiceRoute$3() {
        js("window.onSeeScreenStart && window.onSeeScreenStart()");
    }

    static void stopEverythingFromOverlay() {
        com.ayoub.ai.MainActivity mainActivity = live;
        if (mainActivity == null) {
            return;
        }
        mainActivity.runOnUiThread(new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity$$ExternalSyntheticLambda14
            @Override // java.lang.Runnable
            public final void run() {
                com.ayoub.ai.MainActivity.lambda$stopEverythingFromOverlay$4();
            }
        });
    }

    static /* synthetic */ void lambda$stopEverythingFromOverlay$4() {
        try {
            live.js("window.vmStopAll && window.vmStopAll()");
        } catch (java.lang.Throwable th) {
        }
        try {
            live.endWatch("overlay");
        } catch (java.lang.Throwable th2) {
        }
    }

    /* JADX WARN: Removed duplicated region for block: B:14:0x0044  */
    @Override // android.app.Activity
    /*
        Code decompiled incorrectly, please refer to instructions dump.
        To view partially-correct add '--show-bad-code' argument
    */
    protected void onActivityResult(int r4, int r5, android.content.Intent r6) {
        /*
            r3 = this;
            r0 = 1001(0x3e9, float:1.403E-42)
            r1 = -1
            if (r4 != r0) goto L4a
        L6:
            r4 = 0
            if (r5 != r1) goto L3f
            if (r6 == 0) goto L3f
            android.content.ClipData r5 = r6.getClipData()
            if (r5 == 0) goto L30
            android.content.ClipData r5 = r6.getClipData()
            int r5 = r5.getItemCount()
            android.net.Uri[] r0 = new android.net.Uri[r5]
            r1 = 0
        L1c:
            if (r1 >= r5) goto L2f
            android.content.ClipData r2 = r6.getClipData()
            android.content.ClipData$Item r2 = r2.getItemAt(r1)
            android.net.Uri r2 = r2.getUri()
            r0[r1] = r2
            int r1 = r1 + 1
            goto L1c
        L2f:
            goto L40
        L30:
            android.net.Uri r5 = r6.getData()
            if (r5 == 0) goto L3f
            android.net.Uri r5 = r6.getData()
            android.net.Uri[] r0 = new android.net.Uri[]{r5}
            goto L40
        L3f:
            r0 = r4
        L40:
            android.webkit.ValueCallback<android.net.Uri[]> r5 = r3.fileCb
            if (r5 == 0) goto L47
            r5.onReceiveValue(r0)
        L47:
            r3.fileCb = r4
            return
        L4a:
            r0 = 1007(0x3ef, float:1.411E-42)
            if (r4 != r0) goto L90
            boolean r4 = android.provider.Settings.canDrawOverlays(r3)     // Catch: java.lang.Throwable -> L6a
            if (r4 == 0) goto L64
            android.content.Intent r4 = new android.content.Intent     // Catch: java.lang.Throwable -> L6a
            java.lang.Class<com.ayoub.ai.OverlaySvc> r5 = com.ayoub.ai.OverlaySvc.class
            r4.<init>(r3, r5)     // Catch: java.lang.Throwable -> L6a
            r3.startService(r4)     // Catch: java.lang.Throwable -> L6a
            java.lang.String r4 = "window.onOverlay && window.onOverlay('on')"
            r3.js(r4)     // Catch: java.lang.Throwable -> L6a
            goto L69
        L64:
            java.lang.String r4 = "window.onOverlay && window.onOverlay('denied')"
            r3.js(r4)     // Catch: java.lang.Throwable -> L6a
        L69:
            goto L8f
        L6a:
            r4 = move-exception
            java.lang.String r4 = why(r4)
            java.lang.String r4 = org.json.JSONObject.quote(r4)
            java.lang.StringBuilder r5 = new java.lang.StringBuilder
            r5.<init>()
            java.lang.String r6 = "window.onOverlay && window.onOverlay('fail', "
            java.lang.StringBuilder r5 = r5.append(r6)
            java.lang.StringBuilder r4 = r5.append(r4)
            java.lang.String r5 = ")"
            java.lang.StringBuilder r4 = r4.append(r5)
            java.lang.String r4 = r4.toString()
            r3.js(r4)
        L8f:
            return
        L90:
            r0 = 1006(0x3ee, float:1.41E-42)
            if (r4 != r0) goto La2
            if (r5 != r1) goto L9c
            if (r6 == 0) goto L9c
            r3.startWatchCapture(r6)
            goto La1
        L9c:
            java.lang.String r4 = "window.onWatchEnd && window.onWatchEnd('denied')"
            r3.js(r4)
        La1:
            return
        La2:
            r0 = 1004(0x3ec, float:1.407E-42)
            if (r4 != r0) goto Lb4
            if (r5 != r1) goto Lae
            if (r6 == 0) goto Lae
            r3.startCapture(r6)
            goto Lb3
        Lae:
            java.lang.String r4 = "من غير إذن الشاشة مش هقدر أشوفها. المكالمة الصوتية شغالة عادي."
            r3.failShot(r4)
        Lb3:
            return
        Lb4:
            super.onActivityResult(r4, r5, r6)
            return
        */
        throw new UnsupportedOperationException("Method not decompiled: com.ayoub.ai.MainActivity.onActivityResult(int, int, android.content.Intent):void");
    }

    @Override // android.app.Activity
    public void onRequestPermissionsResult(int i, java.lang.String[] strArr, int[] iArr) {
        java.lang.String str;
        android.webkit.PermissionRequest permissionRequest;
        boolean z = false;
        if (iArr.length > 0 && iArr[0] == 0) {
            z = true;
        }
        if (i == REQ_PERM && (permissionRequest = this.pendingWebPerm) != null) {
            if (z) {
                permissionRequest.grant(permissionRequest.getResources());
            } else {
                permissionRequest.deny();
            }
            this.pendingWebPerm = null;
        }
        if (i == REQ_MIC && (str = this.pendingNativeCall) != null && str.equals("mic") && z) {
            this.pendingNativeCall = null;
            startRecording();
        }
        java.lang.String str2 = this.pendingNativeCall;
        if (str2 != null && z) {
            this.pendingNativeCall = null;
            runNative(str2);
        }
        super.onRequestPermissionsResult(i, strArr, iArr);
    }

    @Override // android.app.Activity, android.view.KeyEvent.Callback
    public boolean onKeyDown(int i, android.view.KeyEvent keyEvent) {
        android.webkit.WebView webView;
        if (i != 4 || (webView = this.web) == null || !webView.canGoBack()) {
            return super.onKeyDown(i, keyEvent);
        }
        this.web.goBack();
        return true;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public /* synthetic */ void lambda$js$5(java.lang.String str) {
        this.web.evaluateJavascript(str, null);
    }

    void js(final java.lang.String str) {
        if (this.web != null) {
            runOnUiThread(new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity$$ExternalSyntheticLambda12
                @Override // java.lang.Runnable
                public final void run() {
                    com.ayoub.ai.MainActivity.this.lambda$js$5(str);
                }
            });
        }
    }

    static void siteFact(java.lang.String str, java.lang.String str2) {
        try {
            org.json.JSONObject jSONObject = new org.json.JSONObject();
            if (str == null) {
                str = "";
            }
            jSONObject.put("kind", str);
            if (str2 == null) {
                str2 = "";
            }
            jSONObject.put("detail", str2);
            final java.lang.String str3 = "window.onSiteFact && window.onSiteFact(" + jSONObject.toString() + ")";
            final com.ayoub.ai.MainActivity mainActivity = live;
            if (mainActivity == null || mainActivity.web == null) {
                return;
            }
            mainActivity.runOnUiThread(new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity$$ExternalSyntheticLambda16
                @Override // java.lang.Runnable
                public final void run() {
                    com.ayoub.ai.MainActivity.this.web.evaluateJavascript(str3, null);
                }
            });
        } catch (java.lang.Throwable th) {
        }
    }

    static void deliverReply(java.lang.String str) {
        if (live != null) {
            try {
                new org.json.JSONObject().put("t", str);
            } catch (java.lang.Exception e) {
            }
            live.js("window.onNativeReply && window.onNativeReply(" + org.json.JSONObject.quote(str) + ")");
            com.ayoub.ai.Notif.clearQueue(live);
            return;
        }
        com.ayoub.ai.Notif.queueReply(com.ayoub.ai.Notif.CTX, str);
    }

    void startRecording() {
        if (this.micOn) {
            return;
        }
        try {
            int minBufferSize = android.media.AudioRecord.getMinBufferSize(16000, 16, 2);
            if (minBufferSize < 4096) {
                minBufferSize = 4096;
            }
            android.media.AudioRecord audioRecord = new android.media.AudioRecord(1, 16000, 16, 2, minBufferSize * 2);
            this.micRec = audioRecord;
            if (audioRecord.getState() != 1) {
                js("window.onNativeVoice && window.onNativeVoice('', 'المايك مش شغال على الجهاز ده.')");
                return;
            }
            this.micBuf = new java.io.ByteArrayOutputStream();
            this.micOn = true;
            this.micRec.startRecording();
            java.lang.Thread thread = new java.lang.Thread(new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity$$ExternalSyntheticLambda11
                @Override // java.lang.Runnable
                public final void run() {
                    com.ayoub.ai.MainActivity.this.lambda$startRecording$8();
                }
            });
            this.micThread = thread;
            thread.start();
            js("window.onMicState && window.onMicState('rec')");
        } catch (java.lang.Exception e) {
            this.micOn = false;
            js("window.onNativeVoice && window.onNativeVoice('', 'مش قادر أفتح المايك.')");
        }
    }

    /* JADX INFO: Access modifiers changed from: private */
    public /* synthetic */ void lambda$startRecording$8() {
        int i = 4096;
        byte[] bArr = new byte[4096];
        int i2 = 0;
        boolean z = false;
        long j = 0;
        long j2 = 0;
        while (this.micOn) {
            try {
                int read = this.micRec.read(bArr, i2, i);
                if (read > 0) {
                    this.micBuf.write(bArr, i2, read);
                    long currentTimeMillis = java.lang.System.currentTimeMillis();
                    double d = 0.0d;
                    int i3 = i2;
                    while (true) {
                        int i4 = i3 + 1;
                        if (i4 >= read) {
                            break;
                        }
                        double d2 = (short) ((bArr[i4] << 8) | (bArr[i3] & 255));
                        d += d2 * d2;
                        i3 += 2;
                    }
                    if (java.lang.Math.sqrt(d / java.lang.Math.max(1, read / 2)) > 900.0d) {
                        z = true;
                        j2 = currentTimeMillis;
                        j = 0;
                    } else if (z) {
                        if (j == 0) {
                            j = currentTimeMillis;
                        } else if (currentTimeMillis - j > 1600 && currentTimeMillis - j2 > 400) {
                            new java.lang.Thread(new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity$$ExternalSyntheticLambda3
                                @Override // java.lang.Runnable
                                public final void run() {
                                    com.ayoub.ai.MainActivity.this.lambda$startRecording$7();
                                }
                            }).start();
                            return;
                        }
                    }
                } else if (read < 0) {
                    return;
                }
                if (this.micBuf.size() >= 3840000) {
                    this.micOn = false;
                    js("window.onNativeVoice && window.onNativeVoice('', " + org.json.JSONObject.quote("التسجيل وقف عند دقيقتين.") + ")");
                    return;
                }
                i = 4096;
                i2 = 0;
            } catch (java.lang.Throwable th) {
                this.micOn = false;
                js("window.onNativeVoice && window.onNativeVoice('', " + org.json.JSONObject.quote("التسجيل وقف: " + why(th)) + ")");
                return;
            }
        }
    }

    /* JADX INFO: Access modifiers changed from: package-private */
    /* renamed from: stopRecording, reason: merged with bridge method [inline-methods] */
    public void lambda$startRecording$7() {
        if (this.micOn) {
            this.micOn = false;
            try {
                android.media.AudioRecord audioRecord = this.micRec;
                if (audioRecord != null) {
                    audioRecord.stop();
                }
            } catch (java.lang.Exception e) {
            }
            try {
                android.media.AudioRecord audioRecord2 = this.micRec;
                if (audioRecord2 != null) {
                    audioRecord2.release();
                }
            } catch (java.lang.Exception e2) {
            }
            this.micRec = null;
            try {
                java.lang.Thread thread = this.micThread;
                if (thread != null) {
                    thread.join(400L);
                }
            } catch (java.lang.Exception e3) {
            }
            this.micThread = null;
            java.io.ByteArrayOutputStream byteArrayOutputStream = this.micBuf;
            byte[] byteArray = byteArrayOutputStream != null ? byteArrayOutputStream.toByteArray() : new byte[0];
            this.micBuf = null;
            if (byteArray.length < 4000) {
                js("window.onNativeVoice && window.onNativeVoice('', 'الصوت قصير أوي. دوس واتكلم شوية أطول.')");
                return;
            }
            try {
                int length = byteArray.length;
                java.io.ByteArrayOutputStream byteArrayOutputStream2 = new java.io.ByteArrayOutputStream(length + 44);
                java.nio.ByteBuffer order = java.nio.ByteBuffer.allocate(44).order(java.nio.ByteOrder.LITTLE_ENDIAN);
                order.put("RIFF".getBytes());
                order.putInt(length + 36);
                order.put("WAVE".getBytes());
                order.put("fmt ".getBytes());
                order.putInt(16);
                order.putShort((short) 1);
                order.putShort((short) 1);
                order.putInt(16000);
                order.putInt(32000);
                order.putShort((short) 2);
                order.putShort((short) 16);
                order.put("data".getBytes());
                order.putInt(length);
                byteArrayOutputStream2.write(order.array());
                byteArrayOutputStream2.write(byteArray);
                js("window.onNativeVoice && window.onNativeVoice(" + org.json.JSONObject.quote(android.util.Base64.encodeToString(byteArrayOutputStream2.toByteArray(), 2)) + ")");
            } catch (java.lang.Exception e4) {
                js("window.onNativeVoice && window.onNativeVoice('', 'مش قادر أجهّز التسجيل.')");
            }
        }
    }

    void speakToFile(java.lang.String str) {
        if (str == null) {
            return;
        }
        try {
            if (str.trim().isEmpty()) {
                return;
            }
            if (this.tts == null) {
                this.tts = new android.speech.tts.TextToSpeech(this, new android.speech.tts.TextToSpeech.OnInitListener() { // from class: com.ayoub.ai.MainActivity$$ExternalSyntheticLambda5
                    @Override // android.speech.tts.TextToSpeech.OnInitListener
                    public final void onInit(int i) {
                        com.ayoub.ai.MainActivity.this.lambda$speakToFile$10(i);
                    }
                });
                this.ttsQueue = str;
            } else if (this.ttsReady) {
                synth(str);
            } else {
                this.ttsQueue = str;
            }
        } catch (java.lang.Throwable th) {
            ttsFail(why(th));
        }
    }

    /* JADX INFO: Access modifiers changed from: private */
    public /* synthetic */ void lambda$speakToFile$10(final int i) {
        runOnUiThread(new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity$$ExternalSyntheticLambda19
            @Override // java.lang.Runnable
            public final void run() {
                com.ayoub.ai.MainActivity.this.lambda$speakToFile$9(i);
            }
        });
    }

    /* JADX INFO: Access modifiers changed from: private */
    public /* synthetic */ void lambda$speakToFile$9(int i) {
        try {
            if (i != 0) {
                ttsFail("مفيش صوت على الجهاز");
                return;
            }
            int language = this.tts.setLanguage(new java.util.Locale("ar", "EG"));
            if (language == -1 || language == -2) {
                language = this.tts.setLanguage(new java.util.Locale("ar"));
            }
            this.ttsReady = (language == -1 || language == -2) ? false : true;
            if (!this.ttsReady) {
                ttsFail("مفيش صوت عربي متسطّب على الجهاز");
                return;
            }
            java.lang.String str = this.ttsQueue;
            this.ttsQueue = null;
            if (str != null) {
                synth(str);
            }
        } catch (java.lang.Throwable th) {
            ttsFail(why(th));
        }
    }

    void ttsFail(java.lang.String str) {
        try {
            js("window.onTtsAudio && window.onTtsAudio('', " + org.json.JSONObject.quote(str) + ")");
        } catch (java.lang.Throwable th) {
        }
    }

    void synth(java.lang.String str) {
        try {
            final java.io.File file = new java.io.File(getCacheDir(), "tts-" + java.lang.System.currentTimeMillis() + ".wav");
            this.tts.setOnUtteranceProgressListener(new android.speech.tts.UtteranceProgressListener() { // from class: com.ayoub.ai.MainActivity.3
                @Override // android.speech.tts.UtteranceProgressListener
                public void onStart(java.lang.String str2) {
                }

                @Override // android.speech.tts.UtteranceProgressListener
                public void onDone(java.lang.String str2) {
                    try {
                        int length = (int) file.length();
                        byte[] bArr = new byte[length];
                        java.io.FileInputStream fileInputStream = new java.io.FileInputStream(file);
                        int i = 0;
                        while (i < length) {
                            int read = fileInputStream.read(bArr, i, length - i);
                            if (read <= 0) {
                                break;
                            } else {
                                i += read;
                            }
                        }
                        fileInputStream.close();
                        file.delete();
                        com.ayoub.ai.MainActivity.this.js("window.onTtsAudio && window.onTtsAudio(" + org.json.JSONObject.quote(android.util.Base64.encodeToString(bArr, 2)) + ", '')");
                    } catch (java.lang.Throwable th) {
                        com.ayoub.ai.MainActivity.this.ttsFail(com.ayoub.ai.MainActivity.why(th));
                    }
                }

                @Override // android.speech.tts.UtteranceProgressListener
                public void onError(java.lang.String str2) {
                    com.ayoub.ai.MainActivity.this.ttsFail("التوليد فشل");
                }
            });
            android.os.Bundle bundle = new android.os.Bundle();
            bundle.putString("utteranceId", "note");
            if (this.tts.synthesizeToFile(str, bundle, file, "note") != 0) {
                ttsFail("التوليد مش مدعوم على الجهاز ده");
            }
        } catch (java.lang.Throwable th) {
            ttsFail(why(th));
        }
    }

    static void stopWatchFromOverlay() {
        com.ayoub.ai.MainActivity mainActivity = live;
        if (mainActivity != null) {
            mainActivity.runOnUiThread(new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity$$ExternalSyntheticLambda4
                @Override // java.lang.Runnable
                public final void run() {
                    com.ayoub.ai.MainActivity.live.endWatch("overlay");
                }
            });
        }
    }

    static void stopWatchFromNotification() {
        com.ayoub.ai.MainActivity mainActivity = live;
        if (mainActivity != null) {
            mainActivity.runOnUiThread(new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity$$ExternalSyntheticLambda2
                @Override // java.lang.Runnable
                public final void run() {
                    com.ayoub.ai.MainActivity.live.endWatch("notification");
                }
            });
        }
    }

    /* JADX INFO: Access modifiers changed from: package-private */
    public void endWatch(java.lang.String str) {
        boolean z = this.watchOn;
        this.watchOn = false;
        this.wantFrame = false;
        stopCapture();
        if (z) {
            js("window.onWatchEnd && window.onWatchEnd(" + org.json.JSONObject.quote(str) + ")");
        }
    }

    void startWatchCapture(android.content.Intent intent) {
        if (intent != null) {
            this.shotToken = intent;
        }
        try {
            com.ayoub.ai.ScreenSvc.ready = new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity$$ExternalSyntheticLambda17
                @Override // java.lang.Runnable
                public final void run() {
                    com.ayoub.ai.MainActivity.this.lambda$startWatchCapture$14();
                }
            };
            android.content.Intent intent2 = new android.content.Intent(this, (java.lang.Class<?>) com.ayoub.ai.ScreenSvc.class);
            if (android.os.Build.VERSION.SDK_INT >= 26) {
                startForegroundService(intent2);
            } else {
                startService(intent2);
            }
            new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity$$ExternalSyntheticLambda18
                @Override // java.lang.Runnable
                public final void run() {
                    com.ayoub.ai.MainActivity.lambda$startWatchCapture$15();
                }
            }, 1500L);
        } catch (java.lang.Throwable th) {
            js("window.onWatchEnd && window.onWatchEnd(" + org.json.JSONObject.quote("fail " + why(th)) + ")");
        }
    }

    /* JADX INFO: Access modifiers changed from: private */
    public /* synthetic */ void lambda$startWatchCapture$14() {
        try {
            if (this.mpManager == null) {
                this.mpManager = (android.media.projection.MediaProjectionManager) getSystemService("media_projection");
            }
            if (this.projection == null) {
                android.media.projection.MediaProjection mediaProjection = this.mpManager.getMediaProjection(-1, this.shotToken);
                this.projection = mediaProjection;
                if (mediaProjection == null) {
                    js("window.onWatchEnd && window.onWatchEnd('no-consent')");
                    return;
                }
                mediaProjection.registerCallback(new android.media.projection.MediaProjection.Callback() { // from class: com.ayoub.ai.MainActivity.4
                    @Override // android.media.projection.MediaProjection.Callback
                    public void onStop() {
                        com.ayoub.ai.MainActivity.this.projection = null;
                        com.ayoub.ai.MainActivity.this.endWatch("system");
                    }
                }, new android.os.Handler(android.os.Looper.getMainLooper()));
            }
            android.util.DisplayMetrics displayMetrics = getResources().getDisplayMetrics();
            this.shotW = displayMetrics.widthPixels;
            this.shotH = displayMetrics.heightPixels;
            this.shotDpi = displayMetrics.densityDpi;
            android.media.ImageReader newInstance = android.media.ImageReader.newInstance(this.shotW, this.shotH, 1, 2);
            this.reader = newInstance;
            newInstance.setOnImageAvailableListener(new android.media.ImageReader.OnImageAvailableListener() { // from class: com.ayoub.ai.MainActivity$$ExternalSyntheticLambda15
                @Override // android.media.ImageReader.OnImageAvailableListener
                public final void onImageAvailable(android.media.ImageReader imageReader) {
                    com.ayoub.ai.MainActivity.this.lambda$startWatchCapture$13(imageReader);
                }
            }, new android.os.Handler(android.os.Looper.getMainLooper()));
            this.vdisplay = this.projection.createVirtualDisplay("ayoub-watch", this.shotW, this.shotH, this.shotDpi, 16, this.reader.getSurface(), null, null);
            this.watchOn = true;
            this.wantFrame = true;
            this.watchStarted = java.lang.System.currentTimeMillis();
            this.watchFrames = 0;
            js("window.onWatchStart && window.onWatchStart()");
            new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity.5
                @Override // java.lang.Runnable
                public void run() {
                    if (com.ayoub.ai.MainActivity.this.watchOn) {
                        com.ayoub.ai.MainActivity.this.wantFrame = true;
                        new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(this, 10000L);
                    }
                }
            }, 10000L);
        } catch (java.lang.Throwable th) {
            endWatch("fail " + why(th));
        }
    }

    /* JADX INFO: Access modifiers changed from: private */
    public /* synthetic */ void lambda$startWatchCapture$13(android.media.ImageReader imageReader) {
        android.media.Image image = null;
        if (!this.watchOn || !this.wantFrame) {
            try {
                image = imageReader.acquireLatestImage();
            } catch (java.lang.Throwable th) {
            }
            if (image != null) {
                try {
                    image.close();
                    return;
                } catch (java.lang.Throwable th2) {
                    return;
                }
            }
            return;
        }
        this.wantFrame = false;
        try {
            try {
                android.media.Image acquireLatestImage = imageReader.acquireLatestImage();
                if (acquireLatestImage == null) {
                    if (acquireLatestImage != null) {
                        try {
                            acquireLatestImage.close();
                            return;
                        } catch (java.lang.Throwable th3) {
                            return;
                        }
                    }
                    return;
                }
                java.lang.String frameB64 = frameB64(acquireLatestImage);
                if (frameB64 != null) {
                    this.watchFrames++;
                    js("window.onWatchFrame && window.onWatchFrame(" + org.json.JSONObject.quote(frameB64) + ")");
                }
                if (acquireLatestImage != null) {
                    acquireLatestImage.close();
                }
            } catch (java.lang.Throwable th4) {
                try {
                    js("window.onWatchEnd && window.onWatchEnd(" + org.json.JSONObject.quote("frame " + why(th4)) + ")");
                    if (0 != 0) {
                        image.close();
                    }
                } catch (java.lang.Throwable th5) {
                    if (0 != 0) {
                        try {
                            image.close();
                        } catch (java.lang.Throwable th6) {
                        }
                    }
                    throw th5;
                }
            }
        } catch (java.lang.Throwable th7) {
        }
    }

    static /* synthetic */ void lambda$startWatchCapture$15() {
        if (com.ayoub.ai.ScreenSvc.ready != null) {
            java.lang.Runnable runnable = com.ayoub.ai.ScreenSvc.ready;
            com.ayoub.ai.ScreenSvc.ready = null;
            runnable.run();
        }
    }

    java.lang.String frameB64(android.media.Image image) {
        android.media.Image.Plane plane = image.getPlanes()[0];
        java.nio.ByteBuffer buffer = plane.getBuffer();
        int pixelStride = plane.getPixelStride();
        int rowStride = plane.getRowStride();
        int i = this.shotW;
        android.graphics.Bitmap createBitmap = android.graphics.Bitmap.createBitmap(i + ((rowStride - (pixelStride * i)) / pixelStride), this.shotH, android.graphics.Bitmap.Config.ARGB_8888);
        createBitmap.copyPixelsFromBuffer(buffer);
        android.graphics.Bitmap createBitmap2 = android.graphics.Bitmap.createBitmap(createBitmap, 0, 0, this.shotW, this.shotH);
        if (createBitmap2.getWidth() > 720) {
            createBitmap2 = android.graphics.Bitmap.createScaledBitmap(createBitmap2, 720, (int) (createBitmap2.getHeight() * (720 / createBitmap2.getWidth())), true);
        }
        java.io.ByteArrayOutputStream byteArrayOutputStream = new java.io.ByteArrayOutputStream();
        createBitmap2.compress(android.graphics.Bitmap.CompressFormat.JPEG, 70, byteArrayOutputStream);
        return android.util.Base64.encodeToString(byteArrayOutputStream.toByteArray(), 2);
    }

    void askScreen() {
        try {
            if (this.mpManager == null) {
                this.mpManager = (android.media.projection.MediaProjectionManager) getSystemService("media_projection");
            }
            startActivityForResult(this.mpManager.createScreenCaptureIntent(), REQ_SCREEN);
        } catch (java.lang.Throwable th) {
            failShot("مش قادر أطلب إذن الشاشة على الجهاز ده. السبب: " + why(th));
        }
    }

    void startCapture(android.content.Intent intent) {
        this.shotToken = intent;
        try {
            com.ayoub.ai.ScreenSvc.ready = new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity$$ExternalSyntheticLambda0
                @Override // java.lang.Runnable
                public final void run() {
                    com.ayoub.ai.MainActivity.this.lambda$startCapture$16();
                }
            };
            android.content.Intent intent2 = new android.content.Intent(this, (java.lang.Class<?>) com.ayoub.ai.ScreenSvc.class);
            if (android.os.Build.VERSION.SDK_INT >= 26) {
                startForegroundService(intent2);
            } else {
                startService(intent2);
            }
            new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity$$ExternalSyntheticLambda1
                @Override // java.lang.Runnable
                public final void run() {
                    com.ayoub.ai.MainActivity.lambda$startCapture$17();
                }
            }, 1500L);
        } catch (java.lang.Throwable th) {
            failShot("مش قادر أشغّل خدمة الشاشة. السبب: " + why(th));
        }
    }

    /* JADX INFO: Access modifiers changed from: private */
    public /* synthetic */ void lambda$startCapture$16() {
        grabWithRetry(0);
    }

    static /* synthetic */ void lambda$startCapture$17() {
        if (com.ayoub.ai.ScreenSvc.ready != null) {
            java.lang.Runnable runnable = com.ayoub.ai.ScreenSvc.ready;
            com.ayoub.ai.ScreenSvc.ready = null;
            runnable.run();
        }
    }

    static java.lang.String why(java.lang.Throwable th) {
        java.lang.String trim = (th.getClass().getSimpleName() + ": " + (th.getMessage() == null ? "" : th.getMessage())).replace("\n", " ").trim();
        return trim.length() > 150 ? trim.substring(0, 150) : trim;
    }

    void grabWithRetry(final int i) {
        try {
            grabOnce();
        } catch (java.lang.Throwable th) {
            if (i < 3) {
                new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity$$ExternalSyntheticLambda10
                    @Override // java.lang.Runnable
                    public final void run() {
                        com.ayoub.ai.MainActivity.this.lambda$grabWithRetry$18(i);
                    }
                }, 400L);
            } else {
                failShot("الشاشة مش متاحة للتطبيق ده. السبب: " + why(th));
            }
        }
    }

    /* JADX INFO: Access modifiers changed from: private */
    public /* synthetic */ void lambda$grabWithRetry$18(int i) {
        grabWithRetry(i + 1);
    }

    void grabOnce() throws java.lang.Exception {
        if (this.mpManager == null) {
            this.mpManager = (android.media.projection.MediaProjectionManager) getSystemService("media_projection");
        }
        android.media.projection.MediaProjection mediaProjection = this.mpManager.getMediaProjection(-1, this.shotToken);
        this.projection = mediaProjection;
        if (mediaProjection == null) {
            failShot("أندرويد مادّاش إذن الشاشة.");
            return;
        }
        mediaProjection.registerCallback(new android.media.projection.MediaProjection.Callback() { // from class: com.ayoub.ai.MainActivity.6
            @Override // android.media.projection.MediaProjection.Callback
            public void onStop() {
                com.ayoub.ai.MainActivity.this.stopCapture();
            }
        }, new android.os.Handler(android.os.Looper.getMainLooper()));
        android.util.DisplayMetrics displayMetrics = getResources().getDisplayMetrics();
        this.shotW = displayMetrics.widthPixels;
        this.shotH = displayMetrics.heightPixels;
        this.shotDpi = displayMetrics.densityDpi;
        android.media.ImageReader newInstance = android.media.ImageReader.newInstance(this.shotW, this.shotH, 1, 2);
        this.reader = newInstance;
        newInstance.setOnImageAvailableListener(new android.media.ImageReader.OnImageAvailableListener() { // from class: com.ayoub.ai.MainActivity$$ExternalSyntheticLambda13
            @Override // android.media.ImageReader.OnImageAvailableListener
            public final void onImageAvailable(android.media.ImageReader imageReader) {
                com.ayoub.ai.MainActivity.this.lambda$grabOnce$19(imageReader);
            }
        }, new android.os.Handler(android.os.Looper.getMainLooper()));
        this.vdisplay = this.projection.createVirtualDisplay("ayoub-shot", this.shotW, this.shotH, this.shotDpi, 16, this.reader.getSurface(), null, null);
    }

    /* JADX INFO: Access modifiers changed from: private */
    public /* synthetic */ void lambda$grabOnce$19(android.media.ImageReader imageReader) {
        android.media.Image image = null;
        try {
            try {
                try {
                    android.media.Image acquireLatestImage = imageReader.acquireLatestImage();
                    if (acquireLatestImage == null) {
                        if (acquireLatestImage != null) {
                            try {
                                acquireLatestImage.close();
                                return;
                            } catch (java.lang.Exception e) {
                                return;
                            }
                        }
                        return;
                    }
                    android.media.Image.Plane plane = acquireLatestImage.getPlanes()[0];
                    java.nio.ByteBuffer buffer = plane.getBuffer();
                    int pixelStride = plane.getPixelStride();
                    int rowStride = plane.getRowStride();
                    int i = this.shotW;
                    android.graphics.Bitmap createBitmap = android.graphics.Bitmap.createBitmap(i + ((rowStride - (pixelStride * i)) / pixelStride), this.shotH, android.graphics.Bitmap.Config.ARGB_8888);
                    createBitmap.copyPixelsFromBuffer(buffer);
                    android.graphics.Bitmap createBitmap2 = android.graphics.Bitmap.createBitmap(createBitmap, 0, 0, this.shotW, this.shotH);
                    if (createBitmap2.getWidth() > 1080) {
                        createBitmap2 = android.graphics.Bitmap.createScaledBitmap(createBitmap2, 1080, (int) (createBitmap2.getHeight() * (1080 / createBitmap2.getWidth())), true);
                    }
                    java.io.ByteArrayOutputStream byteArrayOutputStream = new java.io.ByteArrayOutputStream();
                    createBitmap2.compress(android.graphics.Bitmap.CompressFormat.JPEG, 82, byteArrayOutputStream);
                    java.lang.String encodeToString = android.util.Base64.encodeToString(byteArrayOutputStream.toByteArray(), 2);
                    stopCapture();
                    js("window.onScreenShot && window.onScreenShot(" + org.json.JSONObject.quote(encodeToString) + ")");
                    if (acquireLatestImage != null) {
                        acquireLatestImage.close();
                    }
                } catch (java.lang.Exception e2) {
                    stopCapture();
                    failShot("اللقطة ماجاتش. السبب: " + why(e2));
                    if (0 != 0) {
                        image.close();
                    }
                }
            } catch (java.lang.Exception e3) {
            }
        } catch (java.lang.Throwable th) {
            if (0 != 0) {
                try {
                    image.close();
                } catch (java.lang.Exception e4) {
                }
            }
            throw th;
        }
    }

    void failShot(java.lang.String str) {
        stopCapture();
        js("window.onScreenShot && window.onScreenShot('', " + org.json.JSONObject.quote(str) + ")");
    }

    void stopCapture() {
        stopCapture(false);
    }

    void stopCapture(boolean z) {
        try {
            android.hardware.display.VirtualDisplay virtualDisplay = this.vdisplay;
            if (virtualDisplay != null) {
                virtualDisplay.release();
            }
        } catch (java.lang.Exception e) {
        }
        this.vdisplay = null;
        try {
            android.media.ImageReader imageReader = this.reader;
            if (imageReader != null) {
                imageReader.close();
            }
        } catch (java.lang.Exception e2) {
        }
        this.reader = null;
        if (z) {
            try {
                android.media.projection.MediaProjection mediaProjection = this.projection;
                if (mediaProjection != null) {
                    mediaProjection.stop();
                }
            } catch (java.lang.Exception e3) {
            }
            this.projection = null;
        }
        try {
            stopService(new android.content.Intent(this, (java.lang.Class<?>) com.ayoub.ai.ScreenSvc.class));
        } catch (java.lang.Exception e4) {
        }
    }

    boolean canWatchNow() {
        return this.projection != null;
    }

    void runNative(java.lang.String str) {
        if (str.equals("contacts")) {
            if (!has("android.permission.READ_CONTACTS")) {
                ask("android.permission.READ_CONTACTS", REQ_PERM);
                this.pendingNativeCall = "contacts";
                return;
            } else {
                js("window.onNativeContacts && window.onNativeContacts(" + org.json.JSONObject.quote(contactsJson()) + ")");
                return;
            }
        }
        if (str.equals("calendar")) {
            if (!has("android.permission.READ_CALENDAR")) {
                ask("android.permission.READ_CALENDAR", REQ_PERM);
                this.pendingNativeCall = "calendar";
                return;
            } else {
                js("window.onNativeCalendar && window.onNativeCalendar(" + org.json.JSONObject.quote(calendarJson(14)) + ")");
                return;
            }
        }
        if (str.equals("location")) {
            if (!has("android.permission.ACCESS_FINE_LOCATION")) {
                ask("android.permission.ACCESS_FINE_LOCATION", REQ_PERM);
                this.pendingNativeCall = "location";
            } else {
                locationJson();
            }
        }
    }

    void locationJson() {
        java.lang.String str;
        try {
            android.location.LocationManager locationManager = (android.location.LocationManager) getSystemService("location");
            java.lang.String[] strArr = {"gps", "network", "passive"};
            android.location.Location location = null;
            for (int i = 0; i < 3; i++) {
                try {
                    android.location.Location lastKnownLocation = locationManager.getLastKnownLocation(strArr[i]);
                    if (lastKnownLocation != null && (location == null || lastKnownLocation.getTime() > location.getTime())) {
                        location = lastKnownLocation;
                    }
                } catch (java.lang.Exception e) {
                }
            }
            org.json.JSONObject jSONObject = new org.json.JSONObject();
            if (location == null) {
                jSONObject.put("error", "مفيش قراءة موقع لسه. جرّب تاني بعد شوية.");
            } else {
                jSONObject.put("lat", location.getLatitude());
                jSONObject.put("lon", location.getLongitude());
                jSONObject.put("accuracy", location.getAccuracy());
            }
            str = jSONObject.toString();
        } catch (java.lang.Exception e2) {
            str = "{\"error\":\"الموقع مش متاح\"}";
        }
        js("window.onNativeLocation && window.onNativeLocation(" + org.json.JSONObject.quote(str) + ")");
    }

    /* JADX WARN: Code restructure failed: missing block: B:24:0x005e, code lost:
    
        if (r1 != null) goto L34;
     */
    /* JADX WARN: Code restructure failed: missing block: B:26:0x00b4, code lost:
    
        return r0.toString();
     */
    /* JADX WARN: Code restructure failed: missing block: B:28:0x00ad, code lost:
    
        r1.close();
     */
    /* JADX WARN: Code restructure failed: missing block: B:41:0x00ab, code lost:
    
        if (r1 == null) goto L35;
     */
    /*
        Code decompiled incorrectly, please refer to instructions dump.
        To view partially-correct add '--show-bad-code' argument
    */
    java.lang.String contactsJson() {
        /*
            r10 = this;
            org.json.JSONArray r0 = new org.json.JSONArray
            r0.<init>()
            r1 = 0
            android.content.ContentResolver r2 = r10.getContentResolver()     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> L63
            android.net.Uri r3 = android.provider.ContactsContract.CommonDataKinds.Phone.CONTENT_URI     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> L63
            r4 = 2
            java.lang.String[] r4 = new java.lang.String[r4]     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> L63
            java.lang.String r5 = "display_name"
            r8 = 0
            r4[r8] = r5     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> L63
            java.lang.String r5 = "data1"
            r9 = 1
            r4[r9] = r5     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> L63
            r5 = 0
            r6 = 0
            java.lang.String r7 = "display_name ASC"
            android.database.Cursor r1 = r2.query(r3, r4, r5, r6, r7)     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> L63
            if (r1 == 0) goto L5e
        L24:
            boolean r2 = r1.moveToNext()     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> L63
            if (r2 == 0) goto L5e
            int r2 = r0.length()     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> L63
            r3 = 500(0x1f4, float:7.0E-43)
            if (r2 >= r3) goto L5e
            org.json.JSONObject r2 = new org.json.JSONObject     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> L63
            r2.<init>()     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> L63
            java.lang.String r3 = "name"
            java.lang.String r4 = r1.getString(r8)     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> L63
            java.lang.String r5 = ""
            if (r4 != 0) goto L43
            r4 = r5
            goto L47
        L43:
            java.lang.String r4 = r1.getString(r8)     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> L63
        L47:
            r2.put(r3, r4)     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> L63
            java.lang.String r3 = "number"
            java.lang.String r4 = r1.getString(r9)     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> L63
            if (r4 != 0) goto L53
            goto L57
        L53:
            java.lang.String r5 = r1.getString(r9)     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> L63
        L57:
            r2.put(r3, r5)     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> L63
            r0.put(r2)     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> L63
            goto L24
        L5e:
            if (r1 == 0) goto Lb0
            goto Lad
        L61:
            r0 = move-exception
            goto La4
        L63:
            r2 = move-exception
            org.json.JSONObject r3 = new org.json.JSONObject     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> Laa
            r3.<init>()     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> Laa
            java.lang.String r4 = "error"
            java.lang.String r2 = r2.getMessage()     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> Laa
            java.lang.StringBuilder r5 = new java.lang.StringBuilder     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> Laa
            r5.<init>()     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> Laa
            java.lang.String r6 = "مش قادر أقرا جهات الاتصال: "
            java.lang.StringBuilder r5 = r5.append(r6)     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> Laa
            java.lang.StringBuilder r2 = r5.append(r2)     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> Laa
            java.lang.String r2 = r2.toString()     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> Laa
            r3.put(r4, r2)     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> Laa
            java.lang.StringBuilder r2 = new java.lang.StringBuilder     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> Laa
            r2.<init>()     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> Laa
            java.lang.String r4 = "["
            java.lang.StringBuilder r2 = r2.append(r4)     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> Laa
            java.lang.StringBuilder r2 = r2.append(r3)     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> Laa
            java.lang.String r3 = "]"
            java.lang.StringBuilder r2 = r2.append(r3)     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> Laa
            java.lang.String r0 = r2.toString()     // Catch: java.lang.Throwable -> L61 java.lang.Exception -> Laa
            if (r1 == 0) goto La3
            r1.close()
        La3:
            return r0
        La4:
            if (r1 == 0) goto La9
            r1.close()
        La9:
            throw r0
        Laa:
            r2 = move-exception
            if (r1 == 0) goto Lb0
        Lad:
            r1.close()
        Lb0:
            java.lang.String r0 = r0.toString()
            return r0
        */
        throw new UnsupportedOperationException("Method not decompiled: com.ayoub.ai.MainActivity.contactsJson():java.lang.String");
    }

    /* JADX WARN: Code restructure failed: missing block: B:24:0x0099, code lost:
    
        if (r2 != null) goto L34;
     */
    /* JADX WARN: Code restructure failed: missing block: B:26:0x00ef, code lost:
    
        return r1.toString();
     */
    /* JADX WARN: Code restructure failed: missing block: B:28:0x00e8, code lost:
    
        r2.close();
     */
    /* JADX WARN: Code restructure failed: missing block: B:37:0x00e6, code lost:
    
        if (r2 == null) goto L35;
     */
    /*
        Code decompiled incorrectly, please refer to instructions dump.
        To view partially-correct add '--show-bad-code' argument
    */
    java.lang.String calendarJson(int r14) {
        /*
            r13 = this;
            java.lang.String r0 = "title"
            org.json.JSONArray r1 = new org.json.JSONArray
            r1.<init>()
            r2 = 0
            long r3 = java.lang.System.currentTimeMillis()     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
            long r5 = (long) r14     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
            r7 = 86400000(0x5265c00, double:4.2687272E-316)
            long r5 = r5 * r7
            long r5 = r5 + r3
            android.net.Uri r14 = android.provider.CalendarContract.Instances.CONTENT_URI     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
            android.net.Uri$Builder r14 = r14.buildUpon()     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
            android.content.ContentUris.appendId(r14, r3)     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
            android.content.ContentUris.appendId(r14, r5)     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
            android.content.ContentResolver r7 = r13.getContentResolver()     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
            android.net.Uri r8 = r14.build()     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
            r14 = 3
            java.lang.String[] r9 = new java.lang.String[r14]     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
            r14 = 0
            r9[r14] = r0     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
            java.lang.String r3 = "begin"
            r4 = 1
            r9[r4] = r3     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
            java.lang.String r3 = "eventLocation"
            r5 = 2
            r9[r5] = r3     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
            r10 = 0
            r11 = 0
            java.lang.String r12 = "begin ASC"
            android.database.Cursor r2 = r7.query(r8, r9, r10, r11, r12)     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
            java.text.SimpleDateFormat r3 = new java.text.SimpleDateFormat     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
            java.lang.String r6 = "EEEE d MMM · HH:mm"
            java.util.Locale r7 = new java.util.Locale     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
            java.lang.String r8 = "ar"
            r7.<init>(r8)     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
            r3.<init>(r6, r7)     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
            if (r2 == 0) goto L99
        L4f:
            boolean r6 = r2.moveToNext()     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
            if (r6 == 0) goto L99
            int r6 = r1.length()     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
            r7 = 200(0xc8, float:2.8E-43)
            if (r6 >= r7) goto L99
            org.json.JSONObject r6 = new org.json.JSONObject     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
            r6.<init>()     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
            java.lang.String r7 = r2.getString(r14)     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
            java.lang.String r8 = ""
            if (r7 != 0) goto L6c
            r7 = r8
            goto L70
        L6c:
            java.lang.String r7 = r2.getString(r14)     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
        L70:
            r6.put(r0, r7)     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
            java.lang.String r7 = "when"
            java.util.Date r9 = new java.util.Date     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
            long r10 = r2.getLong(r4)     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
            r9.<init>(r10)     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
            java.lang.String r9 = r3.format(r9)     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
            r6.put(r7, r9)     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
            java.lang.String r7 = "where"
            java.lang.String r9 = r2.getString(r5)     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
            if (r9 != 0) goto L8e
            goto L92
        L8e:
            java.lang.String r8 = r2.getString(r5)     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
        L92:
            r6.put(r7, r8)     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
            r1.put(r6)     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> L9e
            goto L4f
        L99:
            if (r2 == 0) goto Leb
            goto Le8
        L9c:
            r14 = move-exception
            goto Ldf
        L9e:
            r14 = move-exception
            org.json.JSONObject r0 = new org.json.JSONObject     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> Le5
            r0.<init>()     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> Le5
            java.lang.String r3 = "error"
            java.lang.String r14 = r14.getMessage()     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> Le5
            java.lang.StringBuilder r4 = new java.lang.StringBuilder     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> Le5
            r4.<init>()     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> Le5
            java.lang.String r5 = "مش قادر أقرا التقويم: "
            java.lang.StringBuilder r4 = r4.append(r5)     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> Le5
            java.lang.StringBuilder r14 = r4.append(r14)     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> Le5
            java.lang.String r14 = r14.toString()     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> Le5
            r0.put(r3, r14)     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> Le5
            java.lang.StringBuilder r14 = new java.lang.StringBuilder     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> Le5
            r14.<init>()     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> Le5
            java.lang.String r3 = "["
            java.lang.StringBuilder r14 = r14.append(r3)     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> Le5
            java.lang.StringBuilder r14 = r14.append(r0)     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> Le5
            java.lang.String r0 = "]"
            java.lang.StringBuilder r14 = r14.append(r0)     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> Le5
            java.lang.String r14 = r14.toString()     // Catch: java.lang.Throwable -> L9c java.lang.Exception -> Le5
            if (r2 == 0) goto Lde
            r2.close()
        Lde:
            return r14
        Ldf:
            if (r2 == 0) goto Le4
            r2.close()
        Le4:
            throw r14
        Le5:
            r14 = move-exception
            if (r2 == 0) goto Leb
        Le8:
            r2.close()
        Leb:
            java.lang.String r14 = r1.toString()
            return r14
        */
        throw new UnsupportedOperationException("Method not decompiled: com.ayoub.ai.MainActivity.calendarJson(int):java.lang.String");
    }

    public class Bridge {
        public Bridge() {
        }

        @android.webkit.JavascriptInterface
        public boolean available() {
            return true;
        }

        @android.webkit.JavascriptInterface
        public void saveAuth(java.lang.String str) {
            try {
                com.ayoub.ai.BgPoll.saveAuth(com.ayoub.ai.MainActivity.this.getApplicationContext(), str);
                if (str == null || str.trim().isEmpty()) {
                    return;
                }
                com.ayoub.ai.BgPoll.schedule(com.ayoub.ai.MainActivity.this.getApplicationContext());
            } catch (java.lang.Throwable th) {
            }
        }

        @android.webkit.JavascriptInterface
        public boolean bgPollReady() {
            return com.ayoub.ai.BgPoll.hasAuth(com.ayoub.ai.MainActivity.this.getApplicationContext());
        }

        /* JADX INFO: Access modifiers changed from: private */
        public /* synthetic */ void lambda$screenShot$0() {
            com.ayoub.ai.MainActivity.this.askScreen();
        }

        @android.webkit.JavascriptInterface
        public void screenShot() {
            com.ayoub.ai.MainActivity.this.runOnUiThread(new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity$Bridge$$ExternalSyntheticLambda10
                @Override // java.lang.Runnable
                public final void run() {
                    com.ayoub.ai.MainActivity.Bridge.this.lambda$screenShot$0();
                }
            });
        }

        @android.webkit.JavascriptInterface
        public java.lang.String audioReady() {
            try {
                if (!com.ayoub.ai.MainActivity.this.has("android.permission.RECORD_AUDIO")) {
                    return "perm";
                }
                int minBufferSize = android.media.AudioRecord.getMinBufferSize(16000, 16, 2);
                if (minBufferSize <= 0) {
                    return "no-buffer";
                }
                android.media.AudioRecord audioRecord = new android.media.AudioRecord(1, 16000, 16, 2, minBufferSize * 2);
                int state = audioRecord.getState();
                audioRecord.release();
                return state == 1 ? "ok" : "state-" + state;
            } catch (java.lang.Throwable th) {
                return "err " + com.ayoub.ai.MainActivity.why(th);
            }
        }

        @android.webkit.JavascriptInterface
        public void startMic() {
            com.ayoub.ai.MainActivity.this.runOnUiThread(new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity$Bridge$$ExternalSyntheticLambda2
                @Override // java.lang.Runnable
                public final void run() {
                    com.ayoub.ai.MainActivity.Bridge.this.lambda$startMic$1();
                }
            });
        }

        /* JADX INFO: Access modifiers changed from: private */
        public /* synthetic */ void lambda$startMic$1() {
            if (com.ayoub.ai.MainActivity.this.has("android.permission.RECORD_AUDIO")) {
                com.ayoub.ai.MainActivity.this.startRecording();
            } else {
                com.ayoub.ai.MainActivity.this.pendingNativeCall = "mic";
                com.ayoub.ai.MainActivity.this.ask("android.permission.RECORD_AUDIO", com.ayoub.ai.MainActivity.REQ_MIC);
            }
        }

        @android.webkit.JavascriptInterface
        public void stopMic() {
            com.ayoub.ai.MainActivity.this.lambda$startRecording$7();
        }

        @android.webkit.JavascriptInterface
        public void openSite(final java.lang.String str, final java.lang.String str2, final java.lang.String str3, final java.lang.String str4) {
            com.ayoub.ai.MainActivity.this.runOnUiThread(new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity$Bridge$$ExternalSyntheticLambda6
                @Override // java.lang.Runnable
                public final void run() {
                    com.ayoub.ai.MainActivity.Bridge.this.lambda$openSite$2(str, str2, str3, str4);
                }
            });
        }

        /* JADX INFO: Access modifiers changed from: private */
        public /* synthetic */ void lambda$openSite$2(java.lang.String str, java.lang.String str2, java.lang.String str3, java.lang.String str4) {
            try {
                android.content.Intent intent = new android.content.Intent(com.ayoub.ai.MainActivity.this, (java.lang.Class<?>) com.ayoub.ai.BrowserActivity.class);
                intent.putExtra("url", str);
                if (str2 == null) {
                    str2 = "";
                }
                intent.putExtra("user", str2);
                if (str3 == null) {
                    str3 = "";
                }
                intent.putExtra("pass", str3);
                if (str4 == null) {
                    str4 = "";
                }
                intent.putExtra("label", str4);
                com.ayoub.ai.MainActivity.this.startActivity(intent);
            } catch (java.lang.Throwable th) {
                com.ayoub.ai.MainActivity.this.js("window.onSiteFail && window.onSiteFail(" + org.json.JSONObject.quote(com.ayoub.ai.MainActivity.why(th)) + ")");
            }
        }

        @android.webkit.JavascriptInterface
        public java.lang.String clearSession(java.lang.String str) {
            try {
                android.webkit.CookieManager cookieManager = android.webkit.CookieManager.getInstance();
                java.lang.String replaceAll = str != null ? str.trim().replaceAll("^https?://", "").replaceAll("/.*$", "") : "";
                if (replaceAll.isEmpty()) {
                    cookieManager.removeAllCookies(null);
                    cookieManager.flush();
                    return "all";
                }
                java.lang.String str2 = "https://" + replaceAll;
                java.lang.String cookie = cookieManager.getCookie(str2);
                int i = 0;
                if (cookie != null) {
                    int i2 = 0;
                    for (java.lang.String str3 : cookie.split(";")) {
                        java.lang.String trim = str3.split("=")[0].trim();
                        if (!trim.isEmpty()) {
                            cookieManager.setCookie(str2, trim + "=; Max-Age=0; path=/");
                            cookieManager.setCookie(str2, trim + "=; Max-Age=0; path=/; domain=." + replaceAll);
                            i2++;
                        }
                    }
                    i = i2;
                }
                cookieManager.flush();
                return "cleared:" + i;
            } catch (java.lang.Throwable th) {
                return "err:" + com.ayoub.ai.MainActivity.why(th);
            }
        }

        @android.webkit.JavascriptInterface
        public java.lang.String signIn(java.lang.String str, java.lang.String str2, java.lang.String str3, java.lang.String str4) {
            try {
                com.ayoub.ai.MainActivity mainActivity = com.ayoub.ai.MainActivity.this;
                if (str == null) {
                    str = "";
                }
                if (str2 == null) {
                    str2 = "";
                }
                if (str3 == null) {
                    str3 = "";
                }
                if (str4 == null) {
                    str4 = "";
                }
                com.ayoub.ai.SignIn.start(mainActivity, str, str2, str3, str4);
                return "started";
            } catch (java.lang.Throwable th) {
                return "err:" + com.ayoub.ai.MainActivity.why(th);
            }
        }

        @android.webkit.JavascriptInterface
        public java.lang.String biometricState() {
            try {
                android.content.pm.PackageManager packageManager = com.ayoub.ai.MainActivity.this.getPackageManager();
                if (!(packageManager.hasSystemFeature("android.hardware.fingerprint") || packageManager.hasSystemFeature("android.hardware.biometrics.face") || packageManager.hasSystemFeature("android.hardware.biometrics.iris"))) {
                    return "no-sensor";
                }
                if (android.os.Build.VERSION.SDK_INT < 28) {
                    android.hardware.fingerprint.FingerprintManager fingerprintManager = (android.hardware.fingerprint.FingerprintManager) com.ayoub.ai.MainActivity.this.getSystemService("fingerprint");
                    if (fingerprintManager == null) {
                        return "no-sensor";
                    }
                    return !fingerprintManager.hasEnrolledFingerprints() ? "no-finger" : "yes";
                }
                return "yes";
            } catch (java.lang.Throwable th) {
                return "unavailable";
            }
        }

        @android.webkit.JavascriptInterface
        public java.lang.String askFingerprint() {
            try {
                com.ayoub.ai.MainActivity.this.runOnUiThread(new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity$Bridge$$ExternalSyntheticLambda4
                    @Override // java.lang.Runnable
                    public final void run() {
                        com.ayoub.ai.MainActivity.Bridge.this.lambda$askFingerprint$4();
                    }
                });
                return "started";
            } catch (java.lang.Throwable th) {
                return "unavailable";
            }
        }

        /* JADX INFO: Access modifiers changed from: private */
        public /* synthetic */ void lambda$askFingerprint$4() {
            try {
                if (android.os.Build.VERSION.SDK_INT >= 28) {
                    java.util.concurrent.Executor mainExecutor = com.ayoub.ai.MainActivity.this.getMainExecutor();
                    new android.hardware.biometrics.BiometricPrompt.Builder(com.ayoub.ai.MainActivity.this).setTitle("فتح الخزنة").setSubtitle("بصمة الإصبع").setNegativeButton("إلغاء", mainExecutor, new android.content.DialogInterface.OnClickListener() { // from class: com.ayoub.ai.MainActivity$Bridge$$ExternalSyntheticLambda13
                        @Override // android.content.DialogInterface.OnClickListener
                        public final void onClick(android.content.DialogInterface dialogInterface, int i) {
                            com.ayoub.ai.MainActivity.Bridge.this.lambda$askFingerprint$3(dialogInterface, i);
                        }
                    }).build().authenticate(new android.os.CancellationSignal(), mainExecutor, new android.hardware.biometrics.BiometricPrompt.AuthenticationCallback() { // from class: com.ayoub.ai.MainActivity.Bridge.1
                        @Override // android.hardware.biometrics.BiometricPrompt.AuthenticationCallback
                        public void onAuthenticationSucceeded(android.hardware.biometrics.BiometricPrompt.AuthenticationResult authenticationResult) {
                            com.ayoub.ai.MainActivity.this.js("window.onBioResult && window.onBioResult('ok')");
                        }

                        @Override // android.hardware.biometrics.BiometricPrompt.AuthenticationCallback
                        public void onAuthenticationError(int i, java.lang.CharSequence charSequence) {
                            com.ayoub.ai.MainActivity.this.js("window.onBioResult && window.onBioResult(" + org.json.JSONObject.quote(i == 11 ? "no-finger" : i == 10 ? "cancel" : "fail") + ")");
                        }

                        @Override // android.hardware.biometrics.BiometricPrompt.AuthenticationCallback
                        public void onAuthenticationFailed() {
                        }
                    });
                    return;
                }
                android.hardware.fingerprint.FingerprintManager fingerprintManager = (android.hardware.fingerprint.FingerprintManager) com.ayoub.ai.MainActivity.this.getSystemService("fingerprint");
                if (fingerprintManager == null) {
                    com.ayoub.ai.MainActivity.this.js("window.onBioResult && window.onBioResult('unavailable')");
                } else if (fingerprintManager.hasEnrolledFingerprints()) {
                    fingerprintManager.authenticate(null, new android.os.CancellationSignal(), 0, new android.hardware.fingerprint.FingerprintManager.AuthenticationCallback() { // from class: com.ayoub.ai.MainActivity.Bridge.2
                        @Override // android.hardware.fingerprint.FingerprintManager.AuthenticationCallback
                        public void onAuthenticationSucceeded(android.hardware.fingerprint.FingerprintManager.AuthenticationResult authenticationResult) {
                            com.ayoub.ai.MainActivity.this.js("window.onBioResult && window.onBioResult('ok')");
                        }

                        @Override // android.hardware.fingerprint.FingerprintManager.AuthenticationCallback
                        public void onAuthenticationError(int i, java.lang.CharSequence charSequence) {
                            com.ayoub.ai.MainActivity.this.js("window.onBioResult && window.onBioResult('fail')");
                        }

                        @Override // android.hardware.fingerprint.FingerprintManager.AuthenticationCallback
                        public void onAuthenticationFailed() {
                        }
                    }, new android.os.Handler(android.os.Looper.getMainLooper()));
                } else {
                    com.ayoub.ai.MainActivity.this.js("window.onBioResult && window.onBioResult('no-finger')");
                }
            } catch (java.lang.Throwable th) {
                com.ayoub.ai.MainActivity.this.js("window.onBioResult && window.onBioResult('unavailable')");
            }
        }

        /* JADX INFO: Access modifiers changed from: private */
        public /* synthetic */ void lambda$askFingerprint$3(android.content.DialogInterface dialogInterface, int i) {
            com.ayoub.ai.MainActivity.this.js("window.onBioResult && window.onBioResult('cancel')");
        }

        /* JADX WARN: Removed duplicated region for block: B:6:0x001c A[Catch: all -> 0x0075, TryCatch #0 {all -> 0x0075, blocks: (B:18:0x0004, B:21:0x000b, B:4:0x0016, B:6:0x001c, B:7:0x002d, B:10:0x0041), top: B:17:0x0004 }] */
        /* JADX WARN: Removed duplicated region for block: B:9:0x003f  */
        @android.webkit.JavascriptInterface
        /*
            Code decompiled incorrectly, please refer to instructions dump.
            To view partially-correct add '--show-bad-code' argument
        */
        public java.lang.String shareChat(java.lang.String r4, java.lang.String r5) {
            /*
                r3 = this;
                java.lang.String r0 = ".txt"
                if (r4 == 0) goto L14
                boolean r1 = r4.isEmpty()     // Catch: java.lang.Throwable -> L75
                if (r1 == 0) goto Lb
                goto L14
            Lb:
                java.lang.String r1 = "[^A-Za-z0-9._-]"
                java.lang.String r2 = "_"
                java.lang.String r4 = r4.replaceAll(r1, r2)     // Catch: java.lang.Throwable -> L75
                goto L16
            L14:
                java.lang.String r4 = "aybo-chat.txt"
            L16:
                boolean r1 = r4.endsWith(r0)     // Catch: java.lang.Throwable -> L75
                if (r1 != 0) goto L2d
                java.lang.StringBuilder r1 = new java.lang.StringBuilder     // Catch: java.lang.Throwable -> L75
                r1.<init>()     // Catch: java.lang.Throwable -> L75
                java.lang.StringBuilder r4 = r1.append(r4)     // Catch: java.lang.Throwable -> L75
                java.lang.StringBuilder r4 = r4.append(r0)     // Catch: java.lang.Throwable -> L75
                java.lang.String r4 = r4.toString()     // Catch: java.lang.Throwable -> L75
            L2d:
                java.io.File r0 = new java.io.File     // Catch: java.lang.Throwable -> L75
                com.ayoub.ai.MainActivity r1 = com.ayoub.ai.MainActivity.this     // Catch: java.lang.Throwable -> L75
                java.io.File r1 = r1.getCacheDir()     // Catch: java.lang.Throwable -> L75
                r0.<init>(r1, r4)     // Catch: java.lang.Throwable -> L75
                java.io.FileOutputStream r4 = new java.io.FileOutputStream     // Catch: java.lang.Throwable -> L75
                r4.<init>(r0)     // Catch: java.lang.Throwable -> L75
                if (r5 != 0) goto L41
                java.lang.String r5 = ""
            L41:
                java.lang.String r1 = "UTF-8"
                byte[] r5 = r5.getBytes(r1)     // Catch: java.lang.Throwable -> L75
                r4.write(r5)     // Catch: java.lang.Throwable -> L75
                r4.close()     // Catch: java.lang.Throwable -> L75
                java.lang.String r4 = r0.getName()     // Catch: java.lang.Throwable -> L75
                java.lang.StringBuilder r5 = new java.lang.StringBuilder     // Catch: java.lang.Throwable -> L75
                r5.<init>()     // Catch: java.lang.Throwable -> L75
                java.lang.String r0 = "content://com.ayoub.ai.chatshare/"
                java.lang.StringBuilder r5 = r5.append(r0)     // Catch: java.lang.Throwable -> L75
                java.lang.StringBuilder r4 = r5.append(r4)     // Catch: java.lang.Throwable -> L75
                java.lang.String r4 = r4.toString()     // Catch: java.lang.Throwable -> L75
                android.net.Uri r4 = android.net.Uri.parse(r4)     // Catch: java.lang.Throwable -> L75
                com.ayoub.ai.MainActivity r5 = com.ayoub.ai.MainActivity.this     // Catch: java.lang.Throwable -> L75
                com.ayoub.ai.MainActivity$Bridge$$ExternalSyntheticLambda12 r0 = new com.ayoub.ai.MainActivity$Bridge$$ExternalSyntheticLambda12     // Catch: java.lang.Throwable -> L75
                r0.<init>()     // Catch: java.lang.Throwable -> L75
                r5.runOnUiThread(r0)     // Catch: java.lang.Throwable -> L75
                java.lang.String r4 = "ok"
                return r4
            L75:
                r4 = move-exception
                java.lang.String r4 = com.ayoub.ai.MainActivity.why(r4)
                java.lang.StringBuilder r5 = new java.lang.StringBuilder
                r5.<init>()
                java.lang.String r0 = "err:"
                java.lang.StringBuilder r5 = r5.append(r0)
                java.lang.StringBuilder r4 = r5.append(r4)
                java.lang.String r4 = r4.toString()
                return r4
            */
            throw new UnsupportedOperationException("Method not decompiled: com.ayoub.ai.MainActivity.Bridge.shareChat(java.lang.String, java.lang.String):java.lang.String");
        }

        /* JADX INFO: Access modifiers changed from: private */
        public /* synthetic */ void lambda$shareChat$5(android.net.Uri uri) {
            try {
                android.content.Intent intent = new android.content.Intent("android.intent.action.SEND");
                intent.setType("text/plain");
                intent.putExtra("android.intent.extra.STREAM", uri);
                intent.putExtra("android.intent.extra.SUBJECT", "محادثة Aybo");
                intent.addFlags(1);
                intent.setClipData(android.content.ClipData.newRawUri("chat", uri));
                com.ayoub.ai.MainActivity.this.startActivity(android.content.Intent.createChooser(intent, "شارك المحادثة"));
            } catch (java.lang.Throwable th) {
                com.ayoub.ai.MainActivity.this.js("window.onChatShareFail && window.onChatShareFail(" + org.json.JSONObject.quote(com.ayoub.ai.MainActivity.why(th)) + ")");
            }
        }

        /* JADX WARN: Removed duplicated region for block: B:10:0x0025  */
        /* JADX WARN: Removed duplicated region for block: B:13:0x002a  */
        /* JADX WARN: Removed duplicated region for block: B:16:0x003b A[Catch: all -> 0x0043, TRY_LEAVE, TryCatch #0 {all -> 0x0043, blocks: (B:3:0x0002, B:5:0x0006, B:14:0x002d, B:16:0x003b, B:21:0x000f), top: B:2:0x0002 }] */
        /* JADX WARN: Removed duplicated region for block: B:20:0x002c  */
        @android.webkit.JavascriptInterface
        /*
            Code decompiled incorrectly, please refer to instructions dump.
            To view partially-correct add '--show-bad-code' argument
        */
        public java.lang.String remindAt(long r8, java.lang.String r10, java.lang.String r11, boolean r12) {
            /*
                r7 = this;
                java.lang.String r0 = "android.permission.POST_NOTIFICATIONS"
                com.ayoub.ai.MainActivity r1 = com.ayoub.ai.MainActivity.this     // Catch: java.lang.Throwable -> L43
                if (r10 == 0) goto Lf
                boolean r2 = r10.isEmpty()     // Catch: java.lang.Throwable -> L43
                if (r2 == 0) goto Ld
                goto Lf
            Ld:
                r2 = r10
                goto L23
            Lf:
                java.lang.StringBuilder r10 = new java.lang.StringBuilder     // Catch: java.lang.Throwable -> L43
                r10.<init>()     // Catch: java.lang.Throwable -> L43
                java.lang.String r2 = "r"
                java.lang.StringBuilder r10 = r10.append(r2)     // Catch: java.lang.Throwable -> L43
                java.lang.StringBuilder r10 = r10.append(r8)     // Catch: java.lang.Throwable -> L43
                java.lang.String r10 = r10.toString()     // Catch: java.lang.Throwable -> L43
                goto Ld
            L23:
                if (r11 != 0) goto L27
                java.lang.String r11 = ""
            L27:
                r5 = r11
                if (r12 == 0) goto L2c
                r10 = 1
                goto L2d
            L2c:
                r10 = 0
            L2d:
                r6 = r10
                r3 = r8
                java.lang.String r8 = com.ayoub.ai.Remind.add(r1, r2, r3, r5, r6)     // Catch: java.lang.Throwable -> L43
                com.ayoub.ai.MainActivity r9 = com.ayoub.ai.MainActivity.this     // Catch: java.lang.Throwable -> L43
                boolean r9 = r9.has(r0)     // Catch: java.lang.Throwable -> L43
                if (r9 != 0) goto L42
                com.ayoub.ai.MainActivity r9 = com.ayoub.ai.MainActivity.this     // Catch: java.lang.Throwable -> L43
                r10 = 1003(0x3eb, float:1.406E-42)
                r9.ask(r0, r10)     // Catch: java.lang.Throwable -> L43
            L42:
                return r8
            L43:
                r8 = move-exception
                java.lang.String r8 = "fail"
                return r8
            */
            throw new UnsupportedOperationException("Method not decompiled: com.ayoub.ai.MainActivity.Bridge.remindAt(long, java.lang.String, java.lang.String, boolean):java.lang.String");
        }

        @android.webkit.JavascriptInterface
        public void cancelRemind(java.lang.String str) {
            try {
                com.ayoub.ai.MainActivity mainActivity = com.ayoub.ai.MainActivity.this;
                if (str == null) {
                    str = "";
                }
                com.ayoub.ai.Remind.cancel(mainActivity, str);
            } catch (java.lang.Throwable th) {
            }
        }

        @android.webkit.JavascriptInterface
        public java.lang.String listReminders() {
            return com.ayoub.ai.Remind.list(com.ayoub.ai.MainActivity.this);
        }

        @android.webkit.JavascriptInterface
        public void dial(final java.lang.String str) {
            com.ayoub.ai.MainActivity.this.runOnUiThread(new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity$Bridge$$ExternalSyntheticLambda11
                @Override // java.lang.Runnable
                public final void run() {
                    com.ayoub.ai.MainActivity.Bridge.this.lambda$dial$6(str);
                }
            });
        }

        /* JADX INFO: Access modifiers changed from: private */
        public /* synthetic */ void lambda$dial$6(java.lang.String str) {
            try {
                java.lang.String replaceAll = java.lang.String.valueOf(str).replaceAll("[^0-9+]", "");
                if (replaceAll.isEmpty()) {
                    return;
                }
                android.content.Intent intent = new android.content.Intent("android.intent.action.DIAL", android.net.Uri.parse("tel:" + replaceAll));
                intent.addFlags(268435456);
                com.ayoub.ai.MainActivity.this.startActivity(intent);
            } catch (java.lang.Throwable th) {
                com.ayoub.ai.MainActivity.this.js("window.onSiteFail && window.onSiteFail(" + org.json.JSONObject.quote(com.ayoub.ai.MainActivity.why(th)) + ")");
            }
        }

        @android.webkit.JavascriptInterface
        public void openInBrowser(final java.lang.String str) {
            com.ayoub.ai.MainActivity.this.runOnUiThread(new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity$Bridge$$ExternalSyntheticLambda5
                @Override // java.lang.Runnable
                public final void run() {
                    com.ayoub.ai.MainActivity.Bridge.this.lambda$openInBrowser$7(str);
                }
            });
        }

        /* JADX INFO: Access modifiers changed from: private */
        public /* synthetic */ void lambda$openInBrowser$7(java.lang.String str) {
            try {
                android.content.Intent intent = new android.content.Intent("android.intent.action.VIEW", android.net.Uri.parse(str));
                intent.addFlags(268435456);
                com.ayoub.ai.MainActivity.this.startActivity(intent);
            } catch (java.lang.Throwable th) {
                com.ayoub.ai.MainActivity.this.js("window.onSiteFail && window.onSiteFail(" + org.json.JSONObject.quote(com.ayoub.ai.MainActivity.why(th)) + ")");
            }
        }

        /* JADX INFO: Access modifiers changed from: private */
        public /* synthetic */ void lambda$speakNote$8(java.lang.String str) {
            com.ayoub.ai.MainActivity.this.speakToFile(str);
        }

        @android.webkit.JavascriptInterface
        public void speakNote(final java.lang.String str) {
            com.ayoub.ai.MainActivity.this.runOnUiThread(new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity$Bridge$$ExternalSyntheticLambda8
                @Override // java.lang.Runnable
                public final void run() {
                    com.ayoub.ai.MainActivity.Bridge.this.lambda$speakNote$8(str);
                }
            });
        }

        @android.webkit.JavascriptInterface
        public void startWatch() {
            com.ayoub.ai.MainActivity.this.runOnUiThread(new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity$Bridge$$ExternalSyntheticLambda0
                @Override // java.lang.Runnable
                public final void run() {
                    com.ayoub.ai.MainActivity.Bridge.this.lambda$startWatch$9();
                }
            });
        }

        /* JADX INFO: Access modifiers changed from: private */
        public /* synthetic */ void lambda$startWatch$9() {
            if (com.ayoub.ai.MainActivity.this.watchOn) {
                com.ayoub.ai.MainActivity.this.js("window.onWatchEnd && window.onWatchEnd('already')");
                return;
            }
            try {
                if (com.ayoub.ai.MainActivity.this.mpManager == null) {
                    com.ayoub.ai.MainActivity mainActivity = com.ayoub.ai.MainActivity.this;
                    mainActivity.mpManager = (android.media.projection.MediaProjectionManager) mainActivity.getSystemService("media_projection");
                }
                com.ayoub.ai.MainActivity mainActivity2 = com.ayoub.ai.MainActivity.this;
                mainActivity2.startActivityForResult(mainActivity2.mpManager.createScreenCaptureIntent(), com.ayoub.ai.MainActivity.REQ_WATCH);
            } catch (java.lang.Throwable th) {
                com.ayoub.ai.MainActivity.this.js("window.onWatchEnd && window.onWatchEnd(" + org.json.JSONObject.quote("fail " + com.ayoub.ai.MainActivity.why(th)) + ")");
            }
        }

        /* JADX INFO: Access modifiers changed from: private */
        public /* synthetic */ void lambda$stopWatch$10() {
            com.ayoub.ai.MainActivity.this.endWatch("user");
        }

        @android.webkit.JavascriptInterface
        public void stopWatch() {
            com.ayoub.ai.MainActivity.this.runOnUiThread(new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity$Bridge$$ExternalSyntheticLambda7
                @Override // java.lang.Runnable
                public final void run() {
                    com.ayoub.ai.MainActivity.Bridge.this.lambda$stopWatch$10();
                }
            });
        }

        @android.webkit.JavascriptInterface
        public boolean watching() {
            return com.ayoub.ai.MainActivity.this.watchOn;
        }

        @android.webkit.JavascriptInterface
        public boolean canOverlay() {
            try {
                return android.provider.Settings.canDrawOverlays(com.ayoub.ai.MainActivity.this);
            } catch (java.lang.Throwable th) {
                return false;
            }
        }

        @android.webkit.JavascriptInterface
        public void askOverlay() {
            com.ayoub.ai.MainActivity.this.runOnUiThread(new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity$Bridge$$ExternalSyntheticLambda3
                @Override // java.lang.Runnable
                public final void run() {
                    com.ayoub.ai.MainActivity.Bridge.this.lambda$askOverlay$11();
                }
            });
        }

        /* JADX INFO: Access modifiers changed from: private */
        public /* synthetic */ void lambda$askOverlay$11() {
            try {
                if (android.provider.Settings.canDrawOverlays(com.ayoub.ai.MainActivity.this)) {
                    startOverlay();
                    return;
                }
                com.ayoub.ai.MainActivity.this.startActivityForResult(new android.content.Intent("android.settings.action.MANAGE_OVERLAY_PERMISSION", android.net.Uri.parse("package:" + com.ayoub.ai.MainActivity.this.getPackageName())), com.ayoub.ai.MainActivity.REQ_OVERLAY);
            } catch (java.lang.Throwable th) {
                com.ayoub.ai.MainActivity.this.js("window.onOverlay && window.onOverlay('fail', " + org.json.JSONObject.quote(com.ayoub.ai.MainActivity.why(th)) + ")");
            }
        }

        @android.webkit.JavascriptInterface
        public void startOverlay() {
            com.ayoub.ai.MainActivity.this.runOnUiThread(new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity$Bridge$$ExternalSyntheticLambda1
                @Override // java.lang.Runnable
                public final void run() {
                    com.ayoub.ai.MainActivity.Bridge.this.lambda$startOverlay$12();
                }
            });
        }

        /* JADX INFO: Access modifiers changed from: private */
        public /* synthetic */ void lambda$startOverlay$12() {
            try {
                if (!android.provider.Settings.canDrawOverlays(com.ayoub.ai.MainActivity.this)) {
                    com.ayoub.ai.MainActivity.this.js("window.onOverlay && window.onOverlay('need')");
                } else {
                    com.ayoub.ai.MainActivity.this.startService(new android.content.Intent(com.ayoub.ai.MainActivity.this, (java.lang.Class<?>) com.ayoub.ai.OverlaySvc.class));
                    com.ayoub.ai.MainActivity.this.js("window.onOverlay && window.onOverlay('on')");
                }
            } catch (java.lang.Throwable th) {
                com.ayoub.ai.MainActivity.this.js("window.onOverlay && window.onOverlay('fail', " + org.json.JSONObject.quote(com.ayoub.ai.MainActivity.why(th)) + ")");
            }
        }

        /* JADX INFO: Access modifiers changed from: private */
        public /* synthetic */ void lambda$stopOverlay$13() {
            try {
                com.ayoub.ai.OverlaySvc.stop();
                com.ayoub.ai.MainActivity.this.js("window.onOverlay && window.onOverlay('off')");
            } catch (java.lang.Throwable th) {
            }
        }

        @android.webkit.JavascriptInterface
        public void stopOverlay() {
            com.ayoub.ai.MainActivity.this.runOnUiThread(new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity$Bridge$$ExternalSyntheticLambda9
                @Override // java.lang.Runnable
                public final void run() {
                    com.ayoub.ai.MainActivity.Bridge.this.lambda$stopOverlay$13();
                }
            });
        }

        @android.webkit.JavascriptInterface
        public java.lang.String contacts() {
            com.ayoub.ai.MainActivity.this.runNative("contacts");
            return "[]";
        }

        @android.webkit.JavascriptInterface
        public java.lang.String calendar(int i) {
            com.ayoub.ai.MainActivity.this.runNative("calendar");
            return "[]";
        }

        @android.webkit.JavascriptInterface
        public void location() {
            com.ayoub.ai.MainActivity.this.runNative("location");
        }

        @android.webkit.JavascriptInterface
        public void notify(java.lang.String str, java.lang.String str2, java.lang.String str3) {
            com.ayoub.ai.Notif.show(com.ayoub.ai.MainActivity.this, str, str2, str3);
        }

        @android.webkit.JavascriptInterface
        public void settings() {
            android.content.Intent intent = new android.content.Intent("android.settings.APP_NOTIFICATION_SETTINGS");
            intent.putExtra("android.provider.extra.APP_PACKAGE", com.ayoub.ai.MainActivity.this.getPackageName());
            try {
                com.ayoub.ai.MainActivity.this.startActivity(intent);
            } catch (java.lang.Exception e) {
            }
        }

        @android.webkit.JavascriptInterface
        public java.lang.String pendingReplies() {
            return com.ayoub.ai.Notif.takeQueueJson(com.ayoub.ai.MainActivity.this);
        }

        @android.webkit.JavascriptInterface
        public void clearReplies() {
            com.ayoub.ai.Notif.clearQueue(com.ayoub.ai.MainActivity.this);
        }

        @android.webkit.JavascriptInterface
        public java.lang.String versionName() {
            try {
                return com.ayoub.ai.MainActivity.this.getPackageManager().getPackageInfo(com.ayoub.ai.MainActivity.this.getPackageName(), 0).versionName;
            } catch (java.lang.Exception e) {
                return "";
            }
        }

        @android.webkit.JavascriptInterface
        public int versionCode() {
            try {
                return com.ayoub.ai.MainActivity.this.getPackageManager().getPackageInfo(com.ayoub.ai.MainActivity.this.getPackageName(), 0).versionCode;
            } catch (java.lang.Exception e) {
                return 0;
            }
        }

        @android.webkit.JavascriptInterface
        public void update(final java.lang.String str, final java.lang.String str2) {
            new java.lang.Thread(new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity.Bridge.3
                @Override // java.lang.Runnable
                public void run() {
                    java.lang.Throwable th;
                    java.net.HttpURLConnection httpURLConnection;
                    java.net.HttpURLConnection httpURLConnection2;
                    java.lang.String sb;
                    java.lang.String str3;
                    int i;
                    java.io.File file = new java.io.File(com.ayoub.ai.MainActivity.this.getCacheDir(), "update.apk");
                    java.net.HttpURLConnection httpURLConnection3 = null;
                    try {
                        try {
                            try {
                                java.net.HttpURLConnection httpURLConnection4 = (java.net.HttpURLConnection) new java.net.URL(str).openConnection();
                                try {
                                    httpURLConnection4.setInstanceFollowRedirects(true);
                                    httpURLConnection4.setConnectTimeout(20000);
                                    httpURLConnection4.setReadTimeout(30000);
                                    httpURLConnection4.connect();
                                    int contentLength = httpURLConnection4.getContentLength();
                                    java.io.InputStream inputStream = httpURLConnection4.getInputStream();
                                    java.io.FileOutputStream fileOutputStream = new java.io.FileOutputStream(file);
                                    java.security.MessageDigest messageDigest = java.security.MessageDigest.getInstance("SHA-256");
                                    byte[] bArr = new byte[8192];
                                    long j = 0;
                                    long j2 = 0;
                                    while (true) {
                                        int read = inputStream.read(bArr);
                                        if (read <= 0) {
                                            break;
                                        }
                                        fileOutputStream.write(bArr, 0, read);
                                        messageDigest.update(bArr, 0, read);
                                        j += read;
                                        long currentTimeMillis = java.lang.System.currentTimeMillis();
                                        if (currentTimeMillis - j2 > 400) {
                                            if (contentLength > 0) {
                                                httpURLConnection = httpURLConnection4;
                                                try {
                                                    i = (int) ((100 * j) / contentLength);
                                                } catch (java.lang.Exception e) {
                                                    httpURLConnection3 = httpURLConnection;
                                                    com.ayoub.ai.MainActivity.this.js("window.onUpdateFail && window.onUpdateFail('التحميل مكمّلش. جرّب تاني لما النت يبقى أحسن.')");
                                                    if (httpURLConnection3 != null) {
                                                        httpURLConnection3.disconnect();
                                                        return;
                                                    }
                                                    return;
                                                } catch (java.lang.Throwable th2) {
                                                    th = th2;
                                                    th = th;
                                                    httpURLConnection3 = httpURLConnection;
                                                    if (httpURLConnection3 == null) {
                                                        throw th;
                                                    }
                                                    try {
                                                        httpURLConnection3.disconnect();
                                                        throw th;
                                                    } catch (java.lang.Exception e2) {
                                                        throw th;
                                                    }
                                                }
                                            } else {
                                                httpURLConnection = httpURLConnection4;
                                                i = -1;
                                            }
                                            com.ayoub.ai.MainActivity.this.js("window.onUpdateProgress && window.onUpdateProgress(" + i + ")");
                                            j2 = currentTimeMillis;
                                        } else {
                                            httpURLConnection = httpURLConnection4;
                                        }
                                        httpURLConnection4 = httpURLConnection;
                                    }
                                    httpURLConnection2 = httpURLConnection4;
                                    fileOutputStream.close();
                                    inputStream.close();
                                    java.lang.StringBuilder sb2 = new java.lang.StringBuilder();
                                    for (byte b : messageDigest.digest()) {
                                        sb2.append(java.lang.String.format("%02x", java.lang.Byte.valueOf(b)));
                                    }
                                    sb = sb2.toString();
                                    str3 = str2;
                                } catch (java.lang.Exception e3) {
                                    httpURLConnection = httpURLConnection4;
                                } catch (java.lang.Throwable th3) {
                                    th = th3;
                                    httpURLConnection = httpURLConnection4;
                                }
                            } catch (java.lang.Exception e4) {
                                return;
                            }
                        } catch (java.lang.Exception e5) {
                        }
                        if (str3 == null || str3.length() <= 0 || sb.equalsIgnoreCase(str2)) {
                            com.ayoub.ai.MainActivity.this.js("window.onUpdateProgress && window.onUpdateProgress(100)");
                            com.ayoub.ai.MainActivity.Bridge.this.installApk(file);
                            if (httpURLConnection2 != null) {
                                httpURLConnection2.disconnect();
                                return;
                            }
                            return;
                        }
                        com.ayoub.ai.MainActivity.this.js("window.onUpdateFail && window.onUpdateFail('الملف اللي نزل مش مطابق للنسخة المعلنة، فمش هفتحه. النسخة الحالية شغالة زي ما هي.')");
                        if (httpURLConnection2 != null) {
                            try {
                                httpURLConnection2.disconnect();
                            } catch (java.lang.Exception e6) {
                            }
                        }
                    } catch (java.lang.Throwable th4) {
                        th = th4;
                    }
                }
            }).start();
        }

        void installApk(java.io.File file) {
            try {
                android.net.Uri parse = android.net.Uri.parse("content://com.ayoub.ai.updates/" + file.getName());
                android.content.Intent intent = new android.content.Intent("android.intent.action.VIEW");
                intent.setDataAndType(parse, "application/vnd.android.package-archive");
                intent.addFlags(268435457);
                com.ayoub.ai.MainActivity.this.startActivity(intent);
            } catch (java.lang.Exception e) {
                try {
                    android.content.Intent intent2 = new android.content.Intent("android.settings.MANAGE_UNKNOWN_APP_SOURCES", android.net.Uri.parse("package:" + com.ayoub.ai.MainActivity.this.getPackageName()));
                    intent2.addFlags(268435456);
                    com.ayoub.ai.MainActivity.this.startActivity(intent2);
                    com.ayoub.ai.MainActivity.this.js("window.onUpdateNeedPermission && window.onUpdateNeedPermission()");
                } catch (java.lang.Exception e2) {
                    com.ayoub.ai.MainActivity.this.js("window.onUpdateFail && window.onUpdateFail('مش قادر أفتح مثبّت التطبيقات على الموبايل ده.')");
                }
            }
        }

        @android.webkit.JavascriptInterface
        public void sms(final java.lang.String str, final java.lang.String str2) {
            com.ayoub.ai.MainActivity.this.runOnUiThread(new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity.Bridge.4
                @Override // java.lang.Runnable
                public void run() {
                    try {
                        android.content.Intent intent = new android.content.Intent("android.intent.action.SENDTO", android.net.Uri.parse("smsto:" + str));
                        java.lang.String str3 = str2;
                        if (str3 == null) {
                            str3 = "";
                        }
                        intent.putExtra("sms_body", str3);
                        com.ayoub.ai.MainActivity.this.startActivity(intent);
                    } catch (java.lang.Exception e) {
                        com.ayoub.ai.MainActivity.this.js("window.onNativeSay && window.onNativeSay('مفيش تطبيق رسايل على الموبايل ده.')");
                    }
                }
            });
        }

        @android.webkit.JavascriptInterface
        public void whatsapp(java.lang.String str, final java.lang.String str2) {
            if (str == null) {
                str = "";
            }
            final java.lang.String replaceAll = str.replaceAll("[^0-9]", "");
            com.ayoub.ai.MainActivity.this.runOnUiThread(new java.lang.Runnable() { // from class: com.ayoub.ai.MainActivity.Bridge.5
                @Override // java.lang.Runnable
                public void run() {
                    try {
                        java.lang.String str3 = replaceAll;
                        java.lang.String str4 = str2;
                        if (str4 == null) {
                            str4 = "";
                        }
                        com.ayoub.ai.MainActivity.this.startActivity(new android.content.Intent("android.intent.action.VIEW", android.net.Uri.parse("https://wa.me/" + str3 + "?text=" + android.net.Uri.encode(str4))));
                    } catch (java.lang.Exception e) {
                        com.ayoub.ai.MainActivity.this.js("window.onNativeSay && window.onNativeSay('واتساب مش متسطب على الموبايل ده.')");
                    }
                }
            });
        }
    }
}
