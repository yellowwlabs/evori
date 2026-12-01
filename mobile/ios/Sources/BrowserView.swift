import EvoriKit
import SwiftUI
import WebKit

struct BrowserView: View {
    @State private var page = WebPage()
    @State private var address = ""
    @FocusState private var addressFocused: Bool

    var body: some View {
        VStack(spacing: 0) {
            WebView(page)
            HStack(spacing: 12) {
                Button("Back", systemImage: "chevron.backward") { go(page.backForwardList.backList.last) }
                    .disabled(page.backForwardList.backList.isEmpty)
                Button("Forward", systemImage: "chevron.forward") { go(page.backForwardList.forwardList.first) }
                    .disabled(page.backForwardList.forwardList.isEmpty)
                TextField("Search or enter address", text: $address)
                    .textFieldStyle(.roundedBorder)
                    .keyboardType(.webSearch)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .focused($addressFocused)
                    .onSubmit(navigate)
                Button("Reload", systemImage: "arrow.clockwise") { page.reload() }
            }
            .labelStyle(.iconOnly)
            .padding()
        }
        .onAppear { page.load(URLRequest(url: Omnibox.homeURL)) }
        .onChange(of: page.url) { _, url in
            if !addressFocused { address = url?.absoluteString ?? "" }
        }
    }

    private func navigate() {
        guard let url = Omnibox.url(for: address) else { return }
        page.load(URLRequest(url: url))
    }

    private func go(_ item: WebPage.BackForwardList.Item?) {
        if let item { page.load(item) }
    }
}
