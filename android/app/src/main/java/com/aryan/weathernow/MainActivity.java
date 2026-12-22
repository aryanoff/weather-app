package com.aryan.weathernow;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.core.app.NotificationCompat;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this);
        registerPlugin(SystemSoundPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        createWeatherNotificationChannels();
    }

    /**
     * Registers all 6 Weather Now notification channels upfront (API 26+) so every
     * channel uses USAGE_NOTIFICATION with the single shared R.raw.notification sound
     * and distinct importance / vibration patterns.
     */
    private void createWeatherNotificationChannels() {
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm == null) return;

        Uri soundUri = Uri.parse("android.resource://" + getPackageName() + "/" + R.raw.notification);
        AudioAttributes attrs = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();

        registerChannel(nm, "weather_rain_v1", "Rain Alerts",
            "Model-based rain chance alerts for your active location.",
            NotificationManager.IMPORTANCE_HIGH, soundUri, attrs, new long[]{0, 140, 90, 140});

        registerChannel(nm, "weather_uv_v1", "UV Index Alerts",
            "High peak UV reminders from daily forecast data.",
            NotificationManager.IMPORTANCE_DEFAULT, soundUri, attrs, new long[]{0, 120});

        registerChannel(nm, "weather_insights_v1", "Forecast Insights",
            "Wind gusts, elevated AQI, and notable temperature shifts.",
            NotificationManager.IMPORTANCE_DEFAULT, soundUri, attrs, new long[]{0, 120});

        registerChannel(nm, "weather_daily_v1", "Daily Weather Digest",
            "Scheduled daily summary from cached Open-Meteo forecast.",
            NotificationManager.IMPORTANCE_DEFAULT, soundUri, attrs, null);

        registerChannel(nm, "weather_thunder_v1", "Thunderstorm Alerts",
            "Model-based storm alerts (not official government warnings).",
            NotificationManager.IMPORTANCE_HIGH, soundUri, attrs, new long[]{0, 200, 100, 200});

        registerChannel(nm, "weather_severe_v1", "Severe Weather Warnings",
            "Reserved for future official severe-weather push feeds.",
            NotificationManager.IMPORTANCE_HIGH, soundUri, attrs, new long[]{0, 220, 100, 220, 100, 220});
    }

    private void registerChannel(
        NotificationManager nm,
        String id,
        String name,
        String description,
        int importance,
        Uri soundUri,
        AudioAttributes attrs,
        long[] vibrationPattern
    ) {
        if (nm.getNotificationChannel(id) != null) return;
        NotificationChannel ch = new NotificationChannel(id, name, importance);
        ch.setDescription(description);
        ch.setLockscreenVisibility(NotificationCompat.VISIBILITY_PUBLIC);
        ch.setSound(soundUri, attrs);
        if (vibrationPattern != null) {
            ch.enableVibration(true);
            ch.setVibrationPattern(vibrationPattern);
        } else {
            ch.enableVibration(false);
        }
        nm.createNotificationChannel(ch);
    }
}
