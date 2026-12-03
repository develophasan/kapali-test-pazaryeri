package app.testkampi.companion.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val Radius = RoundedCornerShape(10.dp)
private val Small = RoundedCornerShape(6.dp)

@Composable
fun Panel(
    modifier: Modifier = Modifier,
    title: String? = null,
    subtitle: String? = null,
    trailing: (@Composable () -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    Column(
        modifier
            .fillMaxWidth()
            .clip(Radius)
            .background(Tk.Surface)
            .border(1.dp, Tk.Line, Radius)
    ) {
        if (title != null) {
            Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text(title, color = Tk.Fg, fontSize = 14.sp, fontWeight = FontWeight.Medium)
                    if (subtitle != null) Text(subtitle, color = Tk.Muted, fontSize = 12.sp)
                }
                trailing?.invoke()
            }
            HorizontalDivider(color = Tk.Line)
        }
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp), content = content)
    }
}

@Composable
fun Label(text: String, color: Color = Tk.Muted) =
    Text(text.uppercase(), color = color, fontSize = 10.sp, fontFamily = Tk.Mono, letterSpacing = 1.sp)

@Composable
fun PrimaryButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true, loading: Boolean = false) {
    Button(
        onClick = onClick, enabled = enabled && !loading, modifier = modifier.height(42.dp), shape = Small,
        colors = ButtonDefaults.buttonColors(
            containerColor = Tk.Brand, contentColor = Tk.BrandFg,
            disabledContainerColor = Tk.Surface3, disabledContentColor = Tk.Muted,
        ),
        contentPadding = PaddingValues(horizontal = 16.dp),
    ) {
        if (loading) {
            CircularProgressIndicator(Modifier.size(16.dp), strokeWidth = 2.dp, color = Tk.Muted)
            Spacer(Modifier.width(8.dp))
        }
        Text(text, fontSize = 14.sp, fontWeight = FontWeight.Medium)
    }
}

@Composable
fun SecondaryButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true, loading: Boolean = false) {
    OutlinedButton(
        onClick = onClick, enabled = enabled && !loading, modifier = modifier.height(38.dp), shape = Small,
        border = BorderStroke(1.dp, Tk.LineStrong),
        colors = ButtonDefaults.outlinedButtonColors(containerColor = Tk.Surface2, contentColor = Tk.Fg, disabledContentColor = Tk.Muted),
        contentPadding = PaddingValues(horizontal = 14.dp),
    ) {
        if (loading) {
            CircularProgressIndicator(Modifier.size(14.dp), strokeWidth = 2.dp, color = Tk.Muted)
            Spacer(Modifier.width(8.dp))
        }
        Text(text, fontSize = 13.sp)
    }
}

@Composable
fun TkBadge(text: String, tone: Color) {
    Row(
        Modifier
            .clip(RoundedCornerShape(4.dp))
            .background(tone.copy(alpha = 0.10f))
            .border(1.dp, tone.copy(alpha = 0.30f), RoundedCornerShape(4.dp))
            .padding(horizontal = 6.dp, vertical = 2.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(5.dp).clip(CircleShape).background(tone))
        Spacer(Modifier.width(5.dp))
        Text(text, color = tone, fontSize = 11.sp, fontWeight = FontWeight.Medium)
    }
}

@Composable
fun TkField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    modifier: Modifier = Modifier,
    singleLine: Boolean = true,
    minLines: Int = 1,
    password: Boolean = false,
    keyboardOptions: KeyboardOptions = KeyboardOptions.Default,
    supporting: (@Composable () -> Unit)? = null,
) {
    OutlinedTextField(
        value = value, onValueChange = onValueChange, modifier = modifier.fillMaxWidth(),
        label = { Text(label, fontSize = 13.sp) }, singleLine = singleLine, minLines = minLines,
        visualTransformation = if (password) PasswordVisualTransformation() else VisualTransformation.None,
        keyboardOptions = keyboardOptions, supportingText = supporting, shape = Small,
        colors = OutlinedTextFieldDefaults.colors(
            focusedBorderColor = Tk.Brand, unfocusedBorderColor = Tk.LineStrong,
            focusedContainerColor = Tk.Surface2, unfocusedContainerColor = Tk.Surface2,
            focusedLabelColor = Tk.Brand, unfocusedLabelColor = Tk.Muted,
            cursorColor = Tk.Brand, focusedTextColor = Tk.Fg, unfocusedTextColor = Tk.Fg,
        ),
    )
}

@Composable
fun Meter(progress: Float, color: Color = Tk.Brand, modifier: Modifier = Modifier) {
    Box(modifier.fillMaxWidth().height(6.dp).clip(CircleShape).background(Tk.Surface3)) {
        Box(Modifier.fillMaxWidth(progress.coerceIn(0f, 1f)).height(6.dp).clip(CircleShape).background(color))
    }
}

@Composable
fun Notice(text: String, tone: Color, onDismiss: (() -> Unit)? = null) {
    Row(
        Modifier.fillMaxWidth().clip(Small).background(tone.copy(alpha = 0.10f)).border(1.dp, tone.copy(alpha = 0.30f), Small)
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(text, color = tone, fontSize = 13.sp, modifier = Modifier.weight(1f))
        if (onDismiss != null) {
            Text("Kapat", color = tone.copy(alpha = 0.8f), fontSize = 12.sp, modifier = Modifier.padding(start = 8.dp).clickableNoRipple(onDismiss))
        }
    }
}

/** Web logosuyla aynı: yeşil kare, 2×7 gün ızgarası (12 dolu = 12 tester). */
@Composable
fun LogoMark(size: Dp) {
    Canvas(Modifier.size(size)) {
        val u = this.size.width / 22f
        drawRoundRect(Tk.Brand, cornerRadius = CornerRadius(5 * u))
        repeat(14) { i ->
            val row = i / 7
            val col = i % 7
            drawRoundRect(
                Tk.BrandFg.copy(alpha = if (i < 12) 1f else 0.35f),
                topLeft = Offset((3 + col * 2.35f) * u, (7 + row * 4.4f) * u),
                size = Size(1.6f * u, 3.4f * u),
                cornerRadius = CornerRadius(0.5f * u),
            )
        }
    }
}

@Composable
fun KeyValue(k: String, v: String, modifier: Modifier = Modifier, vColor: Color = Tk.Fg) {
    Column(modifier) {
        Label(k)
        Spacer(Modifier.height(2.dp))
        Text(v, color = vColor, fontSize = 15.sp, fontFamily = Tk.Mono)
    }
}
