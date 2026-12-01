package com.evori.android;

import java.io.UnsupportedEncodingException;
import java.net.URLEncoder;
import java.util.Locale;
import java.util.Set;

public final class Omnibox {
    public static final String HOME_URL = "https://duckduckgo.com";

    private static final Set<String> KNOWN_SCHEMES = Set.of("http", "https", "file", "about", "data");

    private Omnibox() {}

    public static String urlFor(String input) {
        String text = input.trim();
        if (text.isEmpty()) return null;

        int colon = text.indexOf(':');
        if (colon > 0 && KNOWN_SCHEMES.contains(text.substring(0, colon).toLowerCase(Locale.ROOT))) {
            return text;
        }
        if (!text.contains(" ")) {
            String host = text.split("/", 2)[0].split(":", 2)[0];
            if (looksLikeHost(host)) {
                return (host.equals("localhost") ? "http://" : "https://") + text;
            }
        }
        return searchUrlFor(text);
    }

    public static String searchUrlFor(String query) {
        try {
            return HOME_URL + "?q=" + URLEncoder.encode(query, "UTF-8").replace("+", "%20");
        } catch (UnsupportedEncodingException e) {
            throw new AssertionError(e);
        }
    }

    private static boolean looksLikeHost(String host) {
        if (host.equals("localhost")) return true;
        String[] labels = host.split("\\.", -1);
        if (labels.length < 2) return false;
        for (String label : labels) {
            if (label.isEmpty() || label.startsWith("-") || label.endsWith("-")) return false;
        }
        if (labels.length == 4 && isOctet(labels[0]) && isOctet(labels[1]) && isOctet(labels[2]) && isOctet(labels[3])) {
            return true;
        }
        String tld = labels[labels.length - 1];
        return tld.length() >= 2 && tld.chars().allMatch(Character::isLetter);
    }

    private static boolean isOctet(String label) {
        return label.length() <= 3 && label.chars().allMatch(Character::isDigit) && Integer.parseInt(label) <= 255;
    }
}
