import EvoriKit
import Testing

@Test func keepsFullURLs() {
    #expect(Omnibox.url(for: " https://example.com/a?b=1 ")?.absoluteString == "https://example.com/a?b=1")
}

@Test func addsSchemeToHosts() {
    #expect(Omnibox.url(for: "example.com/path")?.absoluteString == "https://example.com/path")
    #expect(Omnibox.url(for: "localhost:3000")?.absoluteString == "http://localhost:3000")
    #expect(Omnibox.url(for: "192.168.1.1")?.absoluteString == "https://192.168.1.1")
}

@Test func searchesEverythingElse() {
    #expect(Omnibox.url(for: "swift tutorials")?.absoluteString == "https://duckduckgo.com?q=swift%20tutorials")
    #expect(Omnibox.url(for: "hello")?.host == "duckduckgo.com")
    #expect(Omnibox.url(for: "   ") == nil)
}
