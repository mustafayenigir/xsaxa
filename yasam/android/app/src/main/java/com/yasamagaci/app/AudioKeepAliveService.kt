package com.yasamagaci.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.wifi.WifiManager
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat

/** İçerik (ör. YouTube) açıkken ekran kapansa da ses sürsün diye telefonu uyanık tutar. */
class AudioKeepAliveService : Service() {
    private var wake: PowerManager.WakeLock? = null
    private var wifi: WifiManager.WifiLock? = null

    override fun onBind(intent: Intent?): IBinder? = null

    private var metin = "İçerik açık; ekran kapansa da ses sürer."
    private var anaUygulama = false

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        intent?.getStringExtra("metin")?.let { metin = it }
        anaUygulama = intent?.getBooleanExtra("ana", false) ?: false
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(NOTIF, bildirim(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
            else startForeground(NOTIF, bildirim())
        } catch (_: Throwable) { stopSelf(); return START_NOT_STICKY }
        kilitle()
        return START_NOT_STICKY
    }

    @Suppress("DEPRECATION")
    private fun kilitle() {
        if (wake == null) wake = (getSystemService(Context.POWER_SERVICE) as PowerManager)
            .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "yasam:ses").apply { setReferenceCounted(false) }
        if (wake?.isHeld != true) wake?.acquire(4 * 3600_000L)
        if (wifi == null) wifi = (applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager)
            .createWifiLock(if (Build.VERSION.SDK_INT >= 29) WifiManager.WIFI_MODE_FULL_LOW_LATENCY else WifiManager.WIFI_MODE_FULL_HIGH_PERF, "yasam:wifi")
            .apply { setReferenceCounted(false) }
        if (wifi?.isHeld != true) wifi?.acquire()
    }

    override fun onDestroy() {
        runCatching { if (wake?.isHeld == true) wake?.release() }
        runCatching { if (wifi?.isHeld == true) wifi?.release() }
        super.onDestroy()
    }

    private fun bildirim(): Notification {
        if (Build.VERSION.SDK_INT >= 26) {
            getSystemService(NotificationManager::class.java).createNotificationChannel(
                NotificationChannel(KANAL, "İçerik sesi", NotificationManager.IMPORTANCE_LOW).apply { setShowBadge(false) })
        }
        val ac = PendingIntent.getActivity(this, 0, Intent(this, if (anaUygulama) MainActivity::class.java else SiteActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        return NotificationCompat.Builder(this, KANAL)
            .setSmallIcon(R.drawable.ic_bildirim)
            .setContentTitle(getString(R.string.app_name))
            .setContentText(metin)
            .setContentIntent(ac)
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build()
    }

    companion object {
        private const val NOTIF = 2101
        private const val KANAL = "yasam_icerik"
        fun baslat(c: Context) { runCatching { ContextCompat.startForegroundService(c, Intent(c, AudioKeepAliveService::class.java)) } }
        /** Uygulamanın kendi video/ses oynatıcısı için (bildirime dokununca uygulama açılır). */
        fun baslat(c: Context, metin: String) {
            runCatching { ContextCompat.startForegroundService(c, Intent(c, AudioKeepAliveService::class.java).putExtra("metin", metin).putExtra("ana", true)) }
        }
        fun durdur(c: Context) { runCatching { c.stopService(Intent(c, AudioKeepAliveService::class.java)) } }
    }
}
