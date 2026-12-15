package com.ayoub.ai;

/* loaded from: classes.dex */
public class OverlaySvc extends android.app.Service {
    static final java.lang.String ACTION_TOGGLE = "com.ayoub.ai.BAR_TOGGLE";
    static com.ayoub.ai.OverlaySvc live;
    android.widget.LinearLayout actions;
    android.widget.LinearLayout bar;
    android.widget.TextView close;
    boolean collapsed;
    android.widget.TextView end;
    android.widget.TextView grip;
    android.os.Handler handler = new android.os.Handler(android.os.Looper.getMainLooper());
    java.lang.Runnable longPress;
    android.view.WindowManager.LayoutParams lp;
    android.widget.TextView see;
    android.widget.TextView stop;
    android.widget.TextView talk;
    android.view.WindowManager wm;

    @Override // android.app.Service
    public android.os.IBinder onBind(android.content.Intent intent) {
        return null;
    }

    @Override // android.app.Service
    public int onStartCommand(android.content.Intent intent, int i, int i2) {
        java.lang.String valueOf;
        try {
            android.app.Notification barNotification = barNotification();
            if (android.os.Build.VERSION.SDK_INT >= 34) {
                startForeground(4201, barNotification, 1073741824);
            } else {
                startForeground(4201, barNotification);
            }
        } catch (java.lang.Throwable th) {
        }
        if (intent == null) {
            valueOf = "";
        } else {
            try {
                valueOf = java.lang.String.valueOf(intent.getAction());
            } catch (java.lang.Throwable th2) {
                return 1;
            }
        }
        if (ACTION_TOGGLE.equals(valueOf)) {
            if (this.bar == null) {
                show();
                return 1;
            }
            hideBar();
            return 1;
        }
        if (this.bar == null) {
            show();
            return 1;
        }
        return 1;
    }

    android.app.Notification barNotification() {
        android.app.Notification.Builder builder;
        android.app.NotificationManager notificationManager;
        try {
            if (android.os.Build.VERSION.SDK_INT >= 26 && (notificationManager = (android.app.NotificationManager) getSystemService("notification")) != null) {
                android.app.NotificationChannel notificationChannel = new android.app.NotificationChannel("bar", "شريط التحكم", 2);
                notificationChannel.setDescription("بيبان طول ما شريط التحكم فوق التطبيقات");
                notificationManager.createNotificationChannel(notificationChannel);
            }
            android.content.Intent intent = new android.content.Intent(this, (java.lang.Class<?>) com.ayoub.ai.MainActivity.class);
            intent.addFlags(805306368);
            android.app.PendingIntent activity = android.app.PendingIntent.getActivity(this, 7, intent, 134217728 | 67108864);
            android.content.Intent intent2 = new android.content.Intent(this, (java.lang.Class<?>) com.ayoub.ai.OverlaySvc.class);
            intent2.setAction(ACTION_TOGGLE);
            android.app.PendingIntent service = android.app.PendingIntent.getService(this, 8, intent2, 134217728 | 67108864);
            if (android.os.Build.VERSION.SDK_INT >= 26) {
                builder = new android.app.Notification.Builder(this, "bar");
            } else {
                builder = new android.app.Notification.Builder(this);
            }
            android.app.Notification.Builder smallIcon = builder.setContentTitle("Aybo").setContentText(this.bar == null ? "الشريط مخفي — دوس هنا ترجّعه" : "شريط التحكم شغال").setSmallIcon(android.R.drawable.ic_btn_speak_now);
            if (this.bar == null) {
                activity = service;
            }
            return smallIcon.setContentIntent(activity).addAction(0, this.bar == null ? "أظهر الشريط" : "اخفي الشريط", service).setOngoing(true).build();
        } catch (java.lang.Throwable th) {
            return null;
        }
    }

    @Override // android.app.Service
    public void onCreate() {
        super.onCreate();
        live = this;
        try {
            show();
        } catch (java.lang.Throwable th) {
            stopSelf();
        }
    }

    int dp(int i) {
        return (int) (i * getResources().getDisplayMetrics().density);
    }

    android.widget.LinearLayout.LayoutParams margin(int i) {
        android.widget.LinearLayout.LayoutParams layoutParams = new android.widget.LinearLayout.LayoutParams(-2, -2);
        layoutParams.setMargins(dp(i), dp(3), 0, dp(3));
        return layoutParams;
    }

    android.widget.TextView pill(java.lang.String str, int i, int i2) {
        android.widget.TextView textView = new android.widget.TextView(this);
        textView.setText(str);
        textView.setTextSize(i2);
        textView.setTextColor(-1);
        textView.setGravity(17);
        android.graphics.drawable.GradientDrawable gradientDrawable = new android.graphics.drawable.GradientDrawable();
        gradientDrawable.setShape(0);
        gradientDrawable.setCornerRadius(dp(22));
        gradientDrawable.setColor(i);
        gradientDrawable.setStroke(dp(1), 872415231);
        textView.setBackground(gradientDrawable);
        textView.setPadding(dp(12), dp(9), dp(12), dp(9));
        textView.setSingleLine(true);
        return textView;
    }

    android.widget.TextView circle(java.lang.String str, int i, int i2, int i3) {
        android.widget.TextView textView = new android.widget.TextView(this);
        textView.setText(str);
        textView.setTextSize(i3);
        textView.setTextColor(-1);
        textView.setGravity(17);
        android.graphics.drawable.GradientDrawable gradientDrawable = new android.graphics.drawable.GradientDrawable();
        gradientDrawable.setShape(1);
        gradientDrawable.setColor(i2);
        gradientDrawable.setStroke(dp(1), 872415231);
        textView.setBackground(gradientDrawable);
        int dp = dp(i);
        textView.setLayoutParams(new android.widget.LinearLayout.LayoutParams(dp, dp));
        return textView;
    }

    void show() {
        int i;
        if (!android.provider.Settings.canDrawOverlays(this)) {
            stopSelf();
            return;
        }
        if (this.bar != null) {
            return;
        }
        this.wm = (android.view.WindowManager) getSystemService("window");
        android.widget.LinearLayout linearLayout = new android.widget.LinearLayout(this);
        this.bar = linearLayout;
        linearLayout.setOrientation(0);
        this.bar.setGravity(16);
        this.bar.setPadding(dp(6), dp(6), dp(6), dp(6));
        android.graphics.drawable.GradientDrawable gradientDrawable = new android.graphics.drawable.GradientDrawable();
        gradientDrawable.setShape(0);
        gradientDrawable.setCornerRadius(dp(30));
        gradientDrawable.setColor(-856349);
        gradientDrawable.setStroke(dp(1), 860368933);
        this.bar.setBackground(gradientDrawable);
        this.bar.setElevation(dp(8));
        this.grip = circle("⠿", 34, -7706030, 15);
        this.talk = pill("🎙️ اتكلم", -9745867, 12);
        this.see = pill("👁️ الشاشة", -9745867, 12);
        this.stop = pill("⏹️ وقف الشاشة", -8758718, 12);
        this.end = pill("⏺ إنهاء الجلسة", -6665409, 12);
        this.close = circle("✕", 34, -12898778, 14);
        android.widget.LinearLayout linearLayout2 = new android.widget.LinearLayout(this);
        linearLayout2.setOrientation(0);
        linearLayout2.setGravity(16);
        linearLayout2.addView(this.talk, margin(5));
        linearLayout2.addView(this.see, margin(5));
        android.widget.LinearLayout linearLayout3 = new android.widget.LinearLayout(this);
        linearLayout3.setOrientation(0);
        linearLayout3.setGravity(16);
        linearLayout3.addView(this.stop, margin(5));
        linearLayout3.addView(this.end, margin(5));
        linearLayout3.addView(this.close, margin(8));
        android.widget.LinearLayout linearLayout4 = new android.widget.LinearLayout(this);
        this.actions = linearLayout4;
        linearLayout4.setOrientation(1);
        this.actions.addView(linearLayout2);
        this.actions.addView(linearLayout3);
        this.bar.addView(this.grip);
        this.bar.addView(this.actions);
        if (android.os.Build.VERSION.SDK_INT >= 26) {
            i = 2038;
        } else {
            i = 2002;
        }
        android.view.WindowManager.LayoutParams layoutParams = new android.view.WindowManager.LayoutParams(-2, -2, i, 520, -3);
        this.lp = layoutParams;
        layoutParams.gravity = 8388659;
        this.lp.x = dp(10);
        this.lp.y = dp(200);
        this.talk.setOnClickListener(new android.view.View.OnClickListener() { // from class: com.ayoub.ai.OverlaySvc$$ExternalSyntheticLambda0
            @Override // android.view.View.OnClickListener
            public final void onClick(android.view.View view) {
                com.ayoub.ai.OverlaySvc.this.lambda$show$0(view);
            }
        });
        this.see.setOnClickListener(new android.view.View.OnClickListener() { // from class: com.ayoub.ai.OverlaySvc$$ExternalSyntheticLambda1
            @Override // android.view.View.OnClickListener
            public final void onClick(android.view.View view) {
                com.ayoub.ai.OverlaySvc.this.lambda$show$1(view);
            }
        });
        this.stop.setOnClickListener(new android.view.View.OnClickListener() { // from class: com.ayoub.ai.OverlaySvc$$ExternalSyntheticLambda2
            @Override // android.view.View.OnClickListener
            public final void onClick(android.view.View view) {
                com.ayoub.ai.OverlaySvc.this.lambda$show$2(view);
            }
        });
        this.end.setOnClickListener(new android.view.View.OnClickListener() { // from class: com.ayoub.ai.OverlaySvc$$ExternalSyntheticLambda3
            @Override // android.view.View.OnClickListener
            public final void onClick(android.view.View view) {
                com.ayoub.ai.OverlaySvc.this.lambda$show$3(view);
            }
        });
        this.close.setOnClickListener(new android.view.View.OnClickListener() { // from class: com.ayoub.ai.OverlaySvc$$ExternalSyntheticLambda4
            @Override // android.view.View.OnClickListener
            public final void onClick(android.view.View view) {
                com.ayoub.ai.OverlaySvc.this.lambda$show$4(view);
            }
        });
        this.grip.setOnTouchListener(new com.ayoub.ai.OverlaySvc.AnonymousClass1());
        this.bar.setOnTouchListener(new android.view.View.OnTouchListener() { // from class: com.ayoub.ai.OverlaySvc.2
            float downX;
            float downY;
            boolean moved;
            int startX;
            int startY;

            @Override // android.view.View.OnTouchListener
            public boolean onTouch(android.view.View view, android.view.MotionEvent motionEvent) {
                switch (motionEvent.getActionMasked()) {
                    case 0:
                        this.downX = motionEvent.getRawX();
                        this.downY = motionEvent.getRawY();
                        this.startX = com.ayoub.ai.OverlaySvc.this.lp.x;
                        this.startY = com.ayoub.ai.OverlaySvc.this.lp.y;
                        this.moved = false;
                        return false;
                    case 1:
                    default:
                        return false;
                    case 2:
                        float rawX = motionEvent.getRawX() - this.downX;
                        float rawY = motionEvent.getRawY() - this.downY;
                        if (java.lang.Math.abs(rawX) > com.ayoub.ai.OverlaySvc.this.dp(6) || java.lang.Math.abs(rawY) > com.ayoub.ai.OverlaySvc.this.dp(6)) {
                            this.moved = true;
                        }
                        if (!this.moved) {
                            return false;
                        }
                        com.ayoub.ai.OverlaySvc.this.lp.x = this.startX + ((int) rawX);
                        com.ayoub.ai.OverlaySvc.this.lp.y = this.startY + ((int) rawY);
                        try {
                            com.ayoub.ai.OverlaySvc.this.wm.updateViewLayout(com.ayoub.ai.OverlaySvc.this.bar, com.ayoub.ai.OverlaySvc.this.lp);
                        } catch (java.lang.Throwable th) {
                        }
                        return true;
                }
            }
        });
        this.wm.addView(this.bar, this.lp);
    }

    /* JADX INFO: Access modifiers changed from: private */
    public /* synthetic */ void lambda$show$0(android.view.View view) {
        openVoiceAndScreen();
    }

    /* JADX INFO: Access modifiers changed from: private */
    public /* synthetic */ void lambda$show$1(android.view.View view) {
        openScreen();
    }

    /* JADX INFO: Access modifiers changed from: private */
    public /* synthetic */ void lambda$show$2(android.view.View view) {
        try {
            com.ayoub.ai.MainActivity.stopWatchFromOverlay();
        } catch (java.lang.Throwable th) {
        }
        android.widget.Toast.makeText(this, "وقفت الشاشة. الكلام لسه شغال.", 0).show();
    }

    /* JADX INFO: Access modifiers changed from: private */
    public /* synthetic */ void lambda$show$3(android.view.View view) {
        endSession();
    }

    /* renamed from: com.ayoub.ai.OverlaySvc$1, reason: invalid class name */
    class AnonymousClass1 implements android.view.View.OnTouchListener {
        float downX;
        float downY;
        boolean moved;
        int startX;
        int startY;

        AnonymousClass1() {
        }

        @Override // android.view.View.OnTouchListener
        public boolean onTouch(android.view.View view, android.view.MotionEvent motionEvent) {
            switch (motionEvent.getActionMasked()) {
                case 0:
                    this.downX = motionEvent.getRawX();
                    this.downY = motionEvent.getRawY();
                    this.startX = com.ayoub.ai.OverlaySvc.this.lp.x;
                    this.startY = com.ayoub.ai.OverlaySvc.this.lp.y;
                    this.moved = false;
                    com.ayoub.ai.OverlaySvc.this.longPress = new java.lang.Runnable() { // from class: com.ayoub.ai.OverlaySvc$1$$ExternalSyntheticLambda0
                        @Override // java.lang.Runnable
                        public final void run() {
                            com.ayoub.ai.OverlaySvc.AnonymousClass1.this.lambda$onTouch$0();
                        }
                    };
                    com.ayoub.ai.OverlaySvc.this.handler.postDelayed(com.ayoub.ai.OverlaySvc.this.longPress, 700L);
                    return true;
                case 1:
                case 3:
                    if (com.ayoub.ai.OverlaySvc.this.longPress != null) {
                        com.ayoub.ai.OverlaySvc.this.handler.removeCallbacks(com.ayoub.ai.OverlaySvc.this.longPress);
                        com.ayoub.ai.OverlaySvc.this.longPress = null;
                    }
                    if (!this.moved) {
                        com.ayoub.ai.OverlaySvc.this.toggleCollapse();
                    }
                    return true;
                case 2:
                    float rawX = motionEvent.getRawX() - this.downX;
                    float rawY = motionEvent.getRawY() - this.downY;
                    if (java.lang.Math.abs(rawX) > com.ayoub.ai.OverlaySvc.this.dp(6) || java.lang.Math.abs(rawY) > com.ayoub.ai.OverlaySvc.this.dp(6)) {
                        this.moved = true;
                        if (com.ayoub.ai.OverlaySvc.this.longPress != null) {
                            com.ayoub.ai.OverlaySvc.this.handler.removeCallbacks(com.ayoub.ai.OverlaySvc.this.longPress);
                            com.ayoub.ai.OverlaySvc.this.longPress = null;
                        }
                    }
                    com.ayoub.ai.OverlaySvc.this.lp.x = this.startX + ((int) rawX);
                    com.ayoub.ai.OverlaySvc.this.lp.y = this.startY + ((int) rawY);
                    try {
                        com.ayoub.ai.OverlaySvc.this.wm.updateViewLayout(com.ayoub.ai.OverlaySvc.this.bar, com.ayoub.ai.OverlaySvc.this.lp);
                    } catch (java.lang.Throwable th) {
                    }
                    return true;
                default:
                    return false;
            }
        }

        /* JADX INFO: Access modifiers changed from: private */
        public /* synthetic */ void lambda$onTouch$0() {
            com.ayoub.ai.OverlaySvc.this.hideBar();
        }
    }

    /* JADX INFO: Access modifiers changed from: private */
    public /* synthetic */ void lambda$show$4(android.view.View view) {
        hideBar();
    }

    void toggleCollapse() {
        try {
            boolean z = !this.collapsed;
            this.collapsed = z;
            this.actions.setVisibility(z ? 8 : 0);
            this.grip.setText(this.collapsed ? "🎙️" : "⠿");
        } catch (java.lang.Throwable th) {
        }
    }

    void openVoiceAndScreen() {
        try {
            android.content.Intent intent = new android.content.Intent(this, (java.lang.Class<?>) com.ayoub.ai.MainActivity.class);
            intent.addFlags(805306368);
            intent.putExtra("voice", true);
            intent.putExtra("autostart", true);
            intent.putExtra("screen", true);
            startActivity(intent);
        } catch (java.lang.Throwable th) {
        }
    }

    void openVoice(boolean z) {
        try {
            android.content.Intent intent = new android.content.Intent(this, (java.lang.Class<?>) com.ayoub.ai.MainActivity.class);
            intent.addFlags(805306368);
            intent.putExtra("voice", true);
            intent.putExtra("autostart", z);
            startActivity(intent);
        } catch (java.lang.Throwable th) {
        }
    }

    void openScreen() {
        try {
            android.content.Intent intent = new android.content.Intent(this, (java.lang.Class<?>) com.ayoub.ai.MainActivity.class);
            intent.addFlags(805306368);
            intent.putExtra("voice", true);
            intent.putExtra("screen", true);
            startActivity(intent);
        } catch (java.lang.Throwable th) {
        }
    }

    void endSession() {
        try {
            com.ayoub.ai.MainActivity.stopEverythingFromOverlay();
        } catch (java.lang.Throwable th) {
        }
        try {
            com.ayoub.ai.MainActivity.stopWatchFromOverlay();
        } catch (java.lang.Throwable th2) {
        }
        android.widget.Toast.makeText(this, "خلصت الجلسة: الصوت والشاشة والشريط اتقفلوا.", 0).show();
        closeBar();
    }

    void stopEverything() {
        try {
            if (com.ayoub.ai.MainActivity.live != null) {
                com.ayoub.ai.MainActivity.stopEverythingFromOverlay();
            } else {
                android.widget.Toast.makeText(this, "مفيش حاجة شغالة دلوقتي", 0).show();
            }
        } catch (java.lang.Throwable th) {
        }
    }

    void hideBar() {
        android.view.WindowManager windowManager;
        try {
            android.widget.LinearLayout linearLayout = this.bar;
            if (linearLayout != null && (windowManager = this.wm) != null) {
                windowManager.removeView(linearLayout);
            }
        } catch (java.lang.Throwable th) {
        }
        this.bar = null;
        try {
            android.app.NotificationManager notificationManager = (android.app.NotificationManager) getSystemService("notification");
            if (notificationManager != null) {
                notificationManager.notify(4201, barNotification());
            }
        } catch (java.lang.Throwable th2) {
        }
    }

    void closeBar() {
        android.view.WindowManager windowManager;
        try {
            com.ayoub.ai.MainActivity.stopWatchFromOverlay();
        } catch (java.lang.Throwable th) {
        }
        try {
            android.widget.LinearLayout linearLayout = this.bar;
            if (linearLayout != null && (windowManager = this.wm) != null) {
                windowManager.removeView(linearLayout);
            }
        } catch (java.lang.Throwable th2) {
        }
        this.bar = null;
        try {
            stopForeground(true);
        } catch (java.lang.Throwable th3) {
        }
        stopSelf();
    }

    @Override // android.app.Service
    public void onDestroy() {
        android.view.WindowManager windowManager;
        try {
            android.widget.LinearLayout linearLayout = this.bar;
            if (linearLayout != null && (windowManager = this.wm) != null) {
                windowManager.removeView(linearLayout);
            }
        } catch (java.lang.Throwable th) {
        }
        live = null;
        super.onDestroy();
    }

    static void stop() {
        try {
            com.ayoub.ai.OverlaySvc overlaySvc = live;
            if (overlaySvc != null) {
                overlaySvc.closeBar();
            }
        } catch (java.lang.Throwable th) {
        }
    }

    static boolean running() {
        return live != null;
    }
}
