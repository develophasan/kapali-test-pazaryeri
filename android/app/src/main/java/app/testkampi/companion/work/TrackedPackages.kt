package app.testkampi.companion.work

import android.content.Context

/** Aktif testlerin paket adları; kaldırma uyarısı için oturum gerektirmeden okunur. */
object TrackedPackages {
    private const val PREFS = "tracked"
    private const val KEY = "packages"

    fun save(ctx: Context, items: List<Pair<String, String>>) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putStringSet(KEY, items.map { (pkg, name) -> "$pkg|$name" }.toSet())
            .apply()
    }

    fun all(ctx: Context): Map<String, String> =
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getStringSet(KEY, emptySet()).orEmpty()
            .mapNotNull { s -> s.split('|', limit = 2).takeIf { it.size == 2 }?.let { it[0] to it[1] } }
            .toMap()
}
