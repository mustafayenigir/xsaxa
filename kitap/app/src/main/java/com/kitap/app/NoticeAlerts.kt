package com.kitap.app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import org.json.JSONObject
import java.util.concurrent.TimeUnit

/**
 * Duyurular telefonun üstüne (WhatsApp mesajı gibi) bildirim olarak düşer.
 * Uygulama kapalıyken de ~15 dakikada bir yeni duyuru var mı diye bakar.
 */
object NoticeAlerts {
    const val CHANNEL = "kitap_duyurular"
    const val EXTRA_OPEN = "open_notices"
    private const val PREFS = "kitap_notice_alerts"
    private const val WORK = "kitap_duyuru_kontrol"

    fun start(c: Context) {
        if (BuildConfig.ADMIN) return
        val req = PeriodicWorkRequestBuilder<NoticeWorker>(15, TimeUnit.MINUTES)
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .build()
        WorkManager.getInstance(c).enqueueUniquePeriodicWork(WORK, ExistingPeriodicWorkPolicy.KEEP, req)
    }

    fun stop(c: Context) {
        WorkManager.getInstance(c).cancelUniqueWork(WORK)
    }

    fun ensureChannel(c: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = c.getSystemService(NotificationManager::class.java)
        if (nm.getNotificationChannel(CHANNEL) == null) {
            nm.createNotificationChannel(NotificationChannel(CHANNEL, c.getString(R.string.notice_channel), NotificationManager.IMPORTANCE_HIGH).apply {
                description = c.getString(R.string.notice_channel_desc)
                enableVibration(true)
            })
        }
    }

    /**
     * Yeni duyuruları bildirim olarak gösterir. İlk çalışmada eski duyurular için bildirim çıkmaz
     * (yalnızca bundan sonra gelenler); okunmuş ya da daha önce bildirilmiş olanlar tekrar gelmez.
     */
    fun process(c: Context, notices: List<Notice>, notify: Boolean = true) {
        if (BuildConfig.ADMIN) return
        val app = c.applicationContext
        val sp = app.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val seen = sp.getStringSet("seen", emptySet()) ?: emptySet()
        val seeded = sp.getBoolean("seeded", false)
        val read = Account.readIds(app)
        val fresh = notices.filter { it.id !in seen && ("no:" + it.id) !in read }
        if (seeded && notify) fresh.reversed().forEach { show(app, it) }
        val next = (seen + notices.map { it.id }).toList().takeLast(300).toSet()
        sp.edit().putStringSet("seen", next).putBoolean("seeded", true).apply()
    }

    private fun show(c: Context, n: Notice) {
        ensureChannel(c)
        val open = PendingIntent.getActivity(c, n.id.hashCode(),
            Intent(c, MainActivity::class.java).putExtra(EXTRA_OPEN, true).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val body = n.msg.ifBlank { n.title }
        val notif = NotificationCompat.Builder(c, CHANNEL)
            .setSmallIcon(R.drawable.ic_bell)
            .setContentTitle(n.title.ifBlank { c.getString(R.string.notices) })
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setAutoCancel(true)
            .setContentIntent(open)
            .build()
        try {
            (c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).notify(n.id.hashCode(), notif)
        } catch (_: SecurityException) {
        }
    }
}

/** Arka planda yeni duyuru kontrolü. */
class NoticeWorker(ctx: Context, params: WorkerParameters) : Worker(ctx, params) {
    override fun doWork(): Result {
        val id = Account.identity(applicationContext) ?: return Result.success()
        val r = Api.authed(id, JSONObject().put("action", "notices")) ?: return Result.retry()
        if (!r.optBoolean("ok")) return Result.success()
        NoticeAlerts.process(applicationContext, HomeData.list(r.optJSONArray("notices")) { HomeData.notice(it) })
        return Result.success()
    }
}
