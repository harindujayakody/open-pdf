package app.folio.pdf;

import android.view.View;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "FolioChrome")
public class FolioChrome extends Plugin {
    @PluginMethod
    public void apply(PluginCall call) {
        int color = call.getBoolean("dark", false) ? 0xff111318 : 0xffffffff;
        getActivity().runOnUiThread(() -> {
            // Paint and reserve the system bars on the same surface even in older WebViews.
            View container = (View) getBridge().getWebView().getParent();
            container.setBackgroundColor(color);

            call.resolve();
        });
    }

    static void reserveInsets(View container) {
        ViewCompat.setOnApplyWindowInsetsListener(container, (view, insets) -> {
            int types = WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                | WindowInsetsCompat.Type.ime();
            Insets bars = insets.getInsets(types);
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            // Explicit zero values let the WebView clear stale safe areas after rotation.
            return new WindowInsetsCompat.Builder(insets).setInsets(types, Insets.NONE).build();
        });
        ViewCompat.requestApplyInsets(container);
    }
}
