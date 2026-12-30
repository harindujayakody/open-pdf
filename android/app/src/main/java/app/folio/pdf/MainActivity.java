package app.folio.pdf;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(PdfExport.class);
        registerPlugin(FolioChrome.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        FolioChrome.reserveInsets((android.view.View) getBridge().getWebView().getParent());
    }
}




