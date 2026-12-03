package app.testkampi.companion.work

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import app.testkampi.companion.MainActivity
import app.testkampi.companion.R

object Notifier {
    private const val CH_REMINDER = "reminders"
    private const val CH_ALERT = "alerts"

    fun createChannels(ctx: Context) {
        val nm = ctx.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(
            NotificationChannel(CH_REMINDER, "Günlük hatırlatma", NotificationManager.IMPORTANCE_DEFAULT)
                .apply { description = "Bugünkü check-in'i yapmadıysan 18:00 ve 21:30'da hatırlatır." }
        )
        nm.createNotificationChannel(
            NotificationChannel(CH_ALERT, "Test uyarıları", NotificationManager.IMPORTANCE_HIGH)
                .apply { description = "Test ettiğin uygulama kaldırılırsa uyarır." }
        )
    }

    fun canNotify(ctx: Context): Boolean =
        Build.VERSION.SDK_INT < 33 ||
            ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED

    private fun openApp(ctx: Context): PendingIntent = PendingIntent.getActivity(
        ctx, 0,
        Intent(ctx, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )

    @Suppress("MissingPermission") // canNotify ile kontrol ediliyor
    private fun post(ctx: Context, id: Int, channel: String, title: String, text: String) {
        if (!canNotify(ctx)) return
        val n = NotificationCompat.Builder(ctx, channel)
            .setSmallIcon(R.drawable.ic_stat)
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(NotificationCompat.BigTextStyle().bigText(text))
            .setContentIntent(openApp(ctx))
            .setAutoCancel(true)
            .build()
        NotificationManagerCompat.from(ctx).notify(id, n)
    }

    fun reminder(ctx: Context, apps: List<String>, lastCall: Boolean) {
        val list = apps.joinToString(", ")
        post(
            ctx, 1001, CH_REMINDER,
            if (lastCall) "Gün bitmeden check-in yap" else "Bugünkü testini yapmadın",
            if (lastCall) "$list için bugünkü check-in eksik. 2 gün üst üste kaçırırsan testten düşersin."
            else "$list uygulamasını açıp birkaç dakika kullan, sonra check-in yap.",
        )
    }

    fun uninstalled(ctx: Context, appName: String, pkg: String) {
        post(
            ctx, 2000 + (pkg.hashCode() and 0xfff), CH_ALERT,
            "$appName kaldırıldı",
            "Test sürerken uygulamayı kaldırdın. Play Store'dan yeniden yükle; yoksa check-in yapamazsın.",
        )
    }
}
