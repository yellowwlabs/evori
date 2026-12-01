.PHONY: macos windows ios ios-project desktop test

macos:
	swift run --package-path apps/macos

windows:
	cargo run -p evori

ios-project:
	cd mobile/ios && xcodegen generate

ios: ios-project
	open mobile/ios/Evori.xcodeproj

desktop:
	pnpm --dir apps/desktop dev

test:
	swift test --package-path packages/EvoriKit
	cargo test --workspace
	pnpm --dir apps/desktop test
