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
}
