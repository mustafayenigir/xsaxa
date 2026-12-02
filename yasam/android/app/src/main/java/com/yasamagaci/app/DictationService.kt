package com.yasamagaci.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import org.json.JSONArray
import org.json.JSONObject

/**
 * Dikte metinlerini arayüze taşır. Arayüz kapalıyken gelen sonuçlar kaybolmasın diye saklanır;
 * uygulama tekrar açılınca not dosyasına eklenir.
 */
object DikteHub {
    @Volatile var dinleyici: ((String) -> Unit)? = null
    private const val PREFS = "dikte"

    fun yay(c: Context, tur: String, metin: String = "") {
        val j = JSONObject().put("tur", tur).put("metin", metin).toString()
        val d = dinleyici
        if (d != null) { d(j); return }
        if (tur == "ara" || tur == "bilgi") return
        synchronized(this) {
            val sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            val a = runCatching { JSONArray(sp.getString("bekleyen", "[]")) }.getOrDefault(JSONArray())
            a.put(JSONObject(j))
            sp.edit().putString("bekleyen", a.toString()).commit()
        }
    }

    fun bosalt(c: Context): String = synchronized(this) {
        val sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val s = sp.getString("bekleyen", "[]") ?: "[]"
        sp.edit().remove("bekleyen").commit()
        s
    }
}

/**
 * Sesli dikte: telefonun ses tanıma hizmetiyle (Google, Türkçe) konuşmayı sürekli yazıya çevirir.
 * Ön plan hizmeti olarak çalışır; uygulama arka plandayken (ör. Zoom açıkken) de dinlemeyi sürdürür.
 */
class DictationService : Service() {

    companion object {
        @Volatile var calisiyor = false
        private const val KANAL = "yasam_dikte"
        private const val NOTIF = 2201
        private const val DUR = "com.yasamagaci.app.DIKTE_DUR"

        fun baslat(c: Context, dil: String) {
            val i = Intent(c, DictationService::class.java).putExtra("dil", dil)
            ContextCompat.startForegroundService(c, i)
        }

        fun durdur(c: Context) {
            if (!calisiyor) return
            c.startService(Intent(c, DictationService::class.java).setAction(DUR))
        }
    }

    private val h = Handler(Looper.getMainLooper())
    private var tanima: SpeechRecognizer? = null
    private var dil = "tr-TR"
    private var bitti = false
    private var sonAra = ""
    private var sessizBaslangic = 0L
    private var uyarildi = false
    private var ardisikHata = 0

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == DUR) { bitir(); return START_NOT_STICKY }
        dil = intent?.getStringExtra("dil") ?: "tr-TR"
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(NOTIF, bildirim(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE)
            else startForeground(NOTIF, bildirim())
        } catch (e: Throwable) {
            DikteHub.yay(this, "hata", "Dikte başlatılamadı: mikrofon izni gerekiyor.")
            DikteHub.yay(this, "durdu")
            stopSelf()
            return START_NOT_STICKY
        }
        calisiyor = true
        bitti = false
        sessizBaslangic = System.currentTimeMillis()
        if (tanima == null) olustur()
        return START_NOT_STICKY
    }

    private fun olustur() {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            DikteHub.yay(this, "hata", "Bu telefonda ses tanıma hizmeti bulunamadı. Google uygulamasını yükleyip güncelleyin.")
            bitir(); return
        }
        runCatching { tanima?.destroy() }
        tanima = SpeechRecognizer.createSpeechRecognizer(this).apply { setRecognitionListener(dinle) }
        dinlemeyeBasla()
    }

    private fun dinlemeyeBasla() {
        if (bitti) return
        val i = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, dil)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, dil)
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
            putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, packageName)
            putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2500L)
            putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 2000L)
            putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS, 10_000L)
            if (Build.VERSION.SDK_INT >= 33) putExtra(RecognizerIntent.EXTRA_ENABLE_FORMATTING, RecognizerIntent.FORMATTING_OPTIMIZE_QUALITY)
        }
        try { tanima?.startListening(i) } catch (_: Throwable) { yenidenOlustur(800) }
    }

    private fun sonraDinle(ms: Long) { h.removeCallbacksAndMessages(null); h.postDelayed({ dinlemeyeBasla() }, ms) }
    private fun yenidenOlustur(ms: Long) { h.removeCallbacksAndMessages(null); h.postDelayed({ if (!bitti) olustur() }, ms) }

    private val dinle = object : RecognitionListener {
        override fun onReadyForSpeech(params: Bundle?) {}
        override fun onBeginningOfSpeech() {}
        override fun onRmsChanged(rmsdB: Float) {}
        override fun onBufferReceived(buffer: ByteArray?) {}
        override fun onEndOfSpeech() {}
        override fun onEvent(eventType: Int, params: Bundle?) {}

        override fun onPartialResults(partialResults: Bundle?) {
            val t = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()?.trim().orEmpty()
            if (t.isNotEmpty()) { sonAra = t; DikteHub.yay(this@DictationService, "ara", t) }
        }

        override fun onResults(results: Bundle?) {
            val t = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()?.trim().orEmpty()
            val m = t.ifEmpty { sonAra }
            sonAra = ""
            if (m.isNotEmpty()) {
                DikteHub.yay(this@DictationService, "son", m)
                sessizBaslangic = System.currentTimeMillis()
                ardisikHata = 0
            }
            sonraDinle(50)
        }

        override fun onError(error: Int) {
            if (bitti) return
            if (sonAra.isNotEmpty()) { DikteHub.yay(this@DictationService, "son", sonAra); sonAra = ""; sessizBaslangic = System.currentTimeMillis() }
            ardisikHata++
            when (error) {
                SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> {
                    sesYokUyarisi()
                    sonraDinle(100)
                }
                SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> {
                    DikteHub.yay(this@DictationService, "hata", "Mikrofon izni yok. Ayarlar'dan Yaşam Ağacı'na mikrofon izni verin.")
                    bitir()
                }
                SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT, SpeechRecognizer.ERROR_SERVER -> {
                    DikteHub.yay(this@DictationService, "bilgi", "İnternet zayıf; dinlemeye devam etmeye çalışıyorum…")
                    sonraDinle(2000)
                }
                SpeechRecognizer.ERROR_RECOGNIZER_BUSY, SpeechRecognizer.ERROR_CLIENT -> yenidenOlustur(700)
                12, 13 -> { // dil desteklenmiyor / indirilmemiş
                    DikteHub.yay(this@DictationService, "hata", "Telefonda Türkçe ses tanıma yüklü değil. Google uygulamasında Türkçe dilini indirin.")
                    bitir()
                }
                10 -> sonraDinle(3000) // çok fazla istek
                else -> if (ardisikHata > 30) yenidenOlustur(1500) else sonraDinle(400)
            }
        }
    }

    /** Uzun süre hiç yazı çıkmazsa bir kez nedenini söyler. */
    private fun sesYokUyarisi() {
        if (uyarildi || System.currentTimeMillis() - sessizBaslangic < 75_000) return
        uyarildi = true
        DikteHub.yay(this, "bilgi", "Bir süredir ses alınamıyor. Zoom aynı telefonda açıksa Android mikrofonu Zoom'a veriyor olabilir; Zoom'u bilgisayarda açıp telefonu hoparlöre yakın tutun.")
    }

    private fun bitir() {
        if (bitti) return
        bitti = true
        calisiyor = false
        h.removeCallbacksAndMessages(null)
        runCatching { tanima?.cancel() }
        runCatching { tanima?.destroy() }
        tanima = null
        DikteHub.yay(this, "durdu")
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    override fun onDestroy() {
        if (!bitti) {
            bitti = true
            calisiyor = false
            h.removeCallbacksAndMessages(null)
            runCatching { tanima?.destroy() }
            DikteHub.yay(this, "durdu")
        }
        super.onDestroy()
    }

    private fun bildirim(): Notification {
        if (Build.VERSION.SDK_INT >= 26) {
            val k = NotificationChannel(KANAL, "Sesli dikte", NotificationManager.IMPORTANCE_LOW).apply {
                setShowBadge(false); description = "Dikte açıkken görünür"
            }
            getSystemService(NotificationManager::class.java).createNotificationChannel(k)
        }
        val ac = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val dur = PendingIntent.getService(this, 1, Intent(this, DictationService::class.java).setAction(DUR),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        return NotificationCompat.Builder(this, KANAL)
            .setSmallIcon(R.drawable.ic_mikrofon)
            .setContentTitle("🎙 Yaşam Ağacı dinliyor")
            .setContentText("Konuşmacının söyledikleri notunuza yazılıyor")
            .setContentIntent(ac)
            .addAction(0, "Durdur", dur)
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build()
    }
}
