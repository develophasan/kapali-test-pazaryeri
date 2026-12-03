package app.testkampi.companion.ui

import android.Manifest
import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.testkampi.companion.BuildConfig
import app.testkampi.companion.usage.InstallState
import app.testkampi.companion.usage.UsageTracker

@Composable
fun HomeScreen(vm: AppViewModel) {
    val s by vm.home.collectAsStateWithLifecycle()
    val ctx = LocalContext.current
    val uri = LocalUriHandler.current
    val notifLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { vm.refresh() }

    if (s.updateRequired) {
        UpdateGate(s.release!!.versionName) { uri.openUri(s.release!!.apkUrl) }
        return
    }

    Column(Modifier.fillMaxSize()) {
        TopBar(s, onRefresh = { vm.refresh() }, onSignOut = { vm.signOut() })
        if (s.loading) LinearProgressIndicator(Modifier.fillMaxWidth().height(1.dp), color = Tk.Brand, trackColor = Tk.Line)
        else HorizontalDivider(color = Tk.Line)

        LazyColumn(
            Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            if (s.updateAvailable) item {
                Box(Modifier.clickableNoRipple { uri.openUri(s.release!!.apkUrl) }) {
                    Notice("Yeni sürüm hazır: ${s.release!!.versionName}. İndirmek için dokun.", Tk.Info)
                }
            }
            s.error?.let { item { Notice(it, Tk.Danger, onDismiss = vm::dismissMessages) } }
            s.info?.let { item { Notice(it, Tk.Brand, onDismiss = vm::dismissMessages) } }

            item { StatsRow(s) }

            val setupNeeded = !s.usageAccess || !s.deviceVerified || s.profile?.playStoreGmail == null || !s.notifications
            if (s.loaded && setupNeeded) item {
                SetupPanel(
                    s,
                    onUsage = { ctx.startActivity(UsageTracker.usageAccessIntent()) },
                    onNotif = { if (Build.VERSION.SDK_INT >= 33) notifLauncher.launch(Manifest.permission.POST_NOTIFICATIONS) },
                    onVerify = vm::verifyDevice,
                    onGmail = vm::saveGmail,
                )
            }

            item {
                Row(Modifier.fillMaxWidth().padding(top = 8.dp), verticalAlignment = Alignment.Bottom) {
                    Text("Aktif testler", color = Tk.Fg, fontSize = 15.sp, fontWeight = FontWeight.Medium, modifier = Modifier.weight(1f))
                    Text("${s.items.size} test", color = Tk.Muted, fontSize = 11.sp, fontFamily = Tk.Mono)
                }
            }

            if (s.loaded && s.items.isEmpty()) item {
                Panel {
                    Text("Aktif testin yok", color = Tk.Fg, fontSize = 14.sp)
                    Text("Açık ilanlara web panelinden katılabilirsin. Katıldığın testler burada görünür.", fontSize = 13.sp, color = Tk.Muted)
                    SecondaryButton("Açık ilanları gör", { uri.openUri("${BuildConfig.WEB_BASE_URL}/tester") })
                }
            }

            items(s.items, key = { it.a.id }) { item ->
                TestCard(
                    item,
                    usageAccess = s.usageAccess,
                    onOpenApp = {
                        UsageTracker.launchIntent(ctx, item.a.campaign.packageName)?.let { ctx.startActivity(it) }
                    },
                    onOptIn = { url -> ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) },
                    onCheckin = { vm.openCheckin(item.a.id) },
                )
            }

            item {
                Text(
                    "Cüzdan, çekim ve yeni ilanlar web panelinde →", color = Tk.Muted, fontSize = 12.sp,
                    modifier = Modifier.padding(top = 8.dp).clickableNoRipple { uri.openUri("${BuildConfig.WEB_BASE_URL}/tester#cuzdan") },
                )
                Text("v${BuildConfig.VERSION_NAME}", color = Tk.LineStrong, fontSize = 11.sp, fontFamily = Tk.Mono, modifier = Modifier.padding(top = 4.dp))
            }
        }
    }
}

@Composable
private fun TopBar(s: HomeState, onRefresh: () -> Unit, onSignOut: () -> Unit) {
    Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
        LogoMark(26.dp)
        Spacer(Modifier.width(10.dp))
        Column(Modifier.weight(1f)) {
            Text("TestKampı", color = Tk.Fg, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
            Text(s.profile?.fullName ?: " ", color = Tk.Muted, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        Text("Yenile", color = Tk.Fg2, fontSize = 13.sp, modifier = Modifier.padding(8.dp).clickableNoRipple(onRefresh))
        Text("Çıkış", color = Tk.Muted, fontSize = 13.sp, modifier = Modifier.padding(8.dp).clickableNoRipple(onSignOut))
    }
}

@Composable
private fun StatsRow(s: HomeState) {
    val r = s.reputation
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp)).border(1.dp, Tk.Line, RoundedCornerShape(10.dp)).background(Tk.Surface),
    ) {
        val stars = r?.starRating ?: 0
        StatCell("Güven", r?.trustScore?.let { "%.1f".format(it) } ?: "—", Modifier.weight(1f), Tk.Fg,
            sub = "★".repeat(stars) + "☆".repeat((5 - stars).coerceAtLeast(0)), subColor = Tk.Warn)
        Box(Modifier.width(1.dp).height(64.dp).background(Tk.Line))
        StatCell("Seri", "${r?.currentStreak ?: 0} gün", Modifier.weight(1f), Tk.Fg, sub = r?.badgeLabel ?: " ")
        Box(Modifier.width(1.dp).height(64.dp).background(Tk.Line))
        val today = s.items.count { it.live && it.checkedInToday }
        val live = s.items.count { it.live }
        StatCell("Bugün", "$today/$live", Modifier.weight(1f), if (live > 0 && today == live) Tk.Brand else Tk.Fg, sub = "check-in")
    }
}

@Composable
private fun StatCell(k: String, v: String, modifier: Modifier, vColor: Color, sub: String, subColor: Color = Tk.Muted) {
    Column(modifier.padding(horizontal = 14.dp, vertical = 12.dp)) {
        Label(k)
        Text(v, color = vColor, fontSize = 18.sp, fontFamily = Tk.Mono, modifier = Modifier.padding(top = 2.dp))
        Text(sub, color = subColor, fontSize = 10.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
private fun SetupPanel(
    s: HomeState, onUsage: () -> Unit, onNotif: () -> Unit, onVerify: () -> Unit, onGmail: (String) -> Unit,
) {
    var gmail by rememberSaveable { mutableStateOf("") }
    Panel(title = "Kurulum", subtitle = "Check-in yapabilmek için gerekenler") {
        SetupRow(1, "Kullanım erişimi", "Test süren Android'in kendi kullanım istatistiğinden ölçülür.", s.usageAccess) {
            SecondaryButton("Ayarları aç", onUsage)
        }
        SetupRow(2, "Cihaz doğrulama", "Gerçek cihaz kontrolü (2 sn sensör ölçümü). Telefonu elinde tut.", s.deviceVerified) {
            SecondaryButton(if (s.verifying) "Ölçülüyor" else "Cihazı doğrula", onVerify, loading = s.verifying)
        }
        SetupRow(3, "Play Store Gmail", "Yayıncı bu adresi kapalı test listesine ekler.", s.profile?.playStoreGmail != null) {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                TkField(gmail, { gmail = it }, "ornek@gmail.com", keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email))
                SecondaryButton("Kaydet", { onGmail(gmail) }, enabled = gmail.isNotBlank())
            }
        }
        if (Build.VERSION.SDK_INT >= 33) {
            SetupRow(4, "Bildirimler", "18:00 ve 21:30'da check-in hatırlatması.", s.notifications) {
                SecondaryButton("İzin ver", onNotif)
            }
        }
    }
}

@Composable
private fun SetupRow(n: Int, title: String, desc: String, done: Boolean, action: @Composable () -> Unit) {
    Row(verticalAlignment = Alignment.Top) {
        Box(
            Modifier.size(22.dp).clip(CircleShape)
                .background(if (done) Tk.Brand.copy(alpha = 0.12f) else Color.Transparent)
                .border(1.dp, if (done) Tk.Brand.copy(alpha = 0.4f) else Tk.LineStrong, CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            Text(if (done) "✓" else "$n", color = if (done) Tk.Brand else Tk.Fg2, fontSize = 11.sp, fontFamily = Tk.Mono)
        }
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(title, color = if (done) Tk.Muted else Tk.Fg, fontSize = 14.sp)
            if (!done) {
                Text(desc, color = Tk.Muted, fontSize = 12.sp)
                action()
            }
        }
    }
}

@Composable
private fun TestCard(
    item: TestItem, usageAccess: Boolean,
    onOpenApp: () -> Unit, onOptIn: (String) -> Unit, onCheckin: () -> Unit,
) {
    val c = item.a.campaign
    val badge: Pair<String, Color> = when {
        item.checkedInToday -> "Bugün tamam" to Tk.Brand
        item.live -> "Aktif" to Tk.Info
        else -> "Başlaması bekleniyor" to Tk.Muted
    }
    Panel(
        title = c.appName + if (item.a.isBuffer) "  · yedek" else "",
        subtitle = c.packageName,
        trailing = { TkBadge(badge.first, badge.second) },
    ) {
        if (!item.live) {
            Text("Yayıncı Gmail listesini Play Console'a ekleyip testi başlattığında 14 günlük sayaç başlar. Herkes aynı gün başlar.",
                fontSize = 13.sp, color = Tk.Muted)
            return@Panel
        }

        Row(horizontalArrangement = Arrangement.spacedBy(20.dp)) {
            KeyValue("Gün", "${item.dayNumber ?: "—"}/${c.durationDays}")
            KeyValue("Tamamlanan", "${item.a.daysCompleted}/${c.requiredDays}")
            KeyValue("Biriken", "%.2f %s".format(item.a.rewardAmount, if (c.currency == "TRY") "₺" else "$"), vColor = Tk.Brand)
        }

        // Kurulum durumu
        when (item.install) {
            InstallState.NOT_INSTALLED -> {
                Notice("Uygulama bu telefonda yüklü değil. Önce teste katıl (opt-in), sonra Play Store'dan yükle.", Tk.Warn)
                val link = c.optInAndroidUrl ?: c.optInWebUrl
                if (link != null) SecondaryButton("Teste katıl (opt-in)", { onOptIn(link) })
            }
            InstallState.OTHER_SOURCE ->
                Notice("Uygulama Play Store dışından yüklenmiş. Google bu kullanımı saymaz; Play Store'dan yeniden yükle.", Tk.Warn)
            InstallState.FROM_PLAY -> Unit
        }

        if (!item.checkedInToday && item.install != InstallState.NOT_INSTALLED) {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Row(verticalAlignment = Alignment.Bottom) {
                    Label("Bugünkü kullanım", Modifier.weight(1f))
                    Text(
                        if (usageAccess) "${formatDuration(item.foregroundSeconds)} / ${formatDuration(item.target)} dk" else "izin yok",
                        color = if (item.targetMet) Tk.Brand else Tk.Fg2, fontSize = 12.sp, fontFamily = Tk.Mono,
                    )
                }
                Meter(item.foregroundSeconds.toFloat() / item.target, if (item.targetMet) Tk.Brand else Tk.Warn)
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                SecondaryButton("Uygulamayı aç", onOpenApp, Modifier.weight(1f))
                PrimaryButton("Check-in", onCheckin, Modifier.weight(1f), enabled = item.canCheckin)
            }
            if (!item.targetMet && usageAccess) {
                Text("Hedef süreyi doldurunca check-in açılır. Uygulamadan dönünce süre otomatik güncellenir.",
                    color = Tk.Muted, fontSize = 11.sp)
            }
        } else if (item.checkedInToday) {
            Text("Bugünkü check-in'in alındı. Yarın tekrar görüşürüz.", color = Tk.Muted, fontSize = 12.sp)
        }
    }
}

@Composable
private fun Label(text: String, modifier: Modifier) = Box(modifier) { Label(text) }

@Composable
private fun UpdateGate(version: String, onDownload: () -> Unit) {
    Column(Modifier.fillMaxSize().padding(24.dp), verticalArrangement = Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally) {
        LogoMark(44.dp)
        Spacer(Modifier.height(20.dp))
        Text("Güncelleme gerekli", color = Tk.Fg, fontSize = 20.sp, fontWeight = FontWeight.SemiBold)
        Text("Bu sürüm artık desteklenmiyor. Devam etmek için $version sürümünü yükle.", color = Tk.Muted, fontSize = 13.sp,
            modifier = Modifier.padding(top = 6.dp, bottom = 20.dp))
        PrimaryButton("APK'yı indir", onDownload, Modifier.fillMaxWidth())
    }
}
