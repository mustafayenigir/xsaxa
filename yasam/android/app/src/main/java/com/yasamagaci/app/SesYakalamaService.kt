package com.yasamagaci.app

import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioPlaybackCaptureConfiguration
import android.media.AudioRecord
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import androidx.annotation.RequiresApi
import androidx.core.app.NotificationCompat
import kotlin.math.sqrt

/**
 * DENEME: Telefonun kendi sesini (ör. Zoom'da konuşan kişi, kulaklıkta duyulan) 15 saniyelik parçalar
 * hâlinde yakalamaya çalışır ve her parçada ses gelip gelmediğini söyler.
 * Android 10+ (AudioPlaybackCapture). Android, görüntülü/sesli arama uygulamalarının sesini
 * başka uygulamalara genelde vermez; bu deneme telefonunuzda durumun ne olduğunu gösterir.
 */
@RequiresApi(29)
class SesYakalamaService : Service() {

    companion object {
        @Volatile var calisiyor = false
        private const val KANAL = "yasam_ses_deneme"
        private const val NOTIF = 2301
        private const val DUR = "com.yasamagaci.app.SES_DUR"
        private const val ORNEK = 16_000
        private const val PARCA_SN = 15

        fun baslat(c: Context, kod: Int, veri: Intent) {
            val i = Intent(c, SesYakalamaService::class.java).putExtra("kod", kod).putExtra("veri", veri)
            c.startForegroundService(i)
        }

        fun durdur(c: Context) {
            if (calisiyor) c.startService(Intent(c, SesYakalamaService::class.java).setAction(DUR))
        }
    }

    private var projeksiyon: MediaProjection? = null
    private var kayit: AudioRecord? = null
    @Volatile private var bitti = false
    private var parcaSayisi = 0
    private var sesliParca = 0

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == DUR) { bitir(); return START_NOT_STICKY }
        try {
            startForeground(NOTIF, bildirim(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION)
        } catch (_: Throwable) {
            DikteHub.yay(this, "hata", "Ses yakalama başlatılamadı.")
            DikteHub.yay(this, "durdu"); stopSelf(); return START_NOT_STICKY
        }
        val kod = intent?.getIntExtra("kod", 0) ?: 0
        @Suppress("DEPRECATION") val veri: Intent? = intent?.getParcelableExtra("veri")
        if (veri == null) { bitir(); return START_NOT_STICKY }
        calisiyor = true
        bitti = false
        try {
            val m = getSystemService(MediaProjectionManager::class.java)
            val p = m.getMediaProjection(kod, veri) ?: throw IllegalStateException()
            p.registerCallback(object : MediaProjection.Callback() { override fun onStop() { bitir() } }, Handler(Looper.getMainLooper()))
            projeksiyon = p
            basla(p)
        } catch (e: Throwable) {
            DikteHub.yay(this, "hata", "Telefonun sesi yakalanamadı: ${e.javaClass.simpleName}")
            bitir()
        }
        return START_NOT_STICKY
    }

    @SuppressLint("MissingPermission")
    private fun basla(p: MediaProjection) {
        val ayar = AudioPlaybackCaptureConfiguration.Builder(p)
            .addMatchingUsage(AudioAttributes.USAGE_MEDIA)
            .addMatchingUsage(AudioAttributes.USAGE_GAME)
            .addMatchingUsage(AudioAttributes.USAGE_UNKNOWN)
            .build()
        val bicim = AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_16BIT).setSampleRate(ORNEK)
            .setChannelMask(AudioFormat.CHANNEL_IN_MONO).build()
        val tampon = maxOf(AudioRecord.getMinBufferSize(ORNEK, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT), ORNEK)
        val r = AudioRecord.Builder().setAudioFormat(bicim).setBufferSizeInBytes(tampon * 2).setAudioPlaybackCaptureConfig(ayar).build()
        kayit = r
        r.startRecording()
        DikteHub.yay(this, "bilgi", "🎧 Telefonun sesi dinleniyor (deneme). Her 15 saniyede ses gelip gelmediğini buraya yazacağım.")
        Thread({
            val buf = ShortArray(ORNEK / 5)
            var kare = 0L
            var toplam = 0.0
            var tepe = 0
            while (!bitti) {
                val n = try { r.read(buf, 0, buf.size) } catch (_: Throwable) { -1 }
                if (n < 0) break
                for (i in 0 until n) {
                    val v = buf[i].toInt()
                    toplam += v.toDouble() * v
                    val a = if (v < 0) -v else v
                    if (a > tepe) tepe = a
                }
                kare += n
                if (kare >= ORNEK.toLong() * PARCA_SN) {
                    val rms = sqrt(toplam / kare) / 32768.0
                    parcaSayisi++
                    val sesli = rms > 0.003 || tepe > 1500
                    if (sesli) sesliParca++
                    val yuzde = (rms * 1000).toInt().coerceAtMost(100)
                    DikteHub.yay(this, "bilgi",
                        if (sesli) "🔊 $parcaSayisi. parça (15 sn): telefonun sesi ALINDI (seviye $yuzde)."
                        else "🔇 $parcaSayisi. parça (15 sn): hiç ses alınamadı. Android bu uygulamanın sesini vermiyor olabilir.")
                    kare = 0; toplam = 0.0; tepe = 0
                }
            }
        }, "ses-deneme").start()
    }

    private fun bitir() {
        if (bitti && !calisiyor) return
        bitti = true
        calisiyor = false
        runCatching { kayit?.stop() }
        runCatching { kayit?.release() }
        kayit = null
        runCatching { projeksiyon?.stop() }
        projeksiyon = null
        if (parcaSayisi > 0) {
            DikteHub.yay(this, "hata", "Ses denemesi bitti: $parcaSayisi parçanın $sesliParca tanesinde ses alındı.")
        }
        DikteHub.yay(this, "durdu")
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    override fun onDestroy() {
        if (calisiyor) bitir()
        super.onDestroy()
    }

    private fun bildirim(): Notification {
        getSystemService(NotificationManager::class.java).createNotificationChannel(
            NotificationChannel(KANAL, "Ses denemesi", NotificationManager.IMPORTANCE_LOW).apply { setShowBadge(false) })
        val ac = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val dur = PendingIntent.getService(this, 1, Intent(this, SesYakalamaService::class.java).setAction(DUR),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        return NotificationCompat.Builder(this, KANAL)
            .setSmallIcon(R.drawable.ic_mikrofon)
            .setContentTitle("🎧 Yaşam Ağacı telefonun sesini deniyor")
            .setContentText("Zoom sesi alınabiliyor mu, 15 saniyede bir bakılıyor")
            .setContentIntent(ac)
            .addAction(0, "Durdur", dur)
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build()
    }
}
