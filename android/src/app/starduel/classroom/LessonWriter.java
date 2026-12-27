package app.starduel.classroom;

import android.content.res.AssetManager;
import android.util.Base64;
import android.util.Base64OutputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.function.IntConsumer;
import org.json.JSONArray;
import org.json.JSONException;

/** Reconstruct the portable HTML in one pass. Only the lesson JSON crosses
 * the WebView bridge. All byte ranges are produced and verified at build time. */
final class LessonWriter implements AutoCloseable {
    private final AssetManager assets;
    private final JSONArray plan;
    private final InputStream index;
    private final byte[] buffer = new byte[48 * 1024];
    private int cursor, offset;

    LessonWriter(AssetManager assets) throws IOException, JSONException {
        this.assets = assets;
        try (InputStream in = assets.open("lesson.json")) {
            ByteArrayOutputStream json = new ByteArrayOutputStream();
            int n;
            while ((n = in.read(buffer)) != -1) json.write(buffer, 0, n);
            plan = new JSONArray(json.toString("UTF-8"));
        }
        index = assets.open("index.html", AssetManager.ACCESS_STREAMING);
    }

    // Called once before writing the JSON slot and once after it.
    void writeTo(OutputStream out, IntConsumer progress) throws IOException, JSONException {
        while (cursor < plan.length()) {
            Object part = plan.get(cursor++);
            if (part == org.json.JSONObject.NULL) return;
            if (part instanceof String) {
                out.write(((String) part).getBytes(StandardCharsets.UTF_8));
            } else {
                JSONArray slice = (JSONArray) part;
                if (slice.length() == 2) {
                    int start = slice.getInt(0), count = slice.getInt(1);
                    copy(index, start - offset, count, out);
                    offset = start + count;
                } else {
                    try (InputStream media = assets.open(slice.getString(0), AssetManager.ACCESS_STREAMING);
                         OutputStream encoded = new Base64OutputStream(out, Base64.NO_WRAP | Base64.NO_CLOSE)) {
                        copy(media, slice.getInt(1), slice.getInt(2), encoded);
                    }
                }
            }
            if (cursor % 32 == 0) progress.accept(cursor * 100 / plan.length());
        }
    }

    private void copy(InputStream in, int skip, int count, OutputStream out) throws IOException {
        while (skip > 0) {
            long skipped = in.skip(skip);
            if (skipped <= 0) throw new IOException("Incomplete resource");
            skip -= (int) skipped;
        }
        while (count > 0) {
            int n = in.read(buffer, 0, Math.min(buffer.length, count));
            if (n <= 0) throw new IOException("Incomplete resource");
            out.write(buffer, 0, n);
            count -= n;
        }
    }

    @Override public void close() throws IOException { index.close(); }
}
