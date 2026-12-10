package com.sekmelik.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

/**
 * Sekmelik telefon uygulaması: bilgisayardaki arayüzün aynısı (sekmelik/web) bir WebView içinde çalışır.
 * Veriler telefonda saklanır; Ayarlar'dan Google E-Tabloya bağlanınca bilgisayarla eşitlenir.
 */
class MainActivity : AppCompatActivity() {
    private lateinit var web: WebView
    val io: ExecutorService = Executors.newCachedThreadPool()

    @Volatile var bekleyenPaylasim: String? = null
    private var bekleyenGit: String? = null
    private var sayfaHazir = false
    private var dosyaGeriCagri: ValueCallback<Array<Uri>>? = null
    private var yedekBekleyen: Pair<String, String>? = null

    private val dosyaSecici = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        dosyaGeriCagri?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(r.resultCode, r.data))
        dosyaGeriCagri = null
    }
    private val belgeOlustur = registerForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
        val (id, metin) = yedekBekleyen ?: return@registerForActivityResult
        yedekBekleyen = null
        if (uri == null) { cevap(id, "{\"ok\":false}"); return@registerForActivityResult }
        io.execute {
            val ok = try { contentResolver.openOutputStream(uri, "wt")?.use { it.write(metin.toByteArray()) }; true } catch (_: Throwable) { false }
            cevap(id, JSONObject().put("ok", ok).toString())
        }
    }
    private val bildirimIzni = registerForActivityResult(ActivityResultContracts.RequestPermission()) { verildi ->
        if (!verildi) Toast.makeText(this, "Bildirim izni verilmedi: hatırlatmalar bildirim olarak gelmez.", Toast.LENGTH_LONG).show()
    }

    @SuppressLint("SetJavaScriptEnabled", "JavascriptInterface")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Hatirlatici.kanalKur(this)

        val yukleyici = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        web = WebView(this)
        setContentView(web)
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            setSupportZoom(false)
            builtInZoomControls = false
        }
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                yukleyici.shouldInterceptRequest(request.url)

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (request.url.host == "appassets.androidplatform.net") return false
                // Uygulamanın içinden başka bir sayfaya gidilmez: tarayıcıda açılır
                try { startActivity(Intent(Intent.ACTION_VIEW, request.url)) } catch (_: Throwable) {}
                return true
            }

            override fun onPageFinished(view: WebView, url: String) {
                sayfaHazir = true
                bekleyenGit?.let { js("window.__sekmelikGit && window.__sekmelikGit(${JSONObject.quote(it)})") }
                bekleyenGit = null
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(w: WebView, cb: ValueCallback<Array<Uri>>, p: FileChooserParams): Boolean {
                dosyaGeriCagri?.onReceiveValue(null)
                dosyaGeriCagri = cb
                return try {
                    val i = Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
                    dosyaSecici.launch(Intent.createChooser(i, "Yedek dosyasını seç"))
                    true
                } catch (_: Throwable) { dosyaGeriCagri = null; false }
            }
        }
        web.addJavascriptInterface(Kopru(this), "Android")

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                // Önce arayüz: açık pencere/menü/çekmece kapanır, bir üst gruba çıkılır. Başta isek uygulama arka plana gider.
                web.evaluateJavascript("(window.sekmelikGeri && window.sekmelikGeri()) ? 1 : 0") { r ->
                    if (r != "1") moveTaskToBack(true)
                }
            }
        })

        niyetIsle(intent, false)
        if (savedInstanceState != null) web.restoreState(savedInstanceState)
        else web.loadUrl("https://appassets.androidplatform.net/assets/index.html")
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        niyetIsle(intent, true)
    }

    /** Paylaşılan link (Chrome › Paylaş › Sekmelik) ya da hatırlatma bildirimine dokunma. */
    private fun niyetIsle(i: Intent?, calisiyor: Boolean) {
        if (i == null) return
        if (i.action == Intent.ACTION_SEND) {
            val metin = i.getStringExtra(Intent.EXTRA_TEXT) ?: return
            val konu = i.getStringExtra(Intent.EXTRA_SUBJECT)
            val tum = if (!konu.isNullOrBlank() && !metin.contains(konu)) "$konu\n$metin" else metin
            i.action = null
            if (calisiyor && sayfaHazir) js("window.__sekmelikPaylasim && window.__sekmelikPaylasim(${JSONObject.quote(tum)})")
            else bekleyenPaylasim = tum
        }
        i.getStringExtra("git")?.let { id ->
            i.removeExtra("git")
            if (sayfaHazir) js("window.__sekmelikGit && window.__sekmelikGit(${JSONObject.quote(id)})") else bekleyenGit = id
        }
    }

    override fun onStart() {
        super.onStart()
        if (sayfaHazir) js("window.sekmelikGorunur && window.sekmelikGorunur(true)")
    }

    override fun onStop() {
        // Arka plana geçerken yazılanlar kaydedilsin ve E-Tabloya gönderilsin
        if (sayfaHazir) js("window.sekmelikGorunur && window.sekmelikGorunur(false)")
        super.onStop()
    }

    override fun onDestroy() {
        io.shutdown()
        web.destroy()
        super.onDestroy()
    }

    fun js(kod: String) = runOnUiThread { web.evaluateJavascript(kod, null) }

    /** Uzun süren işlerin cevabı arayüze (platform.js) */
    fun cevap(id: String, sonuc: String) =
        js("window.__sekmelikCevap && window.__sekmelikCevap(${JSONObject.quote(id)}, ${JSONObject.quote(sonuc)})")

    fun yedekKaydet(id: String, metin: String) {
        yedekBekleyen = id to metin
        val ad = "sekmelik-yedek-" + SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date()) + ".json"
        try { belgeOlustur.launch(ad) } catch (_: Throwable) { yedekBekleyen = null; cevap(id, "{\"ok\":false}") }
    }

    private var izinSoruldu = false
    fun bildirimIzniIste() {
        if (izinSoruldu || Build.VERSION.SDK_INT < 33) return
        izinSoruldu = true
        bildirimIzni.launch(Manifest.permission.POST_NOTIFICATIONS)
    }
}
