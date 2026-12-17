package com.ayoub.ai.app;

import android.app.Activity;
import android.content.Intent;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;

import java.util.ArrayList;

/**
 * Talking instead of typing: the phone's own recogniser, so nothing is recorded by us and no audio
 * leaves the device except the text he chooses to send. If the phone has no recogniser, the button
 * is not shown at all rather than sitting there failing.
 */
final class Voice {
    static final int REQ = 11;

    static boolean available(Activity a) {
        try { return SpeechRecognizer.isRecognitionAvailable(a); } catch (Throwable t) { return false; }
    }

    static void listen(Activity a) {
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "ar-EG");
        i.putExtra(RecognizerIntent.EXTRA_PROMPT, a.getString(R.string.voice_prompt));
        try { a.startActivityForResult(i, REQ); } catch (Throwable t) { }
    }

    static String text(Intent data) {
        if (data == null) return "";
        ArrayList<String> r = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
        return r != null && r.size() > 0 ? r.get(0) : "";
    }
}
