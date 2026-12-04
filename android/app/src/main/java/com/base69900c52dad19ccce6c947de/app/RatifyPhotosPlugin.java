package com.base69900c52dad19ccce6c947de.app;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.OutputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Saves a picture straight into the phone's gallery (Pictures/Ratify), from
 * Android 3.2.
 *
 * The site calls it through {@code window.Capacitor.Plugins.RatifyPhotos}
 * (src/lib/saveImage.js in the Base44 repo) for the GOATED poster and the
 * result posters on the Leaderboard:
 *
 * <pre>
 *     save({ data, fileName? })  -> { saved: true }
 *         data: the image as base64 (PNG or JPEG), with or without a data: prefix
 * </pre>
 *
 * Rejection codes, as on iOS: INVALID (not an image), FAILED (the gallery
 * refused it) and UNAVAILABLE on Android 8 and 9. Those versions need the
 * storage permission to write to the gallery; rather than ask for it, the page
 * falls back to the share sheet there. Android 10 and later need no permission
 * for pictures the app adds itself (MediaStore).
 *
 * Android's share sheet has no "save to gallery" target, which is why this
 * exists; sharing to Instagram, TikTok and the rest goes through the Share
 * plugin.
 */
@CapacitorPlugin(name = "RatifyPhotos")
public class RatifyPhotosPlugin extends Plugin {

    private final ExecutorService io = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void save(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            call.reject("Saving to the gallery needs Android 10 or later.", "UNAVAILABLE");
            return;
        }
        String data = call.getString("data", "");
        if (data.startsWith("data:") && data.contains(",")) data = data.substring(data.indexOf(',') + 1);
        final byte[] bytes;
        try {
            bytes = Base64.decode(data, Base64.DEFAULT);
        } catch (IllegalArgumentException e) {
            call.reject("That isn't an image.", "INVALID");
            return;
        }
        String mime = mimeOf(bytes);
        if (mime == null) {
            call.reject("That isn't an image.", "INVALID");
            return;
        }
        String fileName = call.getString("fileName", "Ratify." + (mime.equals("image/png") ? "png" : "jpg"));

        io.execute(() -> {
            ContentResolver resolver = getContext().getContentResolver();
            ContentValues values = new ContentValues();
            values.put(MediaStore.Images.Media.DISPLAY_NAME, fileName);
            values.put(MediaStore.Images.Media.MIME_TYPE, mime);
            values.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Ratify");
            values.put(MediaStore.Images.Media.IS_PENDING, 1);
            Uri uri = null;
            try {
                uri = resolver.insert(MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), values);
                if (uri == null) throw new IllegalStateException("The gallery didn't accept the picture.");
                try (OutputStream out = resolver.openOutputStream(uri)) {
                    if (out == null) throw new IllegalStateException("The gallery didn't open the picture.");
                    out.write(bytes);
                }
                values.clear();
                values.put(MediaStore.Images.Media.IS_PENDING, 0);
                resolver.update(uri, values, null, null);
                JSObject result = new JSObject();
                result.put("saved", true);
                call.resolve(result);
            } catch (Exception e) {
                if (uri != null) {
                    try { resolver.delete(uri, null, null); } catch (Exception ignored) { /* already gone */ }
                }
                call.reject(e.getMessage() != null ? e.getMessage() : "The gallery couldn't save the picture.", "FAILED", e);
            }
        });
    }

    /** PNG or JPEG from the file's first bytes; null for anything else. */
    private static String mimeOf(byte[] b) {
        if (b.length > 8 && (b[0] & 0xFF) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G') return "image/png";
        if (b.length > 3 && (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8) return "image/jpeg";
        return null;
    }
}
