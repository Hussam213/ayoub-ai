package com.ayoub.ai.app;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.BitmapDrawable;
import android.view.View;

/**
 * Fogged glass chrome: the panel shows what is scrolling behind it, blurred, with a scrim on top so
 * text under it reads as a soft shape instead of competing with the icons.
 *
 * The blur is done in software on a small copy of the snapshot. That is deliberate: a RenderEffect
 * draws nothing at all on some devices, and a header that silently loses its background is worse
 * than one that blurs on the CPU. Same code on every Android version, and it can be rendered in a
 * test, which is how it was checked.
 */
final class Frost {
    private static final int DOWNSCALE = 8;      // blur on a small copy, then scale back up

    private Frost() { }

    static void apply(final View panel, final View behind) {
        if (panel == null || behind == null) return;
        panel.post(new Runnable() { @Override public void run() { refresh(panel, behind); } });
    }

    /** Redraw the fogged copy of what sits behind the panel. Called when the scroll settles. */
    static void refresh(final View panel, final View behind) {
        if (panel == null || behind == null) return;
        try {
            int w = panel.getWidth(), h = panel.getHeight();
            if (w <= 0 || h <= 0) return;
            Bitmap snap = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
            Canvas sc = new Canvas(snap);
            sc.translate(-panel.getLeft(), behind.getScrollY() - panel.getTop());
            behind.draw(sc);
            int sw = Math.max(1, w / DOWNSCALE), sh = Math.max(1, h / DOWNSCALE);
            Bitmap small = Bitmap.createScaledBitmap(snap, sw, sh, true);
            blur(small, 3);
            Bitmap big = Bitmap.createScaledBitmap(small, w, h, true);
            new Canvas(big).drawColor(panel.getContext().getColor(R.color.frost_scrim));
            panel.setBackground(new BitmapDrawable(panel.getResources(), big));
        } catch (Throwable t) {
            panel.setBackgroundResource(R.drawable.bg_frost);
        }
    }

    /** A box blur, three passes: cheap, and on a small copy it reads as real fog. */
    private static void blur(Bitmap b, int passes) {
        int w = b.getWidth(), h = b.getHeight();
        int[] px = new int[w * h];
        b.getPixels(px, 0, w, 0, 0, w, h);
        int[] out = new int[w * h];
        for (int p = 0; p < passes; p++) {
            for (int y = 0; y < h; y++) {
                for (int x = 0; x < w; x++) {
                    int r = 0, g = 0, bl = 0, n = 0;
                    for (int dy = -1; dy <= 1; dy++) {
                        int yy = y + dy;
                        if (yy < 0 || yy >= h) continue;
                        for (int dx = -1; dx <= 1; dx++) {
                            int xx = x + dx;
                            if (xx < 0 || xx >= w) continue;
                            int c = px[yy * w + xx];
                            r += (c >> 16) & 0xff; g += (c >> 8) & 0xff; bl += c & 0xff; n++;
                        }
                    }
                    out[y * w + x] = 0xff000000 | ((r / n) << 16) | ((g / n) << 8) | (bl / n);
                }
            }
            System.arraycopy(out, 0, px, 0, px.length);
        }
        b.setPixels(px, 0, w, 0, 0, w, h);
    }
}
