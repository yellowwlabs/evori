// swift-tools-version:6.0
import PackageDescription

let package = Package(
    name: "EvoriKit",
    platforms: [.macOS(.v14), .iOS(.v17)],
    products: [.library(name: "EvoriKit", targets: ["EvoriKit"])],
    targets: [
        .target(name: "EvoriKit"),
        .testTarget(name: "EvoriKitTests", dependencies: ["EvoriKit"]),
    ]
)
