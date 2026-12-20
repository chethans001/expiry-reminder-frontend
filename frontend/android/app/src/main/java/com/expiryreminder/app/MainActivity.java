package com.expiryreminder.app;

import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.ViewTreeObserver;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private boolean keepSplashOnScreen = true;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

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
