package app.testkampi.companion.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.sp

/** Web panelindeki tasarım token'larının aynısı. */
object Tk {
    val Bg = Color(0xFF0E0F10)
    val Surface = Color(0xFF151617)
    val Surface2 = Color(0xFF1B1C1E)
    val Surface3 = Color(0xFF222326)
    val Line = Color(0xFF26272A)
    val LineStrong = Color(0xFF34363A)
    val Fg = Color(0xFFECECEC)
    val Fg2 = Color(0xFFB3B5B9)
    val Muted = Color(0xFF7B7E84)
    val Brand = Color(0xFF3FD19A)
    val BrandFg = Color(0xFF06140E)
    val Warn = Color(0xFFF2A93B)
    val Danger = Color(0xFFF0645C)
    val Info = Color(0xFF5BA8F5)
    val Mono = FontFamily.Monospace
}

@Composable
fun TkTheme(content: @Composable () -> Unit) {
    val base = Typography()
    MaterialTheme(
        colorScheme = darkColorScheme(
            primary = Tk.Brand, onPrimary = Tk.BrandFg,
            background = Tk.Bg, onBackground = Tk.Fg,
            surface = Tk.Surface, onSurface = Tk.Fg,
            surfaceVariant = Tk.Surface2, onSurfaceVariant = Tk.Fg2,
            outline = Tk.LineStrong, outlineVariant = Tk.Line,
            error = Tk.Danger,
        ),
        typography = base.copy(bodyMedium = TextStyle(fontSize = 14.sp, color = Tk.Fg2, lineHeight = 20.sp)),
        content = content,
    )
}
