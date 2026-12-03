package app.testkampi.companion.usage

import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Process
import android.provider.Settings
import java.time.LocalDate
import java.time.ZoneId

enum class InstallState { NOT_INSTALLED, FROM_PLAY, OTHER_SOURCE }

object UsageTracker {
    /** Sunucudaki app_today() ile aynı gün sınırı. */
    val ZONE: ZoneId = ZoneId.of("Europe/Istanbul")

    // UsageEvents.Event sabitleri (bir kısmı API 28/29'da adlandırıldı; değerleri minSdk 26'da da aynı).
    private const val ACTIVITY_RESUMED = 1
    private const val ACTIVITY_PAUSED = 2
    private const val SCREEN_INTERACTIVE = 15
    private const val SCREEN_NON_INTERACTIVE = 16
    private const val ACTIVITY_STOPPED = 23

    fun hasUsageAccess(ctx: Context): Boolean {
        val ops = ctx.getSystemService(AppOpsManager::class.java)
        val mode = if (Build.VERSION.SDK_INT >= 29) {
            @Suppress("DEPRECATION") ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.packageName)
        } else {
            @Suppress("DEPRECATION")
            ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.packageName)
        }
        return mode == AppOpsManager.MODE_ALLOWED
    }

    fun usageAccessIntent() = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

    fun dayStartMillis(): Long = LocalDate.now(ZONE).atStartOfDay(ZONE).toInstant().toEpochMilli()

    /**
     * Bugün (TR saatiyle) [pkg]'nin ön planda geçirdiği saniye.
     * ACTIVITY_RESUMED/PAUSED olaylarını eşleştirir; ekran kapalı aralıkları
     * (SCREEN_NON_INTERACTIVE → SCREEN_INTERACTIVE) çıkarır.
     */
    fun foregroundSecondsToday(ctx: Context, pkg: String): Int {
        if (!hasUsageAccess(ctx)) return 0
        val usm = ctx.getSystemService(UsageStatsManager::class.java) ?: return 0
        val start = dayStartMillis()
        val now = System.currentTimeMillis()
        val events = usm.queryEvents(start, now)
        val e = UsageEvents.Event()

        val resumed = HashSet<String>()
        var fgStart: Long? = null
        var total = 0L
        var seenPkg = false
        var screenOn = true

        while (events.hasNextEvent()) {
            events.getNextEvent(e)
            when (e.eventType) {
                SCREEN_NON_INTERACTIVE -> {
                    fgStart?.let { total += e.timeStamp - it }
                    fgStart = null
                    screenOn = false
                }
                SCREEN_INTERACTIVE -> {
                    screenOn = true
                    if (resumed.isNotEmpty()) fgStart = e.timeStamp
                }
                ACTIVITY_RESUMED -> if (e.packageName == pkg) {
                    seenPkg = true
                    if (resumed.isEmpty() && screenOn) fgStart = e.timeStamp
                    resumed += e.className.orEmpty()
                }
                ACTIVITY_PAUSED, ACTIVITY_STOPPED -> if (e.packageName == pkg) {
                    // Gün başlamadan önce açılmış ve hâlâ önde olan oturum.
                    if (!seenPkg && resumed.isEmpty() && screenOn) total += e.timeStamp - start
                    seenPkg = true
                    if (resumed.remove(e.className.orEmpty()) && resumed.isEmpty()) {
                        fgStart?.let { total += e.timeStamp - it }
                        fgStart = null
                    }
                }
            }
        }
        fgStart?.let { total += now - it }
        return (total.coerceIn(0, now - start) / 1000).toInt()
    }

    fun installState(ctx: Context, pkg: String): InstallState {
        val pm = ctx.packageManager
        try {
            pm.getPackageInfo(pkg, 0)
        } catch (_: PackageManager.NameNotFoundException) {
            return InstallState.NOT_INSTALLED
        }
        val installer = runCatching {
            if (Build.VERSION.SDK_INT >= 30) pm.getInstallSourceInfo(pkg).installingPackageName
            else @Suppress("DEPRECATION") pm.getInstallerPackageName(pkg)
        }.getOrNull()
        return if (installer == "com.android.vending") InstallState.FROM_PLAY else InstallState.OTHER_SOURCE
    }

    fun launchIntent(ctx: Context, pkg: String): Intent? = ctx.packageManager.getLaunchIntentForPackage(pkg)
}
