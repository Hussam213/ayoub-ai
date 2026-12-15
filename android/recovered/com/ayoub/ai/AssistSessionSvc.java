package com.ayoub.ai;

/* loaded from: classes.dex */
public class AssistSessionSvc extends android.service.voice.VoiceInteractionSessionService {
    @Override // android.service.voice.VoiceInteractionSessionService
    public android.service.voice.VoiceInteractionSession onNewSession(android.os.Bundle bundle) {
        return new com.ayoub.ai.AssistSession(this);
    }
}
