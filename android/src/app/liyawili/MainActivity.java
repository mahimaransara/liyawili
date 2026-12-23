package app.liyawili;

import android.app.Activity;
import android.app.ActivityManager;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Environment;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintDocumentInfo;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONObject;

/** Shows the app's own pages from the APK, and does what a page cannot: camera, files, printing, sharing. */
public class MainActivity extends Activity {
    private static final String HOST = "liyawili.localhost", START = "https://" + HOST + "/index.html";
    private static final int PICK = 1, CAMERA = 2, SAVE_AS = 3;
    private static final int OLDEST_WEBVIEW = 88;

    private WebView web;
    private ValueCallback<Uri[]> chooser;
    private String photo;          // name of the photo the camera app is writing now, or "context" while another app is picking
    private volatile String recovered = "";
    private final List<Out> outbox = new ArrayList<>();

    /** A finished file on its way out of the app. */
    private static class Out {
        final File file; final String type;
        Out(File file, String type) { this.file = file; this.type = type; }
    }

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        // On a phone short of memory, Android may close the app while the camera is open. The photos so far
        // are then still in the temporary folder, and the page picks them up (app.js, recover).
        photo = state == null ? null : state.getString("photo");
        if (photo == null) Files.freshDir(this, Files.CAMERA);
        Files.freshDir(this, Files.SHARE);
        try {
            openWeb();
        } catch (RuntimeException e) {   // the phone's WebView is missing or being updated
            explainWebView();
        }
        if (Build.VERSION.SDK_INT >= 33) Back33.listen(this);
    }

    /** Android 13 and later report the back gesture here instead of in onBackPressed. */
    private static class Back33 {
        static void listen(MainActivity a) {
            a.getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, a::back);
        }
    }

    /** From Android 15 the app draws under the system bars, so the page is kept clear of them and the keyboard. */
    private static class Insets35 {
        static void pad(View v) {
            v.setOnApplyWindowInsetsListener((view, in) -> {
                android.graphics.Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            });
        }
    }

    private void openWeb() {
        web = new WebView(this);
        WebSettings s = web.getSettings();
        Matcher m = Pattern.compile("Chrome/(\\d+)").matcher(s.getUserAgentString());
        if (m.find() && Integer.parseInt(m.group(1)) < OLDEST_WEBVIEW) { explainWebView(); return; }
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Bridge(), "LiyawiliNative");
        web.setWebViewClient(new Pages());
        web.setWebChromeClient(new Chooser());
        web.setBackgroundColor(getColor(R.color.violet));
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(getColor(R.color.violet));
        frame.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        if (Build.VERSION.SDK_INT >= 35) Insets35.pad(frame);
        setContentView(frame);
        web.loadUrl(START);
    }

    private void explainWebView() {
        TextView t = new TextView(this);
        t.setText("මේ ඇප් එකට අලුත් \"Android System WebView\" එකක් ඕන. Play Store එකෙන් ඒක update කරලා ආපහු open කරන්න.\n\n"
            + "Play Store இல் \"Android System WebView\" ஐ update செய்து மீண்டும் திறக்கவும்.\n\n"
            + "Please update \"Android System WebView\" in the Play Store, then open the app again.");
        t.setTextSize(20);
        t.setTextColor(0xffffffff);
        int p = (int) (24 * getResources().getDisplayMetrics().density);
        t.setPadding(p, p * 3, p, p);
        setContentView(t);
    }

    /** Shows a message inside the page, in the person's language: a key of i18n.js, or "saved" with a file name. */
    private void tell(String code, String arg) {
        if (web != null) web.evaluateJavascript("window.fromNative&&fromNative(" + JSONObject.quote(code) + "," + JSONObject.quote(arg) + ")", null);
    }

    @Override protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        out.putString("photo", photo);
    }

    @Override public void onBackPressed() { back(); }

    /** The page steps back by itself; on its first screen it says false and the app goes to the background. */
    private void back() {
        if (web == null) { finish(); return; }
        web.evaluateJavascript("!!(window.goBack&&goBack())", v -> { if (!"true".equals(v)) moveTaskToBack(true); });
    }

    @Override protected void onDestroy() {
        if (web != null) {
            ViewGroup parent = (ViewGroup) web.getParent();
            if (parent != null) parent.removeView(web);
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    /** Serves the files in assets/www; everything else is refused. */
    private class Pages extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!"https".equals(u.getScheme()) && !"http".equals(u.getScheme())) return null;   // blob: and data:
            String path = u.getPath() == null ? "" : u.getPath();
            if (HOST.equals(u.getHost())) try {
                Map<String, String> head = new HashMap<>();
                head.put("Content-Security-Policy", "default-src 'self'; img-src 'self' blob: data:; font-src blob: data:; style-src 'self' 'unsafe-inline'; connect-src 'self' blob:");
                return new WebResourceResponse(type(path), "utf-8", 200, "OK", head, open(path));
            } catch (IOException e) { /* falls through to 404 */ }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
        }

        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !HOST.equals(r.getUrl().getHost()); }

        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            recreate();
            return true;
        }
    }

    /** _data: the encrypted documents. _tmp: photos of the unfinished draft. The rest comes from the APK. */
    private InputStream open(String path) throws IOException {
        if (path.startsWith("/_data/")) return new FileInputStream(vault(path.substring(7)));
        if (path.startsWith("/_tmp/")) return new FileInputStream(temp(path.substring(6)));
        return getAssets().open("www" + path);
    }

    private static String checked(String name) throws IOException {
        if (!name.matches("[a-z0-9]{1,64}")) throw new IOException("name");
        return name;
    }
    private File vault(String id) throws IOException { return new File(new File(getFilesDir(), "vault"), checked(id)); }
    private File temp(String name) throws IOException { return new File(new File(getCacheDir(), Files.CAMERA), checked(name)); }

    private static String type(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".js")) return "text/javascript";
        if (path.endsWith(".css")) return "text/css";
        return "application/octet-stream";
    }

    private class Chooser extends WebChromeClient {
        @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> done, FileChooserParams p) {
            answer(null);
            chooser = done;
            String[] accept = p.getAcceptTypes();
            String want = accept != null && accept.length > 0 ? accept[0] : "";
            String type = want.contains("pdf") ? "application/pdf" : want.contains("image") ? "image/*" : "*/*";
            try {
                if (p.isCaptureEnabled()) {
                    new File(getCacheDir(), Files.CAMERA).mkdirs();
                    photo = "photo" + System.currentTimeMillis();
                    Uri to = Files.uri(Files.CAMERA, photo);
                    Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, to);
                    i.setClipData(ClipData.newRawUri("", to));
                    i.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    startActivityForResult(i, CAMERA);
                } else {
                    photo = "context";          // no new photo, but the unfinished draft must survive a restart
                    Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type);
                    i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                    startActivityForResult(i, PICK);
                }
            } catch (ActivityNotFoundException | SecurityException e) {
                photo = null;
                answer(null);
                tell("nNoApp", "");
            }
            return true;
        }
    }

    private void answer(Uri[] files) {
        if (chooser != null) chooser.onReceiveValue(files);
        chooser = null;
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        boolean ok = result == RESULT_OK;
        if (request == CAMERA) {
            if (chooser == null && photo != null) recovered = ok ? photo : "context";      // the app was restarted meanwhile
            answer(ok && photo != null ? new Uri[] {Files.uri(Files.CAMERA, photo)} : null);
            photo = null;
        } else if (request == PICK) {
            if (chooser == null) recovered = "context";
            photo = null;
            Uri[] files = null;
            if (ok && data != null && data.getClipData() != null) {
                files = new Uri[data.getClipData().getItemCount()];
                for (int i = 0; i < files.length; i++) files[i] = data.getClipData().getItemAt(i).getUri();
            } else if (ok && data != null && data.getData() != null) files = new Uri[] {data.getData()};
            answer(files);
        } else if (request == SAVE_AS && !outbox.isEmpty()) {
            final Out o = outbox.remove(0);
            final Uri to = ok && data != null ? data.getData() : null;
            if (to == null) { outbox.clear(); return; }
            new Thread(() -> {
                boolean done = copy(o.file, to);
                runOnUiThread(() -> {
                    if (done) tell("saved", o.file.getName()); else tell("eSpace", "");
                    saveNext();
                });
            }).start();
        }
    }

    private boolean copy(File from, Uri to) {
        try (InputStream in = new FileInputStream(from); OutputStream out = getContentResolver().openOutputStream(to)) {
            pour(in, out);
            return true;
        } catch (IOException | RuntimeException e) { return false; }
    }

    private static void pour(InputStream in, OutputStream out) throws IOException {
        byte[] b = new byte[65536];
        for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
    }

    private File incoming() { return new File(getCacheDir(), "incoming"); }

    /** Called by the page (vault.js and app.js). Runs off the main thread, one call at a time. */
    private class Bridge {
        /** True on phones with about 2 GB of memory or less: smaller pictures and no animation. */
        @JavascriptInterface public boolean lite() {
            ActivityManager am = (ActivityManager) getSystemService(ACTIVITY_SERVICE);
            ActivityManager.MemoryInfo m = new ActivityManager.MemoryInfo();
            am.getMemoryInfo(m);
            return am.isLowRamDevice() || m.totalMem < 2200L * 1024 * 1024;
        }

        // Bytes arrive in pieces, then keep, temp or add gives them their place.
        @JavascriptInterface public boolean begin() {
            try (FileOutputStream out = new FileOutputStream(incoming())) { return true; } catch (IOException e) { return false; }
        }

        @JavascriptInterface public boolean chunk(String base64) {
            try (FileOutputStream out = new FileOutputStream(incoming(), true)) {
                out.write(Base64.decode(base64, Base64.DEFAULT));
                out.getFD().sync();
                return true;
            } catch (IOException | IllegalArgumentException e) { return false; }
        }

        private boolean place(File to) {
            to.getParentFile().mkdirs();
            return incoming().renameTo(to);      // replaces the old file in one step, so it is never half written
        }

        @JavascriptInterface public boolean has(String id) { try { return vault(id).exists(); } catch (IOException e) { return false; } }
        @JavascriptInterface public boolean keep(String id) { try { return place(vault(id)); } catch (IOException e) { return false; } }
        @JavascriptInterface public void drop(String id) { try { vault(id).delete(); } catch (IOException e) { /* not a name of ours */ } }

        @JavascriptInterface public boolean temp(String name) { try { return place(MainActivity.this.temp(name)); } catch (IOException e) { return false; } }
        @JavascriptInterface public void clearTemp() { Files.freshDir(MainActivity.this, Files.CAMERA); }
        @JavascriptInterface public String recovered() { String r = recovered; recovered = ""; return r; }

        /** Keeps documents out of screenshots and the recent-apps list. */
        @JavascriptInterface public void secure(boolean on) {
            runOnUiThread(() -> { if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE); });
        }

        @JavascriptInterface public void fresh() { outbox.clear(); Files.freshDir(MainActivity.this, Files.SHARE); }
        @JavascriptInterface public boolean add(String name, String type) {
            File to = new File(new File(getCacheDir(), Files.SHARE), name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", " ").trim());
            if (!place(to)) return false;
            outbox.add(new Out(to, type));
            return true;
        }
        @JavascriptInterface public void run(String action) {
            if (action.equals("save") && Build.VERSION.SDK_INT >= 29) { saveAll(); return; }
            runOnUiThread(() -> {
                if (outbox.isEmpty()) return;
                try {
                    if (action.equals("share")) share(); else if (action.equals("print")) print(); else saveNext();
                } catch (RuntimeException e) { tell("eAny", ""); }
            });
        }
    }

    private void share() {
        ArrayList<Uri> uris = new ArrayList<>();
        for (Out o : outbox) uris.add(Files.uri(Files.SHARE, o.file.getName()));
        String type = outbox.get(0).type;
        Intent send = uris.size() == 1 ? new Intent(Intent.ACTION_SEND).putExtra(Intent.EXTRA_STREAM, uris.get(0))
            : new Intent(Intent.ACTION_SEND_MULTIPLE).putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris);
        ClipData clip = ClipData.newRawUri("", uris.get(0));
        for (int i = 1; i < uris.size(); i++) clip.addItem(new ClipData.Item(uris.get(i)));
        send.setType(type).setClipData(clip);
        send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        startActivity(Intent.createChooser(send, outbox.get(0).file.getName()).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
    }

    private void print() {
        final File pdf = outbox.get(0).file;
        PrintManager pm = (PrintManager) getSystemService(PRINT_SERVICE);
        pm.print(pdf.getName(), new PrintDocumentAdapter() {
            @Override public void onLayout(PrintAttributes old, PrintAttributes now, CancellationSignal stop, LayoutResultCallback done, Bundle extras) {
                if (stop.isCanceled()) { done.onLayoutCancelled(); return; }
                done.onLayoutFinished(new PrintDocumentInfo.Builder(pdf.getName()).setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT).build(), !now.equals(old));
            }
            @Override public void onWrite(PageRange[] pages, ParcelFileDescriptor to, CancellationSignal stop, WriteResultCallback done) {
                try (InputStream in = new FileInputStream(pdf); OutputStream out = new FileOutputStream(to.getFileDescriptor())) {
                    pour(in, out);
                    done.onWriteFinished(new PageRange[] {PageRange.ALL_PAGES});
                } catch (IOException e) { done.onWriteFailed(null); }
            }
        }, new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
    }

    /** Android 10 and later: photos go to Pictures, other files to Downloads. No permission is needed. */
    private void saveAll() {
        boolean ok = !outbox.isEmpty();
        for (Out o : outbox) {
            boolean image = o.type.startsWith("image/");
            Uri to = null;
            boolean done = false;
            try {
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, o.file.getName());
                v.put(MediaStore.MediaColumns.MIME_TYPE, o.type);
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, image ? Environment.DIRECTORY_PICTURES : Environment.DIRECTORY_DOWNLOADS);
                to = getContentResolver().insert(image ? MediaStore.Images.Media.EXTERNAL_CONTENT_URI : MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                done = to != null && copy(o.file, to);
                if (!done && to != null) getContentResolver().delete(to, null, null);
            } catch (RuntimeException e) { /* reported below */ }
            ok &= done;
        }
        final String code = ok ? "saved" : "eSpace";
        final String where = ok ? (outbox.get(0).type.startsWith("image/") ? "Pictures" : "Downloads") + " / " + outbox.get(0).file.getName() : "";
        runOnUiThread(() -> tell(code, where));
    }

    /** Android 7 to 9: the person picks the folder for each file, so no permission is needed. */
    private void saveNext() {
        if (outbox.isEmpty()) return;
        Out o = outbox.get(0);
        try {
            startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType(o.type).putExtra(Intent.EXTRA_TITLE, o.file.getName()), SAVE_AS);
        } catch (ActivityNotFoundException e) { outbox.clear(); tell("nNoApp", ""); }
    }
}
