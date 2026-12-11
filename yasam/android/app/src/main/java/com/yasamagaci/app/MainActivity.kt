package com.yasamagaci.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.provider.DocumentsContract
import android.media.MediaPlayer
import android.view.WindowManager
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import android.provider.MediaStore
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.IntentSenderRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.webkit.WebViewAssetLoader
import com.google.android.gms.auth.GoogleAuthUtil
import com.google.android.gms.auth.api.identity.AuthorizationRequest
import com.google.android.gms.auth.api.identity.Identity
import com.google.android.gms.common.api.Scope
import org.json.JSONObject
import java.util.concurrent.Executors

/**
 * Yaşam Ağacı (eski adı Meyvem). Arayüzün tamamı yasam/web klasöründeki sayfadır (bilgisayar
 * uygulamasıyla ortak). Bu sınıf sayfayı açar ve telefona özgü işleri yapar: sunucu, yerel depo,
 * içerik sayfası, Word dosyası kaydetme, parmak izi, sesli dikte, güncelleme.
 * Ekran görüntüsü ve ekran kaydı serbesttir (FLAG_SECURE kullanılmaz).
 */
class MainActivity : AppCompatActivity() {

    private lateinit var web: WebView
    private val io = Executors.newCachedThreadPool()
    private val ui = Handler(Looper.getMainLooper())
    private var sayfaHazir = false

    private var dosyaSecici: ValueCallback<Array<Uri>>? = null
    private var bekleyenDikte: String? = null
    private var bekleyenSistemSesi = false
    private var bekleyenProjeksiyon: String? = null
    private var bekleyenKayit: Triple<String, String, ByteArray>? = null   // id, mime, veri (Android 9 ve öncesi)

    // ---- Google Drive izni (Android'in kendi hesap seçme / izin ekranı) ----
    private var bekleyenDrive: String? = null
    private var sonDriveAnahtari: String? = null
    private var yazdirmaGorunumu: WebView? = null   // yazdırma bitene kadar silinmesin
    private var bekleyenKlasor: String? = null
    private var arkaOynatici: MediaPlayer? = null   // ekran kapalıyken WebView videoyu durdurursa ses buradan sürer

    // Dosyalarım: kişinin seçtiği klasör (izin kalıcı tutulur)
    private val klasorSecici = registerForActivityResult(ActivityResultContracts.OpenDocumentTree()) { uri ->
        val id = bekleyenKlasor ?: return@registerForActivityResult
        bekleyenKlasor = null
        if (uri == null) { cevap(id, JSONObject().put("ok", false).put("iptal", true)); return@registerForActivityResult }
        try {
            contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
            val belge = DocumentsContract.getTreeDocumentId(uri)
            var ad = belge.substringAfterLast(':').substringAfterLast('/').ifEmpty { "Klasör" }
            contentResolver.query(DocumentsContract.buildDocumentUriUsingTree(uri, belge), arrayOf(DocumentsContract.Document.COLUMN_DISPLAY_NAME), null, null, null)?.use {
                if (it.moveToFirst()) ad = it.getString(0) ?: ad
            }
            cevap(id, JSONObject().put("ok", true).put("agac", uri.toString()).put("belge", belge).put("ad", ad))
        } catch (_: Throwable) { cevap(id, JSONObject().put("ok", false)) }
    }
    private val driveIzinEkrani = registerForActivityResult(ActivityResultContracts.StartIntentSenderForResult()) { r ->
        val id = bekleyenDrive ?: return@registerForActivityResult
        bekleyenDrive = null
        if (r.resultCode != RESULT_OK) { cevap(id, JSONObject().put("ok", false).put("hata", "iptal")); return@registerForActivityResult }
        try {
            val s = Identity.getAuthorizationClient(this).getAuthorizationResultFromIntent(r.data)
            sonDriveAnahtari = s.accessToken
            cevap(id, JSONObject().put("ok", s.accessToken != null).put("token", s.accessToken ?: "").put("sure", 3300))
        } catch (e: Exception) {
            cevap(id, JSONObject().put("ok", false).put("hata", e.message ?: "hata"))
        }
    }
    private fun driveYetki(id: String, etkilesimli: Boolean) {
        val istek = AuthorizationRequest.builder()
            .setRequestedScopes(listOf(Scope("https://www.googleapis.com/auth/drive.file")))
            .build()
        Identity.getAuthorizationClient(this).authorize(istek)
            .addOnSuccessListener { s ->
                if (s.hasResolution()) {
                    val pi = s.pendingIntent
                    if (!etkilesimli || pi == null) { cevap(id, JSONObject().put("ok", false).put("hata", "izin_gerek")); return@addOnSuccessListener }
                    bekleyenDrive = id
                    try { driveIzinEkrani.launch(IntentSenderRequest.Builder(pi.intentSender).build()) }
                    catch (e: Exception) { bekleyenDrive = null; cevap(id, JSONObject().put("ok", false).put("hata", e.message ?: "hata")) }
                } else {
                    sonDriveAnahtari = s.accessToken
                    cevap(id, JSONObject().put("ok", s.accessToken != null).put("token", s.accessToken ?: "").put("sure", 3300))
                }
            }
            .addOnFailureListener { e -> cevap(id, JSONObject().put("ok", false).put("hata", e.message ?: "hata")) }
    }

    private val izinIste = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { sonuc ->
        val id = bekleyenDikte ?: return@registerForActivityResult
        bekleyenDikte = null
        if (sonuc[Manifest.permission.RECORD_AUDIO] == true || mikrofonIzniVar()) { if (bekleyenSistemSesi) projeksiyonIste(id) else dikteBaslat(id) }
        else cevap(id, JSONObject().put("ok", false).put("mesaj", "Mikrofon izni verilmedi. Dikte için Ayarlar › Uygulamalar › Yaşam Ağacı › İzinler'den mikrofonu açın."))
    }

    // Telefonun sesini yakalama izni (Android'in "kaydetmeye başlansın mı?" ekranı)
    private val projeksiyon = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        val id = bekleyenProjeksiyon ?: return@registerForActivityResult
        bekleyenProjeksiyon = null
        val veri = r.data
        if (r.resultCode != RESULT_OK || veri == null || Build.VERSION.SDK_INT < 29) {
            cevap(id, JSONObject().put("ok", false).put("mesaj", "Telefonun sesini dinleme izni verilmedi."))
            return@registerForActivityResult
        }
        try {
            SesYakalamaService.baslat(this, r.resultCode, veri)
            cevap(id, JSONObject().put("ok", true))
        } catch (_: Throwable) {
            cevap(id, JSONObject().put("ok", false).put("mesaj", "Ses yakalama başlatılamadı."))
        }
    }

    private fun projeksiyonIste(id: String) {
        if (Build.VERSION.SDK_INT < 29) {
            cevap(id, JSONObject().put("ok", false).put("mesaj", "Telefonun sesini yakalamak Android 10 ve üstünde çalışır."))
            return
        }
        bekleyenProjeksiyon = id
        try {
            val m = getSystemService(android.media.projection.MediaProjectionManager::class.java)
            projeksiyon.launch(m.createScreenCaptureIntent())
        } catch (_: Throwable) {
            bekleyenProjeksiyon = null
            cevap(id, JSONObject().put("ok", false).put("mesaj", "Ses yakalama izni istenemedi."))
        }
    }

    private val dosyaSec = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        val cb = dosyaSecici ?: return@registerForActivityResult
        dosyaSecici = null
        cb.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(r.resultCode, r.data))
    }

    private val belgeOlustur = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        val b = bekleyenKayit ?: return@registerForActivityResult
        bekleyenKayit = null
        val uri = r.data?.data
        if (r.resultCode != RESULT_OK || uri == null) { cevap(b.first, JSONObject().put("ok", false).put("iptal", true)); return@registerForActivityResult }
        try {
            contentResolver.openOutputStream(uri)?.use { it.write(b.third) }
            cevap(b.first, JSONObject().put("ok", true).put("yer", "Seçtiğiniz klasöre kaydedildi").put("uri", uri.toString()))
        } catch (_: Throwable) {
            cevap(b.first, JSONObject().put("ok", false).put("mesaj", "Dosya yazılamadı."))
        }
    }

    @SuppressLint("SetJavaScriptEnabled", "JavascriptInterface")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        web = WebView(this)
        setContentView(web)

        val yukleyici = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()
        val s = web.settings
        s.javaScriptEnabled = true
        s.domStorageEnabled = true
        s.allowFileAccess = false
        s.allowContentAccess = true
        s.mediaPlaybackRequiresUserGesture = false
        web.setBackgroundColor(ContextCompat.getColor(this, R.color.arka))
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                val u = request.url
                if (u.host == "appassets.androidplatform.net" && u.path?.startsWith("/dosya/") == true) return dosyaSun(request)
                return yukleyici.shouldInterceptRequest(u)
            }

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val u = request.url
                if (u.host == "appassets.androidplatform.net") return false
                disariAc(u.toString())
                return true
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                sayfaHazir = true
                sistemTemasiniBildir()
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(w: WebView?, cb: ValueCallback<Array<Uri>>?, p: FileChooserParams?): Boolean {
                dosyaSecici?.onReceiveValue(null)
                dosyaSecici = cb
                return try {
                    dosyaSec.launch(Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"))
                    true
                } catch (_: Throwable) { dosyaSecici = null; false }
            }
        }
        web.addJavascriptInterface(Kopru(), "Android")
        web.loadUrl("https://appassets.androidplatform.net/assets/index.html")

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (!sayfaHazir) { finish(); return }
                web.evaluateJavascript("window.yasamGeri ? window.yasamGeri() : false") { r -> if (r != "true") finish() }
            }
        })
        hataRaporuGonder()
    }

    // ------------------------------------------------------------ yaşam döngüsü
    override fun onStart() {
        super.onStart()
        DikteHub.dinleyici = { j -> ui.post { js("window.__dikte && window.__dikte($j)") } }
        if (sayfaHazir) js("window.yasamGorunur && window.yasamGorunur(true)")
    }

    override fun onResume() {
        super.onResume()
        Updater.kur(this)
    }

    override fun onStop() {
        DikteHub.dinleyici = null
        if (sayfaHazir) js("window.yasamGorunur && window.yasamGorunur(false)")
        super.onStop()
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        sistemTemasiniBildir()
    }

    override fun onDestroy() {
        runCatching { arkaOynatici?.release() }; arkaOynatici = null
        DikteHub.dinleyici = null
        io.shutdown()
        super.onDestroy()
    }

    private fun sistemTemasiniBildir() {
        val koyu = (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
        js("window.yasamSistemKoyu && window.yasamSistemKoyu($koyu)")
    }

    /**
     * Klasördeki dosyayı sayfaya verir (video ileri-geri sarılabilsin diye parça parça, aynı adresten).
     * Dikkat: WebView istenen aralığın başına kendisi atlar (InputStream.skip), sonra sonuna kadar okur.
     * Bu yüzden akış dosyanın başından verilir; biz yalnızca atlamayı hızlı yapar ve aralığın sonunda dururuz.
     */
    private fun dosyaSun(r: WebResourceRequest): WebResourceResponse? {
        val uri = Uri.parse(r.url.getQueryParameter("u") ?: return null)
        if (uri.scheme != "content") return null
        return try {
            val pfd = contentResolver.openFileDescriptor(uri, "r") ?: return null
            val boyut = pfd.statSize
            val tur = contentResolver.getType(uri) ?: "application/octet-stream"
            val giris = java.io.FileInputStream(pfd.fileDescriptor)
            val b = HashMap<String, String>()
            b["Accept-Ranges"] = "bytes"; b["Access-Control-Allow-Origin"] = "*"; b["Cache-Control"] = "no-store"
            val aralik = r.requestHeaders.entries.firstOrNull { it.key.equals("range", true) }?.value ?: ""
            val m = Regex("bytes=(\\d*)-(\\d*)").find(aralik)
            if (m != null && boyut > 0) {
                var bas = m.groupValues[1].toLongOrNull()
                var son = m.groupValues[2].toLongOrNull()
                if (bas == null) { bas = maxOf(0L, boyut - (son ?: 0L)); son = boyut - 1 }
                if (son == null || son >= boyut) son = boyut - 1
                if (bas > son) {
                    runCatching { giris.close(); pfd.close() }
                    b["Content-Range"] = "bytes */$boyut"
                    return WebResourceResponse(tur, null, 416, "Range Not Satisfiable", b, java.io.ByteArrayInputStream(ByteArray(0)))
                }
                b["Content-Range"] = "bytes $bas-$son/$boyut"; b["Content-Length"] = (son - bas + 1).toString()
                WebResourceResponse(tur, null, 206, "Partial Content", b, DosyaAkisi(giris, son + 1, pfd))
            } else {
                if (boyut >= 0) b["Content-Length"] = boyut.toString()
                WebResourceResponse(tur, null, 200, "OK", b, DosyaAkisi(giris, if (boyut >= 0) boyut else Long.MAX_VALUE, pfd))
            }
        } catch (_: Throwable) { null }
    }

    /** Dosyanın başından okunan akış: skip() okumadan ileri atlar, "son" konumunda (aralığın sonu) biter. */
    private class DosyaAkisi(private val ic: java.io.FileInputStream, private val son: Long, private val pfd: android.os.ParcelFileDescriptor) : java.io.InputStream() {
        private var konum = 0L
        override fun available(): Int = 0     // WebView aralık sınırını bundan hesaplamasın (2 GB üstü dosyalar da çalışsın)
        override fun skip(n: Long): Long {
            if (n <= 0 || konum >= son) return 0
            val yeni = minOf(son, konum + n)
            ic.channel.position(yeni)
            val atlanan = yeni - konum
            konum = yeni
            return atlanan
        }
        override fun read(): Int {
            if (konum >= son) return -1
            val c = ic.read()
            if (c >= 0) konum++
            return c
        }
        override fun read(b: ByteArray, off: Int, len: Int): Int {
            val kalan = son - konum
            if (kalan <= 0) return -1
            val n = ic.read(b, off, minOf(len.toLong(), kalan).toInt())
            if (n > 0) konum += n
            return n
        }
        override fun close() { runCatching { ic.close() }; runCatching { pfd.close() } }
    }

    private fun js(kod: String) { ui.post { runCatching { web.evaluateJavascript(kod, null) } } }

    private fun cevap(id: String, j: JSONObject?) = cevapMetin(id, j?.toString())
    private fun cevapMetin(id: String, s: String?) {
        js("window.__yasamCevap(${JSONObject.quote(id)}, ${JSONObject.quote(s ?: "")})")
    }

    // ------------------------------------------------------------ yardımcılar
    private fun disariAc(url: String) {
        try {
            val u = Uri.parse(url)
            val i = when (u.scheme?.lowercase()) {
                "tel" -> Intent(Intent.ACTION_DIAL, u)
                "sms" -> Intent(Intent.ACTION_SENDTO, u)
                else -> Intent(Intent.ACTION_VIEW, u)
            }
            startActivity(i)
        } catch (_: ActivityNotFoundException) {
            Toast.makeText(this, "Bu bağlantıyı açacak uygulama yok.", Toast.LENGTH_SHORT).show()
        } catch (_: Throwable) {
        }
    }

    private fun mikrofonIzniVar() =
        ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED

    private fun dikteBaslat(id: String) {
        try {
            DictationService.baslat(this, "tr-TR")
            cevap(id, JSONObject().put("ok", true))
        } catch (e: Throwable) {
            cevap(id, JSONObject().put("ok", false).put("mesaj", "Dikte başlatılamadı."))
        }
    }

    private fun dosyaYaz(id: String, ad: String, mime: String, veri: ByteArray) {
        if (Build.VERSION.SDK_INT >= 29) {
            io.execute {
                try {
                    val klasor = Environment.DIRECTORY_DOWNLOADS + "/Yaşam Ağacı"
                    val cv = ContentValues().apply {
                        put(MediaStore.MediaColumns.DISPLAY_NAME, ad)
                        put(MediaStore.MediaColumns.MIME_TYPE, mime)
                        put(MediaStore.MediaColumns.RELATIVE_PATH, klasor)
                        put(MediaStore.MediaColumns.IS_PENDING, 1)
                    }
                    val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv) ?: throw IllegalStateException()
                    contentResolver.openOutputStream(uri)?.use { it.write(veri) }
                    contentResolver.update(uri, ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }, null, null)
                    var gercekAd = ad
                    contentResolver.query(uri, arrayOf(MediaStore.MediaColumns.DISPLAY_NAME), null, null, null)?.use { c ->
                        if (c.moveToFirst()) gercekAd = c.getString(0) ?: ad
                    }
                    cevap(id, JSONObject().put("ok", true).put("yer", "İndirilenler › Yaşam Ağacı › $gercekAd").put("uri", uri.toString()))
                } catch (_: Throwable) {
                    cevap(id, JSONObject().put("ok", false).put("mesaj", "Dosya kaydedilemedi."))
                }
            }
        } else {
            ui.post {
                bekleyenKayit = Triple(id, mime, veri)
                try {
                    belgeOlustur.launch(Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime).putExtra(Intent.EXTRA_TITLE, ad))
                } catch (_: Throwable) {
                    bekleyenKayit = null
                    cevap(id, JSONObject().put("ok", false).put("mesaj", "Dosya kaydedilemedi."))
                }
            }
        }
    }

    /** Uygulama daha önce çöktüyse raporu sessizce gönderir. */
    private fun hataRaporuGonder() {
        val sp = getSharedPreferences("hata", Context.MODE_PRIVATE)
        val rapor = sp.getString("rapor", null) ?: return
        io.execute {
            val h = runCatching { JSONObject(Depo.al(this, "hesap") ?: "{}") }.getOrDefault(JSONObject())
            val b = JSONObject().put("action", "crash").put("app", "a").put("report", rapor)
                .put("version", BuildConfig.VERSION_NAME).put("model", YasamApp.model())
                .put("code", h.optString("code")).put("uuid", h.optString("uuid")).put("pwd", h.optString("pwd"))
            val r = Api.post(b.toString())
            if (r != null && JSONObject(r).optBoolean("ok")) sp.edit().remove("rapor").apply()
        }
    }

    // ------------------------------------------------------------ JavaScript köprüsü (platform.js ile aynı adlar)
    inner class Kopru {
        @JavascriptInterface fun post(id: String, govde: String) { io.execute { cevapMetin(id, Api.post(govde)) } }

        @JavascriptInterface fun get(k: String): String = Depo.al(this@MainActivity, k) ?: ""
        @JavascriptInterface fun set(k: String, v: String) { Depo.yaz(this@MainActivity, k, v) }
        @JavascriptInterface fun del(k: String) { Depo.sil(this@MainActivity, k) }
        @JavascriptInterface fun all(on: String): String = Depo.hepsi(this@MainActivity, on)

        @JavascriptInterface fun openSite(url: String, ad: String) { ui.post { if (url.startsWith("https://")) SiteActivity.ac(this@MainActivity, url, ad) } }
        @JavascriptInterface fun openZoom(url: String) { ui.post { ZoomOpen.open(this@MainActivity, url) } }
        @JavascriptInterface fun openExternal(url: String) { ui.post { disariAc(url) } }

        /** Notu yazdır: Android'in yazdırma ekranı açılır; oradan yazıcı ya da "PDF olarak kaydet" seçilir. */
        @JavascriptInterface fun yazdir(id: String, ad: String, html: String) {
            ui.post {
                try {
                    val w = WebView(this@MainActivity)
                    w.settings.javaScriptEnabled = false
                    yazdirmaGorunumu = w
                    w.webViewClient = object : WebViewClient() {
                        override fun onPageFinished(view: WebView, url: String?) {
                            val pm = getSystemService(Context.PRINT_SERVICE) as android.print.PrintManager
                            val ozellik = android.print.PrintAttributes.Builder().setMediaSize(android.print.PrintAttributes.MediaSize.ISO_A4).build()
                            pm.print(ad, view.createPrintDocumentAdapter(ad), ozellik)
                            cevap(id, JSONObject().put("ok", true))
                        }
                    }
                    w.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null)
                } catch (e: Exception) { cevap(id, JSONObject().put("ok", false).put("mesaj", "Yazdırılamadı.")) }
            }
        }

        @JavascriptInterface fun saveFile(id: String, ad: String, mime: String, b64: String) {
            val veri = try { Base64.decode(b64, Base64.DEFAULT) } catch (_: Throwable) { null }
            if (veri == null) { cevap(id, JSONObject().put("ok", false).put("mesaj", "Dosya hazırlanamadı.")); return }
            dosyaYaz(id, ad, mime, veri)
        }

        /** Siyah ekran: parlaklık en düşük, ekran açık kalır, çubuklar gizlenir (ses/video sürer). */
        @JavascriptInterface fun siyahEkran(ac: Boolean) {
            ui.post {
                window.attributes = window.attributes.also { it.screenBrightness = if (ac) 0f else WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE }
                if (ac) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                val c = WindowInsetsControllerCompat(window, window.decorView)
                if (ac) { c.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE; c.hide(WindowInsetsCompat.Type.systemBars()) }
                else c.show(WindowInsetsCompat.Type.systemBars())
            }
        }
        /** Ekran kapanınca ses sürsün: telefonu uyanık tutan bildirimli hizmet. */
        @JavascriptInterface fun arkaSes(ac: Boolean, ad: String) {
            ui.post {
                if (ac) AudioKeepAliveService.baslat(this@MainActivity, "🎧 " + ad.take(60) + " · ekran kapalıyken ses sürüyor")
                else if (arkaOynatici == null) AudioKeepAliveService.durdur(this@MainActivity)
            }
        }
        /** WebView videoyu arka planda durdurursa: sesi telefonun oynatıcısıyla kaldığı yerden sürdür. */
        @JavascriptInterface fun arkaOynat(id: String, uri: String, saniye: Double, hiz: Double) {
            ui.post {
                runCatching { arkaOynatici?.release() }
                try {
                    val mp = MediaPlayer()
                    mp.setWakeMode(this@MainActivity, android.os.PowerManager.PARTIAL_WAKE_LOCK)
                    mp.setDataSource(this@MainActivity, Uri.parse(uri))
                    mp.setOnPreparedListener {
                        runCatching { it.seekTo((saniye * 1000).toInt()) }
                        if (Build.VERSION.SDK_INT >= 23 && hiz > 0 && hiz != 1.0) runCatching { it.playbackParams = it.playbackParams.setSpeed(hiz.toFloat()) }
                        it.start()
                        cevap(id, JSONObject().put("ok", true))
                    }
                    mp.setOnErrorListener { _, _, _ -> cevap(id, JSONObject().put("ok", false)); true }
                    arkaOynatici = mp
                    AudioKeepAliveService.baslat(this@MainActivity, "🎧 Ses sürüyor · dokunun, uygulamaya dönün")
                    mp.prepareAsync()
                } catch (_: Throwable) { arkaOynatici = null; cevap(id, JSONObject().put("ok", false)) }
            }
        }
        @JavascriptInterface fun arkaDurdur(id: String) {
            ui.post {
                val mp = arkaOynatici
                arkaOynatici = null
                var konum = -1.0
                if (mp != null) {
                    runCatching { konum = mp.currentPosition / 1000.0 }
                    runCatching { mp.stop() }; runCatching { mp.release() }
                }
                AudioKeepAliveService.durdur(this@MainActivity)
                cevap(id, JSONObject().put("ok", mp != null).put("konum", konum))
            }
        }
        /** "Birlikte aç": hangi uygulamayla açılacağını kişi seçer. */
        @JavascriptInterface fun birlikteAc(yer: String) {
            ui.post {
                try {
                    val u = Uri.parse(yer)
                    val tur = contentResolver.getType(u) ?: "*/*"
                    val i = Intent(Intent.ACTION_VIEW).setDataAndType(u, tur).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    startActivity(Intent.createChooser(i, "Birlikte aç").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION))
                } catch (_: Throwable) {
                    Toast.makeText(this@MainActivity, "Bu dosyayı açacak uygulama bulunamadı.", Toast.LENGTH_LONG).show()
                }
            }
        }

        @JavascriptInterface fun klasorSec(id: String) {
            ui.post {
                bekleyenKlasor = id
                try { klasorSecici.launch(null) } catch (_: Throwable) { bekleyenKlasor = null; cevap(id, JSONObject().put("ok", false)) }
            }
        }
        /** Klasör içeriği: konum "agac|belge" (seçilen klasör izni + içindeki klasörün kimliği). */
        @JavascriptInterface fun klasorListe(id: String, konum: String) {
            io.execute {
                try {
                    val agac = Uri.parse(konum.substringBefore('|'))
                    val belge = konum.substringAfter('|')
                    val l = org.json.JSONArray()
                    val sutun = arrayOf(DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                        DocumentsContract.Document.COLUMN_MIME_TYPE, DocumentsContract.Document.COLUMN_SIZE, DocumentsContract.Document.COLUMN_LAST_MODIFIED)
                    contentResolver.query(DocumentsContract.buildChildDocumentsUriUsingTree(agac, belge), sutun, null, null, null)?.use { c ->
                        while (c.moveToNext() && l.length() < 3000) {
                            val ad = c.getString(1) ?: continue
                            if (ad.startsWith(".")) continue
                            val mime = c.getString(2) ?: ""
                            val klasor = mime == DocumentsContract.Document.MIME_TYPE_DIR
                            val did = c.getString(0)
                            l.put(JSONObject().put("ad", ad).put("klasor", klasor).put("mime", mime)
                                .put("boyut", if (c.isNull(3)) 0L else c.getLong(3)).put("zaman", if (c.isNull(4)) 0L else c.getLong(4))
                                .put("belge", did).put("uri", DocumentsContract.buildDocumentUriUsingTree(agac, did).toString()))
                        }
                    }
                    cevap(id, JSONObject().put("ok", true).put("ogeler", l))
                } catch (_: SecurityException) {
                    cevap(id, JSONObject().put("ok", false).put("izin", true))
                } catch (_: Throwable) { cevap(id, JSONObject().put("ok", false)) }
            }
        }
        @JavascriptInterface fun klasorUnut(id: String, agac: String) {
            runCatching { contentResolver.releasePersistableUriPermission(Uri.parse(agac), Intent.FLAG_GRANT_READ_URI_PERMISSION) }
            cevap(id, JSONObject().put("ok", true))
        }

        @JavascriptInterface fun openFile(yer: String) {
            ui.post {
                try {
                    val u = Uri.parse(yer)
                    val tur = contentResolver.getType(u) ?: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(u, tur).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION))
                } catch (_: ActivityNotFoundException) {
                    Toast.makeText(this@MainActivity, "Bu dosyayı açacak uygulama yok. Microsoft Word ya da Google Dokümanlar'ı yükleyin.", Toast.LENGTH_LONG).show()
                } catch (_: Throwable) {
                }
            }
        }

        @JavascriptInterface fun shareFile(yer: String, mime: String) {
            ui.post {
                try {
                    val i = Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, Uri.parse(yer)).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    startActivity(Intent.createChooser(i, "Paylaş"))
                } catch (_: Throwable) {
                }
            }
        }

        @JavascriptInterface fun biometricAvailable(): Boolean =
            BiometricManager.from(this@MainActivity).canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_WEAK) == BiometricManager.BIOMETRIC_SUCCESS

        @JavascriptInterface fun biometric(id: String, baslik: String) {
            ui.post {
                try {
                    val p = BiometricPrompt(this@MainActivity, ContextCompat.getMainExecutor(this@MainActivity), object : BiometricPrompt.AuthenticationCallback() {
                        override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) { cevap(id, JSONObject().put("ok", true)) }
                        override fun onAuthenticationError(errorCode: Int, errString: CharSequence) { cevap(id, JSONObject().put("ok", false)) }
                    })
                    p.authenticate(BiometricPrompt.PromptInfo.Builder()
                        .setTitle(baslik.ifBlank { "Yaşam Ağacı" })
                        .setNegativeButtonText("Şifreyle gir")
                        .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_WEAK)
                        .build())
                } catch (_: Throwable) {
                    cevap(id, JSONObject().put("ok", false))
                }
            }
        }

        @JavascriptInterface fun dictationStart(id: String, ayar: String) {
            ui.post {
                if (DictationService.calisiyor || SesYakalamaService.calisiyor) { cevap(id, JSONObject().put("ok", true)); return@post }
                val sistem = runCatching { JSONObject(ayar).optString("kaynak") == "sistem" }.getOrDefault(false)
                if (sistem) {
                    bekleyenSistemSesi = true
                    if (mikrofonIzniVar()) projeksiyonIste(id)
                    else { bekleyenDikte = id; izinIste.launch(arrayOf(Manifest.permission.RECORD_AUDIO)) }
                    return@post
                }
                bekleyenSistemSesi = false
                if (!android.speech.SpeechRecognizer.isRecognitionAvailable(this@MainActivity)) {
                    cevap(id, JSONObject().put("ok", false).put("mesaj", "Bu telefonda ses tanıma hizmeti bulunamadı. Google uygulamasını yükleyip güncelleyin."))
                    return@post
                }
                val gerek = mutableListOf<String>()
                if (!mikrofonIzniVar()) gerek.add(Manifest.permission.RECORD_AUDIO)
                if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    gerek.add(Manifest.permission.POST_NOTIFICATIONS)
                }
                if (gerek.isEmpty() || (gerek.size == 1 && gerek[0] == Manifest.permission.POST_NOTIFICATIONS && getSharedPreferences("izin", 0).getBoolean("bildirimSoruldu", false))) {
                    dikteBaslat(id); return@post
                }
                getSharedPreferences("izin", 0).edit().putBoolean("bildirimSoruldu", true).apply()
                bekleyenDikte = id
                izinIste.launch(gerek.toTypedArray())
            }
        }

        @JavascriptInterface fun dictationStop() {
            ui.post {
                DictationService.durdur(this@MainActivity)
                if (Build.VERSION.SDK_INT >= 29) SesYakalamaService.durdur(this@MainActivity)
            }
        }
        @JavascriptInterface fun dictationDrain(): String = DikteHub.bosalt(this@MainActivity)
        @JavascriptInterface fun dictationActive(): Boolean = DictationService.calisiyor || SesYakalamaService.calisiyor

        @JavascriptInterface fun googleOpen() { ui.post { SiteActivity.google(this@MainActivity) } }
        @JavascriptInterface fun googleStatus(id: String) { ui.post { cevap(id, JSONObject().put("bagli", SiteActivity.googleBagli())) } }
        @JavascriptInterface fun googleSignOut(id: String) {
            ui.post {
                android.webkit.CookieManager.getInstance().removeAllCookies { android.webkit.CookieManager.getInstance().flush(); cevap(id, JSONObject().put("ok", true)) }
            }
        }

        @JavascriptInterface fun driveToken(id: String, etkilesimli: Boolean) { ui.post { driveYetki(id, etkilesimli) } }
        @JavascriptInterface fun driveSignOut(id: String) {
            val t = sonDriveAnahtari
            sonDriveAnahtari = null
            io.execute {
                try { if (t != null) GoogleAuthUtil.clearToken(this@MainActivity, t) } catch (_: Exception) {}
                cevap(id, JSONObject().put("ok", true))
            }
        }

        @JavascriptInterface fun version(): String = BuildConfig.VERSION_NAME
        @JavascriptInterface fun model(): String = YasamApp.model()
        @JavascriptInterface fun checkUpdate(id: String) { io.execute { cevap(id, Updater.denetle()) } }
        @JavascriptInterface fun installUpdate(url: String) { ui.post { Updater.indir(this@MainActivity, io, url) } }
        @JavascriptInterface fun exitApp() { ui.post { finish() } }
        @JavascriptInterface fun shareText(t: String) {
            ui.post {
                try {
                    startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, t), "Raporu paylaş"))
                } catch (_: Throwable) {
                }
            }
        }
        @JavascriptInterface fun copy(t: String) {
            ui.post { (getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager).setPrimaryClip(ClipData.newPlainText("Yaşam Ağacı", t)) }
        }
    }
}
