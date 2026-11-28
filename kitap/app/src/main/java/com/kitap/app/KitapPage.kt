package com.kitap.app

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import org.json.JSONObject
import java.util.concurrent.Executor

/**
 * "Kitap" sekmesi: Kur'an-ı Kerim meali (Excel'deki "Kuran" sayfası). Ekran uygulamanın içindeki
 * kitap.html'dir; sunucuya istekleri bu köprü kimlikle birlikte iletir.
 */
@SuppressLint("SetJavaScriptEnabled", "AddJavascriptInterface")
class KitapPage(private val a: Activity, private val io: Executor, private val onAuthError: () -> Unit) {
    val web = WebView(a)
    private var loaded = false
    private var dark = false
    @Volatile private var books: Books = Books()
    private val bibleCache = object : LinkedHashMap<String, String>(32, 0.75f, true) {
        override fun removeEldestEntry(e: MutableMap.MutableEntry<String, String>?) = size > 40
    }

    init {
        val s = web.settings
        s.javaScriptEnabled = true
        s.domStorageEnabled = true
        s.setSupportZoom(false)
        s.allowContentAccess = false
        web.isVerticalScrollBarEnabled = true
        web.addJavascriptInterface(Bridge(), "Android")
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean =
                !request.url.toString().startsWith("file:///android_asset/")

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                loaded = true
                applyTheme()
            }
        }
    }

    fun load() {
        if (web.url == null) web.loadUrl("file:///android_asset/kitap.html")
    }

    fun setTextZoom(z: Int) { web.settings.textZoom = z }

    fun setDark(d: Boolean) {
        dark = d
        applyTheme()
    }

    private fun applyTheme() {
        if (loaded) web.evaluateJavascript("window.kitapTema && window.kitapTema(${if (dark) "true" else "false"})", null)
    }

    /** Yöneticinin verdiği kitap izinleri (Eski / Yeni Antlaşma / Kur'an). */
    fun setBooks(b: Books) {
        if (b == books) return
        books = b
        if (loaded) web.evaluateJavascript("window.kitapIzin && window.kitapIzin()", null)
    }

    fun setVisible(v: Boolean) {
        if (loaded) web.evaluateJavascript("window.kitapGorunur && window.kitapGorunur(${if (v) "true" else "false"})", null)
    }

    /** Geri tuşu: okuyucu içinde geri gidilebildiyse true. */
    fun back(done: (Boolean) -> Unit) {
        if (!loaded) return done(false)
        web.evaluateJavascript("window.kitapGeri ? window.kitapGeri() : 'false'") { v -> done(v?.contains("true") == true) }
    }

    inner class Bridge {
        @JavascriptInterface
        fun call(id: String, json: String) {
            io.execute {
                val id2 = Account.identity(a)
                val body = runCatching { JSONObject(json) }.getOrNull()
                val r = if (id2 != null && body != null) Api.authedRaw(id2, body) else null
                if (r != null && r.contains("\"error\":\"auth\"")) a.runOnUiThread { onAuthError() }
                a.runOnUiThread {
                    if (!a.isDestroyed) web.evaluateJavascript("window.__kitapCevap(${JSONObject.quote(id)}, ${JSONObject.quote(r ?: "")})", null)
                }
            }
        }

        @JavascriptInterface
        fun getBooks(): String = books.json()

        /** Kutsal Kitap Yeni Çeviri bölümü: getbible.net ("turkish"), yalnızca izinli kitaplar. */
        @JavascriptInterface
        fun bible(id: String, kitap: Int, bolum: Int) {
            val ok = kitap in 1..66 && bolum in 1..150 && (if (kitap <= 39) books.eski else books.yeni)
            io.execute {
                val key = "$kitap/$bolum"
                var r: String? = if (ok) synchronized(bibleCache) { bibleCache[key] } else null
                if (ok && r == null) {
                    r = get("https://api.getbible.net/v2/turkish/$kitap/$bolum.json")
                    if (r != null && r.contains("\"verses\"")) synchronized(bibleCache) { bibleCache[key] = r }
                }
                a.runOnUiThread {
                    if (!a.isDestroyed) web.evaluateJavascript("window.__kitapCevap(${JSONObject.quote(id)}, ${JSONObject.quote(r ?: "")})", null)
                }
            }
        }

        @JavascriptInterface
        fun copy(text: String) {
            a.runOnUiThread {
                val cm = a.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                cm.setPrimaryClip(ClipData.newPlainText("Kitap", text))
            }
        }

        @JavascriptInterface
        fun getPref(k: String): String = Account.pref(a, k)

        @JavascriptInterface
        fun setPref(k: String, v: String) = Account.setPref(a, k, v)
    }

    private fun get(url: String): String? {
        var c: java.net.HttpURLConnection? = null
        return try {
            c = (java.net.URL(url).openConnection() as java.net.HttpURLConnection).apply { connectTimeout = 15_000; readTimeout = 30_000 }
            if (c.responseCode in 200..299) c.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() } else null
        } catch (_: Throwable) {
            null
        } finally {
            try { c?.disconnect() } catch (_: Throwable) {}
        }
    }
}
