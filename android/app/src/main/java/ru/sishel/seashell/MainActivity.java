package ru.sishel.seashell;

import android.Manifest;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Bundle;
import android.view.KeyEvent;
import android.webkit.PermissionRequest;

import androidx.annotation.NonNull;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.view.WindowCompat;

import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;

public class MainActivity extends BridgeActivity {

    private static final int REQ_RECORD_AUDIO = 7001;
    private PermissionRequest pendingMicRequest;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(VolumePagingPlugin.class);
        // Edge-to-edge: WebView под навбар — текст читалки доходит до кромки
        // (отступы контента — env(safe-area-inset-*) в CSS). Статус-бар остаётся
        // непрозрачным цветом темы; на 3-кнопочной навигации система сама даст scrim.
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        super.onCreate(savedInstanceState);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        // WebView getUserMedia() → WebChromeClient.onPermissionRequest.
        // Default impl denies; grant mic when RECORD_AUDIO permission is held,
        // otherwise ask the user and finish the WebView grant in the callback.
        getBridge().getWebView().setWebChromeClient(new MicAwareWebChromeClient(getBridge()));
    }

    /**
     * Листание EPUB кнопками громкости: когда веб-слой включил флаг
     * (VolumePagingPlugin.enabled), клавиши вместо регулировки громкости
     * шлют CustomEvent 'seashell:volumekey' на window. VOL_DOWN → следующая
     * страница, VOL_UP → предыдущая (как в FBReader по умолчанию).
     */
    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        int code = event.getKeyCode();
        boolean volumeKey = code == KeyEvent.KEYCODE_VOLUME_DOWN || code == KeyEvent.KEYCODE_VOLUME_UP;
        if (volumeKey && VolumePagingPlugin.enabled) {
            if (event.getAction() == KeyEvent.ACTION_DOWN) {
                String dir = code == KeyEvent.KEYCODE_VOLUME_UP ? "up" : "down";
                getBridge().triggerJSEvent("seashell:volumekey", "window", "{ \"dir\": \"" + dir + "\" }");
            }
            return true;
        }
        return super.dispatchKeyEvent(event);
    }

    private class MicAwareWebChromeClient extends BridgeWebChromeClient {
        MicAwareWebChromeClient(Bridge bridge) {
            super(bridge);
        }

        @Override
        public void onPermissionRequest(final PermissionRequest request) {
            boolean wantsAudio = false;
            for (String res : request.getResources()) {
                if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res)) wantsAudio = true;
            }
            if (!wantsAudio) {
                super.onPermissionRequest(request);
                return;
            }
            if (
                ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO)
                == PackageManager.PERMISSION_GRANTED
            ) {
                request.grant(request.getResources());
            } else {
                pendingMicRequest = request;
                ActivityCompat.requestPermissions(
                    MainActivity.this,
                    new String[] { Manifest.permission.RECORD_AUDIO },
                    REQ_RECORD_AUDIO
                );
            }
        }
    }

    @Override
    public void onRequestPermissionsResult(
        int requestCode,
        @NonNull String[] permissions,
        @NonNull int[] grantResults
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_RECORD_AUDIO && pendingMicRequest != null) {
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                pendingMicRequest.grant(pendingMicRequest.getResources());
            } else {
                pendingMicRequest.deny();
            }
            pendingMicRequest = null;
        }
    }
}
