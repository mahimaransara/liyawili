# ලියවිලි (Liyawili)

A Sinhala documents app for Android. It does on a budget phone what people in Sri Lanka usually pay a communication shop for: scan papers to PDF, make an NIC copy, and get a PDF under an upload limit.

<p>
  <img src="docs/home.png" width="200" alt="Home screen with three tools">
  <img src="docs/crop.png" width="200" alt="Corners of a certificate found automatically">
  <img src="docs/pages.png" width="200" alt="Straightened and cleaned page">
  <img src="docs/nic.png" width="200" alt="Both sides of a sample card">
</p>

*The certificate and card in the pictures are made-up samples.*

## What it does

- **Scan:** finds the four corners, straightens the page, removes shadows, joins several pages into one A4 PDF.
- **NIC copy:** both sides on one A4 page at real size (85.6 × 54 mm, or a size you type for the old card).
- **PDF size:** brings a PDF under 500 KB, 1 MB, 2 MB or your own limit. Pages become pictures, so text in the result can't be selected.
- **Save and share:** to Downloads, WhatsApp, email and other apps.

## Private and light

- The Android app asks for **no permissions, not even internet**, so it cannot send your documents anywhere itself.
- Documents are not kept: photos and PDFs live in memory or a temporary folder that is emptied when the app starts again.
- The APK is about 0.5 MB. No ads, no tracking, no login, no server.

## Status

Version 1.0, early. The screens and PDF tools were tested in desktop Chrome with sample pictures. Testing on real phones is in progress, so please [open an issue](../../issues) with your phone model if something breaks. **Never attach a photo of a real NIC or certificate to an issue.**

Next: saved documents behind a PIN, merging PDFs, application photos, a CV maker.

## How it is built

Plain HTML, CSS and JavaScript with no framework and no build step, inside a small Java WebView shell.

| Path | What it is |
|---|---|
| `web/app.js` | Screens and flow |
| `web/worker.js` | Corner finding, perspective correction and shadow removal, off the main thread |
| `web/pdf.js` | A small PDF writer for JPEG pages |
| `web/vendor/` | [pdf.js](https://github.com/mozilla/pdf.js) 3.11.174, loaded only to shrink a PDF |
| `web/sw.js` | Offline use when hosted as a website |
| `android/` | Android shell: camera, saving, sharing |

### Run it in a browser

```bash
cd web && python3 -m http.server
```

Open http://localhost:8000.

### Build the APK

`android/build.sh` needs no Gradle or Android Studio. It uses `aapt2`, `zipalign`, `apksigner` and a JDK, plus two jars.

```bash
sudo apt install aapt zipalign apksigner default-jdk zip
curl -LO https://storage.googleapis.com/r8-releases/raw/8.9.35/r8.jar
curl -L -o android.jar https://repo1.maven.org/maven2/org/robolectric/android-all/13-robolectric-9030017/android-all-13-robolectric-9030017.jar

# Your own signing key, kept outside the repository
mkdir -p ~/keys && openssl rand -hex 20 > ~/keys/password.txt
keytool -genkeypair -keystore ~/keys/release.jks -storetype PKCS12 -alias liyawili \
  -keyalg RSA -keysize 3072 -validity 10950 -dname "CN=Liyawili" -storepass:file ~/keys/password.txt

export ANDROID_JAR=$PWD/android.jar R8_JAR=$PWD/r8.jar
export KEYSTORE=~/keys/release.jks KEYPASS_FILE=~/keys/password.txt
android/build.sh web 1 1.0 liyawili.apk
```

Raise the version code (`1`) with every release.

## සිංහලෙන්

ලියුම්, සහතික scan කරන්න, NIC එකේ දෙපැත්තම එක A4 පිටුවකට ගන්න, PDF එකක size එක අඩු කරන්න පුළුවන් නොමිලේ දෙන ඇප් එකක්. Internet ඕන නෑ, ඔයාගේ files ෆෝන් එකෙන් පිටට යන්නේ ඔයා share කළොත් විතරයි.

## License

[MIT](LICENSE). pdf.js is by Mozilla under the [Apache License 2.0](web/vendor/LICENSE-pdfjs.txt).
