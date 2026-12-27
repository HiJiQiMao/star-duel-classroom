package app.starduel.classroom;

import android.app.Activity;
import android.app.ActivityManager;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.res.AssetManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Collections;
import java.util.regex.Pattern;

/** Single-screen offline classroom. No web browser, external links or server. */
public final class MainActivity extends Activity {
    private static final int SKY = 0xff101a39;
    private static final Uri ORIGIN = Uri.parse("https://appassets.androidplatform.net");
    private static final String START = ORIGIN + "/index.html";
    private static final Pattern MEDIA = Pattern.compile("/(scene|sound|silk)-[a-zA-Z0-9-]+-[a-f0-9]{16}\\.(webp|png|mp3|bin)");
    private FrameLayout root;
    private WebView game;
    private ClassroomFiles files;
    private boolean navigatingBack;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        root = new FrameLayout(this);
        root.setBackgroundColor(SKY);
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, wi) -> {
                android.graphics.Insets pad = wi.getInsets(WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(pad.left, pad.top, pad.right, pad.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
            android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        immersive();
        openGame();
    }

    @SuppressWarnings("deprecation")
    private void immersive() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController bars = getWindow().getInsetsController();
            if (bars == null) return;
            bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            bars.hide(WindowInsets.Type.systemBars());
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        }
    }

    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) immersive();
    }

    @SuppressWarnings({"deprecation", "SetJavaScriptEnabled"})
    private void openGame() {
        root.removeAllViews();
        try {
            WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0);
            game = new WebView(this);
        } catch (RuntimeException unavailable) {
            unavailable("请先在设备上启用或更新 Android 系统 WebView，再重新打开游戏。");
            return;
        }
        game.setBackgroundColor(SKY);
        // A constrained device can spend several seconds compiling the WebView
        // compositor's filters before the first touch can be dispatched.
        ActivityManager manager = getSystemService(ActivityManager.class);
        ActivityManager.MemoryInfo memory = new ActivityManager.MemoryInfo();
        manager.getMemoryInfo(memory);
        if (manager.isLowRamDevice() || memory.totalMem <= 3L * 1024 * 1024 * 1024) {
            game.setLayerType(View.LAYER_TYPE_SOFTWARE, null);
        }
        game.setSaveEnabled(false);
        game.setOverScrollMode(View.OVER_SCROLL_NEVER);
        game.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setBlockNetworkLoads(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setGeolocationEnabled(false);
        settings.setSupportZoom(false);
        settings.setTextZoom(100);
        settings.setUseWideViewPort(true);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        root.addView(game, new FrameLayout.LayoutParams(-1, -1));
        ProgressBar progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progress.setVisibility(View.GONE);
        root.addView(progress, new FrameLayout.LayoutParams(-1, -2, Gravity.TOP));
        files = new ClassroomFiles(this, progress);
        game.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> result, FileChooserParams params) {
                if (v != game || !START.equals(v.getUrl())) { result.onReceiveValue(null); return true; }
                return files.choose(result, params);
            }
        });
        game.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !request.isForMainFrame() || !START.equals(request.getUrl().toString());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return packagedAsset(request);
            }
            @Override public void onPageStarted(WebView v, String url, Bitmap icon) {
                if (v == game) files.detach();
            }
            @Override public void onPageFinished(WebView v, String url) {
                if (v != game || !START.equals(url) || !START.equals(v.getUrl())) return;
                files.attach(v, ORIGIN);
                v.evaluateJavascript("typeof HTMLDialogElement==='function' && typeof structuredClone==='function' && CSS.supports('width','1cqw')", ok -> {
                    if (v == game && !"true".equals(ok)) unavailable("设备的网页组件版本较旧。请更新 Android 系统 WebView 后再打开游戏。");
                });
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest req, WebResourceError error) {
                if (v == game && req.isForMainFrame()) unavailable("无法读取游戏文件，请确认安装包完整。");
            }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail detail) {
                if (v == game) unavailable("游戏画面中断。请关闭其他占内存的应用后重试，已保存的班级和衣橱会保留。");
                return true;
            }
        });
        game.loadUrl(START);
    }

    private WebResourceResponse packagedAsset(WebResourceRequest request) {
        Uri u = request.getUrl();
        String path = u.getEncodedPath();
        if ("GET".equals(request.getMethod()) && "https".equals(u.getScheme())
                && ORIGIN.getAuthority().equals(u.getEncodedAuthority()) && path != null && u.getQuery() == null
                && ("/index.html".equals(path) || MEDIA.matcher(path).matches())) {
            String type = path.endsWith(".webp") ? "image/webp" : path.endsWith(".png") ? "image/png"
                : path.endsWith(".mp3") ? "audio/mpeg" : path.endsWith(".html") ? "text/html" : "application/octet-stream";
            try {
                InputStream file = getAssets().open(path.substring(1), AssetManager.ACCESS_STREAMING);
                return new WebResourceResponse(type, type.equals("text/html") ? "UTF-8" : null, 200, "OK",
                    Collections.singletonMap("X-Content-Type-Options", "nosniff"), file);
            } catch (IOException missing) { /* Never fall through to a network request. */ }
        }
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    private void unavailable(String explanation) {
        releaseGame();
        LinearLayout message = new LinearLayout(this);
        message.setOrientation(LinearLayout.VERTICAL);
        message.setGravity(Gravity.CENTER);
        message.setPadding(48, 32, 48, 32);
        TextView text = new TextView(this);
        text.setText("星穹对决 · 星装觉醒\n\n" + explanation);
        text.setTextColor(Color.WHITE);
        text.setGravity(Gravity.CENTER);
        text.setTextSize(18);
        message.addView(text);
        Button retry = new Button(this);
        retry.setText("重新打开");
        retry.setOnClickListener(v -> openGame());
        message.addView(retry);
        root.addView(message, new FrameLayout.LayoutParams(-1, -1));
    }

    private void goBack() {
        if (game == null) { finish(); return; }
        if (navigatingBack) return;
        navigatingBack = true;
        game.evaluateJavascript("window.starDuelAndroid && window.starDuelAndroid.back()", handled -> {
            navigatingBack = false;
            if ("false".equals(handled)) moveTaskToBack(true);
        });
    }
    @Override @SuppressWarnings("deprecation") public void onBackPressed() { goBack(); }
    @Override protected void onActivityResult(int request, int code, Intent result) {
        super.onActivityResult(request, code, result);
        if (files != null) files.result(request, code, result);
    }
    @Override protected void onPause() {
        if (game != null) game.onPause();
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        if (game != null) game.onResume();
        immersive();
    }
    private void releaseGame() {
        if (files != null) { files.destroy(); files = null; }
        if (game == null) return;
        WebView previous = game;
        game = null;
        navigatingBack = false;
        root.removeAllViews();
        previous.destroy();
    }
    @Override protected void onDestroy() {
        releaseGame();
        super.onDestroy();
    }
}
