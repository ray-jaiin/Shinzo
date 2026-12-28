package in.afterhours.pilot;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.*;
import android.widget.*;
import java.io.ByteArrayInputStream;
import java.util.Collections;

public final class MainActivity extends Activity {
    private static final int PICK = 16;
    private WebView web;
    private FrameLayout root;
    private LinearLayout recovery;
    private TextView notice;
    private ProgressBar progress;
    private AlertDialog prompt;
    private HttpAuthHandler challenge;
    private ValueCallback<Uri[]> picker;
    private boolean failed;

    private int dp(int value) {
        return Math.round(getResources().getDisplayMetrics().density * value);
    }

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.WHITE);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets safe = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(safe.left, safe.top, safe.right, safe.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(root);
        progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progress.setIndeterminate(true);
        root.addView(progress, new FrameLayout.LayoutParams(-1, dp(4), Gravity.TOP));
        recovery = new LinearLayout(this);
        recovery.setBackgroundColor(Color.WHITE);
        recovery.setOrientation(LinearLayout.VERTICAL);
        recovery.setGravity(Gravity.CENTER);
        recovery.setPadding(dp(26), dp(16), dp(26), dp(16));
        ImageView icon = new ImageView(this);
        icon.setImageResource(R.drawable.loop);
        recovery.addView(icon, dp(92), dp(92));
        notice = new TextView(this);
        notice.setGravity(Gravity.CENTER);
        notice.setTextSize(17);
        notice.setTextColor(Color.rgb(23,23,28));
        notice.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        recovery.addView(notice, -1, -2);
        Button again = new Button(this);
        again.setText("Open AfterHours again");
        again.setAllCaps(false);
        again.setOnClickListener(v -> launch());
        recovery.addView(again, -1, dp(58));
        root.addView(recovery, -1, -1);
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        }
        launch();
    }

    private void launch() {
        // Recovery always starts a fresh GET. Never resubmit a failed form.
        discard();
        failed = false;
        recovery.setVisibility(View.GONE);
        progress.setVisibility(View.VISIBLE);
        web = new WebView(this);
        root.addView(web, 0, new FrameLayout.LayoutParams(-1, -1));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setSafeBrowsingEnabled(true);
        s.setGeolocationEnabled(false);
        s.setUserAgentString(s.getUserAgentString() + " AfterHoursPilot/1");
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);
        web.setWebViewClient(new PilotClient());
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> result,
                                                        FileChooserParams params) {
                if (view != web || failed || !PilotSite.allowed(view.getUrl()) || picker != null ||
                    params.getMode() != FileChooserParams.MODE_OPEN) return false;
                picker = result;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType("image/*")
                    .putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"image/jpeg","image/png","image/webp"});
                try { startActivityForResult(intent, PICK); }
                catch (android.content.ActivityNotFoundException unavailable) {
                    picker = null;
                    result.onReceiveValue(null);
                }
                return true;
            }
        });
        web.loadUrl(PilotSite.START);
    }

    private final class PilotClient extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
            return !req.isForMainFrame() || !PilotSite.allowed(req.getUrl().toString());
        }
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
            String url = req.getUrl().toString();
            if (PilotSite.allowed(url) || (!req.isForMainFrame() &&
                (url.startsWith("data:image/") || url.startsWith("blob:" + PilotSite.ORIGIN + "/")))) return null;
            return new WebResourceResponse("text/plain", "UTF-8", 403, "Not allowed",
                Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
        }
        @Override public void onPageStarted(WebView v, String url, android.graphics.Bitmap icon) {
            if (v != web) return;
            if (!PilotSite.allowed(url)) {
                v.stopLoading();
                problem("This address is outside the private pilot.");
            } else if (!failed) progress.setVisibility(View.VISIBLE);
        }
        @Override public void onPageFinished(WebView v, String url) {
            if (v == web) progress.setVisibility(View.GONE);
        }
        @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
            if (v == web && r.isForMainFrame()) problem("Can’t connect to AfterHours. Check your connection and try again.");
        }
        @Override public void onReceivedHttpError(WebView v, WebResourceRequest r, WebResourceResponse response) {
            if (v == web && r.isForMainFrame() && response.getStatusCode() >= 403)
                problem("AfterHours is temporarily unavailable. Try again in a moment.");
        }
        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail detail) {
            if (v == web) { discard(); problem("The app was interrupted. Reopen your session."); }
            return true;
        }
        @Override public void onReceivedHttpAuthRequest(WebView v, HttpAuthHandler handler, String host, String realm) {
            if (web != v || failed || !PilotSite.HOST.equals(host) || !"Private pilot".equals(realm)
                    || challenge != null || isFinishing()) { handler.cancel(); return; }
            challenge = handler;
            EditText password = new EditText(MainActivity.this);
            password.setHint("Pilot password");
            password.setSingleLine(true);
            password.setSaveEnabled(false);
            password.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
            password.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
            prompt = new AlertDialog.Builder(MainActivity.this)
                .setTitle("AfterHours · Private pilot")
                .setMessage(PilotSite.HOST + "\nEnter the owner gate password. Email verification follows separately.")
                .setView(password)
                .setPositiveButton("Continue",(dialog,which)->{
                    String value = password.getText().toString();
                    password.setText("");
                    challenge = null;
                    handler.proceed("owner", value);
                }).setNegativeButton("Cancel",null).create();
            prompt.setOnDismissListener(dialog -> {
                if (challenge == handler) {
                    challenge = null;
                    handler.cancel();
                    problem("Private pilot access is required.");
                }
            });
            prompt.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
            prompt.show();
        }
    }

    @Override protected void onActivityResult(int code, int status, Intent data) {
        super.onActivityResult(code, status, data);
        if (code != PICK || picker == null) return;
        ValueCallback<Uri[]> result = picker;
        picker = null;
        Uri uri = status == RESULT_OK && data != null ? data.getData() : null;
        Uri[] chosen = null;
        try {
            if (web != null && !failed && PilotSite.allowed(web.getUrl()) && uri != null &&
                "content".equals(uri.getScheme()) && uri.getAuthority() != null &&
                !getPackageName().equals(uri.getAuthority()) &&
                checkUriPermission(uri, android.os.Process.myPid(), android.os.Process.myUid(),
                    Intent.FLAG_GRANT_READ_URI_PERMISSION) == android.content.pm.PackageManager.PERMISSION_GRANTED &&
                PilotSite.image(getContentResolver().getType(uri))) chosen = new Uri[]{uri};
        } catch (RuntimeException denied) { chosen = null; }
        if (chosen == null && uri != null)
            Toast.makeText(this, "Choose a readable JPEG, PNG or WebP image.", Toast.LENGTH_SHORT).show();
        result.onReceiveValue(chosen);
    }

    private void problem(String message) {
        failed = true;
        progress.setVisibility(View.GONE);
        if (web != null) web.setVisibility(View.INVISIBLE);
        notice.setText(message);
        recovery.setVisibility(View.VISIBLE);
    }
    private void back() {
        if (!failed && web != null && web.canGoBack()) web.goBack();
        else finish();
    }
    @Override public void onBackPressed() { back(); }
    @Override protected void onPause() {
        if (web != null) web.onPause();
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }
    private void discard() {
        if (challenge != null) { challenge.cancel(); challenge = null; }
        if (prompt != null) { prompt.dismiss(); prompt = null; }
        if (picker != null) { picker.onReceiveValue(null); picker = null; }
        if (web != null) {
            WebView old = web;
            web = null;
            root.removeView(old);
            old.destroy();
        }
    }
    @Override protected void onDestroy() { discard(); super.onDestroy(); }
}
