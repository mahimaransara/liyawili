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

- **My documents:** save photos of any document under your own name for it, in your own sections, for each member of the family, with an optional expiry date. Encrypted, with an optional password and fingerprint unlock.
- **Card camera:** a frame shows where to lay the card. The app finds its edges and takes the photo once it lies still, one side after the other.
- **Reminders** 30, 7 and 1 days before a document expires, and on the day.
- **Quick copy:** take a photo and print or send it right away. The app then asks whether to save it.
- **Size on paper:** real size, quarter, half, full page or your own width, up to 12 copies. A4, A5, A3, B5, Letter, Legal, Foolscap (F4) or your own paper size.
- **Print, PDF, Word or photo.** Words such as "For the bank only" can be written across a copy.
- **Scan papers:** finds the corners, straightens the page, removes shadows, joins pages.
- **Smaller PDF:** under 200 KB, 500 KB, 1 MB, 2 MB or your own limit. Pages become pictures, so text can't be selected.
- **Scan notes:** page after page without touching the phone, filed by subject.
- **Join, split, reorder and turn PDF pages,** and place your signature on a page. Pages are copied as they are, so text stays text.
- **Application photo:** cut to 35 × 45 mm and other sizes, several on a sheet, or as a file under a KB limit.
- **Letters, CV and bills** in the three languages, as PDF, print, photo or editable Word (letters and CV).
- **What to take along** for a passport, NIC, revenue licence and more, with a link to the official page and the date it was checked.
- **Emergency card** with blood group, allergies and people to call.
- **Backup:** one encrypted file, restored with its password. The app reminds you when there is no recent one.
- **Light or dark,** and three text sizes.

## Privacy and encryption

- The Android app has **no internet permission**. It uses the camera, notifications (for reminders) and, if you turn it on, the fingerprint reader. No server, ads, tracking or login. Read the [privacy policy](PRIVACY.md).
- Saved documents are encrypted with AES-256-GCM under one random key.
- **With a password,** that key is stored only wrapped by a key made from the password (PBKDF2-SHA256, 600,000 rounds). A 20-character recovery code, shown when the password is set, opens the documents if it is forgotten. Without both they can't be recovered.
- **Without a password,** the key sits in the app's private storage, so the phone's own lock is the protection.
- **Fingerprint unlock** seals the vault key under an Android Keystore key that works only after a fingerprint, and stops working when a new fingerprint is added.
- For reminders the expiry dates, and nothing else about a document, are kept outside the vault.
- Exported files are ordinary, unencrypted files. Photos of an unfinished draft wait unencrypted in the app's private temporary folder and are deleted when it is done.
- The code has not had an outside security review.

## Status

Version 2.2, early. Tested in desktop Chrome with sample pictures and a stand-in for the Android part. Testing on real phones is in progress: [open an issue](../../issues) with your phone model if something breaks. The Tamil text needs a native reader. **Never attach a photo of a real document to an issue.**

## How it is built

Plain HTML, CSS and JavaScript with no framework and no build step, inside a small Java WebView shell.

| Path | What it is |
|---|---|
| `web/app.js` | Screens and flow |
| `web/worker.js` | Corner finding, perspective correction and shadow removal, off the main thread |
| `web/vault.js` | Encryption, saved documents, backup |
| `web/files.js` | PDF, Word and ZIP writers, A4 layout |
| `web/tools/` | The extra tools, each loaded only when opened |
| `web/privacy.js` | The privacy policy in three languages. `node tools/policy.js` writes `PRIVACY.md` from it |
| `web/i18n.js` | All texts in three languages |
| `web/vendor/` | [pdf.js](https://github.com/mozilla/pdf.js) 3.11.174 and [pdf-lib](https://github.com/Hopding/pdf-lib) 1.17.1, loaded only when a PDF is opened or joined |
| `web/sw.js` | Offline use when hosted as a website |
| `android/` | Android shell: camera, files, printing, sharing, reminders, fingerprint |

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
android/build.sh web 4 2.2 liyawili.apk
```

Raise the version code (`4`) with every release.

## සිංහලෙන්

NIC, passport, licence වගේ ලියවිලි ෆෝන් එකේම encrypt කරලා තියාගෙන, ඕන වෙලාවක හරි size එකට print කරන්න, PDF, Word හෝ photo එකක් විදිහට යවන්න පුළුවන් නොමිලේ දෙන ඇප් එකක්. Internet ඕන නෑ.

## License

[MIT](LICENSE). © 2026 MR digital. pdf.js is by Mozilla under the [Apache License 2.0](web/vendor/LICENSE-pdfjs.txt). pdf-lib is under the [MIT license](web/vendor/LICENSE-pdf-lib.txt).
