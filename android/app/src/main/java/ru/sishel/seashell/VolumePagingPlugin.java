package ru.sishel.seashell;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Флаг «листать кнопками громкости». JS включает его, пока открыт EPUB-ридер;
 * MainActivity.dispatchKeyEvent читает enabled и решает, перехватывать ли клавиши.
 */
@CapacitorPlugin(name = "VolumePaging")
public class VolumePagingPlugin extends Plugin {

    static volatile boolean enabled = false;

    @PluginMethod
    public void setEnabled(PluginCall call) {
        enabled = call.getBoolean("enabled", false);
        call.resolve();
    }

    /** Не давать экрану гаснуть, пока открыта книга (FLAG_KEEP_SCREEN_ON). */
    @PluginMethod
    public void setKeepScreenOn(PluginCall call) {
        final boolean on = call.getBoolean("enabled", false);
        getActivity().runOnUiThread(() -> {
            if (on) {
                getActivity().getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            } else {
                getActivity().getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            }
            call.resolve();
        });
    }
}
