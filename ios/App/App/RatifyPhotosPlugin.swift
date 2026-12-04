import Foundation
import Photos
import UIKit
import Capacitor

/// Saves a picture straight into the phone's Photos (the camera roll), from
/// iOS 3.3.
///
/// The site calls it through `window.Capacitor.Plugins.RatifyPhotos`
/// (src/lib/saveImage.js in the Base44 repo) for the GOATED poster and the
/// result posters on the Leaderboard:
///
///     save({ data, fileName? })  -> { saved: true }
///         data: the image as base64 (PNG or JPEG), with or without a data: prefix
///
/// Rejections carry a code the page can act on:
///     DENIED   the member turned off Photos access for Ratify
///     INVALID  `data` isn't an image
///     FAILED   Photos refused the picture
///
/// It asks for add-only access (NSPhotoLibraryAddUsageDescription), so the app
/// can put pictures in the library but never read it. Sharing to Instagram,
/// TikTok and the rest goes through the Share plugin's share sheet instead.
@objc(RatifyPhotosPlugin)
public class RatifyPhotosPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "RatifyPhotosPlugin"
    public let jsName = "RatifyPhotos"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise)
    ]

    @objc func save(_ call: CAPPluginCall) {
        var base64 = call.getString("data") ?? ""
        if let comma = base64.firstIndex(of: ","), base64.hasPrefix("data:") {
            base64 = String(base64[base64.index(after: comma)...])
        }
        guard let bytes = Data(base64Encoded: base64, options: .ignoreUnknownCharacters),
              UIImage(data: bytes) != nil else {
            call.reject("That isn't an image.", "INVALID")
            return
        }
        let fileName = call.getString("fileName")

        PHPhotoLibrary.requestAuthorization(for: .addOnly) { status in
            guard status == .authorized || status == .limited else {
                call.reject("Photos access is off for Ratify.", "DENIED")
                return
            }
            PHPhotoLibrary.shared().performChanges({
                let request = PHAssetCreationRequest.forAsset()
                let options = PHAssetResourceCreationOptions()
                options.originalFilename = fileName
                request.addResource(with: .photo, data: bytes, options: options)
            }) { ok, error in
                if ok {
                    call.resolve(["saved": true])
                } else {
                    call.reject(error?.localizedDescription ?? "Photos couldn't save the picture.", "FAILED", error)
                }
            }
        }
    }
}
