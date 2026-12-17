package com.ayoub.ai.app;

import android.app.Activity;
import android.content.Context;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * The tasks screen: one row for each thing the assistant really did on a site — where it was,
 * what it was, how it ended, and a way to stop one that is still running.
 *
 * Every row comes from the server's log. With nothing in it the screen says so in words, and with
 * no answer from the server it says that instead: it never shows an empty frame, a spinner that
 * never lands, or a row nobody asked for.
 */
public class TasksActivity extends Activity {

    private LinearLayout box;
    private JSONArray rows;      // null until the server has said something
    private boolean failed;      // the last attempt got no answer

    @Override protected void attachBaseContext(Context base) {
        super.attachBaseContext(Lang.wrap(base));
    }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        setContentView(R.layout.activity_plain);
        getWindow().getDecorView().setLayoutDirection(Lang.rtl() ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
        Ui.back(this);
        box = (LinearLayout) findViewById(R.id.box);
        rows = Tasks.cached(this);
        paint();
        load();
    }

    private void load() {
        new Thread(new Runnable() {
            @Override public void run() {
                final JSONArray got = Tasks.list(TasksActivity.this);
                runOnUiThread(new Runnable() {
                    @Override public void run() {
                        if (isFinishing() || isDestroyed()) return;
                        if (got != null) {
                            rows = got;
                            failed = false;
                            Tasks.cache(TasksActivity.this, got);
                        } else {
                            failed = true;
                        }
                        paint();
                    }
                });
            }
        }).start();
    }

    private void paint() {
        box.removeAllViews();
        Ui.title(this, box, getString(R.string.nav_tasks));
        if (rows == null) {
            if (failed) {
                Ui.card(this, box, getString(R.string.tasks_failed), getString(R.string.tasks_failed_sub));
                TextView again = Ui.button(this, getString(R.string.tasks_retry));
                box.addView(again);
                again.setOnClickListener(new View.OnClickListener() {
                    @Override public void onClick(View v) { failed = false; paint(); load(); }
                });
            } else {
                Ui.card(this, box, getString(R.string.tasks_loading), "");
            }
            return;
        }
        if (rows.length() == 0) {
            Ui.card(this, box, getString(R.string.tasks_empty), getString(R.string.tasks_empty_sub));
            return;
        }
        for (int i = 0; i < rows.length(); i++) addRow(rows.optJSONObject(i));
    }

    private void addRow(final JSONObject o) {
        if (o == null) return;
        final String id = o.optString("id");
        String site = o.optString("site");
        String what = o.optString("what");
        String status = o.optString("status");
        String result = o.optString("result");

        LinearLayout card = Ui.card(this, box,
            site.length() > 0 ? site : getString(R.string.task_no_site),
            what.length() > 0 ? what : getString(R.string.task_no_what));
        // The site name is Latin and the row is Arabic: without this the heading alone drifts to the
        // left edge while every line under it sits on the right.
        if (Lang.rtl() && card.getChildCount() > 0 && card.getChildAt(0) instanceof TextView) {
            ((TextView) card.getChildAt(0)).setTextDirection(View.TEXT_DIRECTION_RTL);
        }

        TextView meta = new TextView(this);
        meta.setText(getString(Tasks.statusLabel(status)) + " · " + when(o.optLong("at")));
        meta.setTextSize(12);
        meta.setTextColor(getColor("running".equals(status) ? R.color.brown : R.color.muted));
        if ("running".equals(status)) meta.setTypeface(meta.getTypeface(), android.graphics.Typeface.BOLD);
        meta.setGravity(Gravity.START);
        meta.setPaddingRelative(0, Ui.dp(this, 6), 0, 0);
        card.addView(meta);

        if (result.length() > 0) {
            TextView r = new TextView(this);
            r.setText(result);
            r.setTextSize(13);
            r.setTextColor(getColor(R.color.ink));
            r.setGravity(Gravity.START);
            r.setMaxLines(4);
            r.setEllipsize(android.text.TextUtils.TruncateAt.END);
            r.setPaddingRelative(0, Ui.dp(this, 6), 0, 0);
            card.addView(r);
        }

        if (Tasks.live(status) && id.length() > 0) {
            final TextView stop = Ui.buttonQuiet(this, getString(R.string.tasks_cancel));
            stop.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) {
                    stop.setEnabled(false);
                    new Thread(new Runnable() {
                        @Override public void run() {
                            final boolean ok = Tasks.cancel(TasksActivity.this, id);
                            runOnUiThread(new Runnable() {
                                @Override public void run() {
                                    if (isFinishing() || isDestroyed()) return;
                                    stop.setEnabled(true);
                                    if (!ok) {
                                        android.widget.Toast.makeText(TasksActivity.this,
                                            R.string.tasks_cancel_failed, android.widget.Toast.LENGTH_SHORT).show();
                                    }
                                    load();
                                }
                            });
                        }
                    }).start();
                }
            });
            card.addView(stop);
        }
    }

    /** Today is a time, anything older is the day. No invented words about how long ago. */
    private String when(long at) {
        if (at <= 0) return "";
        java.util.Calendar then = java.util.Calendar.getInstance();
        then.setTimeInMillis(at);
        java.util.Calendar now = java.util.Calendar.getInstance();
        boolean today = then.get(java.util.Calendar.YEAR) == now.get(java.util.Calendar.YEAR)
            && then.get(java.util.Calendar.DAY_OF_YEAR) == now.get(java.util.Calendar.DAY_OF_YEAR);
        String pattern = today ? "HH:mm" : "d/M HH:mm";
        return new SimpleDateFormat(pattern, Locale.US).format(new Date(at));
    }
}
