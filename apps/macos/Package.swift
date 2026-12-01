// swift-tools-version:6.0
import PackageDescription

let package = Package(
    name: "Evori",
    platforms: [.macOS(.v14)],
    dependencies: [.package(path: "../../packages/EvoriKit")],
    targets: [
        .executableTarget(name: "Evori", dependencies: ["EvoriKit"]),
    ]
)
