# Security Policy

## Browser Security Architecture

Evori renders web content with each platform's system web engine and inherits its process isolation and sandboxing:

- **macOS and iOS**: WebKit (`WKWebView`), which runs web content in separate sandboxed processes.
- **Windows**: Microsoft Edge WebView2, which runs web content in sandboxed Chromium renderer processes.
- **Linux**: WebKitGTK, with web content in separate WebKit processes.

Native app code never exposes privileged APIs to web content.

## Supported Versions

Only the latest release of each Evori app receives security fixes.

## Reporting a Vulnerability

If you discover a security issue (for example: a sandbox bypass, privileged native API exposure to web content, or a credential storage weakness), please open a private security advisory on the repository rather than posting exploit details publicly.

Please include:
- A clear description of the vulnerability and impact
- The affected platform and app version
- Minimal steps to reproduce
- Any relevant stack traces or proof-of-concept details
