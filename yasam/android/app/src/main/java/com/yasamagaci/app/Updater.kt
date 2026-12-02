package com.yasamagaci.app

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executor

/**
 * Uygulama içi güncelleme: yeni sürüm uygulamanın içinde iner, Android'in kurulum ekranında
 * "Güncelle"ye basılınca eskisinin üzerine kurulur (günlük, notlar, balıklar silinmez).
 */
object Updater {
    private const val SURUM_URL = "https://github.com/mustafayenigir/xsaxa/releases/download/yasam-android/version.json"
    private var bekleyenApk: File? = null
    private var mesgul = false

    private fun ac(url: String): HttpURLConnection {
        var u = URL(url)
        repeat(6) {
            val c = (u.openConnection() as HttpURLConnection).apply {
                connectTimeout = 15_000
                readTimeout = 30_000
                instanceFollowRedirects = false
                setRequestProperty("Cache-Control", "no-cache")
            }
            val kod = c.responseCode
            if (kod in 300..399) {
                val yer = c.getHeaderField("Location") ?: return c
                c.disconnect()
                u = URL(u, yer)
            } else return c
        }
        return u.openConnection() as HttpURLConnection
    }

    /** Ağ işi: { ok, yeni, ad, url } */
    fun denetle(): JSONObject = try {
        val c = ac("$SURUM_URL?t=${System.currentTimeMillis() / 60000}")
        val j = JSONObject(c.inputStream.bufferedReader().use { it.readText() })
        c.disconnect()
        val url = j.optString("apk")
        JSONObject().put("ok", true)
            .put("yeni", j.optInt("code") > BuildConfig.VERSION_CODE && url.startsWith("https://"))
            .put("ad", j.optString("name")).put("url", url)
    } catch (_: Throwable) {
        JSONObject().put("ok", false)
    }

    fun indir(a: Activity, io: Executor, url: String) {
        if (mesgul || !url.startsWith("https://")) return
        mesgul = true
        val d16 = (16 * a.resources.displayMetrics.density).toInt()
        val bar = ProgressBar(a, null, android.R.attr.progressBarStyleHorizontal).apply { max = 100; isIndeterminate = true }
        val kutu = LinearLayout(a).apply { setPadding(d16 + d16 / 2, d16 / 2, d16 + d16 / 2, 0); addView(bar, LinearLayout.LayoutParams(-1, -2)) }
        val dlg = AlertDialog.Builder(a).setTitle("Yeni sürüm indiriliyor…").setView(kutu).setCancelable(false).show()
        io.execute {
            val f = File(File(a.cacheDir, "updates").apply { mkdirs() }, "guncelleme.apk")
            var ok = false
            try {
                val c = ac(url)
                val toplam = c.contentLengthLong
                c.inputStream.use { i ->
                    f.outputStream().use { o ->
                        val buf = ByteArray(64 * 1024)
                        var inen = 0L
                        var son = -1
                        while (true) {
                            val n = i.read(buf)
                            if (n < 0) break
                            o.write(buf, 0, n)
                            inen += n
                            if (toplam > 0) {
                                val y = (inen * 100 / toplam).toInt()
                                if (y != son) { son = y; a.runOnUiThread { bar.isIndeterminate = false; bar.progress = y } }
                            }
                        }
                    }
                }
                c.disconnect()
                ok = f.length() > 100_000
            } catch (_: Throwable) {
            }
            a.runOnUiThread {
                mesgul = false
                runCatching { dlg.dismiss() }
                if (!ok) { Toast.makeText(a, "Güncelleme indirilemedi. İnterneti kontrol edip tekrar deneyin.", Toast.LENGTH_LONG).show(); return@runOnUiThread }
                bekleyenApk = f
                kur(a)
            }
        }
    }

    /** İzin ekranından dönünce de çağrılır. */
    fun kur(a: Activity) {
        val f = bekleyenApk ?: return
        if (!f.exists()) { bekleyenApk = null; return }
        if (Build.VERSION.SDK_INT >= 26 && !a.packageManager.canRequestPackageInstalls()) {
            AlertDialog.Builder(a)
                .setTitle("Kurulum izni")
                .setMessage("Güncellemeyi kurmak için açılan ekranda \"Bu kaynaktan izin ver\"i açın, sonra geri dönün.")
                .setPositiveButton("İzin ekranını aç") { _, _ ->
                    runCatching { a.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + a.packageName))) }
                }
                .setNegativeButton("Vazgeç") { _, _ -> bekleyenApk = null }
                .show()
            return
        }
        bekleyenApk = null
        try {
            val uri = FileProvider.getUriForFile(a, a.packageName + ".files", f)
            a.startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (_: Throwable) {
            Toast.makeText(a, "Güncelleme kurulamadı.", Toast.LENGTH_LONG).show()
        }
    }
}
