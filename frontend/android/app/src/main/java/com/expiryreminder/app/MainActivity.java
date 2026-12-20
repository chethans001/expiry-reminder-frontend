package com.expiryreminder.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.ContentResolver;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.WindowCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    public static final String EXPIRY_CHANNEL_ID = "expiry_reminders_v2";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this);

        super.onCreate(savedInstanceState);

        // Ensure WebView content sits cleanly below the Android status bar (no overlap)
        WindowCompat.setDecorFitsSystemWindows(getWindow(), true);

        // Register Android 8+ notification channel with dedicated expiry reminder sound
        createExpiryNotificationChannel();

        // Disable pinch-to-zoom and zoom controls inside Android WebView only
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            WebSettings settings = webView.getSettings();
            settings.setSupportZoom(false);
            settings.setBuiltInZoomControls(false);
            settings.setDisplayZoomControls(false);
        }

        // Show single unified splash (large sharp vector logo + "Expiry Reminder" on #020B3B)
        final ViewGroup content = findViewById(android.R.id.content);
        if (content != null) {
            final View splashOverlay = getLayoutInflater().inflate(R.layout.splash_overlay, content, false);
            content.addView(splashOverlay);

            new Handler(Looper.getMainLooper()).postDelayed(() -> {
                if (splashOverlay.getParent() == null) {
                    return;
                }
                splashOverlay.animate()
                    .alpha(0f)
                    .setDuration(250)
                    .withEndAction(() -> {
                        if (splashOverlay.getParent() instanceof ViewGroup) {
                            ((ViewGroup) splashOverlay.getParent()).removeView(splashOverlay);
                        }
                    })
                    .start();
            }, 1500);
        }
    }

    private void createExpiryNotificationChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            return;
        }
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager == null) {
            return;
        }

        NotificationChannel channel = new NotificationChannel(
            EXPIRY_CHANNEL_ID,
            "Expiry Reminders",
            NotificationManager.IMPORTANCE_HIGH
        );
        channel.setDescription("Alerts for expiring soon, expiring today, and expired products");
        channel.enableVibration(true);

        Uri soundUri = Uri.parse(
            ContentResolver.SCHEME_ANDROID_RESOURCE + "://" + getPackageName() + "/" + R.raw.expiry_reminder_tone
        );
        AudioAttributes audioAttributes = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();
        channel.setSound(soundUri, audioAttributes);

        manager.createNotificationChannel(channel);
    }
}
