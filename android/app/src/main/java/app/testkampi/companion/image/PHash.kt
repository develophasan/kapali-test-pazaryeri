package app.testkampi.companion.image

import android.graphics.Bitmap
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sqrt

/**
 * Algısal hash: 32×32 gri ton → 2B DCT-II → sol üst 8×8 katsayı → DC hariç medyana göre 64 bit.
 * Çıktı 16 haneli küçük harf hex. Sunucu Hamming mesafesi ≤ 6 ise görseli tekrar sayar.
 * verify-screenshot Edge Function'ı aynı algoritmayı kullanmalı.
 */
object PHash {
    private const val N = 32
    private val COS = Array(N) { u -> DoubleArray(N) { x -> cos((2 * x + 1) * u * PI / (2 * N)) } }

    fun compute(src: Bitmap): String {
        val small = Bitmap.createScaledBitmap(src, N, N, true)
        val px = IntArray(N * N)
        small.getPixels(px, 0, N, 0, 0, N, N)
        if (small !== src) small.recycle()

        val g = Array(N) { y ->
            DoubleArray(N) { x ->
                val c = px[y * N + x]
                0.299 * ((c shr 16) and 0xff) + 0.587 * ((c shr 8) and 0xff) + 0.114 * (c and 0xff)
            }
        }
        // Ayrılabilir DCT: önce satırlar, sonra sütunlar; yalnızca ilk 8 frekans gerekli.
        val rows = Array(N) { y -> DoubleArray(8) { u -> var s = 0.0; for (x in 0 until N) s += g[y][x] * COS[u][x]; s } }
        val coeffs = DoubleArray(64)
        for (v in 0 until 8) for (u in 0 until 8) {
            var s = 0.0
            for (y in 0 until N) s += rows[y][u] * COS[v][y]
            val cu = if (u == 0) sqrt(1.0 / N) else sqrt(2.0 / N)
            val cv = if (v == 0) sqrt(1.0 / N) else sqrt(2.0 / N)
            coeffs[v * 8 + u] = cu * cv * s
        }
        val median = coeffs.copyOfRange(1, 64).sorted()[31]
        var bits = 0UL
        for (i in 0 until 64) if (coeffs[i] > median) bits = bits or (1UL shl (63 - i))
        return bits.toString(16).padStart(16, '0')
    }
}
