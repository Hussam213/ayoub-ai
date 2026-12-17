package com.ayoub.ai.app;

import android.app.Activity;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.text.Spannable;
import android.text.SpannableStringBuilder;
import android.text.style.BackgroundColorSpan;
import android.text.style.StyleSpan;
import android.text.style.TypefaceSpan;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * An answer, laid out the way it was written: headings, lists, quotes, code with its own colours,
 * formulas on their own line. Not a browser and not a markdown engine — the small set of shapes a
 * model actually writes, drawn with native views so the whole thing stays fast and selectable.
 */
final class Markdown {

    private static final Pattern ORDERED = Pattern.compile("^\\s*(\\d{1,2})[.)]\\s+(.*)$");
    private static final Pattern BULLET = Pattern.compile("^\\s*[-*•]\\s+(.*)$");
    private static final Pattern HEADING = Pattern.compile("^(#{1,4})\\s+(.*)$");
    private static final Pattern INLINE = Pattern.compile(
        "\\*\\*([^*]+)\\*\\*" +                        // **bold**
        "|`([^`\\n]+)`" +                                // `code`
        "|\\$([^$\\n]+)\\$" +                          // $formula$
        "|(?<![*\\w])\\*([^*\\n]+)\\*(?![*\\w])");   // *italic*

    private Markdown() { }

    /** Lays the answer out inside its bubble. */
    static void render(Activity a, LinearLayout box, String text) {
        float sp = Ui.bubbleSp(a);
        int ink = a.getColor(R.color.ink);
        int brown = a.getColor(R.color.brown);
        int quiet = a.getColor(R.color.muted);

        String[] lines = text.replace("\r", "").split("\n", -1);
        int i = 0;
        while (i < lines.length) {
            String line = lines[i];
            String trim = line.trim();

            if (trim.startsWith("```")) {
                String lang = trim.substring(3).trim();
                StringBuilder code = new StringBuilder();
                i++;
                while (i < lines.length && !lines[i].trim().startsWith("```")) {
                    code.append(lines[i]).append('\n');
                    i++;
                }
                i++;   // the closing fence
                codeBlock(a, box, code.toString(), lang, sp);
                continue;
            }

            if (trim.startsWith("$$")) {
                StringBuilder f = new StringBuilder();
                String first = trim.substring(2);
                if (first.endsWith("$$") && first.length() > 1) {
                    f.append(first, 0, first.length() - 2);
                    i++;
                } else {
                    if (first.trim().length() > 0) f.append(first).append(' ');
                    i++;
                    while (i < lines.length && !lines[i].trim().endsWith("$$")) {
                        f.append(lines[i].trim()).append(' ');
                        i++;
                    }
                    if (i < lines.length) {
                        String last = lines[i].trim();
                        f.append(last, 0, Math.max(0, last.length() - 2));
                        i++;
                    }
                }
                mathBlock(a, box, f.toString().trim(), sp);
                continue;
            }

            Matcher h = HEADING.matcher(line);
            if (h.matches()) {
                int level = h.group(1).length();
                TextView t = text(a, inline(a, h.group(2), sp));
                t.setTextSize(sp * (level == 1 ? 1.38f : level == 2 ? 1.2f : 1.08f));
                t.setTypeface(Typeface.DEFAULT_BOLD);
                t.setTextColor(brown);
                t.setPaddingRelative(0, Ui.dp(a, level == 1 ? 12 : 8), 0, Ui.dp(a, 4));
                box.addView(t);
                i++;
                continue;
            }

            Matcher o = ORDERED.matcher(line);
            if (o.matches()) {
                box.addView(listRow(a, o.group(1) + ".", o.group(2), sp, quiet, ink));
                i++;
                continue;
            }

            Matcher b = BULLET.matcher(line);
            if (b.matches()) {
                box.addView(listRow(a, "•", b.group(1), sp, quiet, ink));
                i++;
                continue;
            }

            if (trim.startsWith(">")) {
                quote(a, box, trim.replaceFirst("^>\\s*", ""), sp, quiet, ink);
                i++;
                continue;
            }

            if (trim.length() == 0) {
                View gap = new View(a);
                box.addView(gap, new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, Ui.dp(a, 6)));
                i++;
                continue;
            }

            // a paragraph: the run of plain lines until the next shape
            StringBuilder para = new StringBuilder(trim);
            i++;
            while (i < lines.length) {
                String next = lines[i].trim();
                if (next.length() == 0 || next.startsWith("```") || next.startsWith("$$")
                    || next.startsWith("#") || next.startsWith(">")
                    || BULLET.matcher(lines[i]).matches() || ORDERED.matcher(lines[i]).matches()) break;
                para.append('\n').append(next);
                i++;
            }
            TextView t = text(a, inline(a, para.toString(), sp));
            box.addView(t);
        }
    }

    // ---- blocks -------------------------------------------------------------

    private static TextView text(Activity a, CharSequence body) {
        TextView t = new TextView(a);
        t.setText(body);
        t.setTextColor(a.getColor(R.color.ink));
        t.setTextSize(Ui.bubbleSp(a));
        t.setLineSpacing(Ui.dp(a, 3), 1f);
        t.setGravity(Gravity.START);
        t.setTextIsSelectable(true);
        return t;
    }

    private static View listRow(Activity a, String marker, String body, float sp, int quiet, int ink) {
        LinearLayout row = new LinearLayout(a);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setLayoutDirection(Lang.rtl() ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
        row.setGravity(Gravity.START);
        row.setPaddingRelative(0, Ui.dp(a, 3), 0, Ui.dp(a, 3));

        TextView m = new TextView(a);
        m.setText(marker);
        m.setTextColor(quiet);
        m.setTextSize(sp * 0.92f);
        row.addView(m, new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        TextView t = new TextView(a);
        t.setText(inline(a, body, sp));
        t.setTextColor(ink);
        t.setTextSize(sp);
        t.setLineSpacing(Ui.dp(a, 3), 1f);
        t.setGravity(Gravity.START);
        t.setTextIsSelectable(true);
        LinearLayout.LayoutParams tp = new LinearLayout.LayoutParams(
            0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        tp.setMarginStart(Ui.dp(a, 8));
        row.addView(t, tp);
        return row;
    }

    private static void quote(Activity a, LinearLayout box, String body, float sp, int quiet, int ink) {
        LinearLayout row = new LinearLayout(a);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.START);
        row.setPaddingRelative(0, Ui.dp(a, 4), 0, Ui.dp(a, 4));

        View bar = new View(a);
        bar.setBackgroundColor(a.getColor(R.color.border));
        LinearLayout.LayoutParams bp = new LinearLayout.LayoutParams(Ui.dp(a, 3),
            ViewGroup.LayoutParams.MATCH_PARENT);
        bp.setMarginEnd(Ui.dp(a, 10));
        row.addView(bar, bp);

        TextView t = new TextView(a);
        t.setText(inline(a, body, sp));
        t.setTextColor(ink);
        t.setTextSize(sp);
        t.setLineSpacing(Ui.dp(a, 3), 1f);
        t.setGravity(Gravity.START);
        t.setTextIsSelectable(true);
        row.addView(t, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        box.addView(row);
    }

    /** Code, in its own white card with its colours and a way to take a copy of it. */
    private static void codeBlock(Activity a, LinearLayout box, String code, String lang, float sp) {
        LinearLayout card = new LinearLayout(a);
        card.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(a.getColor(R.color.card));
        bg.setCornerRadius(Ui.dp(a, 12));
        bg.setStroke(Ui.dp(a, 1), a.getColor(R.color.border));
        card.setBackground(bg);
        card.setPaddingRelative(Ui.dp(a, 12), Ui.dp(a, 10), Ui.dp(a, 12), Ui.dp(a, 12));

        LinearLayout head = new LinearLayout(a);
        head.setOrientation(LinearLayout.HORIZONTAL);
        head.setGravity(Gravity.END | Gravity.CENTER_VERTICAL);
        TextView tag = new TextView(a);
        tag.setText(lang.length() > 0 ? lang : "code");
        tag.setTextColor(a.getColor(R.color.muted));
        tag.setTextSize(10);
        head.addView(tag, new LinearLayout.LayoutParams(0,
            ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        final String plain = code;
        TextView copy = new TextView(a);
        copy.setText(R.string.md_copy_code);
        copy.setTextColor(a.getColor(R.color.brown));
        copy.setTextSize(10.5f);
        copy.setPaddingRelative(Ui.dp(a, 6), Ui.dp(a, 2), Ui.dp(a, 6), Ui.dp(a, 2));
        copy.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { Ui.copy(a, plain); }
        });
        head.addView(copy);
        card.addView(head);

        HorizontalScrollView sc = new HorizontalScrollView(a);
        sc.setHorizontalScrollBarEnabled(false);
        TextView codeView = new TextView(a);
        codeView.setText(Code.paint(code, a.getColor(R.color.brown), a.getColor(R.color.muted)));
        codeView.setTextColor(a.getColor(R.color.ink));
        codeView.setTextSize(sp * 0.86f);
        codeView.setTypeface(Typeface.MONOSPACE);
        codeView.setTextIsSelectable(true);
        codeView.setLineSpacing(Ui.dp(a, 3), 1f);
        sc.addView(codeView);
        card.addView(sc);

        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        p.topMargin = Ui.dp(a, 8);
        p.bottomMargin = Ui.dp(a, 8);
        box.addView(card, p);
    }

    /** A formula, on its own line, set apart from the prose so it can be read as one thing. */
    private static void mathBlock(Activity a, LinearLayout box, String formula, float sp) {
        LinearLayout card = new LinearLayout(a);
        card.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(a.getColor(R.color.bubble_in));
        bg.setCornerRadius(Ui.dp(a, 12));
        card.setBackground(bg);
        card.setPaddingRelative(Ui.dp(a, 12), Ui.dp(a, 12), Ui.dp(a, 12), Ui.dp(a, 12));
        TextView t = new TextView(a);
        t.setText(formula);
        t.setTextColor(a.getColor(R.color.ink));
        t.setTextSize(sp * 1.05f);
        t.setTypeface(Typeface.create(Typeface.SERIF, Typeface.ITALIC));
        t.setGravity(Gravity.CENTER);
        t.setTextIsSelectable(true);
        card.addView(t);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        p.topMargin = Ui.dp(a, 8);
        p.bottomMargin = Ui.dp(a, 8);
        box.addView(card, p);
    }

    // ---- inside a line ------------------------------------------------------

    /** Bold, italic, inline code and inline formulas, with their markers taken out. */
    static CharSequence inline(Activity a, String line, float sp) {
        SpannableStringBuilder out = new SpannableStringBuilder();
        Matcher m = INLINE.matcher(line);
        int last = 0;
        while (m.find()) {
            out.append(line, last, m.start());
            String body = m.group(1) != null ? m.group(1)
                : m.group(2) != null ? m.group(2)
                : m.group(3) != null ? m.group(3) : m.group(4);
            int start = out.length();
            out.append(body);
            int end = out.length();
            if (m.group(1) != null) {
                out.setSpan(new StyleSpan(Typeface.BOLD), start, end, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE);
            } else if (m.group(2) != null) {
                out.setSpan(new TypefaceSpan("monospace"), start, end, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE);
                out.setSpan(new BackgroundColorSpan(a.getColor(R.color.bubble_in)), start, end, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE);
            } else if (m.group(3) != null) {
                out.setSpan(new TypefaceSpan("monospace"), start, end, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE);
                out.setSpan(new StyleSpan(Typeface.ITALIC), start, end, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE);
            } else {
                out.setSpan(new StyleSpan(Typeface.ITALIC), start, end, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE);
            }
            last = m.end();
        }
        out.append(line, last, line.length());
        return out;
    }

}
