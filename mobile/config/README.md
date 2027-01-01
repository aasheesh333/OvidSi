# App settings

The app reads its settings when it is built. None of them is a password: Firebase keys, client ids and ad unit ids can be
read from every installed app. Server secrets, keystores and passwords never belong here.

1. Copy `app.example.json` to `app.json`. Git ignores the copy.
2. Fill it in with the table below.
3. Run `flutter run --dart-define-from-file=config/app.json`.

To look at the app without any account, run `flutter run --dart-define=DEMO=true`. Everything then lives in memory.
A release build refuses `DEMO`. When a setting is missing, a debug build
opens a page that names it and a release build for Android stops.

| Key | What it is | Where to find it |
| --- | --- | --- |
| `FIREBASE_PROJECT_ID` | The Firebase project | Firebase console, Project settings, General |
| `FIREBASE_SENDER_ID` | Project number | the same page |
| `FIREBASE_STORAGE_BUCKET` | Optional, the app does not use Storage | the same page |
| `FIREBASE_ANDROID_API_KEY` | `current_key` of the Android app | `google-services.json` of `com.aistudio.ovidsi.krmvxp` |
| `FIREBASE_ANDROID_APP_ID` | `mobilesdk_app_id`, looks like `1:123:android:abc` | the same file |
| `FIREBASE_IOS_API_KEY` | `API_KEY` of the iOS app | `GoogleService-Info.plist` |
| `FIREBASE_IOS_APP_ID` | `GOOGLE_APP_ID`, looks like `1:123:ios:abc` | the same file |
| `FIRESTORE_DATABASE_ID` | The named database, or `(default)` | Firebase console, Firestore, the list of databases |
| `GOOGLE_WEB_CLIENT_ID` | The OAuth client of type Web. Android needs this one too | Google Cloud console, Credentials |
| `GOOGLE_IOS_CLIENT_ID` | The OAuth client of type iOS | `CLIENT_ID` in `GoogleService-Info.plist` |
| `API_BASE` | The OvidSi server, starting with `https://` | `https://ovidsi.com` |
| `SITE_DOMAIN` | Invitation pages live at `name.` in front of this | `ovidsi.com` |
| `SITE_BASE` | The website with the privacy policy and the terms | `https://ovidsi.com` |
| `ADMOB_ANDROID_APP_ID` | AdMob app id, with a `~` in it | AdMob, App settings |
| `ADMOB_ANDROID_REWARDED_ID` | Rewarded ad unit, with a `/` in it | AdMob, Ad units |
| `ADMOB_IOS_REWARDED_ID` | Rewarded ad unit for iOS | AdMob, Ad units |

Without AdMob ids the app shows Google's test ads. Debug builds always show test ads, so nobody clicks a real one by
accident. AdMob does not confirm test ads to the server, so a server that insists on that answers a debug build with
"could not confirm the ad".

## iOS

Two values are needed inside `Info.plist`. Put them in `ios/Flutter/AppConfig.local.xcconfig`, which git ignores:

```
ADMOB_APP_ID = ca-app-pub-0000000000000000~0000000000
GOOGLE_REVERSED_CLIENT_ID = com.googleusercontent.apps.000-abc
```

The second one is `REVERSED_CLIENT_ID` in `GoogleService-Info.plist`. Sign in with Apple and App Attest have to be turned on
for the app id in the Apple developer account.

## Signing for Android

A release build needs the upload key, and stops when it is not there. On a computer, put it in `android/key.properties`,
which git ignores:

```
storeFile=/path/to/upload-keystore.jks
storePassword=...
keyAlias=upload
keyPassword=...
```

In CI the same values are `KEYSTORE_PATH`, `STORE_PASSWORD`, `KEY_ALIAS` and `KEY_PASSWORD`.

```
flutter build appbundle --release --dart-define-from-file=config/app.json --obfuscate --split-debug-info=build/symbols
```

Keep the `build/symbols` folder of every version you publish. Without it crash reports cannot be read.

`.github/workflows/flutter.yml` does the same on `main` when these repository secrets exist: `MOBILE_APP_CONFIG` (the whole
text of `app.json`), `UPLOAD_KEYSTORE_BASE64`, `STORE_PASSWORD` and `KEY_PASSWORD`. It never publishes anything.

## Pictures

- New invitation artwork in `assets/`: `dart run config/sync_assets.dart`, which writes the folder list in `pubspec.yaml`.
- The app icon and the start screen: `node config/brand/draw.mjs`, then the two commands at the top of that file.
