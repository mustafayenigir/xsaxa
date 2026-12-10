package com.sekmelik.app

import java.io.ByteArrayOutputStream
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URL
import java.nio.charset.Charset

/** İnternet işleri: sayfa başlığı, Google E-Tablo (Apps Script) isteği, sürüm denetimi. Hepsi arka planda çağrılır. */
object Ag {
    private const val TARAYICI_KIMLIGI =
        "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0 Mobile Safari/537.36"

    /** Yönlendirmeleri elle izler (http→https ve 302 sonrası GET dahil). */
    private fun baglan(adres: String, govde: String? = null, zamanAsimi: Int = 15_000): HttpURLConnection {
        var u = URL(adres)
        var gonderilecek = govde
        repeat(8) {
            val c = (u.openConnection() as HttpURLConnection).apply {
                connectTimeout = zamanAsimi
                readTimeout = if (gonderilecek != null) 60_000 else zamanAsimi
                instanceFollowRedirects = false
                setRequestProperty("User-Agent", TARAYICI_KIMLIGI)
                setRequestProperty("Accept-Language", "tr-TR,tr;q=0.9,en;q=0.8")
            }
            if (gonderilecek != null) {
                c.requestMethod = "POST"
                c.doOutput = true
                c.setRequestProperty("Content-Type", "text/plain;charset=utf-8")
                c.outputStream.use { it.write(gonderilecek!!.toByteArray(Charsets.UTF_8)) }
            }
            val kod = c.responseCode
            if (kod in 300..399) {
                val yer = c.getHeaderField("Location") ?: return c
                c.disconnect()
                u = URL(u, yer)
                // Apps Script: POST'un cevabı 302 ile gösterilen adresten GET ile alınır
                if (kod != 307 && kod != 308) gonderilecek = null
            } else return c
        }
        throw IllegalStateException("Çok fazla yönlendirme")
    }

    private fun oku(i: InputStream, sinir: Int): ByteArray {
        val o = ByteArrayOutputStream()
        val buf = ByteArray(16 * 1024)
        while (o.size() < sinir) {
            val n = i.read(buf)
            if (n < 0) break
            o.write(buf, 0, n)
            if (o.size() > 2048 && String(o.toByteArray(), Charsets.ISO_8859_1).contains("</title>", ignoreCase = true)) break
        }
        return o.toByteArray()
    }

    /** Google E-Tablo eşitlemesi: yalnızca script.google.com adresine. Cevap metni ya da null. */
    fun post(adres: String, govde: String): String? {
        if (!Regex("^https://script\\.google(usercontent)?\\.com/").containsMatchIn(adres)) return null
        return try {
            val c = baglan(adres, govde)
            val akis = if (c.responseCode >= 400) c.errorStream else c.inputStream
            val metin = akis?.use { String(it.readBytes(), Charsets.UTF_8) } ?: ""
            c.disconnect()
            metin
        } catch (_: Throwable) {
            null
        }
    }

    fun metinAl(adres: String): String? = try {
        val c = baglan(adres)
        val m = if (c.responseCode in 200..299) c.inputStream.use { String(it.readBytes(), Charsets.UTF_8) } else null
        c.disconnect()
        m
    } catch (_: Throwable) {
        null
    }

    /** Sayfa başlığı (link eklerken başlık yazmak zorunda kalınmasın). */
    fun baslik(adres: String): String {
        if (!adres.startsWith("http://") && !adres.startsWith("https://")) return ""
        return try {
            val c = baglan(adres, zamanAsimi = 8_000)
            val tur = c.contentType ?: ""
            if (c.responseCode !in 200..299 || !tur.contains("html", ignoreCase = true)) { c.disconnect(); return "" }
            val ham = c.inputStream.use { oku(it, 300_000) }
            c.disconnect()
            var kod = Regex("charset=([\\w-]+)", RegexOption.IGNORE_CASE).find(tur)?.groupValues?.get(1)
            if (kod == null) kod = Regex("<meta[^>]+charset=[\"']?([\\w-]+)", RegexOption.IGNORE_CASE)
                .find(String(ham, Charsets.ISO_8859_1))?.groupValues?.get(1)
            val metin = try { String(ham, Charset.forName(kod ?: "UTF-8")) } catch (_: Throwable) { String(ham, Charsets.UTF_8) }
            val m = Regex("<title[^>]*>([\\s\\S]*?)</title>", RegexOption.IGNORE_CASE).find(metin)
                ?: Regex("<meta[^>]+property=[\"']og:title[\"'][^>]+content=[\"']([^\"']+)", RegexOption.IGNORE_CASE).find(metin)
                ?: return ""
            m.groupValues[1].replace(Regex("\\s+"), " ").trim()
                .replace(Regex("&#(\\d+);")) { String(Character.toChars(it.groupValues[1].toInt())) }
                .replace(Regex("&#x([0-9a-fA-F]+);")) { String(Character.toChars(it.groupValues[1].toInt(16))) }
                .replace("&quot;", "\"").replace("&#39;", "'").replace("&apos;", "'")
                .replace("&lt;", "<").replace("&gt;", ">").replace("&nbsp;", " ").replace("&amp;", "&")
                .take(300)
        } catch (_: Throwable) {
            ""
        }
    }
}
