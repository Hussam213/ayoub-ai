package com.ayoub.ai.app;

import android.text.Spannable;
import android.text.SpannableStringBuilder;
import android.text.style.StyleSpan;
import android.text.style.ForegroundColorSpan;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Colour for a block of code, in the app's own palette: keywords in the brown of the brand,
 * strings and comments in the quiet grey, numbers in the brown again. No rainbow — the point is
 * that a block of code reads as structure at a glance, not that it looks like a terminal.
 */
final class Code {

    private static final Set<String> WORDS = new HashSet<String>(Arrays.asList(
        "abstract", "as", "async", "await", "boolean", "break", "byte", "case", "catch", "char", "class",
        "const", "continue", "def", "default", "delete", "do", "double", "elif", "else", "enum", "except",
        "export", "extends", "false", "final", "finally", "float", "for", "from", "function", "global",
        "if", "implements", "import", "in", "instanceof", "int", "interface", "is", "lambda", "let",
        "long", "new", "none", "null", "or", "and", "not", "package", "pass", "private", "protected",
        "public", "raise", "return", "self", "short", "static", "super", "switch", "this", "throw",
        "throws", "true", "try", "type", "var", "void", "while", "with", "yield", "printf", "console",
        "log", "String", "System", "def", "struct", "func", "nil", "select", "range"));

    private static final Pattern TOKEN = Pattern.compile(
        "//[^\\n]*|#[^\\n]*|/\\*[\\s\\S]*?\\*/" +          // comments
        "|\"(?:\\\\.|[^\"\\\\])*\"|'(?:\\\\.|[^'\\\\])*'" +  // strings
        "|\\b\\d+(?:\\.\\d+)?\\b" +                          // numbers
        "|\\b[A-Za-z_][A-Za-z0-9_]*\\b");                    // words

    private Code() { }

    static CharSequence paint(String code, int keyword, int quiet) {
        SpannableStringBuilder out = new SpannableStringBuilder(code);
        Matcher m = TOKEN.matcher(code);
        while (m.find()) {
            String token = m.group();
            int start = m.start(), end = m.end();
            if (token.startsWith("//") || token.startsWith("#") || token.startsWith("/*")) {
                out.setSpan(new ForegroundColorSpan(quiet), start, end, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE);
                out.setSpan(new StyleSpan(android.graphics.Typeface.ITALIC), start, end, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE);
            } else if (token.startsWith("\"") || token.startsWith("'")) {
                out.setSpan(new ForegroundColorSpan(quiet), start, end, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE);
            } else if (Character.isDigit(token.charAt(0))) {
                out.setSpan(new ForegroundColorSpan(keyword), start, end, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE);
            } else if (WORDS.contains(token)) {
                out.setSpan(new ForegroundColorSpan(keyword), start, end, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE);
                out.setSpan(new StyleSpan(android.graphics.Typeface.BOLD), start, end, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE);
            }
        }
        return out;
    }
}
