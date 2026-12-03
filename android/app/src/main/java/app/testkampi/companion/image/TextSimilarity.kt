package app.testkampi.companion.image

/** Levenshtein oranı (1 = aynı). Sunucu ayrıca pg_trgm ile kontrol eder; bu yalnızca erken uyarı. */
object TextSimilarity {
    private fun norm(s: String) = s.lowercase().replace(Regex("\\s+"), " ").trim()

    fun ratio(a: String, b: String): Double {
        val x = norm(a)
        val y = norm(b)
        if (x.isEmpty() && y.isEmpty()) return 1.0
        val maxLen = maxOf(x.length, y.length)
        return 1.0 - levenshtein(x, y).toDouble() / maxLen
    }

    fun maxRatio(text: String, previous: List<String>): Double =
        previous.maxOfOrNull { ratio(text, it) } ?: 0.0

    private fun levenshtein(a: String, b: String): Int {
        var prev = IntArray(b.length + 1) { it }
        var cur = IntArray(b.length + 1)
        for (i in 1..a.length) {
            cur[0] = i
            for (j in 1..b.length) {
                val cost = if (a[i - 1] == b[j - 1]) 0 else 1
                cur[j] = minOf(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost)
            }
            val t = prev; prev = cur; cur = t
        }
        return prev[b.length]
    }
}
