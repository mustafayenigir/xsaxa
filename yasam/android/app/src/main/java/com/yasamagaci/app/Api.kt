package com.yasamagaci.app

import java.net.HttpURLConnection
import java.net.URL

/** Google Apps Script sunucusu (Meyvem'in E-Tablosu). Ana iş parçacığında ÇAĞIRMAYIN. */
object Api {
    const val URL_ADRES =
        "https://script.google.com/macros/s/AKfycbyUwCt2kyUA4npnPIaqJztXCNsq6B0anGvRWaW5UwfHKBhHbgGadagfocj-KH2jeSYt/exec"

    /** JSON gövdeyi gönderir, yanıt metnini döndürür; ağ hatasında null. */
    fun post(govde: String): String? {
        var c: HttpURLConnection? = null
        return try {
            c = (URL(URL_ADRES).openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 10_000
                readTimeout = 30_000
                doOutput = true
                setRequestProperty("Content-Type", "text/plain; charset=utf-8")
                instanceFollowRedirects = true
            }
            c.outputStream.use { it.write(govde.toByteArray(Charsets.UTF_8)) }
            val s = if (c.responseCode in 200..299) c.inputStream else c.errorStream
            val t = s?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: return null
            if (t.trimStart().startsWith("{")) t else null
        } catch (_: Throwable) {
            null
        } finally {
            runCatching { c?.disconnect() }
        }
    }
}
