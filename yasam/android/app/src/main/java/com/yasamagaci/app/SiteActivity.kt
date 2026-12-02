package com.yasamagaci.app

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.PopupMenu
import android.widget.ProgressBar
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import java.io.ByteArrayInputStream

/**
 * İçerikler (Excel "İçerikler" sayfasındaki linkler) tam ekran açılır. Geri tuşu sitede geri gider,
 * en başta ise uygulamaya döner. Ekran kapansa da ses sürer. Google hesabı bağlama da burada yapılır.
 */
class SiteActivity : AppCompatActivity() {

    companion object {
        private const val GOOGLE_GIRIS = "https://accounts.google.com/ServiceLogin?hl=tr&continue=https%3A%2F%2Fmyaccount.google.com%2F"
        private val GOOGLE_OTURUM = Regex("(^|;\\s*)(SID|__Secure-1PSID|__Secure-3PSID)=")

        fun ac(c: Context, url: String, ad: String) {
            c.startActivity(Intent(c, SiteActivity::class.java).putExtra("url", url).putExtra("ad", ad))
        }

        fun google(c: Context) {
            c.startActivity(Intent(c, SiteActivity::class.java).putExtra("url", GOOGLE_GIRIS).putExtra("google", true))
        }

        fun googleBagli(): Boolean {
            val cm = CookieManager.getInstance()
            val c = (cm.getCookie("https://accounts.google.com") ?: "") + ";" + (cm.getCookie("https://www.google.com") ?: "")
            return GOOGLE_OTURUM.containsMatchIn(c)
        }
    }

    private lateinit var web: BackgroundWebView
    private lateinit var kok: FrameLayout
    private lateinit var yukleme: ProgressBar
    private var tamEkranView: View? = null
    private var tamEkranGeri: WebChromeClient.CustomViewCallback? = null
    private var googleModu = false
    private var googleBitti = false

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val url = intent.getStringExtra("url")
        if (url.isNullOrBlank()) { finish(); return }
        googleModu = intent.getBooleanExtra("google", false)

        kok = FrameLayout(this).apply { setBackgroundColor(Color.BLACK) }
        web = BackgroundWebView(this)
        kok.addView(web, FrameLayout.LayoutParams(-1, -1))
        yukleme = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply { max = 100; visibility = View.GONE }
        kok.addView(yukleme, FrameLayout.LayoutParams(-1, (4 * resources.displayMetrics.density).toInt(), Gravity.TOP))
        setContentView(kok)
        if (!googleModu) tamEkran(true)
        yuzenDugme()

        val s = web.settings
        s.javaScriptEnabled = true
        s.domStorageEnabled = true
        s.databaseEnabled = true
        s.mediaPlaybackRequiresUserGesture = false
        s.loadWithOverviewMode = true
        s.useWideViewPort = true
        s.setSupportZoom(true)
        s.builtInZoomControls = true
        s.displayZoomControls = false
        s.cacheMode = WebSettings.LOAD_DEFAULT
        // Google, gömülü tarayıcıda girişi "wv" işaretiyle engelleyebilir; işareti kaldır
        s.userAgentString = s.userAgentString.replace("; wv", "").replace(Regex("Version/\\d+\\.\\d+ "), "")
        val cm = CookieManager.getInstance()
        cm.setAcceptCookie(true)
        cm.setAcceptThirdPartyCookies(web, true)

        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest?): WebResourceResponse? {
                if (!googleModu && request != null && AdBlock.isBlocked(request.url?.host)) {
                    return WebResourceResponse("text/plain", "UTF-8", 204, "No Content", emptyMap(), ByteArrayInputStream(ByteArray(0)))
                }
                return super.shouldInterceptRequest(view, request)
            }

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val u = request.url
                if (ZoomOpen.parse(u.toString()) != null) { ZoomOpen.open(this@SiteActivity, u.toString()); return true }
                val sema = u.scheme?.lowercase()
                if (sema == "https" || sema == "http") return false
                disariAc(u)
                return true
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                if (!googleModu && url != null && url != "about:blank") view?.evaluateJavascript(AdBlock.COSMETIC_JS, null)
                if (googleModu && !googleBitti && url != null && Uri.parse(url).host == "myaccount.google.com" && googleBagli()) {
                    googleBitti = true
                    CookieManager.getInstance().flush()
                    Toast.makeText(this@SiteActivity, "Google hesabınız bağlandı ✓", Toast.LENGTH_LONG).show()
                    web.postDelayed({ finish() }, 1200)
                }
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                yukleme.visibility = if (newProgress in 1..99) View.VISIBLE else View.GONE
                yukleme.progress = newProgress
            }

            override fun onShowCustomView(view: View?, callback: CustomViewCallback?) {
                if (view == null) return
                tamEkranView?.let { kok.removeView(it) }
                tamEkranView = view
                tamEkranGeri = callback
                kok.addView(view, FrameLayout.LayoutParams(-1, -1))
                tamEkran(true)
            }

            override fun onHideCustomView() {
                tamEkranView?.let { kok.removeView(it) }
                tamEkranView = null
                tamEkranGeri?.onCustomViewHidden()
                tamEkranGeri = null
                if (googleModu) tamEkran(false)
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                when {
                    tamEkranView != null -> web.webChromeClient?.onHideCustomView()
                    web.canGoBack() -> web.goBack()
                    else -> finish()
                }
            }
        })

        if (savedInstanceState != null) web.restoreState(savedInstanceState) else web.loadUrl(url)
        if (!googleModu) AudioKeepAliveService.baslat(this)
    }

    /** Sürüklenebilir yarı saydam düğme: Geri, Yenile, Kapat. */
    private fun yuzenDugme() {
        val d = (52 * resources.displayMetrics.density).toInt()
        val b = AssistiveTouchView(this).apply {
            setImageResource(R.drawable.ic_yuzen)
            setBackgroundResource(R.drawable.bg_yuzen)
            val p = (12 * resources.displayMetrics.density).toInt()
            setPadding(p, p, p, p)
            contentDescription = "Menü"
        }
        kok.addView(b, FrameLayout.LayoutParams(d, d))
        b.post { b.restore(1, 0.75f) }
        b.onSingleTap = {
            val m = PopupMenu(this, b)
            m.menu.add(0, 1, 0, "◀  Geri")
            m.menu.add(0, 2, 1, "⟳  Yenile")
            m.menu.add(0, 3, 2, "✕  Kapat (uygulamaya dön)")
            m.setOnMenuItemClickListener {
                when (it.itemId) {
                    1 -> onBackPressedDispatcher.onBackPressed()
                    2 -> web.reload()
                    3 -> finish()
                }
                true
            }
            m.show()
        }
        b.onDoubleTap = { finish() }
    }

    private fun disariAc(u: Uri) {
        try {
            val i = if (u.scheme == "intent") Intent.parseUri(u.toString(), Intent.URI_INTENT_SCHEME) else Intent(Intent.ACTION_VIEW, u)
            startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (_: Throwable) {
            Toast.makeText(this, "Bu bağlantıyı açacak uygulama yok.", Toast.LENGTH_SHORT).show()
        }
    }

    private fun tamEkran(acik: Boolean) {
        WindowCompat.setDecorFitsSystemWindows(window, !acik)
        val c = WindowInsetsControllerCompat(window, window.decorView)
        if (acik) {
            c.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            c.hide(WindowInsetsCompat.Type.systemBars())
        } else c.show(WindowInsetsCompat.Type.systemBars())
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        val url = intent.getStringExtra("url")
        if (!url.isNullOrBlank() && url != web.url) web.loadUrl(url)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        if (::web.isInitialized) web.saveState(outState)
    }

    override fun onDestroy() {
        if (::web.isInitialized) {
            AudioKeepAliveService.durdur(this)
            CookieManager.getInstance().flush()
            (web.parent as? ViewGroup)?.removeView(web)
            web.destroy()
        }
        super.onDestroy()
    }
}
