package com.yasamagaci.app

import android.app.Application
import android.content.Context
import android.os.Build
import android.util.Log

/** Uygulama çökerse hatayı saklar; bir sonraki açılışta sessizce yönetime (Excel "Hata Raporları") gönderilir. */
class YasamApp : Application() {
    override fun onCreate() {
        super.onCreate()
        val onceki = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { t, e ->
            try {
                val rapor = (Log.getStackTraceString(e)).take(3500)
                getSharedPreferences("hata", Context.MODE_PRIVATE).edit()
                    .putString("rapor", "[${t.name}] $rapor").commit()
            } catch (_: Throwable) {
            }
            onceki?.uncaughtException(t, e)
        }
    }

    companion object {
        fun model(): String = "${Build.MANUFACTURER} ${Build.MODEL} · Android ${Build.VERSION.RELEASE}"
    }
}
