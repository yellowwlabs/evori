import Foundation

public enum Omnibox {
    public static let homeURL = URL(string: "https://duckduckgo.com")!

    private static let knownSchemes: Set<String> = ["http", "https", "file", "about", "data"]

    public static func url(for input: String) -> URL? {
        let text = input.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return nil }

        if let url = URL(string: text), let scheme = url.scheme?.lowercased(), knownSchemes.contains(scheme) {
            return url
        }
        if !text.contains(" "), let host = text.split(separator: "/").first?.split(separator: ":").first,
           looksLikeHost(String(host)) {
            let scheme = host == "localhost" ? "http" : "https"
            return URL(string: "\(scheme)://\(text)")
        }
        return searchURL(for: text)
    }

    public static func searchURL(for query: String) -> URL? {
        var components = URLComponents(url: homeURL, resolvingAgainstBaseURL: false)
        components?.queryItems = [URLQueryItem(name: "q", value: query)]
        return components?.url
    }

    private static func looksLikeHost(_ host: String) -> Bool {
        if host == "localhost" { return true }
        let labels = host.split(separator: ".", omittingEmptySubsequences: false)
        guard labels.count >= 2, labels.allSatisfy({ !$0.isEmpty && !$0.hasPrefix("-") && !$0.hasSuffix("-") }) else {
            return false
        }
        if labels.count == 4, labels.allSatisfy({ UInt8($0) != nil }) { return true }
        guard let tld = labels.last else { return false }
        return tld.count >= 2 && tld.allSatisfy(\.isLetter)
    }
}
