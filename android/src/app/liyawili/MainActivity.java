package app.liyawili;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.TextView;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONObject;

/** Shows the app's own pages from the APK, and does what a page cannot: camera, saving, sharing. */
public class MainActivity extends Activity {
    private static final String HOST = "liyawili.localhost", START = "https://" + HOST + "/index.html";
    private static final int PICK = 1, CAMERA = 2, SAVE_AS = 3;
    private static final int OLDEST_WEBVIEW = 88;

    private WebView web;
    private ValueCallback<Uri[]> chooser;
    private Uri photo;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        Files.freshDir(this, Files.CAMERA);
        Files.freshDir(this, Files.SHARE);
        try {
            openWeb();
        } catch (RuntimeException e) {   // the phone's WebView is missing or being updated
            explainWebView();
            return;
        }
        // On a phone low on memory, Android may close the app while the camera is open.
        if (state != null && state.getBoolean("camera")) toast("ෆෝන් එකේ memory මදි වුණා. Photo එක කලින් අරගෙන, Gallery එකෙන් තෝරන්න.");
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
        setContentView(web);
        web.loadUrl(START);
    }

    private void explainWebView() {
        TextView t = new TextView(this);
        t.setText("මේ ඇප් එකට අලුත් \"Android System WebView\" එකක් ඕන. Play Store එකෙන් ඒක update කරලා ආපහු open කරන්න.");
        t.setTextSize(20);
        t.setTextColor(0xffffffff);
        int p = (int) (24 * getResources().getDisplayMetrics().density);
        t.setPadding(p, p * 3, p, p);
        setContentView(t);
    }

    private void toast(String text) { Toast.makeText(this, text, Toast.LENGTH_LONG).show(); }

    /** Shows a message inside the page. */
    private void tell(String text) {
        if (web != null) web.evaluateJavascript("window.fromNative&&fromNative(" + JSONObject.quote(text) + ")", null);
    }

    @Override protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        out.putBoolean("camera", photo != null);
    }

    @Override public void onBackPressed() {
        String part = web == null || web.getUrl() == null ? null : Uri.parse(web.getUrl()).getFragment();
        if (part == null || part.isEmpty() || part.equals("home") || !web.canGoBack()) moveTaskToBack(true);
        else web.goBack();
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
                return new WebResourceResponse(type(path), "utf-8", 200, "OK", head, getAssets().open("www" + path));
            } catch (IOException e) { /* falls through to 404 */ }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
        }

        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !HOST.equals(r.getUrl().getHost()); }

        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            toast("ෆෝන් එකේ memory මදි වුණා. ඇප් එක ආපහු පටන් ගන්නවා.");
            recreate();
            return true;
        }
    }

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
            boolean pdf = accept != null && accept.length > 0 && accept[0].contains("pdf");
            try {
                if (p.isCaptureEnabled()) {
                    Files.freshDir(MainActivity.this, Files.CAMERA);
                    photo = Files.uri(Files.CAMERA, "photo-" + System.currentTimeMillis() + ".jpg");
                    Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, photo);
                    i.setClipData(ClipData.newRawUri("", photo));
                    i.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    startActivityForResult(i, CAMERA);
                } else {
                    Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(pdf ? "application/pdf" : "image/*");
                    i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                    startActivityForResult(i, PICK);
                }
            } catch (ActivityNotFoundException | SecurityException e) {
                photo = null;
                answer(null);
                tell("මේක open කරන්න ඇප් එකක් ෆෝන් එකේ නෑ.");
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
            answer(ok && photo != null ? new Uri[] {photo} : null);
            photo = null;
        } else if (request == PICK) {
            Uri[] files = null;
            if (ok && data != null && data.getClipData() != null) {
                files = new Uri[data.getClipData().getItemCount()];
                for (int i = 0; i < files.length; i++) files[i] = data.getClipData().getItemAt(i).getUri();
            } else if (ok && data != null && data.getData() != null) files = new Uri[] {data.getData()};
            answer(files);
        } else if (request == SAVE_AS && ok && data != null && data.getData() != null) {
            final Uri to = data.getData();
            new Thread(() -> {
                boolean done = copyTo(to);
                runOnUiThread(() -> tell(done ? "Save වුණා." : "Save කරන්න බැරි වුණා."));
            }).start();
        }
    }

    private File incoming() { return new File(getCacheDir(), "incoming.pdf"); }

    private boolean copyTo(Uri to) {
        try (InputStream in = new FileInputStream(incoming()); OutputStream out = getContentResolver().openOutputStream(to)) {
            byte[] b = new byte[65536];
            for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
            return true;
        } catch (IOException | RuntimeException e) { return false; }
        finally { incoming().delete(); }
    }

    /** Called by the page (app.js, toNative). Runs off the main thread. */
    private class Bridge {
        @JavascriptInterface public boolean begin() {
            try (FileOutputStream out = new FileOutputStream(incoming())) { return true; } catch (IOException e) { return false; }
        }

        @JavascriptInterface public boolean chunk(String base64) {
            try (FileOutputStream out = new FileOutputStream(incoming(), true)) {
                out.write(Base64.decode(base64, Base64.DEFAULT));
                return true;
            } catch (IOException | IllegalArgumentException e) { return false; }
        }

        @JavascriptInterface public void finish(String name, String action) {
            String safe = name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", " ").trim();
            if (action.equals("share")) share(safe); else save(safe);
        }
    }

    private void share(String name) {
        File to = new File(Files.freshDir(this, Files.SHARE), name);
        boolean moved = incoming().renameTo(to);
        runOnUiThread(() -> {
            if (!moved) { tell("Share කරන්න බැරි වුණා."); return; }
            Uri uri = Files.uri(Files.SHARE, name);
            Intent send = new Intent(Intent.ACTION_SEND).setType("application/pdf").putExtra(Intent.EXTRA_STREAM, uri);
            send.setClipData(ClipData.newRawUri(name, uri));
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(Intent.createChooser(send, name).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
        });
    }

    private void save(String name) {
        if (Build.VERSION.SDK_INT >= 29) {
            boolean ok = false;
            try {
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                v.put(MediaStore.MediaColumns.MIME_TYPE, "application/pdf");
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                Uri to = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                ok = to != null && copyTo(to);
                if (!ok && to != null) getContentResolver().delete(to, null, null);
            } catch (RuntimeException e) { /* reported below */ }
            final boolean done = ok;
            runOnUiThread(() -> tell(done ? "Save වුණා. Files ඇප් එකේ Downloads එකේ තියෙනවා." : "Save කරන්න බැරි වුණා. ෆෝන් එකේ ඉඩ බලන්න."));
        } else runOnUiThread(() -> {   // Android 7 to 9: the person picks the folder, so no permission is needed
            try {
                startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("application/pdf").putExtra(Intent.EXTRA_TITLE, name), SAVE_AS);
            } catch (ActivityNotFoundException e) { tell("Save කරන්න බැරි වුණා. Share එකෙන් යවන්න."); }
        });
    }
}
