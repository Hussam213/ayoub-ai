package com.ayoub.ai.app;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.inputmethod.EditorInfo;
import android.webkit.CookieManager;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebStorage;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.TextView;

/**
 * The in-app browser: a live page he can scroll, tap and type in, with an address field, back and
 * forward, and a way to clear everything it saved.
 *
 * Cookies and page storage are kept on disk by the WebView itself, so a site he signs into once
 * stays signed in after the app is closed. That is the point: the sign-in happens here, in his own
 * hands, and never on a server.
 */
public class BrowserActivity extends Activity {

    static final String EXTRA_URL = "url";

    private WebView page;
    private EditText bar;
    private ImageView back, forward;

    @Override protected void attachBaseContext(Context base) {
        super.attachBaseContext(Lang.wrap(base));
    }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        setContentView(R.layout.activity_browser);
        getWindow().getDecorView().setLayoutDirection(Lang.rtl() ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
        page = (WebView) findViewById(R.id.page);
        bar = (EditText) findViewById(R.id.addr);
        back = (ImageView) findViewById(R.id.back);
        forward = (ImageView) findViewById(R.id.fwd);

        WebSettings s = page.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportMultipleWindows(false);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        // Third-party cookies on: the "sign in with…" flows a portal sends you through need them.
        CookieManager cm = CookieManager.getInstance();
        cm.setAcceptCookie(true);
        cm.setAcceptThirdPartyCookies(page, true);
        page.setWebViewClient(new WebViewClient() {
            @Override public void onPageStarted(WebView v, String url, Bitmap fav) { showUrl(url); }
            @Override public void onPageFinished(WebView v, String url) { showUrl(url); paint(); }
        });
        page.setWebChromeClient(new WebChromeClient());

        back.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { if (page.canGoBack()) page.goBack(); }
        });
        forward.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { if (page.canGoForward()) page.goForward(); }
        });
        findViewById(R.id.close).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { finish(); }
        });
        // Clearing what the browser saved: cookies, page storage and the cache, in one tap.
        findViewById(R.id.clear).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                CookieManager.getInstance().removeAllCookies(null);
                CookieManager.getInstance().flush();
                WebStorage.getInstance().deleteAllData();
                page.clearCache(true);
                page.clearHistory();
                page.reload();
                android.widget.Toast.makeText(BrowserActivity.this, R.string.browser_cleared, android.widget.Toast.LENGTH_SHORT).show();
            }
        });
        bar.setOnEditorActionListener(new TextView.OnEditorActionListener() {
            @Override public boolean onEditorAction(TextView v, int action, KeyEvent e) {
                if (action == EditorInfo.IME_ACTION_GO || (e != null && e.getKeyCode() == KeyEvent.KEYCODE_ENTER)) {
                    go(bar.getText().toString().trim());
                    return true;
                }
                return false;
            }
        });

        String url = getIntent() != null ? getIntent().getStringExtra(EXTRA_URL) : null;
        // An open he asked for is a task like any other, so it goes in the list with the site and
        // the time. Once per screen: a rotation is not a second open.
        if (b == null && url != null && url.length() > 0) Tasks.log(this, url);
        if (url == null || url.length() == 0) url = "https://www.bing.com";
        go(url);
    }

    /** A typed address, or the words he typed: words become a search on a page that answers. */
    private void go(String what) {
        if (what.length() == 0) return;
        String to;
        if (what.matches("^(?i)https?://.*") || what.matches("^[\\w.-]+\\.[a-z]{2,}(/.*)?$")) {
            to = what.matches("^(?i)https?://.*") ? what : "https://" + what;
        } else {
            to = "https://www.bing.com/search?q=" + android.net.Uri.encode(what);
        }
        bar.setText(to);
        bar.setSelection(to.length());
        // Set again right before the load: the flag belongs to the page's session, not the screen.
        CookieManager.getInstance().setAcceptThirdPartyCookies(page, true);
        page.loadUrl(to);
        bar.clearFocus();
        android.view.inputmethod.InputMethodManager im =
            (android.view.inputmethod.InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
        if (im != null) im.hideSoftInputFromWindow(bar.getWindowToken(), 0);
    }

    private void showUrl(String url) {
        if (url == null) return;
        bar.setText(url);
        bar.setSelection(url.length());
        paint();
    }

    private void paint() {
        back.setAlpha(page.canGoBack() ? 1f : 0.35f);
        forward.setAlpha(page.canGoForward() ? 1f : 0.35f);
    }

    @Override public void onBackPressed() {
        if (page.canGoBack()) { page.goBack(); return; }
        super.onBackPressed();
    }

    /** Cookies are written to disk here, so closing the app does not lose a session. */
    @Override protected void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
    }

    static void open(Activity a, String url) {
        Intent i = new Intent(a, BrowserActivity.class);
        i.putExtra(EXTRA_URL, url);
        a.startActivity(i);
    }
}
