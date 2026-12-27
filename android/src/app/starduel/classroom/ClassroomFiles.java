package app.starduel.classroom;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Base64;
import android.view.View;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient.FileChooserParams;
import android.webkit.WebMessage;
import android.webkit.WebMessagePort;
import android.webkit.WebView;
import android.widget.ProgressBar;
import android.widget.Toast;
import java.io.BufferedOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONException;
import org.json.JSONObject;

/** Only the owner of a system picker result can read or write that document. */
final class ClassroomFiles {
    private static final int OPEN = 41, CREATE = 42;
    private static final int CHUNK = 192 * 1024;
    private final Activity activity;
    private final ProgressBar progress;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private ValueCallback<Uri[]> chooser;
    private boolean multiple;
    private WebMessagePort channel;
    private boolean ready, closed;
    private Export job;

    ClassroomFiles(Activity activity, ProgressBar progress) {
        this.activity = activity;
        this.progress = progress;
    }

    boolean choose(ValueCallback<Uri[]> result, FileChooserParams parameters) {
        if (closed || chooser != null || job != null) {
            result.onReceiveValue(null);
            return true;
        }
        chooser = result;
        multiple = parameters.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE;
        boolean images = true;
        String[] types = parameters.getAcceptTypes();
        if (types == null || types.length == 0) images = false;
        else for (String t : types) if (!t.startsWith("image/")) images = false;
        // Android file providers often report spreadsheets, CSV and HTML as
        // application/octet-stream. The existing importers validate the bytes.
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType(images ? "image/*" : "*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, multiple)
            .putExtra(Intent.EXTRA_LOCAL_ONLY, true);
        try { activity.startActivityForResult(intent, OPEN); }
        catch (RuntimeException failed) {
            chooser = null;
            result.onReceiveValue(null);
            toast("无法打开系统文件选择器，请检查文件管理应用");
        }
        return true;
    }

    private static boolean document(Uri uri) {
        return uri != null && "content".equals(uri.getScheme()) && uri.getAuthority() != null;
    }

    void result(int request, int code, Intent data) {
        boolean ok = code == Activity.RESULT_OK && data != null;
        if (request == OPEN && chooser != null) {
            LinkedHashSet<Uri> files = new LinkedHashSet<>();
            if (ok) {
                if (document(data.getData())) files.add(data.getData());
                ClipData clip = data.getClipData();
                if (clip != null) for (int i = 0; i < clip.getItemCount() && (multiple || files.isEmpty()); i++) {
                    Uri uri = clip.getItemAt(i).getUri();
                    if (document(uri)) files.add(uri);
                }
            }
            ValueCallback<Uri[]> callback = chooser;
            chooser = null;
            callback.onReceiveValue(files.isEmpty() ? null : files.toArray(new Uri[0]));
        } else if (request == CREATE && job != null && job.file == null) {
            if (!ok || !document(data.getData())) { finish(job, "cancel"); return; }
            job.file = data.getData();
            progress.setProgress(0);
            progress.setVisibility(View.VISIBLE);
            next(job);
        }
    }

    // A port is transferred to the local top-level document only. There is no
    // globally callable Java interface, arbitrary path argument or URL opener.
    void attach(WebView view, Uri origin) {
        if (closed || channel != null) return;
        WebMessagePort[] ports = view.createWebMessageChannel();
        channel = ports[0];
        channel.setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
            @Override public void onMessage(WebMessagePort from, WebMessage message) {
                if (closed || from != channel || message.getData() == null) return;
                String text = message.getData();
                if ("ready".equals(text)) { ready = true; return; }
                if (!ready) return;
                if (job == null) begin(text);
                else if ("abort".equals(text)) finish(job, "error");
                else if (job.expecting) write(job, text);
            }
        });
        view.postWebMessage(new WebMessage("star-duel-files-v1", new WebMessagePort[]{ports[1]}), origin);
    }

    private static String mime(String name) {
        switch (name.substring(name.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT)) {
            case "xlsx": return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
            case "json": return "application/json";
            case "csv": return "text/csv";
            case "html": return "text/html";
            case "png": return "image/png";
            default: return null;
        }
    }

    private void begin(String text) {
        try {
            if (chooser != null || text.length() > 512) throw new JSONException("invalid request");
            JSONObject request = new JSONObject(text);
            String name = request.getString("name");
            long size = request.getLong("size");
            String type = mime(name);
            if (type == null || name.length() > 96 || !name.matches("[^\\p{Cntrl}/\\\\]+\\.[a-zA-Z0-9]+")
                    || size <= 0 || size > 256L * 1024 * 1024) throw new JSONException("invalid file");
            boolean lesson = request.optBoolean("lesson");
            if (lesson != "text/html".equals(type) || (lesson && size > 96L * 1024 * 1024))
                throw new JSONException("invalid lesson");
            job = new Export(size, lesson);
            Intent create = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType(type).putExtra(Intent.EXTRA_TITLE, name).putExtra(Intent.EXTRA_LOCAL_ONLY, true);
            activity.startActivityForResult(create, CREATE);
        } catch (RuntimeException | JSONException failure) {
            job = null;
            send("error");
            toast("无法创建文件，请检查文件名和系统文件管理应用");
        }
    }

    private void next(Export target) {
        target.expecting = true;
        ui.postAtTime(target.timeout, target, SystemClock.uptimeMillis() + 60000);
        send("next");
    }

    private void write(Export target, String text) {
        target.expecting = false;
        ui.removeCallbacksAndMessages(target);
        if (!text.startsWith(":") || text.length() > 1 + CHUNK * 4 / 3) { finish(target, "error"); return; }
        io.execute(() -> {
            try {
                byte[] part = Base64.decode(text.substring(1), Base64.NO_WRAP);
                if (part.length != Math.min(CHUNK, target.size - target.bytes)) throw new IOException("Incomplete chunk");
                if (target.out == null) {
                    OutputStream stream = activity.getContentResolver().openOutputStream(target.file, "wt");
                    if (stream == null) throw new IOException("No output");
                    target.out = new BufferedOutputStream(stream, 64 * 1024);
                    if (target.lesson) {
                        target.writer = new LessonWriter(activity.getAssets());
                        target.writer.writeTo(target.out, target::progress);
                    }
                }
                target.out.write(part);
                target.bytes += part.length;
                boolean done = target.bytes == target.size;
                if (done) {
                    if (target.writer != null) {
                        target.writer.writeTo(target.out, target::progress);
                        target.writer.close();
                    }
                    target.out.close();
                }
                ui.post(() -> {
                    if (job != target || closed) return;
                    progress.setProgress((int)(target.bytes * (target.lesson ? 10 : 100) / target.size));
                    if (done) finish(target, "done"); else next(target);
                });
            } catch (RuntimeException | IOException | JSONException failure) { ui.post(() -> finish(target, "error")); }
        });
    }

    private void finish(Export target, String state) {
        if (job != target) return;
        job = null;
        ui.removeCallbacksAndMessages(target);
        progress.setVisibility(View.GONE);
        if (!"done".equals(state)) io.execute(target::close);
        if (!closed) {
            send(state);
            toast("done".equals(state) ? "已保存到所选位置" : "cancel".equals(state) ? "已取消保存" : "文件未完整保存，请检查剩余空间并重新导出");
        }
    }

    private void send(String value) {
        if (channel == null) return;
        try { channel.postMessage(new WebMessage(value)); }
        catch (IllegalStateException disconnected) {
            channel = null;
            ready = false;
            if (job != null) finish(job, "error");
        }
    }

    private void toast(String text) { Toast.makeText(activity, text, Toast.LENGTH_SHORT).show(); }

    void detach() {
        if (job != null) finish(job, "error");
        if (chooser != null) { chooser.onReceiveValue(null); chooser = null; }
        if (channel != null) {
            try { channel.close(); } catch (IllegalStateException ignored) {}
            channel = null;
        }
        ready = false;
    }

    void destroy() { closed = true; detach(); io.shutdown(); }

    private final class Export {
        final long size;
        final boolean lesson;
        final Runnable timeout = () -> finish(this, "error");
        Uri file;
        boolean expecting;
        // Only the single IO executor opens, writes and closes the stream.
        OutputStream out;
        LessonWriter writer;
        long bytes;
        Export(long size, boolean lesson) { this.size = size; this.lesson = lesson; }
        void progress(int percent) {
            ui.post(() -> { if (job == this && !closed) progress.setProgress(10 + percent * 9 / 10); });
        }
        void close() {
            if (writer != null) try { writer.close(); } catch (IOException ignored) {}
            if (out != null) try { out.close(); } catch (IOException ignored) {}
        }
    }
}
