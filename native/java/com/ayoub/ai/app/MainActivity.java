package com.ayoub.ai.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.util.Base64;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.List;

/** The chat: native views only, Arabic right to left, its answers stream in as they arrive. */
public class MainActivity extends Activity {
    private LinearLayout msgs;
    private ScrollView scroll;
    private EditText input;
    private final List<String[]> history = new ArrayList<String[]>();
    private TextView live;
    private StringBuilder liveText;
    private View greetCard, inspHead, inspRow;
    private Sidebar side;
    private String convId = "";

    private long lastChunk;
    private TextView lastReceipt;
    private final android.os.Handler tick = new android.os.Handler(android.os.Looper.getMainLooper());
    /** While a reply is open, the bubble keeps showing that it is still being written. */
    private final Runnable typing = new Runnable() { @Override public void run() {
        if (live == null) return;
        if (liveText == null || liveText.length() == 0) {
            live.setText(R.string.working);
        } else {
            boolean quiet = System.currentTimeMillis() - lastChunk > 1500;
            live.setText(quiet ? liveText.toString() + "…" : liveText.toString());
        }
        tick.postDelayed(this, 600);
    }};

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (!Auth.signedIn(this)) { startActivity(new Intent(this, SignInActivity.class)); finish(); return; }
        setContentView(R.layout.activity_chat);
        getWindow().getDecorView().setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        msgs = (LinearLayout) findViewById(R.id.msgs);
        scroll = (ScrollView) findViewById(R.id.scroll);
        input = (EditText) findViewById(R.id.input);

        findViewById(R.id.send).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { send(); }
        });
        final View mic = findViewById(R.id.mic);
        if (mic != null && Voice.available(this)) {
            mic.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { Voice.listen(MainActivity.this); }
            });
        }
        // One circle at the end of the field: the microphone while it is empty, the arrow the
        // moment there is something to send.
        input.addTextChangedListener(new android.text.TextWatcher() {
            @Override public void afterTextChanged(android.text.Editable e) { paintComposer(); }
            @Override public void beforeTextChanged(CharSequence s, int a, int b, int c) { }
            @Override public void onTextChanged(CharSequence s, int a, int b, int c) { }
        });
        paintComposer();
        findViewById(R.id.search).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { toggleSearch(); }
        });
        findViewById(R.id.searchClose).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { toggleSearch(); }
        });
        ((EditText) findViewById(R.id.searchInput)).addTextChangedListener(new android.text.TextWatcher() {
            @Override public void afterTextChanged(android.text.Editable e) { filter(e.toString()); }
            @Override public void beforeTextChanged(CharSequence s, int a, int b, int c) { }
            @Override public void onTextChanged(CharSequence s, int a, int b, int c) { }
        });
        findViewById(R.id.plus).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { pickImage(); }
        });
        findViewById(R.id.newChat).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { fresh(); }
        });

        checkUpdate();
        // The mark in the middle of the header opens the sidebar.
        side = Sidebar.attach(this, new Sidebar.Pick() {
            @Override public void onNewChat() { side.hide(); fresh(); }
            @Override public void onOpen(String id) { side.hide(); open(id); }
            @Override public void onChanged() {
                if (convId.length() == 0 || Chats.get(MainActivity.this, convId) == null) fresh();
            }
            @Override public void onVault() { side.hide(); startActivity(new Intent(MainActivity.this, VaultActivity.class)); }
            @Override public void onSettings() { side.hide(); startActivity(new Intent(MainActivity.this, SettingsActivity.class)); }
            @Override public void onAbout() { side.hide(); startActivity(new Intent(MainActivity.this, AboutActivity.class)); }
            @Override public void onSignOut() { side.hide(); askSignOut(); }
        });
        ((ViewGroup) findViewById(android.R.id.content)).addView(side.view(),
            new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        findViewById(R.id.avatar).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { if (side != null) side.show(); }
        });
        String last = Chats.current(this);
        if (last.length() > 0 && Chats.get(this, last) != null) open(last); else fresh();
        String ask = getIntent() != null ? getIntent().getStringExtra("ask") : null;
        if (ask != null && ask.length() > 0) { input.setText(ask); input.setSelection(ask.length()); }

        // Glass: the header and the bottom bar show the list blurred behind them (Android 12+),
        // and the cream scrim on anything older. Re-blurred when the scroll settles, never per frame.
        final View header = findViewById(R.id.header), bottom = findViewById(R.id.bottom);
        Frost.apply(header, scroll);
        Frost.apply(bottom, scroll);
        scroll.setOnScrollChangeListener(new View.OnScrollChangeListener() {
            @Override public void onScrollChange(View v, int x, int y, int ox, int oy) {
                scroll.removeCallbacks(frostTick);
                scroll.postDelayed(frostTick, 140);
            }
        });
        frostHeader = header; frostBottom = bottom;
    }

    private View frostHeader, frostBottom;
    private final Runnable frostTick = new Runnable() {
        @Override public void run() {
            Frost.refresh(frostHeader, scroll);
            Frost.refresh(frostBottom, scroll);
        }
    };

    private void fresh() {
        convId = Chats.start(this);
        msgs.removeAllViews();
        history.clear();
        greetCard = null;
        inspHead = null;
        inspRow = null;
        greeting();
        inspiration();
    }

    /** Puts a saved conversation back on screen, word for word, and carries on from its end. */
    private void open(String id) {
        Chats.Conv c = Chats.get(this, id);
        if (c == null) { fresh(); return; }
        convId = id;
        Chats.setCurrent(this, id);
        tick.removeCallbacks(typing);
        live = null;
        liveText = null;
        msgs.removeAllViews();
        history.clear();
        greetCard = null;
        inspHead = null;
        inspRow = null;
        if (c.msgs.isEmpty()) { greeting(); inspiration(); return; }
        for (String[] m : c.msgs) {
            boolean mine = "user".equals(m[0]);
            bubble(m[1], mine);
            history.add(new String[] { m[0], m[1] });
        }
        scroll.post(new Runnable() { @Override public void run() { scroll.fullScroll(View.FOCUS_DOWN); } });
    }

    /** Greeting with the mark as the assistant's face — the logo, not an invented mascot. */
    private void greeting() {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.HORIZONTAL);
        card.setBackgroundResource(R.drawable.bg_card);
        card.setPadding(Ui.dp(this, 16), Ui.dp(this, 16), Ui.dp(this, 16), Ui.dp(this, 16));
        ImageView face = new ImageView(this);
        face.setImageResource(R.drawable.ic_mark);
        LinearLayout.LayoutParams fp = new LinearLayout.LayoutParams(Ui.dp(this, 52), Ui.dp(this, 52));
        fp.setMarginEnd(Ui.dp(this, 14));
        card.addView(face, fp);
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        TextView t = new TextView(this);
        t.setText(R.string.greet_plain);
        t.setTextColor(getColor(R.color.ink));
        t.setTextSize(19);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setGravity(Gravity.RIGHT);
        TextView s = new TextView(this);
        s.setText(R.string.greet_sub);
        s.setTextColor(getColor(R.color.muted));
        s.setTextSize(13);
        s.setGravity(Gravity.RIGHT);
        s.setLineSpacing(Ui.dp(this, 2), 1f);
        s.setPadding(0, Ui.dp(this, 6), 0, 0);
        col.addView(t); col.addView(s);
        card.addView(col);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        p.topMargin = Ui.dp(this, 10);
        msgs.addView(card, p);
        greetCard = card;
    }

    /** The reference's inspiration row: three cards, each one fills the input with a real prompt. */
    private void inspiration() {
        TextView head = new TextView(this);
        head.setText(R.string.insp_title);
        head.setTextColor(getColor(R.color.ink));
        head.setTextSize(14);
        head.setTypeface(Typeface.DEFAULT_BOLD);
        head.setGravity(Gravity.RIGHT);
        head.setPadding(0, Ui.dp(this, 18), 0, Ui.dp(this, 8));
        msgs.addView(head);
        inspHead = head;

        android.widget.HorizontalScrollView row = new android.widget.HorizontalScrollView(this);
        row.setHorizontalScrollBarEnabled(false);
        LinearLayout strip = new LinearLayout(this);
        strip.setOrientation(LinearLayout.HORIZONTAL);
        String[] items = { getString(R.string.insp_1), getString(R.string.insp_2), getString(R.string.insp_3) };
        for (final String item : items) {
            TextView card = new TextView(this);
            card.setText(item);
            card.setTextColor(getColor(R.color.ink));
            card.setTextSize(12);
            card.setGravity(Gravity.RIGHT);
            card.setLineSpacing(Ui.dp(this, 2), 1f);
            card.setBackgroundResource(R.drawable.bg_card);
            card.setPadding(Ui.dp(this, 14), Ui.dp(this, 14), Ui.dp(this, 14), Ui.dp(this, 14));
            LinearLayout.LayoutParams cp = new LinearLayout.LayoutParams(Ui.dp(this, 140), ViewGroup.LayoutParams.WRAP_CONTENT);
            cp.setMarginEnd(Ui.dp(this, 10));
            strip.addView(card, cp);
            card.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { input.setText(item); input.setSelection(item.length()); }
            });
        }
        strip.setPadding(0, 0, Ui.dp(this, 16), 0);
        row.addView(strip);
        msgs.addView(row);
        inspRow = row;
    }

    /** Once the conversation starts, the greeting and the suggestion row step aside. */
    private void chatStarted() {
        if (greetCard != null) greetCard.setVisibility(View.GONE);
        if (inspHead != null) inspHead.setVisibility(View.GONE);
        if (inspRow != null) inspRow.setVisibility(View.GONE);
    }

    private void send() {
        final String said = input.getText().toString().trim();
        if (said.length() == 0) return;
        input.setText("");
        bubble(said, true);
        history.add(new String[] { "user", said });
        Chats.append(this, convId, "user", said);
        liveText = new StringBuilder();
        live = waiting();
        lastChunk = System.currentTimeMillis();
        tick.removeCallbacks(typing);
        tick.post(typing);
        ChatClient.send(this, history, said, new ChatClient.Sink() {
            @Override public void onText(final String delta) {
                runOnUiThread(new Runnable() { @Override public void run() {
                    if (live == null) return;
                    lastChunk = System.currentTimeMillis();
                    if (lastReceipt != null) lastReceipt.setText(getString(R.string.read_at) + " " + clock());
                    liveText.append(delta);
                    live.setText(liveText.toString());
                    live.setTextColor(getColor(R.color.ink));
                    scroll.post(new Runnable() { @Override public void run() { scroll.fullScroll(View.FOCUS_DOWN); } });
                }});
            }
            @Override public void onImage(final String base64) {
                runOnUiThread(new Runnable() { @Override public void run() { addImage(base64, null); } });
            }
            @Override public void onDone() {
                runOnUiThread(new Runnable() { @Override public void run() {
                    tick.removeCallbacks(typing);
                    if (liveText != null && liveText.length() > 0) {
                        live.setText(liveText.toString());
                        history.add(new String[] { "ai", liveText.toString() });
                        Chats.append(MainActivity.this, convId, "ai", liveText.toString());
                    } else if (live != null && live.getParent() != null) {
                        // Nothing came back: take the empty bubble away rather than leave it hanging.
                        ((ViewGroup) live.getParent()).removeView(live);
                    }
                    live = null;
                }});
            }
            @Override public void onCut() {
                runOnUiThread(new Runnable() { @Override public void run() {
                    tick.removeCallbacks(typing);
                    boolean partial = liveText != null && liveText.length() > 0;
                    if (partial) {
                        // What did arrive is worth keeping, and it stays in the conversation so
                        // «كمّل» carries on from it instead of starting again.
                        live.setText(liveText.toString());
                        history.add(new String[] { "ai", liveText.toString() });
                        Chats.append(MainActivity.this, convId, "ai", liveText.toString());
                    } else if (live != null && live.getParent() != null) {
                        ((ViewGroup) live.getParent()).removeView(live);
                    }
                    live = null;
                    sysLine(getString(partial ? R.string.cut_partial : R.string.cut_empty));
                }});
            }
            @Override public void onSignedOut() {
                runOnUiThread(new Runnable() { @Override public void run() {
                    tick.removeCallbacks(typing);
                    Auth.clear(MainActivity.this);
                    startActivity(new Intent(MainActivity.this, SignInActivity.class));
                    finish();
                }});
            }
            @Override public void onError(final String message) {
                runOnUiThread(new Runnable() { @Override public void run() {
                    tick.removeCallbacks(typing);
                    if (live != null && (liveText == null || liveText.length() == 0)) {
                        ViewGroup parent = (ViewGroup) live.getParent();
                        if (parent != null) parent.removeView(live);
                    }
                    live = null;
                    sysLine(message);
                }});
            }
        });
    }

    /** The bubble that appears the moment he sends, so the app never looks stuck while it thinks. */
    private TextView waiting() {
        TextView t = bubble("", false);
        t.setText(R.string.working);
        t.setTextColor(getColor(R.color.muted));
        return t;
    }

    /** An image answer: the picture, its real title when there is one, and a thin caption line. */
    private void addImage(String base64, String title) {
        chatStarted();
        try {
            byte[] raw = Base64.decode(base64, Base64.DEFAULT);
            Bitmap bm = BitmapFactory.decodeByteArray(raw, 0, raw.length);
            if (bm == null) { sysLine(getString(R.string.image_failed)); return; }
            ImageView iv = new ImageView(this);
            iv.setImageBitmap(bm);
            iv.setAdjustViewBounds(true);
            iv.setMaxHeight(Ui.dp(this, 230));
            iv.setScaleType(ImageView.ScaleType.FIT_CENTER);
            iv.setBackgroundResource(R.drawable.bg_card);
            iv.setClipToOutline(false);
            LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            p.topMargin = Ui.dp(this, 10);
            msgs.addView(iv, p);
            TextView cap = new TextView(this);
            cap.setText(title != null && title.length() > 0 ? title : getString(R.string.image_caption));
            cap.setTextColor(getColor(R.color.muted));
            cap.setTextSize(11);
            cap.setGravity(Gravity.RIGHT);
            cap.setPadding(0, Ui.dp(this, 6), 0, 0);
            msgs.addView(cap);
            scroll.post(new Runnable() { @Override public void run() { scroll.fullScroll(View.FOCUS_DOWN); } });
        } catch (Exception e) { sysLine(getString(R.string.image_failed)); }
    }

    private void pickImage() {
        Intent i = new Intent(Intent.ACTION_GET_CONTENT);
        i.setType("image/*");
        startActivityForResult(Intent.createChooser(i, getString(R.string.pick_image)), 7);
    }

    @Override protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req == Voice.REQ) {
            String said = Voice.text(data);
            if (said != null && said.trim().length() > 0) { input.setText(said.trim()); input.setSelection(input.getText().length()); }
            return;
        }
        if (req != 7 || res != RESULT_OK || data == null || data.getData() == null) return;
        try {
            java.io.InputStream in = getContentResolver().openInputStream(data.getData());
            Bitmap bm = BitmapFactory.decodeStream(in);
            if (in != null) in.close();
            if (bm == null) { sysLine(getString(R.string.image_failed)); return; }
            java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
            bm.compress(Bitmap.CompressFormat.JPEG, 80, out);
            addImage(Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP), getString(R.string.image_picked));
            sysLine(getString(R.string.image_ready));
        } catch (Exception e) { sysLine(getString(R.string.image_failed)); }
    }

    private TextView bubble(String text, boolean mine) {
        chatStarted();
        TextView t = new TextView(this);
        t.setText(text);
        t.setTextSize(15);
        t.setGravity(Gravity.RIGHT);
        t.setLineSpacing(Ui.dp(this, 3), 1f);
        if (mine) {
            GradientDrawable g = new GradientDrawable();
            g.setColor(getColor(R.color.brown));
            g.setCornerRadius(Ui.dp(this, 20));
            t.setBackground(g);
            t.setTextColor(getColor(R.color.ground));
        } else {
            t.setBackgroundResource(R.drawable.bg_bubble_in);
            t.setTextColor(getColor(R.color.ink));
        }
        t.setTag("msg");
        t.setPadding(Ui.dp(this, 16), Ui.dp(this, 14), Ui.dp(this, 16), Ui.dp(this, 14));
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        p.topMargin = Ui.dp(this, 10);
        p.gravity = mine ? Gravity.RIGHT : Gravity.LEFT;
        msgs.addView(t, p);
        if (mine) {
            // The small line under his own message: the time, and «اتقرت» once the answer began.
            LinearLayout line = new LinearLayout(this);
            line.setOrientation(LinearLayout.HORIZONTAL);
            line.setGravity(Gravity.RIGHT | Gravity.CENTER_VERTICAL);
            line.setPadding(0, Ui.dp(this, 4), Ui.dp(this, 4), 0);
            ImageView tick = new ImageView(this);
            tick.setImageResource(R.drawable.ic_check);
            line.addView(tick, new LinearLayout.LayoutParams(Ui.dp(this, 12), Ui.dp(this, 12)));
            TextView r = new TextView(this);
            r.setText(clock());
            r.setTextColor(getColor(R.color.receipt));
            r.setTextSize(11);
            r.setPadding(Ui.dp(this, 5), 0, 0, 0);
            line.addView(r);
            msgs.addView(line);
            lastReceipt = r;
        }
        scroll.post(new Runnable() { @Override public void run() { scroll.fullScroll(View.FOCUS_DOWN); } });
        return t;
    }

    private void sysLine(String text) {
        TextView t = new TextView(this);
        t.setText(text);
        t.setTextSize(12);
        t.setTextColor(getColor(R.color.muted));
        t.setGravity(Gravity.CENTER);
        t.setPadding(0, Ui.dp(this, 10), 0, Ui.dp(this, 4));
        msgs.addView(t);
    }

    @Override protected void onResume() {
        super.onResume();
        checkUpdate();   // a build published while he was away shows up when he comes back
        if (Auth.prefs(this).getBoolean("freshChat", false)) {
            Auth.prefs(this).edit().putBoolean("freshChat", false).apply();
            resetChat();
        }
        if (Auth.prefs(this).getBoolean("clearChat", false)) {
            Auth.prefs(this).edit().putBoolean("clearChat", false).apply();
            resetChat();
        }
    }

    @Override public void onRequestPermissionsResult(int req, String[] perms, int[] res) {
        super.onRequestPermissionsResult(req, perms, res);
        if (req == Update.REQ_NOTIFY) checkUpdate();   // answered: the check runs once more, quietly
    }

    /** One slim line, only when a newer build is published, and never in the way. */
    private void checkUpdate() {
        Update.check(this, new Update.Got() { @Override public void on(final int code, final String link) {
            final View bar = findViewById(R.id.updateBar);
            final View rule = findViewById(R.id.updateRule);
            if (bar == null || rule == null) return;
            Update.maybeNotify(MainActivity.this, code, link);
            if (code <= Update.installed(MainActivity.this) || Update.dismissed() || link.length() == 0) {
                bar.setVisibility(View.GONE);
                rule.setVisibility(View.GONE);
                return;
            }
            bar.setVisibility(View.VISIBLE);
            rule.setVisibility(View.VISIBLE);
            bar.findViewById(R.id.updateGo).setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { Update.open(MainActivity.this, link); }
            });
            bar.findViewById(R.id.updateX).setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) {
                    Update.dismissVersion(MainActivity.this, code);
                    bar.setVisibility(View.GONE);
                    rule.setVisibility(View.GONE);
                }
            });
        }});
    }

    /** Settings can wipe the conversation on this device: the account and the login stay. */
    private void resetChat() {
        if (msgs == null) return;
        tick.removeCallbacks(typing);
        live = null;
        liveText = null;
        history.clear();
        msgs.removeAllViews();
        greetCard = null;
        inspHead = null;
        inspRow = null;
        convId = Chats.start(this);
        greeting();
        inspiration();
    }

    // ---- leaving the app ----------------------------------------------------
    // At the chat, back asks once and a second press leaves. Any other touch or key cancels the
    // question, so nothing is ever half-armed. Every other screen keeps the ordinary stack: the
    // settings screen returns to the chat, and each way into signing in returns to the chooser,
    // which is what the on-screen arrow does too.

    private long backAt;

    @Override public void onBackPressed() {
        if (side != null && side.isOpen()) { side.hide(); return; }
        long now = System.currentTimeMillis();
        if (backAt > 0 && now - backAt < 2500) {
            backAt = 0;
            super.onBackPressed();
            return;
        }
        backAt = now;
        android.widget.Toast.makeText(this, R.string.back_ask, android.widget.Toast.LENGTH_SHORT).show();
    }

    @Override public boolean dispatchTouchEvent(android.view.MotionEvent e) {
        if (e.getActionMasked() == android.view.MotionEvent.ACTION_DOWN) backAt = 0;
        return super.dispatchTouchEvent(e);
    }

    @Override public boolean dispatchKeyEvent(android.view.KeyEvent e) {
        if (e.getAction() == android.view.KeyEvent.ACTION_DOWN
            && e.getKeyCode() != android.view.KeyEvent.KEYCODE_BACK) backAt = 0;
        return super.dispatchKeyEvent(e);
    }

    /** One circle, two jobs: the microphone while the field is empty, the arrow once he types. */
    private void paintComposer() {
        View mic = findViewById(R.id.mic);
        View send = findViewById(R.id.send);
        if (mic == null || send == null || input == null) return;
        boolean typed = input.getText().toString().trim().length() > 0;
        send.setVisibility(typed ? View.VISIBLE : View.GONE);
        mic.setVisibility(!typed && Voice.available(this) ? View.VISIBLE : View.GONE);
    }

    private void toggleSearch() {
        View row = findViewById(R.id.searchRow);
        if (row == null) return;
        boolean open = row.getVisibility() != View.VISIBLE;
        row.setVisibility(open ? View.VISIBLE : View.GONE);
        EditText q = (EditText) findViewById(R.id.searchInput);
        if (q == null) return;
        if (open) q.requestFocus();
        else { q.setText(""); filter(""); }
    }

    /** Keeps the messages whose words match, hides the rest. Nothing else is touched. */
    private void filter(String words) {
        if (msgs == null) return;
        String needle = words.trim();
        for (int i = 0; i < msgs.getChildCount(); i++) {
            View v = msgs.getChildAt(i);
            if (!"msg".equals(v.getTag())) continue;
            if (needle.length() == 0) { v.setVisibility(View.VISIBLE); continue; }
            String text = v instanceof TextView ? ((TextView) v).getText().toString() : "";
            v.setVisibility(text.contains(needle) ? View.VISIBLE : View.GONE);
        }
    }

    /** Leaving the account asks once, in the app's own dialog. */
    private void askSignOut() {
        Ui.confirm(this, getString(R.string.set_signout_q), getString(R.string.set_signout_body),
            getString(R.string.set_signout), new Runnable() {
                @Override public void run() {
                    Auth.clear(MainActivity.this);
                    startActivity(new Intent(MainActivity.this, SignInActivity.class));
                    finish();
                }
            });
    }

    /** The sidebar's settled state, without the slide, so a render shows what he sees. */
    void sidebarNow(boolean open) {
        if (side == null) return;
        if (open) side.showNow(); else side.hideNow();
    }

    private static String clock() {
        java.util.Calendar c = java.util.Calendar.getInstance();
        int h = c.get(java.util.Calendar.HOUR_OF_DAY);
        int h12 = h % 12;
        if (h12 == 0) h12 = 12;
        return h12 + ":" + String.format("%02d", c.get(java.util.Calendar.MINUTE)) + " " + (h < 12 ? "ص" : "م");
    }
}
