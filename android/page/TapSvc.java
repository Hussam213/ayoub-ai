package com.ayoub.ai;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.GestureDescription;
import android.graphics.Path;
import android.graphics.Rect;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;

import java.util.ArrayList;
import java.util.List;

/**
 * Reading and tapping the screen the way a person does: the accessibility tree, and a real tap.
 *
 * The page work used to inject JavaScript into a React page inside the app's own WebView, and a
 * synthetic click is not what such a page listens to. This service sees the active window -- the
 * real browser -- lists what can be pressed, and taps it with a gesture, which is the same input
 * path a finger uses. Nothing here invents a result: every action reports what it actually did.
 */
public class TapSvc extends AccessibilityService {
    private static volatile TapSvc live = null;

    @Override public void onServiceConnected() { live = this; }

    @Override public void onAccessibilityEvent(AccessibilityEvent event) { }

    @Override public void onInterrupt() { }

    @Override public void onDestroy() { if (live == this) live = null; super.onDestroy(); }

    public static boolean ready() { return live != null; }

    /** Whether the service is on, from what Android recorded — not from one hardcoded string. */
    public static boolean ready(android.content.Context c) {
        if (live != null) return true;               // connected at least once: proof it is on
        String st = status(c);
        return st.indexOf("list=true") >= 0 || st.indexOf("settings=true") >= 0;
    }

    /** The exact comparison, for the log: a mismatch must be visible, never silent. */
    public static String status(android.content.Context c) {
        boolean isLive = live != null;
        String pkg = "";
        try { pkg = c.getPackageName(); } catch (Throwable t) { }
        String want = pkg + "/com.ayoub.ai.TapSvc";
        String settings = "";
        try {
            settings = android.provider.Settings.Secure.getString(c.getContentResolver(),
                    android.provider.Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
        } catch (Throwable t) { }
        boolean inSettings = settings != null && settings.toLowerCase().contains(want.toLowerCase());
        boolean inList = false;
        try {
            android.view.accessibility.AccessibilityManager am =
                (android.view.accessibility.AccessibilityManager) c.getSystemService(android.content.Context.ACCESSIBILITY_SERVICE);
            java.util.List<android.accessibilityservice.AccessibilityServiceInfo> on =
                am.getEnabledAccessibilityServiceList(android.accessibilityservice.AccessibilityServiceInfo.FEEDBACK_ALL_MASK);
            for (int i = 0; i < on.size(); i++) {
                String id = on.get(i).getId();
                if (id != null && id.toLowerCase().startsWith((pkg + "/").toLowerCase())) inList = true;
            }
        } catch (Throwable t) { }
        return "live=" + isLive + " list=" + inList + " settings=" + inSettings
            + " want=" + want + " has=" + (settings == null ? "" : settings.replace('\n', ' '));
    }

    /** Every pressable thing on screen, one per line: index, what it says, and where it is. */
    public static String dump() {
        TapSvc s = live;
        if (s == null) return "service=off";
        try {
            AccessibilityNodeInfo root = s.getRootInActiveWindow();
            if (root == null) return "service=on root=none";
            List<String> out = new ArrayList<String>();
            walk(root, out, 0);
            StringBuilder b = new StringBuilder();
            b.append("service=on nodes=").append(out.size()).append('\n');
            for (int i = 0; i < out.size() && i < 120; i++) b.append(out.get(i)).append('\n');
            return b.toString();
        } catch (Throwable t) {
            return "service=on err=" + t.getClass().getSimpleName();
        }
    }

    private static void walk(AccessibilityNodeInfo n, List<String> out, int depth) {
        if (n == null || depth > 24 || out.size() >= 200) return;
        try {
            CharSequence txt = n.getText();
            CharSequence desc = n.getContentDescription();
            String label = (txt != null ? txt.toString() : (desc != null ? desc.toString() : "")).replace('\n', ' ').trim();
            boolean clickable = n.isClickable();
            if (label.length() > 0 || clickable) {
                Rect r = new Rect();
                n.getBoundsInScreen(r);
                String kind = clickable ? "button" : (n.getClassName() == null ? "node" : n.getClassName().toString());
                if (kind.indexOf("EditText") >= 0) kind = "field";
                out.add(out.size() + "|" + kind + "|" + label.substring(0, Math.min(70, label.length()))
                        + "|" + r.left + "," + r.top + "," + r.right + "," + r.bottom + "|clickable=" + (clickable ? 1 : 0));
            }
            for (int i = 0; i < n.getChildCount(); i++) walk(n.getChild(i), out, depth + 1);
        } catch (Throwable t) { }
    }

    /** The node at that index from the last dump, found again and pressed for real. */
    public static String tap(int index) {
        TapSvc s = live;
        if (s == null) return "service=off";
        try {
            AccessibilityNodeInfo root = s.getRootInActiveWindow();
            if (root == null) return "root=none";
            List<AccessibilityNodeInfo> found = new ArrayList<AccessibilityNodeInfo>();
            collect(root, found, 0);
            if (index < 0 || index >= found.size()) return "no-node index=" + index + " of " + found.size();
            AccessibilityNodeInfo n = found.get(index);
            Rect r = new Rect();
            n.getBoundsInScreen(r);
            boolean clicked = false;
            try { clicked = n.performAction(AccessibilityNodeInfo.ACTION_CLICK); } catch (Throwable t) { }
            if (!clicked) {
                AccessibilityNodeInfo p = n;
                for (int i = 0; i < 5 && p != null && !clicked; i++) {
                    p = p.getParent();
                    if (p != null && p.isClickable()) { try { clicked = p.performAction(AccessibilityNodeInfo.ACTION_CLICK); } catch (Throwable t) { } }
                }
            }
            if (!clicked) clicked = tapAt((r.left + r.right) / 2, (r.top + r.bottom) / 2);
            return "tapped=" + (clicked ? 1 : 0) + " at=" + r.left + "," + r.top + "," + r.right + "," + r.bottom;
        } catch (Throwable t) {
            return "err=" + t.getClass().getSimpleName();
        }
    }

    /** Set the text on a node itself: the same route the tap uses, not a WebView field. */
    public static String type(int index, String value) {
        TapSvc s = live;
        if (s == null) return "service=off";
        try {
            AccessibilityNodeInfo root = s.getRootInActiveWindow();
            if (root == null) return "root=none";
            List<AccessibilityNodeInfo> found = new ArrayList<AccessibilityNodeInfo>();
            collect(root, found, 0);
            if (index < 0 || index >= found.size()) return "no-node index=" + index + " of " + found.size();
            AccessibilityNodeInfo n = found.get(index);
            boolean ok = false;
            try {
                android.os.Bundle b = new android.os.Bundle();
                b.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, value == null ? "" : value);
                ok = n.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, b);
            } catch (Throwable t) { }
            if (!ok) {
                try { n.performAction(AccessibilityNodeInfo.ACTION_FOCUS); } catch (Throwable t) { }
                try {
                    android.os.Bundle b2 = new android.os.Bundle();
                    b2.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, value == null ? "" : value);
                    ok = n.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, b2);
                } catch (Throwable t) { }
            }
            return "typed=" + (ok ? 1 : 0) + " index=" + index + " len=" + (value == null ? 0 : value.length());
        } catch (Throwable t) { return "err=" + t.getClass().getSimpleName(); }
    }

    private static void collect(AccessibilityNodeInfo n, List<AccessibilityNodeInfo> out, int depth) {
        if (n == null || depth > 24 || out.size() >= 200) return;
        try {
            CharSequence txt = n.getText();
            CharSequence desc = n.getContentDescription();
            String label = (txt != null ? txt.toString() : (desc != null ? desc.toString() : "")).replace('\n', ' ').trim();
            if (label.length() > 0 || n.isClickable()) out.add(n);
            for (int i = 0; i < n.getChildCount(); i++) collect(n.getChild(i), out, depth + 1);
        } catch (Throwable t) { }
    }

    /** A real tap at a point, which is what a finger sends. */
    private static boolean tapAt(int x, int y) {
        TapSvc s = live;
        if (s == null) return false;
        try {
            Path p = new Path();
            p.moveTo(x, y);
            GestureDescription.StrokeDescription stroke = new GestureDescription.StrokeDescription(p, 0, 60);
            GestureDescription.Builder b = new GestureDescription.Builder();
            b.addStroke(stroke);
            return s.dispatchGesture(b.build(), null, null);
        } catch (Throwable t) { return false; }
    }
}
