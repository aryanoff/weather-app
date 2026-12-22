package com.aryan.weathernow;

import android.content.Context;
import android.media.AudioManager;
import android.view.SoundEffectConstants;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Minimal native Android system UI sound bridge using AudioManager.playSoundEffect().
 * Automatically respects device Touch Sounds setting, ringer/silent mode, and DND.
 * Requires zero bundled UI audio assets and zero extra Android permissions.
 */
@CapacitorPlugin(name = "SystemSound")
public class SystemSoundPlugin extends Plugin {

    private AudioManager getAudioManager() {
        Context ctx = getContext();
        return ctx == null ? null : (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
    }

    @PluginMethod
    public void playClick(PluginCall call) {
        AudioManager am = getAudioManager();
        if (am != null) {
            getBridge().executeOnMainThread(() -> am.playSoundEffect(SoundEffectConstants.CLICK));
        }
        call.resolve();
    }

    @PluginMethod
    public void playNav(PluginCall call) {
        AudioManager am = getAudioManager();
        String direction = call.getString("direction", "right");
        int effect = "left".equalsIgnoreCase(direction)
            ? SoundEffectConstants.NAVIGATION_LEFT
            : SoundEffectConstants.NAVIGATION_RIGHT;
        if (am != null) {
            getBridge().executeOnMainThread(() -> am.playSoundEffect(effect));
        }
        call.resolve();
    }
}
