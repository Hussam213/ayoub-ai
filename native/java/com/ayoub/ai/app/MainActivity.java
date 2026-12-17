package com.ayoub.ai.app;

import android.content.Context;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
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

    @Override protected void attachBaseContext(Context base) {
        super.attachBaseContext(Lang.wrap(base));
    }
    private LinearLayout msgs;
    private ScrollView scroll;
    private EditText input;
    private final List<String[]> history = new ArrayList<String[]>();
    private TextView live;
    private StringBuilder liveText;
    private View greetCard, inspHead, inspRow;
    private Sidebar side;
    private String convId = "";
    private boolean downloading = false;     // one download at a time
    private String pendingUpdate = "";       // the link he asked for before granting the install
    /** Whether this message's files may be kept, and whether he already said no in this run. */
    private boolean storeOk = true;
    private boolean keepDeclined = false;
    private AlertDialog keepDialog;

    private long lastChunk;
    private TextView lastReceipt;
    private LinearLayout liveBox;
    private int editing = -1;
    private TextView editBar;
    private final List<Files.Att> pending = new ArrayList<Files.Att>();
    private LinearLayout attachBar;
    private boolean listening;
    private String draft = "";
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
        getWindow().getDecorView().setLayoutDirection(Lang.rtl() ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
        msgs = (LinearLayout) findViewById(R.id.msgs);
        scroll = (ScrollView) findViewById(R.id.scroll);
        input = (EditText) findViewById(R.id.input);

        findViewById(R.id.send).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { if (live != null) stopGenerating(); else send(); }
        });
        final View mic = findViewById(R.id.mic);
        if (mic != null && Voice.available(this)) {
            mic.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { toggleListening(); }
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
            @Override public void onClick(View v) { pickAttachment(); }
        });
        findViewById(R.id.newChat).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { fresh(); }
        });

        editBar = new TextView(this);
        editBar.setTextColor(getColor(R.color.muted));
        editBar.setTextSize(11);
        editBar.setGravity(Gravity.START);
        editBar.setText(R.string.md_edit_hint);
        editBar.setPaddingRelative(Ui.dp(this, 16), Ui.dp(this, 6), Ui.dp(this, 16), 0);
        editBar.setVisibility(View.GONE);
        editBar.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { endEdit(); }
        });
        ((LinearLayout) findViewById(R.id.bottom)).addView(editBar, 0);
        attachBar = new LinearLayout(this);
        attachBar.setOrientation(LinearLayout.HORIZONTAL);
        attachBar.setGravity(Gravity.START);
        attachBar.setPaddingRelative(Ui.dp(this, 12), Ui.dp(this, 6), Ui.dp(this, 12), 0);
        attachBar.setVisibility(View.GONE);
        ((LinearLayout) findViewById(R.id.bottom)).addView(attachBar, 0);

        checkUpdate();
        // The mark in the middle of the header opens the sidebar.
        side = Sidebar.attach(this, new Sidebar.Pick() {
            @Override public void onNewChat() { side.hide(); fresh(); }
            @Override public void onOpen(String id) { side.hide(); open(id); }
            @Override public void onChanged() {
                if (convId.length() == 0 || Chats.get(MainActivity.this, convId) == null) fresh();
            }
            @Override public void onVault() { side.hide(); startActivity(new Intent(MainActivity.this, VaultActivity.class)); }
            @Override public void onTasks() { side.hide(); startActivity(new Intent(MainActivity.this, TasksActivity.class)); }
            @Override public void onSettings() { side.hide(); startActivity(new Intent(MainActivity.this, SettingsActivity.class)); }
            @Override public void onAbout() { side.hide(); startActivity(new Intent(MainActivity.this, AboutActivity.class)); }
            @Override public void onSignOut() { side.hide(); askSignOut(); }
            @Override public void onVoiceMode() {
                boolean on = !voiceMode();
                setVoiceMode(on);
                side.refreshVoice();
                if (on) { side.hide(); toggleListening(); }
                else { Voice.hush(); Voice.stop(); listening = false; paintComposer(); }
            }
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
        // At rest the first message starts below the header, whatever height it takes on this
        // screen: the padding follows the measured header, not a number guessed in the layout.
        header.post(new Runnable() { @Override public void run() {
            int h = header.getHeight();
            if (h <= 0) return;
            int pad = h + Ui.dp(MainActivity.this, 14);
            if (scroll.getPaddingTop() != pad) {
                scroll.setPadding(scroll.getPaddingLeft(), pad, scroll.getPaddingRight(), scroll.getPaddingBottom());
            }
            Frost.refresh(header, scroll);
        }});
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
        pending.clear();
        renderAttachBar();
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
        pending.clear();
        renderAttachBar();
        history.clear();
        for (String[] m : c.msgs) history.add(new String[] { m[0], m[1], m.length > 3 ? m[3] : "" });
        renderHistory();
    }

    /** Greeting with the mark as the assistant's face — the logo, not an invented mascot. */
    private void greeting() {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.HORIZONTAL);
        card.setBackgroundResource(R.drawable.bg_card);
        card.setPaddingRelative(Ui.dp(this, 16), Ui.dp(this, 16), Ui.dp(this, 16), Ui.dp(this, 16));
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
        t.setGravity(Gravity.START);
        TextView s = new TextView(this);
        s.setText(R.string.greet_sub);
        s.setTextColor(getColor(R.color.muted));
        s.setTextSize(13);
        s.setGravity(Gravity.START);
        s.setLineSpacing(Ui.dp(this, 2), 1f);
        s.setPaddingRelative(0, Ui.dp(this, 6), 0, 0);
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
        head.setGravity(Gravity.START);
        head.setPaddingRelative(0, Ui.dp(this, 18), 0, Ui.dp(this, 8));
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
            card.setGravity(Gravity.START);
            card.setLineSpacing(Ui.dp(this, 2), 1f);
            card.setBackgroundResource(R.drawable.bg_card);
            card.setPaddingRelative(Ui.dp(this, 14), Ui.dp(this, 14), Ui.dp(this, 14), Ui.dp(this, 14));
            LinearLayout.LayoutParams cp = new LinearLayout.LayoutParams(Ui.dp(this, 140), ViewGroup.LayoutParams.WRAP_CONTENT);
            cp.setMarginEnd(Ui.dp(this, 10));
            strip.addView(card, cp);
            card.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { input.setText(item); input.setSelection(item.length()); }
            });
        }
        strip.setPaddingRelative(Ui.dp(this, 16), 0, 0, 0);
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
        final String typed = input.getText().toString().trim();
        if (typed.length() == 0 && pending.isEmpty()) return;
        // «افتح الموقع» is a navigation, not a sign-in and not a question: it goes straight to the
        // in-app browser. A message that also asks to sign in goes to the server instead.
        String openTo = openTarget(typed);
        if (openTo.length() > 0 && pending.isEmpty()) {
            input.setText("");
            String host = openTo.replaceAll("^https?://", "").replaceAll("/.*$", "");
            history.add(new String[] { "user", typed, "" });
            Chats.append(this, convId, "user", typed, "");
            bubble(typed, true);
            sysLine(getString(R.string.browser_opening, host));
            BrowserActivity.open(this, openTo);
            return;
        }
        final List<Files.Att> sending = new ArrayList<Files.Att>(pending);
        long need = 0;
        for (Files.Att a : sending) need += rawSize(a);
        if (need > 0 && !Keep.fits(this, need)) {
            askKeep(need, new Runnable() { @Override public void run() { deliver(typed, sending); } });
            return;
        }
        storeOk = true;
        deliver(typed, sending);
    }

    /** Room for these files? Asks him once, and deletes nothing unless he says yes. */
    private void askKeep(final long need, final Runnable after) {
        if (need > Keep.CAP) { storeOk = false; sysLine(getString(R.string.keep_too_big)); after.run(); return; }
        if (keepDeclined) { storeOk = false; after.run(); return; }
        storeOk = false;
        keepDialog = new AlertDialog.Builder(this)
            .setTitle(R.string.keep_full_title)
            .setMessage(R.string.keep_full_body)
            .setPositiveButton(R.string.keep_full_yes, new DialogInterface.OnClickListener() {
                @Override public void onClick(DialogInterface d, int w) {
                    Keep.trimTo(MainActivity.this, need);
                    storeOk = true;
                    after.run();
                }
            })
            .setNegativeButton(R.string.keep_full_no, new DialogInterface.OnClickListener() {
                @Override public void onClick(DialogInterface d, int w) {
                    keepDeclined = true;
                    storeOk = false;
                    after.run();
                }
            })
            .create();
        keepDialog.show();
    }

    /** The bytes one attachment will take on the phone. */
    private long rawSize(Files.Att a) {
        try {
            if (a.data != null && a.data.length() > 0) return a.data.length() * 3L / 4L;
            if (a.path != null && a.path.length() > 0) return new java.io.File(a.path).length();
        } catch (Exception ignored) { }
        return 0;
    }

    /** The message itself, once the room it needs is settled. */
    private void deliver(final String typed, final List<Files.Att> sending) {
        pending.clear();
        renderAttachBar();
        input.setText("");
        if (editing >= 0) { int at = editing; endEdit(); truncateTo(at); }
        // What the message says on screen, and what it carries to the server: a document's words
        // go along with it, under the file's own name.
        String shown = typed.length() > 0 ? typed
            : getString(R.string.att_default, sending.get(0).name);
        StringBuilder wire = new StringBuilder(shown);
        for (Files.Att a : sending) wire.append(Files.words(a));
        String kept = storeOk ? keepAttachments(sending) : "";
        history.add(new String[] { "user", shown, kept });
        Chats.append(this, convId, "user", shown, kept);
        bubble(shown, true);
        attachChips(sending);
        // A description of a picture is not a question: it goes to the picture maker, and the
        // answer comes back as an image instead of words.
        String wanted = sending.isEmpty() ? Draw.prompt(typed) : "";
        if (wanted.length() > 0) { draw(wanted); return; }
        stream(wire.toString(), sending);
    }

    /** Draws one picture from the words he just typed, and puts it in the chat. */
    private void draw(final String prompt) {
        final TextView note = waiting();
        note.setText(R.string.draw_waiting);
        Draw.make(this, prompt, new Draw.Got() {
            @Override public void on(final String base64, final String error) {
                runOnUiThread(new Runnable() { @Override public void run() {
                    if (liveBox != null) { msgs.removeView(liveBox); liveBox = null; }
                    live = null;
                    if (base64 == null) { sysLine(error == null ? getString(R.string.draw_failed) : error); return; }
                    addImage(base64, getString(R.string.draw_caption));
                    final byte[] data = Keep.shrink(android.util.Base64.decode(base64, android.util.Base64.DEFAULT));
                    if (data != null && !Keep.fits(MainActivity.this, data.length)) {
                        askKeep(data.length, new Runnable() { @Override public void run() { storePic(data); } });
                        return;
                    }
                    storeOk = true;
                    storePic(data);
                }});
            }
        });
    }

    /** Asks for the answer to a message that is already in the conversation. */    /** Asks for the answer to a message that is already in the conversation. */
    private void stream(final String said) {
        stream(said, null);
    }

    private void stream(final String said, final List<Files.Att> files) {
        liveText = new StringBuilder();
        live = waiting();
        paintComposer();
        lastChunk = System.currentTimeMillis();
        tick.removeCallbacks(typing);
        tick.post(typing);
        // The message itself is the last thing in the history, so the request carries the turns
        // before it plus the message: once, not twice.
        List<String[]> prior = history.size() > 0
            ? new ArrayList<String[]>(history.subList(0, history.size() - 1))
            : new ArrayList<String[]>();
        ChatClient.send(this, prior, said, files, new ChatClient.Sink() {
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
                    settle(liveText != null && liveText.length() > 0 ? liveText.toString() : null);
                }});
            }
            @Override public void onCut() {
                runOnUiThread(new Runnable() { @Override public void run() {
                    boolean partial = liveText != null && liveText.length() > 0;
                    settle(partial ? liveText.toString() : null);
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
                    settle(null);
                    sysLine(message);
                }});
            }
        });
    }

    /** The answer is over, however it ended: keep what there is, lay it out, offer the actions. */
    private void settle(String text) {
        tick.removeCallbacks(typing);
        if (text != null && text.length() > 0) {
            history.add(new String[] { "ai", text });
            Chats.append(this, convId, "ai", text);
            if (liveBox != null) {
                liveBox.removeAllViews();
                Markdown.render(this, liveBox, text);
                actions(text, true);
                if (voiceMode() && Voice.canSpeak(this)) {
                    Voice.say(this, text, new Runnable() {
                        @Override public void run() { if (voiceMode()) toggleListening(); }
                    });
                }
            }
        } else if (liveBox != null && liveBox.getParent() != null) {
            // Nothing came back: take the empty bubble away rather than leave it hanging.
            ((ViewGroup) liveBox.getParent()).removeView(liveBox);
        }
        live = null;
        liveBox = null;
        paintComposer();
    }

    /** The microphone, in the field: the words appear as he speaks, then the message goes. */
    private void toggleListening() {
        if (listening) {
            Voice.stop();
            listening = false;
            if (input.getText().length() == 0) input.setText(draft);   // his typed words come back
            paintComposer();
            return;
        }
        if (!Voice.available(this)) return;
        // The recogniser runs inside the app, so the microphone is ours to ask for — once, and
        // only when he actually presses the button.
        if (checkSelfPermission(android.Manifest.permission.RECORD_AUDIO)
            != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[] { android.Manifest.permission.RECORD_AUDIO }, 12);
            return;
        }
        startListening();
    }

    private void startListening() {
        draft = input.getText().toString();     // nothing he typed is thrown away by the microphone
        listening = true;
        input.setText("");
        paintComposer();
        Voice.start(this, new Voice.Heard() {
            @Override public void onPartial(final String text) {
                runOnUiThread(new Runnable() { @Override public void run() {
                    if (!listening) return;
                    input.setText(text);
                    input.setSelection(text.length());
                }});
            }
            @Override public void onFinal(final String text) {
                runOnUiThread(new Runnable() { @Override public void run() {
                    listening = false;
                    input.setText(text);
                    input.setSelection(text.length());
                    paintComposer();
                    if (voiceMode()) send();
                }});
            }
            @Override public void onQuiet() {
                runOnUiThread(new Runnable() { @Override public void run() {
                    listening = false;
                    if (input.getText().length() == 0) input.setText(draft);
                    paintComposer();
                }});
            }
            @Override public void onError(final String message) {
                runOnUiThread(new Runnable() { @Override public void run() {
                    listening = false;
                    if (input.getText().length() == 0) input.setText(draft);
                    paintComposer();
                    sysLine(message);
                }});
            }
        });
    }

    boolean voiceMode() {
        return Auth.prefs(this).getBoolean("voiceMode", false);
    }

    void setVoiceMode(boolean on) {
        Auth.prefs(this).edit().putBoolean("voiceMode", on).apply();
    }

    /** He pressed stop: what arrived stays, the turn ends, nothing is invented. */
    private void stopGenerating() {
        ChatClient.cancel();
        tick.removeCallbacks(typing);
        boolean partial = liveText != null && liveText.length() > 0;
        settle(partial ? liveText.toString() : null);
        sysLine(getString(partial ? R.string.md_stopped : R.string.md_stopped_empty));
    }

    // ---- what an answer can do ----------------------------------------------

    /** Copy, regenerate and share, in a quiet line under the answer they belong to. */
    private void actions(final String text, boolean canRegenerate) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Ui.other() | Gravity.CENTER_VERTICAL);
        row.setPaddingRelative(0, Ui.dp(this, 2), Ui.dp(this, 6), 0);
        // No voice on the phone means no button that promises one: the row simply is not there.
        if (Voice.canSpeak(this)) {
            final TextView speak = action(getString(R.string.voice_play), new View.OnClickListener() {
                @Override public void onClick(View v) { }
            });
            speak.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) {
                    if (Voice.speaking()) { Voice.hush(); speak.setText(R.string.voice_play); return; }
                    speak.setText(R.string.voice_stop);
                    Voice.say(MainActivity.this, text, new Runnable() {
                        @Override public void run() { speak.setText(R.string.voice_play); }
                    });
                }
            });
            row.addView(speak);
            row.addView(dot());
        }
        row.addView(action(getString(R.string.md_copy), new View.OnClickListener() {
            @Override public void onClick(View v) { Ui.copy(MainActivity.this, text); }
        }));
        if (canRegenerate) {
            row.addView(dot());
            row.addView(action(getString(R.string.md_regen), new View.OnClickListener() {
                @Override public void onClick(View v) { regenerate(); }
            }));
        }
        row.addView(dot());
        row.addView(action(getString(R.string.md_share), new View.OnClickListener() {
            @Override public void onClick(View v) {
                Intent i = new Intent(Intent.ACTION_SEND);
                i.setType("text/plain");
                i.putExtra(Intent.EXTRA_TEXT, text);
                startActivity(Intent.createChooser(i, getString(R.string.md_share_title)));
            }
        }));
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        p.gravity = Gravity.END;
        msgs.addView(row, p);
    }

    private TextView action(String label, View.OnClickListener click) {
        TextView t = new TextView(this);
        t.setText(label);
        t.setTextColor(getColor(R.color.muted));
        t.setTextSize(11);
        t.setPaddingRelative(Ui.dp(this, 4), Ui.dp(this, 6), Ui.dp(this, 4), Ui.dp(this, 6));
        t.setOnClickListener(click);
        return t;
    }

    private TextView dot() {
        TextView t = new TextView(this);
        t.setText("·");
        t.setTextColor(getColor(R.color.muted));
        t.setTextSize(11);
        t.setPaddingRelative(Ui.dp(this, 2), 0, Ui.dp(this, 2), 0);
        return t;
    }

    /** Asks the same question again, from the message that produced this answer. */
    private void regenerate() {
        if (history.size() < 2) return;
        int answer = history.size() - 1;
        if (!"ai".equals(history.get(answer)[0])) return;
        String[] said = history.get(answer - 1);
        String asked = said[1];
        List<Files.Att> again = filesFrom(said.length > 2 ? said[2] : "");
        truncateTo(answer);
        stream(asked, again.isEmpty() ? null : again);
    }

    /** Drops everything from n on, on screen and on disk, then draws what is left. */
    private void truncateTo(int n) {
        if (n < 0) n = 0;
        if (n > history.size()) n = history.size();
        List<String[]> keep = new ArrayList<String[]>(history.subList(0, n));
        history.clear();
        history.addAll(keep);
        Chats.truncate(this, convId, n);
        renderHistory();
    }

    // ---- editing one of his own messages ------------------------------------

    private void beginEdit(int index) {
        if (index < 0 || index >= history.size()) return;
        if (!"user".equals(history.get(index)[0])) return;
        editing = index;
        input.setText(history.get(index)[1]);
        input.setSelection(input.getText().length());
        input.requestFocus();
        if (editBar != null) editBar.setVisibility(View.VISIBLE);
        paintComposer();
    }

    private void endEdit() {
        editing = -1;
        if (editBar != null) editBar.setVisibility(View.GONE);
        paintComposer();
    }

    /** The whole conversation again, from the history, which is the only thing that is true. */
    private void renderHistory() {
        tick.removeCallbacks(typing);
        live = null;
        liveBox = null;
        msgs.removeAllViews();
        greetCard = null;
        inspHead = null;
        inspRow = null;
        if (history.isEmpty()) { greeting(); inspiration(); return; }
        for (int i = 0; i < history.size(); i++) {
            String[] m = history.get(i);
            boolean mine = "user".equals(m[0]);
            bubble(m[1], mine, i);
            if (m.length > 2 && m[2] != null && m[2].length() > 0) renderKept(m[2], mine);
            if (!mine && i == history.size() - 1) actions(m[1], true);
        }
        scroll.post(new Runnable() { @Override public void run() { scroll.fullScroll(View.FOCUS_DOWN); } });
    }

    /** The bubble that appears the moment he sends, so the app never looks stuck while it thinks. */
    private TextView waiting() {
        chatStarted();
        liveBox = new LinearLayout(this);
        liveBox.setOrientation(LinearLayout.VERTICAL);
        liveBox.setBackgroundResource(R.drawable.bg_bubble_in);
        liveBox.setPaddingRelative(Ui.dp(this, 16), Ui.dp(this, 14), Ui.dp(this, 16), Ui.dp(this, 14));
        liveBox.setTag("msg");
        TextView t = new TextView(this);
        t.setText(R.string.working);
        t.setTextColor(getColor(R.color.muted));
        t.setTextSize(Ui.bubbleSp(this));
        t.setGravity(Gravity.START);
        t.setTextIsSelectable(true);
        liveBox.addView(t);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        p.topMargin = Ui.dp(this, 10);
        p.gravity = Ui.other();
        msgs.addView(liveBox, p);
        scroll.post(new Runnable() { @Override public void run() { scroll.fullScroll(View.FOCUS_DOWN); } });
        return t;
    }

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
            cap.setGravity(Gravity.START);
            cap.setPaddingRelative(0, Ui.dp(this, 6), 0, 0);
            msgs.addView(cap);
            scroll.post(new Runnable() { @Override public void run() { scroll.fullScroll(View.FOCUS_DOWN); } });
        } catch (Exception e) { sysLine(getString(R.string.image_failed)); }
    }

    /** The plus opens two doors: a picture from the gallery, or a document from the phone. */
    private void pickAttachment() {
        final android.app.Dialog d = new android.app.Dialog(this);
        d.requestWindowFeature(android.view.Window.FEATURE_NO_TITLE);
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setBackgroundResource(R.drawable.bg_card);
        box.setPaddingRelative(Ui.dp(this, 18), Ui.dp(this, 14), Ui.dp(this, 18), Ui.dp(this, 12));

        TextView title = new TextView(this);
        title.setText(R.string.att_title);
        title.setTextColor(getColor(R.color.ink));
        title.setTextSize(14);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setGravity(Gravity.START);
        box.addView(title);

        TextView pic = sheetRow(getString(R.string.att_image));
        TextView doc = sheetRow(getString(R.string.att_file));
        TextView art = sheetRow(getString(R.string.draw_row));
        box.addView(pic);
        box.addView(doc);
        box.addView(art);
        d.setContentView(box);

        pic.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                d.dismiss();
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.setType("image/*");
                startActivityForResult(Intent.createChooser(i, getString(R.string.att_image)), 7);
            }
        });
        art.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                d.dismiss();
                String typed = input.getText().toString().trim();
                if (typed.length() > 0) { send(); return; }
                askDraw();
            }
        });
        doc.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                d.dismiss();
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.setType("*/*");
                i.putExtra(Intent.EXTRA_MIME_TYPES, new String[] {
                    "application/pdf",
                    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                    "text/plain", "text/markdown", "text/csv" });
                startActivityForResult(Intent.createChooser(i, getString(R.string.att_file)), 8);
            }
        });
        d.show();
    }

    /** No words in the box yet: ask what the picture should be. */
    private void askDraw() {
        final android.app.Dialog d = new android.app.Dialog(this);
        d.requestWindowFeature(android.view.Window.FEATURE_NO_TITLE);
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setBackgroundResource(R.drawable.bg_card);
        box.setPaddingRelative(Ui.dp(this, 18), Ui.dp(this, 16), Ui.dp(this, 18), Ui.dp(this, 12));
        TextView t = new TextView(this);
        t.setText(R.string.draw_ask);
        t.setTextColor(getColor(R.color.ink));
        t.setTextSize(14);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setGravity(Gravity.START);
        box.addView(t);
        final EditText e = new EditText(this);
        e.setHint(R.string.draw_hint);
        e.setTextColor(getColor(R.color.ink));
        e.setHintTextColor(getColor(R.color.muted));
        e.setTextSize(14);
        e.setGravity(Gravity.START);
        e.setBackgroundResource(R.drawable.bg_pill_white);
        e.setPaddingRelative(Ui.dp(this, 14), Ui.dp(this, 10), Ui.dp(this, 14), Ui.dp(this, 10));
        LinearLayout.LayoutParams ep = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        ep.topMargin = Ui.dp(this, 10);
        box.addView(e, ep);
        TextView go = sheetRow(getString(R.string.draw_go));
        go.setTextColor(getColor(R.color.brown));
        go.setTypeface(Typeface.DEFAULT_BOLD);
        box.addView(go);
        d.setContentView(box);
        go.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                String words = e.getText().toString().trim();
                if (words.length() < 2) return;
                d.dismiss();
                bubble(words, true);
                Chats.append(MainActivity.this, convId, "user", words);
                history.add(new String[] { "user", words });
                draw(words);
            }
        });
        d.show();
    }

    private TextView sheetRow(String label) {
        TextView t = new TextView(this);
        t.setText(label);
        t.setTextColor(getColor(R.color.ink));
        t.setTextSize(14);
        t.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
        t.setMinHeight(Ui.dp(this, 46));
        t.setClickable(true);
        return t;
    }

    /** Reads the file off the phone once, so sending it never depends on the picker still being open. */
    private void attach(final android.net.Uri uri) {
        new Thread(new Runnable() {
            @Override public void run() {
                final Files.Att a = Files.read(MainActivity.this, uri);
                runOnUiThread(new Runnable() { @Override public void run() {
                    if (a == null) { sysLine(getString(R.string.att_too_big)); return; }
                    addPending(a);
                }});
            }
        }).start();
    }

    /** Package-visible so a render can put a file on the bar without a picker. */
    void addPending(Files.Att a) {
        if (a == null) return;
        pending.add(a);
        renderAttachBar();
    }

    private void renderAttachBar() {
        if (attachBar == null) return;
        attachBar.removeAllViews();
        attachBar.setVisibility(pending.isEmpty() ? View.GONE : View.VISIBLE);
        for (final Files.Att a : pending) {
            attachBar.addView(chip(a, true));
        }
    }

    /** One attachment as a small card: the picture itself when there is one, then its name and size. */
    private View chip(final Files.Att a, boolean removable) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(getColor(R.color.bubble_in));
        bg.setCornerRadius(Ui.dp(this, 18));
        row.setBackground(bg);
        row.setPaddingRelative(Ui.dp(this, 10), Ui.dp(this, 6), Ui.dp(this, 10), Ui.dp(this, 6));

        if (a.thumb != null) {
            ImageView iv = new ImageView(this);
            iv.setImageBitmap(a.thumb);
            iv.setScaleType(ImageView.ScaleType.CENTER_CROP);
            LinearLayout.LayoutParams ip = new LinearLayout.LayoutParams(Ui.dp(this, 30), Ui.dp(this, 30));
            ip.setMarginStart(Ui.dp(this, 8));
            row.addView(iv, ip);
        } else {
            ImageView iv = new ImageView(this);
            iv.setImageResource(R.drawable.ic_note);
            LinearLayout.LayoutParams ip = new LinearLayout.LayoutParams(Ui.dp(this, 18), Ui.dp(this, 18));
            ip.setMarginStart(Ui.dp(this, 8));
            row.addView(iv, ip);
        }

        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        TextView name = new TextView(this);
        name.setText(a.name);
        name.setTextColor(getColor(R.color.ink));
        name.setTextSize(12);
        name.setMaxLines(1);
        name.setEllipsize(android.text.TextUtils.TruncateAt.END);
        name.setGravity(Gravity.START);
        col.addView(name);
        TextView meta = new TextView(this);
        meta.setText(Files.size(a.size));
        meta.setTextColor(getColor(R.color.muted));
        meta.setTextSize(10);
        meta.setGravity(Gravity.START);
        col.addView(meta);
        row.addView(col, new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        if (removable) {
            TextView x = new TextView(this);
            x.setText("✕");
            x.setTextColor(getColor(R.color.muted));
            x.setTextSize(12);
            x.setPaddingRelative(Ui.dp(this, 4), Ui.dp(this, 2), Ui.dp(this, 10), Ui.dp(this, 2));
            x.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { pending.remove(a); renderAttachBar(); }
            });
            row.addView(x);
        }
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        p.setMarginEnd(Ui.dp(this, 8));
        row.setLayoutParams(p);
        return row;
    }

    /** Copies what he sends into the app's own storage, and returns the note that goes with it. */
    private String keepAttachments(List<Files.Att> sent) {
        if (sent == null || sent.isEmpty()) return "";
        org.json.JSONArray arr = new org.json.JSONArray();
        for (Files.Att a : sent) {
            byte[] raw = null;
            try {
                if (a.data != null && a.data.length() > 0) raw = android.util.Base64.decode(a.data, android.util.Base64.DEFAULT);
                else if (a.path != null && a.path.length() > 0) raw = Keep.bytes(a.path);
            } catch (Exception ignored) { }
            String path = raw == null ? "" : Keep.save(this, convId, raw, a.name);
            a.path = path;
            try {
                org.json.JSONObject j = new org.json.JSONObject();
                j.put("k", "file");
                j.put("n", a.name);
                j.put("m", a.mime == null ? "" : a.mime);
                j.put("s", a.size);
                j.put("p", path);
                if (a.words != null && a.words.length() > 0) j.put("w", a.words.length() > 6000 ? a.words.substring(0, 6000) : a.words);
                arr.put(j);
            } catch (Exception ignored) { }
        }
        return arr.toString();
    }

    /** Notes a drawn picture in the conversation, with its copy when there was room for one. */
    private void storePic(byte[] data) {
        String kept = "";
        if (storeOk && data != null && data.length > 0) kept = picJson(Keep.save(this, convId, data, "picture.jpg"));
        Chats.append(this, convId, "assistant", getString(R.string.draw_caption), kept);
        history.add(new String[] { "assistant", getString(R.string.draw_caption), kept });
    }

    private String picJson(String path) {
        if (path == null || path.length() == 0) return "";
        try {
            org.json.JSONObject j = new org.json.JSONObject();
            j.put("k", "pic");
            j.put("p", path);
            org.json.JSONArray arr = new org.json.JSONArray();
            arr.put(j);
            return arr.toString();
        } catch (Exception e) { return ""; }
    }

    /** What was kept with a message, drawn again under it. A file that is gone is only its name. */
    private void renderKept(String json, boolean mine) {
        try {
            org.json.JSONArray arr = new org.json.JSONArray(json);
            List<Files.Att> shown = new ArrayList<Files.Att>();
            for (int i = 0; i < arr.length(); i++) {
                org.json.JSONObject j = arr.optJSONObject(i);
                if (j == null) continue;
                String kind = j.optString("k", "file");
                String path = j.optString("p", "");
                if ("pic".equals(kind)) {
                    byte[] raw = Keep.bytes(path);
                    if (raw != null) addImage(android.util.Base64.encodeToString(raw, android.util.Base64.NO_WRAP),
                        getString(R.string.draw_caption));
                    continue;
                }
                Files.Att a = new Files.Att();
                a.name = j.optString("n", "");
                a.mime = j.optString("m", "");
                a.size = j.optLong("s", 0);
                a.path = path;
                a.words = j.optString("w", "");
                a.thumb = thumbOf(path);
                shown.add(a);
            }
            if (!shown.isEmpty()) attachChips(shown);
        } catch (Exception ignored) { }
    }

    private android.graphics.Bitmap thumbOf(String path) {
        try {
            byte[] b = Keep.bytes(path);
            if (b == null) return null;
            android.graphics.BitmapFactory.Options o = new android.graphics.BitmapFactory.Options();
            o.inSampleSize = 8;
            return android.graphics.BitmapFactory.decodeByteArray(b, 0, b.length, o);
        } catch (Exception e) { return null; }
    }

    /** The files of an old message, ready to travel again when he asks for the answer once more. */
    private List<Files.Att> filesFrom(String json) {
        List<Files.Att> out = new ArrayList<Files.Att>();
        if (json == null || json.length() == 0) return out;
        try {
            org.json.JSONArray arr = new org.json.JSONArray(json);
            for (int i = 0; i < arr.length(); i++) {
                org.json.JSONObject j = arr.optJSONObject(i);
                if (j == null || !"file".equals(j.optString("k", "file"))) continue;
                Files.Att a = new Files.Att();
                a.name = j.optString("n", "");
                a.mime = j.optString("m", "");
                a.size = j.optLong("s", 0);
                a.words = j.optString("w", "");
                a.image = a.mime != null && a.mime.startsWith("image/");
                a.pdf = "application/pdf".equals(a.mime);
                byte[] raw = Keep.bytes(j.optString("p", ""));
                if (raw != null && (a.image || a.pdf)) {
                    a.data = android.util.Base64.encodeToString(raw, android.util.Base64.NO_WRAP);
                    a.size = raw.length;
                }
                if ((a.data == null || a.data.length() == 0) && (a.words == null || a.words.length() == 0)) continue;
                out.add(a);
            }
        } catch (Exception ignored) { }
        return out;
    }

    /** What the message carried, shown under it once it has been sent. */
    private void attachChips(java.util.List<Files.Att> sent) {
        if (sent == null || sent.isEmpty()) return;
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.START);
        row.setPaddingRelative(0, Ui.dp(this, 6), 0, 0);
        for (Files.Att a : sent) row.addView(chip(a, false));
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        p.gravity = Ui.own();
        msgs.addView(row, p);
    }

    @Override protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if ((req == 7 || req == 8) && res == RESULT_OK && data != null && data.getData() != null) {
            attach(data.getData());
        }
        if (req == Install.REQ_INSTALL) {
            // Back from the "install unknown apps" page: if he allowed it, the install carries on
            // by itself, with the file that was already downloaded and checked.
            if (Install.allowed(this)) {
                if (Install.hasChecked(this)) Install.open(this);
                else if (pendingUpdate.length() > 0) {
                    downloading = false;
                    View bar = findViewById(R.id.updateBar);
                    if (bar != null) bar.findViewById(R.id.updateGo).performClick();
                }
            } else {
                sysLine(getString(R.string.update_not_allowed));
            }
        }
    }

    private void bubble(String text, boolean mine) {
        bubble(text, mine, history.size() - 1);
    }

    /** One message: his own in brown with its receipt line, an answer as the answer wrote it. */
    private void bubble(String text, boolean mine, int index) {
        chatStarted();
        if (mine) mine(text, index);
        else answer(text);
    }

    private void mine(String text, final int index) {
        TextView t = new TextView(this);
        t.setText(text);
        t.setTextSize(Ui.bubbleSp(this));
        t.setGravity(Gravity.START);
        t.setLineSpacing(Ui.dp(this, 3), 1f);
        GradientDrawable g = new GradientDrawable();
        g.setColor(getColor(R.color.brown));
        g.setCornerRadius(Ui.dp(this, 20));
        t.setBackground(g);
        t.setTextColor(getColor(R.color.ground));
        t.setPaddingRelative(Ui.dp(this, 16), Ui.dp(this, 14), Ui.dp(this, 16), Ui.dp(this, 14));
        t.setTag("msg");
        t.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { beginEdit(index); }
        });
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        p.topMargin = Ui.dp(this, 10);
        p.gravity = Ui.own();
        msgs.addView(t, p);

        // The small line under his own message: the time, and «اتقرت» once the answer began.
        LinearLayout line = new LinearLayout(this);
        line.setOrientation(LinearLayout.HORIZONTAL);
        line.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
        line.setPaddingRelative(Ui.dp(this, 4), Ui.dp(this, 4), 0, 0);
        ImageView tick = new ImageView(this);
        tick.setImageResource(R.drawable.ic_check);
        line.addView(tick, new LinearLayout.LayoutParams(Ui.dp(this, 12), Ui.dp(this, 12)));
        TextView r = new TextView(this);
        r.setText(clock());
        r.setTextColor(getColor(R.color.receipt));
        r.setTextSize(11);
        r.setPaddingRelative(0, 0, Ui.dp(this, 5), 0);
        line.addView(r);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.gravity = Ui.own();
        msgs.addView(line, lp);
        lastReceipt = r;
        scroll.post(new Runnable() { @Override public void run() { scroll.fullScroll(View.FOCUS_DOWN); } });
    }

    private void answer(String text) {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setBackgroundResource(R.drawable.bg_bubble_in);
        box.setPaddingRelative(Ui.dp(this, 16), Ui.dp(this, 14), Ui.dp(this, 16), Ui.dp(this, 14));
        box.setTag("msg");
        Markdown.render(this, box, text);
        // A link in an answer opens in Aybo's own browser, not in Chrome: a page he can use, with
        // the session he already has there.
        final String link = firstLink(text);
        if (link.length() > 0) {
            box.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { BrowserActivity.open(MainActivity.this, link); }
            });
        }
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        p.topMargin = Ui.dp(this, 10);
        p.gravity = Ui.other();
        msgs.addView(box, p);
        scroll.post(new Runnable() { @Override public void run() { scroll.fullScroll(View.FOCUS_DOWN); } });
    }

    /**
     * The page an «افتح …» message asks for, or "" when it is not that kind of message.
     * A message that also asks to sign in returns "" so it keeps going to the server.
     */
    static String openTarget(String text) {
        String t = String.valueOf(text);
        if (t.length() == 0 || t.length() > 200) return "";
        boolean open = t.matches("(?is).*(افتح|افتحلي|روح|خش|open|go\\s+to|visit).*");
        // The word "login" inside a link is part of the address, not a request to sign in.
        String noLinks = t.replaceAll("(?i)https?://\\S+", " ");
        boolean signin = noLinks.matches("(?is).*(سجل|سجّل|دخول|login|log\\s?in|sign\\s?in|بحساب).*");
        if (!open || signin) return "";
        java.util.regex.Matcher m = java.util.regex.Pattern
            .compile("https?://[^\\s\"'<>)]+", java.util.regex.Pattern.CASE_INSENSITIVE).matcher(t);
        if (m.find()) return m.group();
        java.util.regex.Matcher d = java.util.regex.Pattern
            .compile("((?:[a-z0-9-]+\\.)+[a-z]{2,}(?:/[^\\s\"'<>]*)?)", java.util.regex.Pattern.CASE_INSENSITIVE).matcher(t);
        return d.find() ? "https://" + d.group(1) : "";
    }

    /** The first web address in a message, or "" when it carries none. */
    static String firstLink(String text) {
        java.util.regex.Matcher m = java.util.regex.Pattern
            .compile("https?://[^\\s\"'<>)]+", java.util.regex.Pattern.CASE_INSENSITIVE)
            .matcher(String.valueOf(text));
        return m.find() ? m.group() : "";
    }

    private void sysLine(String text) {
        TextView t = new TextView(this);
        t.setText(text);
        t.setTextSize(12);
        t.setTextColor(getColor(R.color.muted));
        t.setGravity(Gravity.CENTER);
        t.setPaddingRelative(0, Ui.dp(this, 10), 0, Ui.dp(this, 4));
        msgs.addView(t);
    }

    @Override protected void onPause() {
        super.onPause();
        Voice.stop();
        Voice.hush();
        listening = false;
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
        if (req == 12) {
            boolean ok = res != null && res.length > 0
                && res[0] == android.content.pm.PackageManager.PERMISSION_GRANTED;
            if (ok) startListening();
            else sysLine(getString(R.string.voice_failed));
        }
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
            final TextView go = (TextView) bar.findViewById(R.id.updateGo);
            final TextView label = (TextView) bar.findViewById(R.id.updateText);
            go.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) {
                    // The file comes down inside the app, and the moment it is whole and checked the
                    // installer opens by itself. No browser, no second tap.
                    if (downloading) return;
                    if (!Install.allowed(MainActivity.this)) {
                        pendingUpdate = link;
                        sysLine(getString(R.string.update_allow));
                        Install.ask(MainActivity.this);
                        return;
                    }
                    downloading = true;
                    go.setEnabled(false);
                    label.setText(getString(R.string.update_getting));
                    Install.start(MainActivity.this, link, Update.sha(), new Install.Progress() {
                        @Override public void on(final int pct) {
                            runOnUiThread(new Runnable() { @Override public void run() {
                                label.setText(pct >= 0 ? getString(R.string.update_percent, pct) : getString(R.string.update_getting));
                            }});
                        }
                        @Override public void failed(final String why) {
                            runOnUiThread(new Runnable() { @Override public void run() {
                                downloading = false;
                                go.setEnabled(true);
                                label.setText(R.string.update_line);
                                sysLine(getString(R.string.update_failed));
                            }});
                        }
                        @Override public void ready() {
                            runOnUiThread(new Runnable() { @Override public void run() {
                                downloading = false;
                                go.setEnabled(true);
                                label.setText(R.string.update_line);
                            }});
                        }
                    });
                }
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
        TextView send = (TextView) findViewById(R.id.send);
        if (mic == null || send == null || input == null) return;
        if (listening) {
            mic.setVisibility(View.VISIBLE);
            mic.setBackgroundResource(R.drawable.bg_circle_brown);
            ((ImageView) mic).setColorFilter(getColor(R.color.ground));
            send.setVisibility(View.GONE);
            return;
        }
        if (mic instanceof ImageView) ((ImageView) mic).clearColorFilter();
        mic.setBackgroundResource(R.drawable.bg_circle_white);
        if (live != null) {   // an answer is arriving: the circle is the way to stop it
            send.setText("■");
            send.setTextSize(13);
            send.setVisibility(View.VISIBLE);
            mic.setVisibility(View.GONE);
            return;
        }
        send.setText("↑");
        send.setTextSize(19);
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

    /** Test hook: the listening look, without a microphone. */
    void listeningNow(boolean on) {
        listening = on;
        paintComposer();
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
        return h12 + ":" + String.format("%02d", c.get(java.util.Calendar.MINUTE)) + " " + (h < 12 ? Lang.t(R.string.time_am) : Lang.t(R.string.time_pm));
    }
}
