package com.evori.android;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

import org.junit.Test;

public class OmniboxTest {
    @Test
    public void keepsFullUrls() {
        assertEquals("https://example.com/a?b=1", Omnibox.urlFor(" https://example.com/a?b=1 "));
    }

    @Test
    public void addsSchemeToHosts() {
        assertEquals("https://example.com/path", Omnibox.urlFor("example.com/path"));
        assertEquals("http://localhost:3000", Omnibox.urlFor("localhost:3000"));
        assertEquals("https://192.168.1.1", Omnibox.urlFor("192.168.1.1"));
    }

    @Test
    public void searchesEverythingElse() {
        assertEquals("https://duckduckgo.com?q=swift%20tutorials", Omnibox.urlFor("swift tutorials"));
        assertEquals("https://duckduckgo.com?q=hello", Omnibox.urlFor("hello"));
        assertNull(Omnibox.urlFor("   "));
    }
}
