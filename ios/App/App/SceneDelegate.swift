import UIKit
import WebKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = QstoryBridgeViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

/// 앱 안에 둔 플러그인을 등록하려고 기본 브리지 화면을 한 번 감싼다.
/// 새 Swift 파일을 만들면 project.pbxproj를 손봐야 해서 이 파일에 같이 둔다.
class QstoryBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(PrintPlugin())
    }
}

/// 활동 결과 내려받기용 인쇄 플러그인. WKWebView는 window.print()를 열지 못해서,
/// 웹이 만든 인쇄용 HTML을 보이지 않는 WKWebView에 그린 뒤 iOS 인쇄창을 띄운다.
/// 인쇄창의 공유 버튼에서 "파일에 저장"을 고르면 PDF로 남는다.
@objc(PrintPlugin)
class PrintPlugin: CAPPlugin, CAPBridgedPlugin, WKNavigationDelegate {
    let identifier = "PrintPlugin"
    let jsName = "QstoryPrint"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "printHtml", returnType: CAPPluginReturnPromise)
    ]
    private var printView: WKWebView?
    private var pending: (call: CAPPluginCall, name: String)?

    @objc func printHtml(_ call: CAPPluginCall) {
        guard let html = call.getString("html"), !html.isEmpty else {
            call.reject("html is required")
            return
        }
        let name = call.getString("name") ?? "qstory"
        DispatchQueue.main.async {
            let view = WKWebView(frame: CGRect(x: 0, y: 0, width: 794, height: 1123))
            view.navigationDelegate = self
            self.printView = view
            self.pending = (call, name)
            view.loadHTMLString(html, baseURL: URL(string: "https://app.qstory.ai.kr/"))
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard let pending = pending else { return }
        self.pending = nil
        let info = UIPrintInfo(dictionary: nil)
        info.outputType = .general
        info.jobName = pending.name
        let controller = UIPrintInteractionController.shared
        controller.printInfo = info
        controller.printFormatter = webView.viewPrintFormatter()
        let done: UIPrintInteractionController.CompletionHandler = { _, _, _ in self.printView = nil }
        if UIDevice.current.userInterfaceIdiom == .pad, let host = bridge?.viewController?.view {
            let rect = CGRect(x: host.bounds.midX, y: host.bounds.midY, width: 1, height: 1)
            controller.present(from: rect, in: host, animated: true, completionHandler: done)
        } else {
            controller.present(animated: true, completionHandler: done)
        }
        pending.call.resolve()
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        pending?.call.reject(error.localizedDescription)
        pending = nil
        printView = nil
    }
}
