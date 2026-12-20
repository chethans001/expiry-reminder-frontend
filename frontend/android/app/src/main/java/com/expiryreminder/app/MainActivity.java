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
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.WindowCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    public static final String EXPIRY_CHANNEL_ID = "expiry_reminders_v2";
    private volatile boolean keepSplashOnScreen = true;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Use single native Android SplashScreen (sharp vector Option 2 logo from Frame 1, no duplicate overlay)
        SplashScreen splashScreen = SplashScreen.installSplashScreen(this);
        splashScreen.setKeepOnScreenCondition(() -> keepSplashOnScreen);

        super.onCreate(savedInstanceState);

        // Keep splash brief and smooth (~1.2s) while WebView initializes
        new Handler(Looper.getMainLooper()).postDelayed(() -> keepSplashOnScreen = false, 1200);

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
