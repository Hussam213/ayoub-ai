package com.ayoub.ai.app;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.RenderEffect;
import android.graphics.RenderNode;
import android.graphics.Shader;
import android.graphics.drawable.Drawable;
import android.os.Build;
import android.view.View;

/**
 * Frosted glass chrome: the panel shows what is scrolling behind it, blurred on Android 12+ where
 * the platform can do it, and a translucent cream scrim everywhere else. The scrim is not a
 * consolation prize — it is what a Go edition phone shows, so it is designed to stand on its own.
 */
final class Frost {
    private static final int SCRIM = 0xD1FFFFFF;   // white at 82%
    private static final float RADIUS = 22f;

    static void apply(final View panel, final View behind) {
        if (panel == null || behind == null) return;
        if (Build.VERSION.SDK_INT < 31) { panel.setBackgroundResource(R.drawable.bg_frost); return; }
        panel.post(new Runnable() {
            @Override public void run() { refresh(panel, behind); }
        });
    }

    /** Redraw the blurred copy of what sits behind the panel. Cheap enough to call on scroll idle. */
    static void refresh(final View panel, final View behind) {
        if (panel == null || behind == null || Build.VERSION.SDK_INT < 31) return;
        try {
            int w = panel.getWidth(), h = panel.getHeight();
            if (w <= 0 || h <= 0) return;
            Bitmap snap = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
            Canvas sc = new Canvas(snap);
            sc.translate(-panel.getLeft(), behind.getScrollY() - panel.getTop());
            behind.draw(sc);

            RenderNode node = new RenderNode("frost");
            node.setPosition(0, 0, w, h);
            node.setRenderEffect(RenderEffect.createBlurEffect(RADIUS, RADIUS, Shader.TileMode.CLAMP));
            android.graphics.RecordingCanvas rc = node.beginRecording();
            rc.drawBitmap(snap, 0f, 0f, null);
            node.endRecording();
            panel.setBackground(new Layer(node));
        } catch (Throwable t) {
            // Any device that cannot do this keeps the scrim, which is the designed fallback.
            panel.setBackgroundResource(R.drawable.bg_frost);
        }
    }

    /** The blurred snapshot, with the cream scrim on top so text contrast never depends on content. */
    private static final class Layer extends Drawable {
        private final RenderNode node;
        Layer(RenderNode n) { node = n; }
        @Override public void draw(Canvas c) {
            c.drawRenderNode(node);
            c.drawColor(SCRIM);
        }
        @Override public void setAlpha(int alpha) { }
        @Override public void setColorFilter(android.graphics.ColorFilter cf) { }
        @Override public int getOpacity() { return android.graphics.PixelFormat.TRANSLUCENT; }
    }
}
