import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.yasamagaci.app"
    compileSdk = 36

    defaultConfig {
        // Meyvem ile aynı paket ve imza: telefonda Meyvem'in üzerine "Yaşam Ağacı" olarak kurulur
        applicationId = "com.scjegitim.app"
        minSdk = 26
        targetSdk = 34
        // Her derlemede sürüm artar; uygulama içi "Güncelle" bunu karşılaştırır
        val run = System.getenv("GITHUB_RUN_NUMBER")?.toIntOrNull() ?: 1
        versionCode = 100 + run
        versionName = "2.$run"
    }

    // Arayüz (giriş, takvim, günlük, Balıklarım...) bilgisayar uygulamasıyla ortak: yasam/web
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
    implementation("androidx.webkit:webkit:1.11.0")
    implementation("androidx.biometric:biometric:1.1.0")
    // Google Drive izni (yalnızca "drive.file"): eğitim notları Google Doküman olarak
    implementation("com.google.android.gms:play-services-auth:21.3.0")
}
