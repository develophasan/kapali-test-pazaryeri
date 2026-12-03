package app.testkampi.companion.image

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import java.io.ByteArrayOutputStream
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.roundToInt

class PreparedShot(val jpeg: ByteArray, val phash: String, val preview: Bitmap, val width: Int, val height: Int)

object Screenshot {
    private const val MAX_SIDE = 1600

    /** Ekran görüntüsü bu cihazın ekranıyla aynı çözünürlükte ya da aynı en-boy oranında mı? */
    fun matchesDevice(w: Int, h: Int, device: Pair<Int, Int>): Boolean {
        val (a, b) = minOf(w, h) to maxOf(w, h)
        val (c, d) = device
        if (a == c && b == d) return true
        val ratioDiff = abs(b.toDouble() / a - d.toDouble() / c)
        return ratioDiff < 0.02 && a <= c * 1.05
    }

    fun prepare(ctx: Context, uri: Uri, device: Pair<Int, Int>): PreparedShot {
        val cr = ctx.contentResolver
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        cr.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
        val w = bounds.outWidth
        val h = bounds.outHeight
        require(w > 0 && h > 0) { "Görsel okunamadı." }
        require(matchesDevice(w, h, device)) {
            "Bu görsel bu telefonun ekran görüntüsüne benzemiyor (${w}×$h, ekran ${device.first}×${device.second}). " +
                "Test ettiğin uygulamadayken bu telefondan ekran görüntüsü al."
        }

        var sample = 1
        while (max(w, h) / (sample * 2) >= MAX_SIDE) sample *= 2
        val decoded = cr.openInputStream(uri)?.use {
            BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = sample })
        } ?: throw IllegalArgumentException("Görsel okunamadı.")

        val longest = max(decoded.width, decoded.height)
        val bmp = if (longest > MAX_SIDE) {
            val k = MAX_SIDE.toDouble() / longest
            Bitmap.createScaledBitmap(decoded, (decoded.width * k).roundToInt(), (decoded.height * k).roundToInt(), true)
        } else decoded

        val hash = PHash.compute(bmp)
        val out = ByteArrayOutputStream()
        bmp.compress(Bitmap.CompressFormat.JPEG, 82, out)
        return PreparedShot(out.toByteArray(), hash, bmp, w, h)
    }
}
