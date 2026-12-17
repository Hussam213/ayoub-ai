package com.ayoub.ai.app;

import android.app.Activity;
import android.content.Context;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;

import java.util.ArrayList;
import java.util.Locale;

/**
 * Talking instead of typing, both ways, with the phone's own engines: nothing is recorded by us,
 * and the words are the only thing that leaves the phone. If the phone has no recogniser or no
 * Arabic voice, the app says so once instead of sitting there looking broken.
 */
final class Voice {

    interface Heard {
        void onPartial(String text);
        void onFinal(String text);
        void onQuiet();                 // listening ended without words
        void onError(String message);
    }

    private static SpeechRecognizer rec;
    private static TextToSpeech tts;
    private static boolean ttsReady;
    private static boolean ttsFailed;
    private static String speakId;
    private static Runnable afterSpeech;

    private Voice() { }

    // ---- listening ----------------------------------------------------------

    static boolean available(Activity a) {
        try { return SpeechRecognizer.isRecognitionAvailable(a); } catch (Throwable t) { return false; }
    }

    static void start(final Activity a, final Heard heard) {
        stop();
        try {
            rec = SpeechRecognizer.createSpeechRecognizer(a);
            rec.setRecognitionListener(new RecognitionListener() {
                @Override public void onReadyForSpeech(Bundle p) { }
                @Override public void onBeginningOfSpeech() { }
                @Override public void onRmsChanged(float rms) { }
                @Override public void onBufferReceived(byte[] b) { }
                @Override public void onEndOfSpeech() { }
                @Override public void onError(int code) {
                    release();
                    if (code == SpeechRecognizer.ERROR_NO_MATCH || code == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) heard.onQuiet();
                    else heard.onError(a.getString(R.string.voice_failed));
                }
                @Override public void onResults(Bundle b) {
                    String text = first(b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION));
                    release();
                    if (text.length() > 0) heard.onFinal(text); else heard.onQuiet();
                }
                @Override public void onPartialResults(Bundle b) {
                    String text = first(b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION));
                    if (text.length() > 0) heard.onPartial(text);
                }
                @Override public void onEvent(int type, Bundle p) { }
            });
            android.content.Intent i = new android.content.Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "ar-EG");
            i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
            i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
            rec.startListening(i);
        } catch (Throwable t) {
            release();
            heard.onError(a.getString(R.string.voice_failed));
        }
    }

    static void stop() {
        try { if (rec != null) { rec.stopListening(); rec.cancel(); rec.destroy(); } } catch (Throwable ignored) { }
        rec = null;
    }

    private static void release() { stop(); }

    private static String first(ArrayList<String> list) {
        return list != null && list.size() > 0 && list.get(0) != null ? list.get(0).trim() : "";
    }

    // ---- speaking -----------------------------------------------------------

    /** True while an answer is being read out, so the button can offer to stop it. */
    static boolean speaking() { return speakId != null; }

    static void say(final Activity a, final String text, final Runnable done) {
        if (text == null || text.trim().length() == 0) { if (done != null) done.run(); return; }
        hush();
        afterSpeech = done;
        if (ttsFailed) { if (done != null) done.run(); return; }
        if (tts != null && ttsReady) { speak(text); return; }
        try {
            tts = new TextToSpeech(a.getApplicationContext(), new TextToSpeech.OnInitListener() {
                @Override public void onInit(int status) {
                    if (status != TextToSpeech.SUCCESS || tts == null) {
                        ttsFailed = true;
                        if (afterSpeech != null) { Runnable r = afterSpeech; afterSpeech = null; r.run(); }
                        return;
                    }
                    int ok = tts.setLanguage(new Locale("ar"));
                    if (ok == TextToSpeech.LANG_MISSING_DATA || ok == TextToSpeech.LANG_NOT_SUPPORTED) {
                        int fallback = tts.setLanguage(Locale.getDefault());
                        if (fallback == TextToSpeech.LANG_MISSING_DATA || fallback == TextToSpeech.LANG_NOT_SUPPORTED) {
                            ttsFailed = true;
                            if (afterSpeech != null) { Runnable r = afterSpeech; afterSpeech = null; r.run(); }
                            return;
                        }
                    }
                    ttsReady = true;
                    tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                        @Override public void onStart(String id) { }
                        @Override public void onDone(String id) {
                            speakId = null;
                            if (afterSpeech != null) {
                                final Runnable r = afterSpeech;
                                afterSpeech = null;
                                a.runOnUiThread(r);
                            }
                        }
                        @Override public void onError(String id) {
                            speakId = null;
                            if (afterSpeech != null) {
                                final Runnable r = afterSpeech;
                                afterSpeech = null;
                                a.runOnUiThread(r);
                            }
                        }
                    });
                    speak(text);
                }
            });
        } catch (Throwable t) {
            ttsFailed = true;
            if (done != null) done.run();
        }
    }

    private static void speak(String text) {
        try {
            speakId = "s" + System.currentTimeMillis();
            // Reading out the markup would be noise: the words are what he wants to hear.
            String clean = text.replaceAll("```[\\s\\S]*?```", Lang.t(R.string.code_word))
                .replaceAll("[#*`>_$]", " ").replaceAll("\\s+", " ").trim();
            tts.speak(clean, TextToSpeech.QUEUE_FLUSH, null, speakId);
        } catch (Throwable t) {
            speakId = null;
        }
    }

    static void hush() {
        speakId = null;
        afterSpeech = null;
        try { if (tts != null) tts.stop(); } catch (Throwable ignored) { }
    }

    static void close() {
        hush();
        try { if (tts != null) { tts.shutdown(); tts = null; ttsReady = false; } } catch (Throwable ignored) { }
    }

    /**
     * Whether this phone has a voice at all. Asked by looking for a text-to-speech service, which
     * is the question Android 11+ requires the app to declare interest in before it will answer.
     */
    static boolean canSpeak(Context c) {
        if (ttsFailed) return false;
        try {
            android.content.Intent i = new android.content.Intent("android.intent.action.TTS_SERVICE");
            return c.getPackageManager().queryIntentServices(i, 0).size() > 0;
        } catch (Throwable t) {
            return false;
        }
    }
}
