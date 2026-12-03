package app.testkampi.companion.device

import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Build
import android.provider.Settings
import android.util.DisplayMetrics
import android.view.WindowManager
import kotlinx.coroutines.delay
import java.io.File
import java.security.MessageDigest
import kotlin.math.sqrt

data class DeviceReport(
    val uuid: String,
    val brand: String,
    val model: String,
    val androidVersion: String,
    val sdkInt: Int,
    val resolution: String,
    val abi: String,
    val isEmulator: Boolean,
    val isRooted: Boolean,
    val sensorOk: Boolean,
    val riskFlags: Map<String, Boolean>,
)

/**
 * Emülatör → sert ret (sunucu da reddeder). Root ve sensör anomalisi → engel DEĞİL, risk sinyali;
 * admin incelemesine düşer (gerçek root'lu kullanıcıları dışlamamak için).
 */
object DeviceValidator {
    private val EMULATOR_MARKERS = listOf(
        "generic", "vbox", "sdk_gphone", "goldfish", "ranchu", "bluestacks", "nox", "genymotion", "emulator",
    )
    private val SU_PATHS = listOf(
        "/system/bin/su", "/system/xbin/su", "/sbin/su", "/su/bin/su", "/data/local/xbin/su",
        "/data/local/bin/su", "/system/sd/xbin/su", "/data/adb/magisk",
    )
    private val ROOT_PACKAGES = listOf(
        "com.topjohnwu.magisk", "io.github.huskydg.magisk", "io.github.vvb2060.magisk", "eu.chainfire.supersu",
    )

    fun isEmulator(): Boolean {
        val fields = listOf(Build.FINGERPRINT, Build.MODEL, Build.MANUFACTURER, Build.HARDWARE, Build.PRODUCT)
            .map { it.orEmpty().lowercase() }
        val marker = fields.any { f -> EMULATOR_MARKERS.any { f.contains(it) } }
        val onlyX86 = Build.SUPPORTED_ABIS.all { it.startsWith("x86") }
        return marker || onlyX86
    }

    private fun rootSignals(ctx: Context): Map<String, Boolean> {
        val su = SU_PATHS.any { runCatching { File(it).exists() }.getOrDefault(false) }
        val pkg = ROOT_PACKAGES.any { p ->
            runCatching { ctx.packageManager.getPackageInfo(p, 0); true }
                .recover { if (it is PackageManager.NameNotFoundException) false else false }.getOrDefault(false)
        }
        val testKeys = Build.TAGS?.contains("test-keys") == true
        return buildMap {
            if (su) put("su_binary", true)
            if (pkg) put("root_manager_app", true)
            if (testKeys) put("test_keys", true)
        }
    }

    /** 2 sn ivmeölçer + jiroskop. Elde tutulan gerçek bir cihazda değerler hiç sabit kalmaz. */
    private suspend fun sensorSignals(ctx: Context): Map<String, Boolean> {
        val sm = ctx.getSystemService(SensorManager::class.java) ?: return mapOf("sensor_missing" to true)
        val acc = sm.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
        val gyro = sm.getDefaultSensor(Sensor.TYPE_GYROSCOPE)
        if (acc == null) return mapOf("sensor_missing" to true)

        val accMag = ArrayList<Double>()
        val gyroMag = ArrayList<Double>()
        val listener = object : SensorEventListener {
            override fun onSensorChanged(e: SensorEvent) {
                val (x, y, z) = Triple(e.values[0], e.values[1], e.values[2])
                val m = sqrt((x * x + y * y + z * z).toDouble())
                synchronized(this) { if (e.sensor.type == Sensor.TYPE_ACCELEROMETER) accMag += m else gyroMag += m }
            }
            override fun onAccuracyChanged(s: Sensor?, a: Int) = Unit
        }
        sm.registerListener(listener, acc, SensorManager.SENSOR_DELAY_GAME)
        gyro?.let { sm.registerListener(listener, it, SensorManager.SENSOR_DELAY_GAME) }
        try { delay(2000) } finally { sm.unregisterListener(listener) }

        val (a, g) = synchronized(listener) { accMag.toList() to gyroMag.toList() }
        val static = a.size < 5 || variance(a) < 1e-6
        return buildMap {
            if (static) put("sensor_static", true)
            if (gyro == null) put("gyroscope_missing", true)
            else if (g.size < 5) put("gyroscope_silent", true)
        }
    }

    private fun variance(v: List<Double>): Double {
        if (v.isEmpty()) return 0.0
        val mean = v.average()
        return v.sumOf { (it - mean) * (it - mean) } / v.size
    }

    /** Fiziksel ekran çözünürlüğü, dikey yönde "genişlik x yükseklik". */
    fun screenSize(ctx: Context): Pair<Int, Int> {
        val wm = ctx.getSystemService(WindowManager::class.java)
        val (w, h) = if (Build.VERSION.SDK_INT >= 30) {
            wm.maximumWindowMetrics.bounds.let { it.width() to it.height() }
        } else {
            val m = DisplayMetrics()
            @Suppress("DEPRECATION") wm.defaultDisplay.getRealMetrics(m)
            m.widthPixels to m.heightPixels
        }
        return minOf(w, h) to maxOf(w, h)
    }

    @SuppressLint("HardwareIds")
    private fun deviceUuid(ctx: Context, resolution: String): String {
        // Android 8+: ANDROID_ID uygulamanın imza anahtarı + kullanıcı başına sabittir.
        val androidId = Settings.Secure.getString(ctx.contentResolver, Settings.Secure.ANDROID_ID).orEmpty()
        val raw = androidId + Build.BOARD + Build.BRAND + Build.MODEL + resolution
        return MessageDigest.getInstance("SHA-256").digest(raw.toByteArray())
            .joinToString("") { "%02x".format(it) }
    }

    suspend fun collect(ctx: Context): DeviceReport {
        val (w, h) = screenSize(ctx)
        val resolution = "${w}x$h"
        val root = rootSignals(ctx)
        val sensors = sensorSignals(ctx)
        return DeviceReport(
            uuid = deviceUuid(ctx, resolution),
            brand = Build.MANUFACTURER.replaceFirstChar { it.uppercase() },
            model = Build.MODEL,
            androidVersion = Build.VERSION.RELEASE,
            sdkInt = Build.VERSION.SDK_INT,
            resolution = resolution,
            abi = Build.SUPPORTED_ABIS.firstOrNull().orEmpty(),
            isEmulator = isEmulator(),
            isRooted = root.isNotEmpty(),
            sensorOk = sensors["sensor_static"] != true && sensors["sensor_missing"] != true,
            riskFlags = root + sensors + (if (root.isNotEmpty()) mapOf("rooted" to true) else emptyMap()),
        )
    }
}
