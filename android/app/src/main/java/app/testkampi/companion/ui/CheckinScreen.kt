package app.testkampi.companion.ui

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.testkampi.companion.image.TextSimilarity

private const val MIN_REVIEW = 40

@Composable
fun CheckinScreen(vm: AppViewModel, assignmentId: String) {
    val home by vm.home.collectAsStateWithLifecycle()
    val s by vm.checkin.collectAsStateWithLifecycle()
    val item = home.items.firstOrNull { it.a.id == assignmentId }
    if (item == null) {
        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { Text("Test bulunamadı.", color = Tk.Muted) }
        return
    }
    val c = item.a.campaign
    val question = c.microQuestions.takeIf { it.isNotEmpty() }?.let { qs -> qs[((item.dayNumber ?: 1) - 1).mod(qs.size)] }

    var review by rememberSaveable { mutableStateOf("") }
    var answer by rememberSaveable { mutableStateOf("") }
    val similarity by remember(home.pastReviews) {
        derivedStateOf { if (review.length < 20) 0.0 else TextSimilarity.maxRatio(review, home.pastReviews) }
    }
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri != null) vm.onImagePicked(uri)
    }

    val ready = s.shot != null && review.trim().length >= MIN_REVIEW && (question == null || answer.isNotBlank())

    Column(Modifier.fillMaxSize().imePadding()) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("← Geri", color = Tk.Fg2, fontSize = 14.sp, modifier = Modifier.padding(8.dp).clickableNoRipple { vm.closeCheckin() })
            Column(Modifier.weight(1f).padding(start = 4.dp)) {
                Text(c.appName, color = Tk.Fg, fontSize = 15.sp, fontWeight = FontWeight.Medium)
                Text("Gün ${item.dayNumber}/${c.durationDays} · check-in", color = Tk.Muted, fontSize = 11.sp, fontFamily = Tk.Mono)
            }
            TkBadge(formatDuration(item.foregroundSeconds) + " dk", if (item.targetMet) Tk.Brand else Tk.Warn)
            Spacer(Modifier.width(8.dp))
        }
        HorizontalDivider(color = Tk.Line)

        Column(
            Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            c.testingInstructions?.takeIf { it.isNotBlank() }?.let {
                Panel(title = "Yayıncının test talimatı") { Text(it, fontSize = 13.sp, color = Tk.Fg2) }
            }

            Panel(title = "1 · Ekran görüntüsü", subtitle = "Uygulamadayken bu telefondan aldığın bugünkü görüntü") {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(
                        Modifier.size(width = 72.dp, height = 128.dp).clip(RoundedCornerShape(8.dp))
                            .background(Tk.Surface3).border(1.dp, Tk.Line, RoundedCornerShape(8.dp)),
                        contentAlignment = Alignment.Center,
                    ) {
                        when {
                            s.processing -> CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp, color = Tk.Brand)
                            s.preview != null -> Image(
                                s.preview!!.asImageBitmap(), null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop,
                            )
                            else -> Text("yok", color = Tk.Muted, fontSize = 11.sp, fontFamily = Tk.Mono)
                        }
                    }
                    Spacer(Modifier.width(14.dp))
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        SecondaryButton(if (s.shot == null) "Görsel seç" else "Değiştir", {
                            picker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
                        }, enabled = !s.processing)
                        s.shot?.let {
                            Text("${it.width}×${it.height}", color = Tk.Muted, fontSize = 11.sp, fontFamily = Tk.Mono)
                            Text("pHash ${it.phash}", color = Tk.Muted, fontSize = 10.sp, fontFamily = Tk.Mono)
                        }
                    }
                }
                s.imageError?.let { Notice(it, Tk.Danger) }
            }

            if (question != null) {
                Panel(title = "2 · Doğrulama sorusu", subtitle = "Uygulamayı gerçekten kullandığını gösterir") {
                    Text(question, color = Tk.Fg, fontSize = 14.sp)
                    TkField(answer, { answer = it }, "Cevabın")
                }
            }

            Panel(title = "${if (question != null) 3 else 2} · Bugünkü geri bildirim", subtitle = "Ne denedin, ne çalıştı, ne takıldı?") {
                TkField(
                    review, { review = it }, "Yorumun", singleLine = false, minLines = 4,
                    supporting = {
                        Row(Modifier.fillMaxWidth()) {
                            Text(
                                if (review.trim().length < MIN_REVIEW) "En az $MIN_REVIEW karakter" else "Yeterli",
                                color = if (review.trim().length < MIN_REVIEW) Tk.Muted else Tk.Brand, fontSize = 11.sp,
                                modifier = Modifier.weight(1f),
                            )
                            Text("${review.trim().length}", color = Tk.Muted, fontSize = 11.sp, fontFamily = Tk.Mono)
                        }
                    },
                )
                if (similarity >= 0.85) {
                    Notice("Bu yorum önceki yorumlarına çok benziyor (%${(similarity * 100).toInt()}). Benzer yorumlar yayıncıya işaretli gösterilir; bugün farklı bir şey yaz.", Tk.Warn)
                }
            }

            if (!item.targetMet) {
                Notice("Bugünkü süre hedefin altında (${formatDuration(item.foregroundSeconds)} / ${formatDuration(item.target)}). Gönderebilirsin ama bu gün tamamlanmış sayılmaz.", Tk.Warn)
            }
            s.error?.let { Notice(it, Tk.Danger) }
            Spacer(Modifier.height(4.dp))
        }

        HorizontalDivider(color = Tk.Line)
        Box(Modifier.padding(16.dp)) {
            PrimaryButton("Check-in'i gönder", { vm.submitCheckin(assignmentId, review, question?.let { answer }) },
                Modifier.fillMaxWidth(), enabled = ready, loading = s.submitting)
        }
    }
}
