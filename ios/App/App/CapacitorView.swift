import SwiftUI
import Capacitor

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        FolioController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}


final class FolioController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(PdfExport())
    }
}

@objc(PdfExport)
public class PdfExport: CAPPlugin, CAPBridgedPlugin, UIDocumentPickerDelegate {
    public let identifier = "PdfExport"
    public let jsName = "PdfExport"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise)
    ]
    private var pending: CAPPluginCall?

    @objc func save(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.pending == nil, let controller = self.bridge?.viewController,
                  let raw = call.getString("uri"), let file = URL(string: raw),
                  file.isFileURL, ["pdf","jpg","png","zip"].contains(file.pathExtension),
                  file.resolvingSymlinksInPath().deletingLastPathComponent().deletingLastPathComponent()
                    .path == FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
                    .resolvingSymlinksInPath().appendingPathComponent("outgoing").path
            else { call.reject("Cannot export"); return }
            self.pending = call
            let picker = UIDocumentPickerViewController(forExporting: [file], asCopy: true)
            picker.delegate = self
            controller.present(picker, animated: true)
        }
    }
    public func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        pending?.resolve()
        pending = nil
    }
    public func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        pending?.resolve()
        pending = nil
    }
}


