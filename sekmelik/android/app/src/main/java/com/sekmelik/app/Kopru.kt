package com.sekmelik.app

import android.Manifest
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Browser
import android.webkit.JavascriptInterface
import androidx.core.content.ContextCompat
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Arayüzün (sekmelik/web) "window.Android" nesnesi. platform.js bu yöntemleri bilgisayardaki karşılıklarıyla eşler.
 * Eş zamanlı olanlar doğrudan değer döner; uzun sürenler (id, arg) alır ve cevabı window.__sekmelikCevap(id, metin) ile verir.
 */
class Kopru(private val a: MainActivity) {

    private val veriDosyasi get() = File(a.filesDir, "veri.json")

    // ------------------------------------------------------------ veri
    @JavascriptInterface
    fun yukle(): String = try { if (veriDosyasi.exists()) veriDosyasi.readText() else "" } catch (_: Throwable) { "" }

    @JavascriptInterface
    fun kaydet(metin: String): Boolean = synchronized(this) {
        try {
            val gecici = File(a.filesDir, "veri.json.tmp")
            gecici.writeText(metin)
            if (!gecici.renameTo(veriDosyasi)) { veriDosyasi.writeText(metin); gecici.delete() }
            gunlukYedek(metin)
            true
        } catch (_: Throwable) { false }
    }

    /** Her gün bir yedek (son 14 gün) — telefonda bir şey ters giderse geri dönülebilsin. */
    private fun gunlukYedek(metin: String) {
        val klasor = File(a.filesDir, "yedekler").apply { mkdirs() }
        val bugun = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
        val f = File(klasor, "sekmelik-$bugun.json")
        if (f.exists()) return
        f.writeText(metin)
        klasor.listFiles()?.sortedByDescending { it.name }?.drop(14)?.forEach { it.delete() }
    }

    @JavascriptInterface
    fun surum(): String = BuildConfig.VERSION_NAME

    // ------------------------------------------------------------ tarayıcılar
    private val bilinen = linkedMapOf(
        "com.android.chrome" to "Chrome",
        "com.microsoft.emmx" to "Edge",
        "com.brave.browser" to "Brave",
        "org.mozilla.firefox" to "Firefox",
        "com.sec.android.app.sbrowser" to "Samsung Internet",
        "com.opera.browser" to "Opera",
        "com.opera.gx" to "Opera GX",
        "com.vivaldi.browser" to "Vivaldi",
        "com.duckduckgo.mobile.android" to "DuckDuckGo",
        "com.yandex.browser" to "Yandex",
    )

    private fun yuklu(paket: String): Boolean = try {
        a.packageManager.getApplicationInfo(paket, 0).enabled
    } catch (_: PackageManager.NameNotFoundException) { false }

    @JavascriptInterface
    fun tarayicilar(): String {
        val l = JSONArray()
        for ((p, ad) in bilinen) if (yuklu(p)) l.put(JSONObject().put("id", p).put("ad", ad).put("tur", "android").put("profiller", JSONArray()))
        return l.toString()
    }

    /** Telefonun varsayılan tarayıcısı (seçilmemişse null). */
    private fun varsayilanTarayici(): String? {
        val r = a.packageManager.resolveActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://example.com")), PackageManager.MATCH_DEFAULT_ONLY)
        val p = r?.activityInfo?.packageName ?: return null
        return if (p == "android" || p.contains("resolver")) null else p
    }

    @JavascriptInterface
    fun ac(json: String): String {
        val o = try { JSONObject(json) } catch (_: Throwable) { JSONObject() }
        val urller = mutableListOf<String>()
        o.optJSONArray("urller")?.let { for (i in 0 until it.length()) { val u = it.optString(i); if (u.startsWith("http://") || u.startsWith("https://")) urller.add(u) } }
        if (urller.isEmpty()) return JSONObject().put("ok", false).put("hata", "Açılacak geçerli link yok.").toString()
        val istenen = o.optString("tarayici")
        var paket: String? = if (istenen.isNotEmpty() && istenen != "varsayilan") {
            if (!yuklu(istenen)) return JSONObject().put("ok", false).put("hata", "Bu tarayıcı telefonda yüklü değil.").toString()
            istenen
        } else varsayilanTarayici()
        // Varsayılan seçilmemişse birden çok link için her seferinde "hangi uygulama?" sorulmasın
        if (paket == null && urller.size > 1) paket = bilinen.keys.firstOrNull { yuklu(it) }
        return try {
            for (u in urller) {
                val i = Intent(Intent.ACTION_VIEW, Uri.parse(u)).addCategory(Intent.CATEGORY_BROWSABLE)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    .putExtra(Browser.EXTRA_CREATE_NEW_TAB, true)
                if (paket != null) i.setPackage(paket)
                a.startActivity(i)
            }
            JSONObject().put("ok", true).toString()
        } catch (_: ActivityNotFoundException) {
            JSONObject().put("ok", false).put("hata", "Linki açacak bir tarayıcı bulunamadı.").toString()
        } catch (t: Throwable) {
            JSONObject().put("ok", false).put("hata", t.message ?: "Açılamadı.").toString()
        }
    }

    @JavascriptInterface
    fun harici(u: String): Boolean {
        if (!(u.startsWith("https://") || u.startsWith("http://") || u.startsWith("mailto:"))) return false
        return try {
            a.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(u)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); true
        } catch (_: Throwable) { false }
    }

    @JavascriptInterface
    fun kopyala(t: String): Boolean {
        a.runOnUiThread {
            val cm = a.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            cm.setPrimaryClip(ClipData.newPlainText("Sekmelik", t))
        }
        return true
    }

    // ------------------------------------------------------------ uzun süren işler (cevap sonra gelir)
    @JavascriptInterface
    fun baslik(id: String, url: String) { a.io.execute { a.cevap(id, Ag.baslik(url)) } }

    @JavascriptInterface
    fun post(id: String, arg: String) {
        a.io.execute {
            val o = try { JSONObject(arg) } catch (_: Throwable) { JSONObject() }
            val m = Ag.post(o.optString("url"), o.optString("govde"))
            a.cevap(id, if (m == null) JSONObject().put("ok", false).toString() else JSONObject().put("ok", true).put("metin", m).toString())
        }
    }

    @JavascriptInterface
    fun guncelleme(id: String, @Suppress("UNUSED_PARAMETER") arg: String) {
        a.io.execute {
            val m = Ag.metinAl("$SURUM_URL?t=${System.currentTimeMillis() / 60000}")
            val sonuc = try {
                val j = JSONObject(m ?: "")
                val url = j.optString("apk")
                JSONObject().put("yeni", j.optInt("code") > BuildConfig.VERSION_CODE && url.startsWith("https://"))
                    .put("ad", j.optString("name")).put("url", url)
            } catch (_: Throwable) { JSONObject().put("yeni", false) }
            a.cevap(id, sonuc.toString())
        }
    }

    @JavascriptInterface
    fun disaAktar(id: String, metin: String) {
        a.runOnUiThread { a.yedekKaydet(id, metin) }
    }

    @JavascriptInterface
    fun qrTara(id: String, @Suppress("UNUSED_PARAMETER") arg: String) {
        a.runOnUiThread {
            try {
                val sec = GmsBarcodeScannerOptions.Builder().setBarcodeFormats(Barcode.FORMAT_QR_CODE).build()
                GmsBarcodeScanning.getClient(a, sec).startScan()
                    .addOnSuccessListener { a.cevap(id, it.rawValue ?: "") }
                    .addOnCanceledListener { a.cevap(id, "") }
                    .addOnFailureListener { a.cevap(id, "") }
            } catch (_: Throwable) {
                a.cevap(id, "")
            }
        }
    }

    // ------------------------------------------------------------ hatırlatma ve paylaşım
    @JavascriptInterface
    fun hatirlatmalar(json: String) {
        val bos = try { JSONArray(json).length() == 0 } catch (_: Throwable) { true }
        if (!bos && Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(a, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            a.runOnUiThread { a.bildirimIzniIste() }
        }
        Hatirlatici.kur(a.applicationContext, json)
    }

    @JavascriptInterface
    fun bekleyenPaylasim(): String {
        val p = a.bekleyenPaylasim ?: ""
        a.bekleyenPaylasim = null
        return p
    }

    companion object {
        const val SURUM_URL = "https://github.com/mustafayenigir/xsaxa/releases/download/sekmelik-android/version.json"
    }
}
