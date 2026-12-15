package com.ayoub.ai;

/* loaded from: classes.dex */
public class AssistSession extends android.service.voice.VoiceInteractionSession {
    AssistSession(android.content.Context context) {
        super(context);
    }

    @Override // android.service.voice.VoiceInteractionSession
    public void onShow(android.os.Bundle bundle, int i) {
        super.onShow(bundle, i);
        try {
            android.content.Intent intent = new android.content.Intent(getContext(), (java.lang.Class<?>) com.ayoub.ai.AssistLaunch.class);
            intent.addFlags(807403520);
            getContext().startActivity(intent);
        } catch (java.lang.Throwable th) {
        }
        hide();
    }
}
