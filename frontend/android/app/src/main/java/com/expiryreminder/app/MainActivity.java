package com.expiryreminder.app;

import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.ViewTreeObserver;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.core.view.WindowCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private boolean keepSplashOnScreen = true;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Ensure WebView content sits cleanly below the Android status bar (no overlap)
        WindowCompat.setDecorFitsSystemWindows(getWindow(), true);

        // Disable pinch-to-zoom and zoom controls inside Android WebView only
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            WebSettings settings = webView.getSettings();
            settings.setSupportZoom(false);
            settings.setBuiltInZoomControls(false);
            settings.setDisplayZoomControls(false);
        }

        // Keep the branded splash screen visible for ~2 seconds on launch
        new Handler(Looper.getMainLooper()).postDelayed(() -> keepSplashOnScreen = false, 2000);

        final View content = findViewById(android.R.id.content);
        if (content != null) {
            content.getViewTreeObserver().addOnPreDrawListener(new ViewTreeObserver.OnPreDrawListener() {
                @Override
                public boolean onPreDraw() {
                    if (keepSplashOnScreen) {
                        return false;
                    }
                    content.getViewTreeObserver().removeOnPreDrawListener(this);
                    return true;
                }
            });
        }
    }
}
