package com.ayoub.ai;

/* loaded from: classes.dex */
public class RecognitionSvc extends android.speech.RecognitionService {
    @Override // android.speech.RecognitionService
    protected void onStartListening(android.content.Intent intent, android.speech.RecognitionService.Callback callback) {
        try {
            callback.error(5);
        } catch (java.lang.Throwable th) {
        }
    }

    @Override // android.speech.RecognitionService
    protected void onStopListening(android.speech.RecognitionService.Callback callback) {
    }

    @Override // android.speech.RecognitionService
    protected void onCancel(android.speech.RecognitionService.Callback callback) {
    }
}
