import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.sekmelik.app"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.sekmelik.app"
        minSdk = 26
        targetSdk = 34
        // Her derlemede sürüm artar; uygulama yeni sürüm olup olmadığını bununla anlar
        val run = System.getenv("GITHUB_RUN_NUMBER")?.toIntOrNull() ?: 1
        versionCode = run
        versionName = "1.$run"
    }

    // Arayüz bilgisayar uygulamasıyla ortak: sekmelik/web
    sourceSets["main"].assets.srcDirs("src/main/assets", "../../web")

    buildFeatures {
        buildConfig = true
    }

    signingConfigs {
        getByName("debug") {
            storeFile = file("debug.keystore")
            storePassword = "android"
            keyAlias = "androiddebugkey"
            keyPassword = "android"
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

kotlin {
    compilerOptions { jvmTarget.set(JvmTarget.JVM_17) }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.11.0")
    // Bilgisayardaki "Telefona aktar" QR kodunu okumak için (Google Play hizmetleri; kamera izni gerekmez)
    implementation("com.google.android.gms:play-services-code-scanner:16.1.0")
}
