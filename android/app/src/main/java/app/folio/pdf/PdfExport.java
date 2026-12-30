package app.folio.pdf;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.*;

@CapacitorPlugin(name = "PdfExport")
public class PdfExport extends Plugin {
    @PluginMethod
    public void save(PluginCall call) {
        String name = call.getString("name", "");
        String mime = name.endsWith(".png") ? "image/png" : name.endsWith(".jpg") ? "image/jpeg" :
            name.endsWith(".zip") ? "application/zip" : "application/pdf";
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(mime)
            .putExtra(Intent.EXTRA_TITLE, call.getString("name"));
        startActivityForResult(call, intent, "writeCopy");
    }

    @ActivityCallback
    private void writeCopy(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.resolve();
            return;
        }
        Uri target = result.getData().getData();
        getBridge().execute(() -> {
            try {
                File source = new File(Uri.parse(call.getString("uri")).getPath()).getCanonicalFile();
                File root = new File(getContext().getFilesDir(), "library").getCanonicalFile();
                File cache = new File(getContext().getCacheDir(), "outgoing").getCanonicalFile();
                boolean pdf = root.equals(source.getParentFile()) && source.getName().endsWith(".pdf");
                boolean image = cache.equals(source.getParentFile().getParentFile()) &&
                    source.getName().matches(".+\\.(png|jpg|zip)");
                if (!pdf && !image)
                    throw new IOException("Invalid source");
                try (InputStream in = new FileInputStream(source);
                     OutputStream out = getContext().getContentResolver().openOutputStream(target, "wt")) {
                    byte[] block = new byte[65536];
                    int n;
                    while ((n = in.read(block)) != -1) out.write(block, 0, n);
                }
                call.resolve();
            } catch (Exception e) {
                call.reject("Could not write file", e);
            }
        });
    }
}


