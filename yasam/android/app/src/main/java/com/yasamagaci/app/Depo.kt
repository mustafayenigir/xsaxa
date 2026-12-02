package com.yasamagaci.app

import android.content.Context
import org.json.JSONObject
import java.io.File
import java.net.URLDecoder
import java.net.URLEncoder

/**
 * Uygulamanın yerel deposu (günlük, eğitim notları, balıklar, ayarlar, hesap).
 * Her kayıt uygulamanın özel klasöründe ayrı bir dosyadır; başka uygulamalar okuyamaz.
 */
object Depo {
    private val kilit = Any()

    private fun klasor(c: Context) = File(c.filesDir, "veri").apply { mkdirs() }
    private fun dosya(c: Context, k: String) = File(klasor(c), URLEncoder.encode(k, "UTF-8") + ".json")

    fun al(c: Context, k: String): String? = synchronized(kilit) {
        val f = dosya(c, k)
        if (f.exists()) runCatching { f.readText() }.getOrNull() else null
    }

    fun yaz(c: Context, k: String, v: String) = synchronized(kilit) {
        val f = dosya(c, k)
        val tmp = File(f.parentFile, f.name + ".tmp")
        tmp.writeText(v)
        if (!tmp.renameTo(f)) { f.writeText(v); tmp.delete() }
    }

    fun sil(c: Context, k: String) = synchronized(kilit) { dosya(c, k).delete(); Unit }

    /** Anahtarı [on] ile başlayan bütün kayıtlar: { anahtar: "json metni" } */
    fun hepsi(c: Context, on: String): String = synchronized(kilit) {
        val o = JSONObject()
        klasor(c).listFiles()?.forEach { f ->
            if (!f.name.endsWith(".json")) return@forEach
            val k = runCatching { URLDecoder.decode(f.name.removeSuffix(".json"), "UTF-8") }.getOrNull() ?: return@forEach
            if (k.startsWith(on)) runCatching { o.put(k, f.readText()) }
        }
        o.toString()
    }
}
