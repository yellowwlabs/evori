IOS_SIM ?= iPhone 17
IOS_PROJECT := mobile/ios/Evori.xcodeproj
IOS_BUILD := mobile/ios/.build
IOS_APP := $(IOS_BUILD)/Build/Products/Debug-iphonesimulator/Evori.app
IOS_XCODEBUILD := xcodebuild -project $(IOS_PROJECT) -scheme Evori -derivedDataPath $(IOS_BUILD) -quiet
GRADLE := cd mobile/android && ./gradlew -q

.DEFAULT_GOAL := help
.PHONY: help setup macos macos-build macos-test windows windows-build windows-test \
	ios ios-project ios-build ios-test ios-xcode android android-build android-test \
	kit-test build test clean

help: ## List targets
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  \033[36m%-14s\033[0m %s\n", $$1, $$2}'

setup: ## Install tooling and dependencies
	@command -v xcodegen >/dev/null || brew install xcodegen
	cargo fetch

macos: ## Run the macOS app
	swift run --package-path apps/macos

macos-build: ## Build the macOS app (release)
	swift build --package-path apps/macos -c release

macos-test: kit-test ## Test the macOS app

windows: ## Run the Windows/Linux app
	cargo run -p evori

windows-build: ## Build the Windows/Linux app (release)
	cargo build -p evori --release

windows-test: ## Test the Windows/Linux app
	cargo test -p evori

ios-project:
	cd mobile/ios && xcodegen generate --quiet

ios-build: ios-project ## Build the iOS app for Simulator
	$(IOS_XCODEBUILD) -destination 'platform=iOS Simulator,name=$(IOS_SIM)' build

ios: ios-build ## Run the iOS app in Simulator (IOS_SIM="iPhone 17")
	xcrun simctl boot "$(IOS_SIM)" 2>/dev/null || true
	open -a Simulator
	xcrun simctl install "$(IOS_SIM)" $(IOS_APP)
	xcrun simctl launch "$(IOS_SIM)" com.evori.ios

ios-test: kit-test ios-build ## Test the iOS app

ios-xcode: ios-project ## Open the iOS project in Xcode
	open $(IOS_PROJECT)

android: ## Run the Android app on a connected device or emulator
	$(GRADLE) installDebug
	adb shell am start -n com.evori.android/.MainActivity

android-build: ## Build the Android app (release APK)
	$(GRADLE) assembleRelease

android-test: ## Test the Android app
	$(GRADLE) testDebugUnitTest

kit-test: ## Test the shared EvoriKit package
	swift test --package-path packages/EvoriKit

build: macos-build windows-build ios-build android-build ## Build every app

test: kit-test windows-test ios-build android-test ## Test every app

clean: ## Remove build output
	rm -rf apps/macos/.build packages/EvoriKit/.build $(IOS_BUILD) $(IOS_PROJECT) target mobile/android/build mobile/android/.gradle
