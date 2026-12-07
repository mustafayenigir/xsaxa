package com.yasamagaci.app

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.view.GestureDetector
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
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
                    siyahMod -> siyahKapat()
                    ::panel.isInitialized && panel.visibility == View.VISIBLE -> panelKapat()
                    tamEkranView != null -> web.webChromeClient?.onHideCustomView()
                    web.canGoBack() -> web.goBack()
                    else -> finish()
                }
            }
        })

        if (savedInstanceState != null) web.restoreState(savedInstanceState) else web.loadUrl(url)
        if (!googleModu) AudioKeepAliveService.baslat(this)
    }

    /** iPhone AssistiveTouch gibi yüzen düğme: dokununca küçük panel, çift dokununca siyah ekran. */
    private lateinit var dugme: AssistiveTouchView
    private lateinit var panel: LinearLayout
    private lateinit var perde: View
    private lateinit var siyah: View
    private var siyahMod = false

    private fun yuzenDugme() {
        val dp = resources.displayMetrics.density
        val ayar = getSharedPreferences("yuzen", MODE_PRIVATE)

        perde = View(this).apply { visibility = View.GONE; isClickable = true; setOnClickListener { panelKapat() } }
        kok.addView(perde, FrameLayout.LayoutParams(-1, -1))

        panel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundResource(R.drawable.bg_panel)
            elevation = 8 * dp
            val p = (6 * dp).toInt(); setPadding(p, p, p, p)
            visibility = View.GONE
        }
        fun oge(ikon: Int, yazi: String, is_: () -> Unit) {
            val t = TextView(this).apply {
                text = yazi
                setTextColor(Color.WHITE)
                textSize = 16f
                gravity = Gravity.CENTER_VERTICAL
                val y = (12 * dp).toInt(); val x = (14 * dp).toInt()
                setPadding(x, y, (22 * dp).toInt(), y)
                compoundDrawablePadding = (14 * dp).toInt()
                if (ikon != 0) setCompoundDrawablesRelativeWithIntrinsicBounds(ikon, 0, 0, 0)
                val tv = android.util.TypedValue()
                theme.resolveAttribute(android.R.attr.selectableItemBackground, tv, true)
                setBackgroundResource(tv.resourceId)
                setOnClickListener { panelKapat(); is_() }
            }
            panel.addView(t, LinearLayout.LayoutParams(-2, -2))
        }
        oge(R.drawable.ic_settings_light, "Ana Sayfa (uygulamaya dön)") { finish() }
        oge(0, "◀   Geri") { onBackPressedDispatcher.onBackPressed() }
        oge(0, "⟳   Yenile") { web.reload() }
        oge(R.drawable.ic_power, "Siyah ekran") { siyahAc() }
        kok.addView(panel, FrameLayout.LayoutParams(-2, -2))

        val d = (56 * dp).toInt()
        dugme = AssistiveTouchView(this).apply {
            setImageResource(R.drawable.ic_assistive)
            scaleType = android.widget.ImageView.ScaleType.FIT_XY
            contentDescription = "Menü"
        }
        kok.addView(dugme, FrameLayout.LayoutParams(d, d, Gravity.TOP or Gravity.START))
        dugme.post { dugme.restore(ayar.getInt("taraf", 1), ayar.getFloat("y", 0.7f)) }
        dugme.onSingleTap = { if (panel.visibility == View.VISIBLE) panelKapat() else panelAc() }
        dugme.onDoubleTap = { panelKapat(); siyahAc() }
        dugme.onDragStart = { panelKapat() }
        dugme.onPositionChanged = { taraf, y -> ayar.edit().putInt("taraf", taraf).putFloat("y", y).apply() }
        kok.addOnLayoutChangeListener { _, l, t, r, b, ol, ot, or_, ob ->
            if ((r - l) != (or_ - ol) || (b - t) != (ob - ot)) { dugme.applyPosition(); panelKapat() }
        }

        // Siyah ekran: ses sürer, ekran kararır; çift dokununca geri gelir
        siyah = View(this).apply { setBackgroundColor(Color.BLACK); visibility = View.GONE; isClickable = true; isFocusable = true }
        val algila = GestureDetector(this, object : GestureDetector.SimpleOnGestureListener() {
            override fun onDown(e: MotionEvent): Boolean = true
            override fun onDoubleTap(e: MotionEvent): Boolean { siyahKapat(); return true }
        })
        siyah.setOnTouchListener { _, ev -> algila.onTouchEvent(ev); true }
        kok.addView(siyah, FrameLayout.LayoutParams(-1, -1))
    }

    private fun panelAc() {
        val dp = resources.displayMetrics.density
        val bosluk = 8 * dp
        panel.measure(View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED), View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED))
        val pw = panel.measuredWidth.toFloat(); val ph = panel.measuredHeight.toFloat()
        var px = if (dugme.side == 1) dugme.x - pw - bosluk else dugme.x + dugme.width + bosluk
        var py = dugme.y + dugme.height / 2f - ph / 2f
        px = px.coerceIn(bosluk, (kok.width - pw - bosluk).coerceAtLeast(bosluk))
        py = py.coerceIn(bosluk, (kok.height - ph - bosluk).coerceAtLeast(bosluk))
        panel.x = px; panel.y = py
        perde.visibility = View.VISIBLE
        panel.visibility = View.VISIBLE
        panel.bringToFront(); dugme.bringToFront()
    }

    private fun panelKapat() {
        if (!::panel.isInitialized) return
        panel.visibility = View.GONE
        perde.visibility = View.GONE
    }

    private fun siyahAc() {
        if (siyahMod) return
        siyahMod = true
        siyah.visibility = View.VISIBLE
        siyah.bringToFront()
        dugme.visibility = View.GONE
        window.attributes = window.attributes.also { it.screenBrightness = 0f }
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        WindowInsetsControllerCompat(window, window.decorView).hide(WindowInsetsCompat.Type.systemBars())
        Toast.makeText(this, "Siyah ekran: ses sürer. Geri gelmek için iki kez dokunun.", Toast.LENGTH_LONG).show()
    }

    private fun siyahKapat() {
        if (!siyahMod) return
        siyahMod = false
        siyah.visibility = View.GONE
        dugme.visibility = View.VISIBLE
        dugme.post { dugme.applyPosition() }
        window.attributes = window.attributes.also { it.screenBrightness = WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE }
        window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        if (googleModu) WindowInsetsControllerCompat(window, window.decorView).show(WindowInsetsCompat.Type.systemBars())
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
