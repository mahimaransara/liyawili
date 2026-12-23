# ලියවිලි (Liyawili)

A small documents app for Android, in Sinhala, Tamil and English. Keep your ID card, passport and licence encrypted on the phone, and print or send a copy at the right size when someone asks for one.

<p>
  <img src="docs/home.png" width="200" alt="Home screen with saved documents as coloured cards">
  <img src="docs/doc.png" width="200" alt="A saved sample card, both sides">
  <img src="docs/export.png" width="200" alt="Choosing the size on A4">
  <img src="docs/crop.png" width="200" alt="Camera screen finding the edges of a card">
</p>

*The cards in the pictures are made-up samples.*

## What it does

- **My documents:** save photos of any document under your own name for it, in your own sections, with an optional expiry date. Encrypted, with an optional password.
- **Card camera:** a frame shows where to lay the card. The app finds its edges and takes the photo once it lies still, one side after the other.
- **Quick copy:** take a photo and print or send it right away. The app then asks whether to save it.
- **Size on paper:** real size, quarter, half, full page or your own width, up to 12 copies. A4, A5, A3, B5, Letter, Legal, Foolscap (F4) or your own paper size.
- **Print, PDF, Word or photo.** Words such as "For the bank only" can be written across a copy.
- **Scan papers:** finds the corners, straightens the page, removes shadows, joins pages.
- **Smaller PDF:** under 500 KB, 1 MB, 2 MB or your own limit. Pages become pictures, so text can't be selected.
- **Backup:** one encrypted file, restored with its password.
- **Light or dark,** or the same as the phone.

## Privacy and encryption

- The camera is the only permission. The Android app has **no internet permission**. No server, ads, tracking or login. Read the [privacy policy](PRIVACY.md).
- Saved documents are encrypted with AES-256-GCM under one random key.
- **With a password,** that key is stored only wrapped by a key made from the password (PBKDF2-SHA256, 600,000 rounds). A 20-character recovery code, shown when the password is set, opens the documents if it is forgotten. Without both they can't be recovered.
- **Without a password,** the key sits in the app's private storage, so the phone's own lock is the protection.
- Exported files are ordinary, unencrypted files. Photos of an unfinished draft wait unencrypted in the app's private temporary folder and are deleted when it is done.
- The code has not had an outside security review.

## Status

Version 2.1, early. Tested in desktop Chrome with sample pictures and a stand-in for the Android part. Testing on real phones is in progress: [open an issue](../../issues) with your phone model if something breaks. The Tamil text needs a native reader. **Never attach a photo of a real document to an issue.**

## How it is built

Plain HTML, CSS and JavaScript with no framework and no build step, inside a small Java WebView shell.

| Path | What it is |
|---|---|
| `web/app.js` | Screens and flow |
| `web/worker.js` | Corner finding, perspective correction and shadow removal, off the main thread |
| `web/vault.js` | Encryption, saved documents, backup |
| `web/files.js` | PDF, Word and ZIP writers, A4 layout |
| `web/privacy.js` | The privacy policy in three languages. `node tools/policy.js` writes `PRIVACY.md` from it |
| `web/i18n.js` | All texts in three languages |
| `web/vendor/` | [pdf.js](https://github.com/mozilla/pdf.js) 3.11.174, loaded only to shrink a PDF |
| `web/sw.js` | Offline use when hosted as a website |
| `android/` | Android shell: camera, files, printing, sharing |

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
android/build.sh web 3 2.1 liyawili.apk
```

Raise the version code (`3`) with every release.

## සිංහලෙන්

NIC, passport, licence වගේ ලියවිලි ෆෝන් එකේම encrypt කරලා තියාගෙන, ඕන වෙලාවක හරි size එකට print කරන්න, PDF, Word හෝ photo එකක් විදිහට යවන්න පුළුවන් නොමිලේ දෙන ඇප් එකක්. Internet ඕන නෑ.

## License

[MIT](LICENSE). © 2026 MR digital. pdf.js is by Mozilla under the [Apache License 2.0](web/vendor/LICENSE-pdfjs.txt).
