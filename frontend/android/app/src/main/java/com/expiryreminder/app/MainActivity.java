package com.expiryreminder.app;

import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.core.view.WindowCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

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

        // Display branded deep-navy splash overlay (Option 2 logo + "Expiry Reminder") across Android 8-15
        final ViewGroup content = findViewById(android.R.id.content);
        if (content != null) {
            final View splashOverlay = getLayoutInflater().inflate(R.layout.splash_overlay, content, false);
            content.addView(splashOverlay);

            new Handler(Looper.getMainLooper()).postDelayed(() -> {
                splashOverlay.animate()
                    .alpha(0f)
                    .setDuration(250)
                    .withEndAction(() -> content.removeView(splashOverlay))
                    .start();
            }, 2000);
        }
    }
}
