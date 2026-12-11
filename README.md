# Zipizy

A free toolbox for everyday files: PDFs, photos, scans, audio, video, QR codes, invoices and more. 50 tools, no account, no limits.

Every tool runs on your device, in the browser or in the desktop app. Files are never uploaded.

## Use it

- **Website:** open the site in any current browser on a phone, tablet or computer.
- **Install it:** use your browser's *Install* or *Add to Home Screen*. Zipizy then opens like an app, works offline and shows up in your phone's Share menu, so you can send a PDF or photo straight to a tool.
- **Apps:** download the Windows app or the Android APK from the site's Download page, or any build from [Releases](https://github.com/denethraveesha-spec/Zipizy/releases). The desktop app can also set a file's *Date modified* on your computer when you save from the Metadata editor.

The desktop builds are not code-signed yet. Windows may show an unknown-publisher warning, and on macOS you may need to right-click the app and choose *Open* the first time.

## Tools

| Area | Tools |
| --- | --- |
| PDF | Merge, split, organize pages, compress, PDF to JPG/PNG, sign, page numbers, watermark, protect, unlock, JPG/PNG/HEIC to PDF |
| Images | Compress, resize, convert (including HEIC), crop, watermark, photo collage, aspect ratio calculator |
| Audio & video | Video to GIF, trim audio or video, audio converter (MP3, WAV, OGG, M4A), compress video |
| QR & scanning | QR code generator, QR and barcode scanner (camera or picture), barcode and label sheets, document scanner to PDF, image to text (OCR, 30+ languages), Wi-Fi, contact and WhatsApp QR codes |
| Business | Invoice and receipt maker, business card maker, email signature |
| Everyday | Unit converter, time zone converter, date calculator, percentage calculator, password generator |
| Text | Word counter, case converter, compare text |
| Files | Metadata viewer and editor (photos, PDF, Word, Excel, PowerPoint), ZIP files, file and text hashes |
| Developer | JSON formatter and compare, regex tester, Base64, UUID generator |

## Privacy

Nothing you open is uploaded. The only network requests are loading the site itself and, for OCR in languages other than English, a one-time download of that language's data from jsDelivr. See the [privacy page](src/pages/privacy.astro).

## Run from source

You need Node.js 22.12 or newer and npm.

```sh
git clone https://github.com/denethraveesha-spec/Zipizy.git
cd Zipizy
npm ci
npm run dev
```

Other commands:

```sh
npm test            # unit tests
npm run build       # static site in dist/
npm run desktop     # open the built site in the desktop app
npm run dist:win    # Windows installer in release/ (also dist:mac, dist:linux)
```

### Deploying

- **GitHub Pages:** in the repository settings, set *Pages > Source* to *GitHub Actions*. Every push to `main` then tests, builds and publishes the site. The workflow sets the right base path automatically.
- **Releases:** push a tag such as `v0.2.0`. The release workflow builds the Windows, macOS, Linux and Android apps and attaches them to a draft release for you to review and publish. The site's download buttons point to the latest published release.
- **Android signing:** without a key the APK is a test build that can't update an install from another build. To sign it with your own key, make one with `keytool -genkeypair -v -keystore zipizy.jks -alias zipizy -keyalg RSA -keysize 2048 -validity 10000`, then add the repository secrets `ANDROID_KEYSTORE_BASE64` (the file as base64), `ANDROID_KEYSTORE_PASSWORD` and `ANDROID_KEY_ALIAS`. Keep the key safe: you need the same one for every update.
- **Other hosts:** build with `SITE_URL` and `BASE_PATH` set, for example `SITE_URL=https://example.com BASE_PATH=/ npm run build`, and upload `dist/`.

## Limits

- Very large files can use a lot of memory, especially video and big PDFs. The desktop app handles them best.
- Audio and video tools need a browser with WebCodecs (current Chrome, Edge, Firefox or Safari). M4A output depends on the browser and system.
- Password-protected ZIP files can be listed but not unpacked. RAR and 7z aren't supported.
- A browser can't change a downloaded file's *Date modified*; the desktop app can.
- OCR quality depends on the photo. Straight, well-lit pages work best; try the document scanner first.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). To report a problem, open an issue with the steps, the browser or app version, and a sample file without personal information.

Built by [Deneth Raveesha](https://github.com/denethraveesha-spec). Licensed under [MIT](LICENSE). Dependencies keep their own licenses; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
