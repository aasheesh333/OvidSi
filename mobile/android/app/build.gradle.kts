import java.util.Base64
import java.util.Properties

plugins {
    id("com.android.application")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

// The values of --dart-define-from-file, which Flutter hands to Gradle in base64. So the AdMob app id
// lives in config/app.json with everything else.
val appConfig: Map<String, String> =
    (findProperty("dart-defines") as String?).orEmpty()
        .split(",")
        .filter { it.isNotEmpty() }
        .map { String(Base64.getDecoder().decode(it)) }
        .associate { it.substringBefore("=") to it.substringAfter("=", "") }

// Google's public sample app id. It goes with the sample ad units.
val sampleAdMobAppId = "ca-app-pub-3940256099942544~3347511713"
val adMobAppId = appConfig["ADMOB_ANDROID_APP_ID"].orEmpty()
val adMobRewardedId = appConfig["ADMOB_ANDROID_REWARDED_ID"].orEmpty()

// Signing: android/key.properties on a computer, environment variables in CI.
val keyFile = rootProject.file("key.properties")
val keys = Properties().apply { if (keyFile.exists()) keyFile.inputStream().use { load(it) } }

fun signingValue(property: String, variable: String): String? =
    keys.getProperty(property) ?: System.getenv(variable)?.takeIf { it.isNotEmpty() }

val keystorePath = signingValue("storeFile", "KEYSTORE_PATH")
val keystorePassword = signingValue("storePassword", "STORE_PASSWORD")
val signingKeyPassword = signingValue("keyPassword", "KEY_PASSWORD")

val buildsRelease = gradle.startParameter.taskNames.any { it.contains("Release", ignoreCase = true) }
if (buildsRelease) {
    fun demand(condition: Boolean, problem: () -> String) {
        if (!condition) throw GradleException(problem())
    }
    demand(listOf(keystorePath, keystorePassword, signingKeyPassword).none { it == null }) {
        "A release build needs the upload key. Fill in android/key.properties (see config/README.md) or set " +
            "KEYSTORE_PATH, STORE_PASSWORD and KEY_PASSWORD. It is never signed with the debug key."
    }
    val missing = listOf(
        "FIREBASE_PROJECT_ID", "FIREBASE_SENDER_ID", "FIREBASE_ANDROID_API_KEY", "FIREBASE_ANDROID_APP_ID",
        "FIRESTORE_DATABASE_ID", "GOOGLE_WEB_CLIENT_ID", "API_BASE",
    ).filter { appConfig[it].isNullOrEmpty() }
    demand(missing.isEmpty()) {
        "Missing settings: ${missing.joinToString()}. Build with --dart-define-from-file=config/app.json."
    }
    demand(appConfig["DEMO"] != "true") { "A release build cannot run on demo data. Remove DEMO." }
    demand(adMobAppId.isEmpty() == adMobRewardedId.isEmpty()) {
        "Set both ADMOB_ANDROID_APP_ID and ADMOB_ANDROID_REWARDED_ID, or neither for test ads."
    }
}

android {
    namespace = "com.aistudio.ovidsi"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {
        // The id of the app that is already in use. It must never change.
        applicationId = "com.aistudio.ovidsi.krmvxp"
        minSdk = 24
        targetSdk = 36
        versionCode = flutter.versionCode
        versionName = flutter.versionName
        manifestPlaceholders["adMobAppId"] = adMobAppId.ifEmpty { sampleAdMobAppId }
    }

    signingConfigs {
        create("release") {
            storeFile = keystorePath?.let { rootProject.file(it) }
            storePassword = keystorePassword
            keyAlias = signingValue("keyAlias", "KEY_ALIAS") ?: "upload"
            keyPassword = signingKeyPassword
        }
    }

    buildTypes {
        // Flutter turns on R8 and resource shrinking for release and reads proguard-rules.pro.
        release {
            signingConfig = signingConfigs.getByName("release")
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

flutter {
    source = "../.."
}
