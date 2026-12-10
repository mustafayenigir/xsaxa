package com.sekmelik.app

import android.Manifest
import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import org.json.JSONArray

/**
 * Hatırlatmalar: arayüz gelecekteki hatırlatmaların listesini verir, Android'in alarmına kurulur.
 * Uygulama kapalıyken de zamanı gelince bildirim gelir; bildirime dokununca ilgili link açılır.
 */
class Hatirlatici : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val id = intent.getStringExtra("id") ?: return
        bildir(context, id, intent.getStringExtra("baslik") ?: "🔔 Sekmelik", intent.getStringExtra("metin") ?: "")
    }

    companion object {
        private const val KANAL = "hatirlatma"
        private const val TERCIH = "hatirlatmalar"

        fun kanalKur(c: Context) {
            if (Build.VERSION.SDK_INT >= 26) {
                val k = NotificationChannel(KANAL, c.getString(R.string.kanal_ad), NotificationManager.IMPORTANCE_HIGH)
                k.description = "Sekmelik'te hatırlatma kurduğun linkler"
                c.getSystemService(NotificationManager::class.java).createNotificationChannel(k)
            }
        }

        fun bildir(c: Context, id: String, baslik: String, metin: String) {
            if (Build.VERSION.SDK_INT >= 33 &&
                ContextCompat.checkSelfPermission(c, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
            kanalKur(c)
            val ac = Intent(c, MainActivity::class.java).putExtra("git", id).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            val pi = PendingIntent.getActivity(c, id.hashCode(), ac, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
            val b = NotificationCompat.Builder(c, KANAL)
                .setSmallIcon(R.drawable.ic_bildirim)
                .setColor(0xFF4F5BD5.toInt())
                .setContentTitle(baslik)
                .setContentText(metin)
                .setStyle(NotificationCompat.BigTextStyle().bigText(metin))
                .setContentIntent(pi)
                .setAutoCancel(true)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
            try { NotificationManagerCompat.from(c).notify(id.hashCode(), b.build()) } catch (_: SecurityException) {}
        }

        private fun bekleyen(c: Context, id: String, baslik: String, metin: String, olustur: Boolean): PendingIntent? {
            val i = Intent(c, Hatirlatici::class.java).setAction("com.sekmelik.app.HATIRLAT.$id")
                .putExtra("id", id).putExtra("baslik", baslik).putExtra("metin", metin)
            val bayrak = PendingIntent.FLAG_IMMUTABLE or (if (olustur) PendingIntent.FLAG_UPDATE_CURRENT else PendingIntent.FLAG_NO_CREATE)
            return PendingIntent.getBroadcast(c, id.hashCode(), i, bayrak)
        }

        /** liste: [{id, zaman(ms), baslik, metin}] — öncekiler iptal edilir, bunlar kurulur. */
        fun kur(c: Context, json: String) {
            val tercih = c.getSharedPreferences(TERCIH, Context.MODE_PRIVATE)
            val am = c.getSystemService(AlarmManager::class.java)
            // eski alarmları iptal et
            try {
                val eski = JSONArray(tercih.getString("liste", "[]"))
                for (i in 0 until eski.length()) {
                    val o = eski.getJSONObject(i)
                    bekleyen(c, o.getString("id"), "", "", false)?.let { am.cancel(it); it.cancel() }
                }
            } catch (_: Throwable) {}
            val liste = try { JSONArray(json) } catch (_: Throwable) { JSONArray() }
            val simdi = System.currentTimeMillis()
            val tam = Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()
            for (i in 0 until liste.length()) {
                val o = liste.optJSONObject(i) ?: continue
                val id = o.optString("id"); if (id.isEmpty()) continue
                val z = o.optLong("zaman")
                if (z < simdi - 60_000) continue   // zamanı çoktan geçmiş (ör. telefon kapalıyken): tekrar çalma
                val zaman = z.coerceAtLeast(simdi + 2_000)
                val pi = bekleyen(c, id, o.optString("baslik"), o.optString("metin"), true) ?: continue
                try {
                    if (tam) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, zaman, pi)
                    else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, zaman, pi)
                } catch (_: SecurityException) {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, zaman, pi)
                }
            }
            tercih.edit().putString("liste", liste.toString()).apply()
        }

        /** Telefon yeniden başlayınca alarmlar silinir: kayıtlı listeden yeniden kur. */
        fun yenidenKur(c: Context) {
            val l = c.getSharedPreferences(TERCIH, Context.MODE_PRIVATE).getString("liste", "[]") ?: "[]"
            kur(c, l)
        }
    }
}

class AcilisAlicisi : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        Hatirlatici.yenidenKur(context)
    }
}
