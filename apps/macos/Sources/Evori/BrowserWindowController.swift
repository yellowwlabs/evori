import AppKit
import EvoriKit
import WebKit

@MainActor
final class BrowserWindowController: NSWindowController, NSWindowDelegate, WKNavigationDelegate {
    private let addressField = NSTextField()
    private let webView = WKWebView()

    init() {
        let window = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 1200, height: 800),
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered,
            defer: false
        )
        window.title = "Evori"
        window.setFrameAutosaveName("EvoriBrowserWindow")
        super.init(window: window)
        window.delegate = self

        addressField.placeholderString = "Search or enter address"
        addressField.target = self
        addressField.action = #selector(navigateToAddress)

        webView.navigationDelegate = self
        webView.allowsBackForwardNavigationGestures = true

        let stack = NSStackView(views: [addressField, webView])
        stack.orientation = .vertical
        stack.spacing = 8
        stack.edgeInsets = NSEdgeInsets(top: 8, left: 8, bottom: 0, right: 8)
        stack.setHuggingPriority(.defaultHigh, for: .vertical)
        window.contentView = stack
        window.center()

        load(Omnibox.homeURL)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not supported")
    }

    func load(_ url: URL) {
        webView.load(URLRequest(url: url))
    }

    @objc private func navigateToAddress() {
        guard let url = Omnibox.url(for: addressField.stringValue) else { return }
        load(url)
        window?.makeFirstResponder(webView)
    }

    @objc func focusAddressBar(_ sender: Any?) {
        window?.makeFirstResponder(addressField)
    }

    @objc func reload(_ sender: Any?) { webView.reload() }
    @objc func goBack(_ sender: Any?) { webView.goBack() }
    @objc func goForward(_ sender: Any?) { webView.goForward() }

    func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
        addressField.stringValue = webView.url?.absoluteString ?? ""
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        window?.title = webView.title.flatMap { $0.isEmpty ? nil : $0 } ?? "Evori"
    }
}
