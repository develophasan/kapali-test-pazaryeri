package app.testkampi.companion.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.testkampi.companion.BuildConfig

@Composable
fun LoginScreen(vm: AppViewModel) {
    val s by vm.login.collectAsStateWithLifecycle()
    var email by rememberSaveable { mutableStateOf("") }
    var password by rememberSaveable { mutableStateOf("") }
    val uri = LocalUriHandler.current

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Spacer(Modifier.height(64.dp))
        LogoMark(44.dp)
        Spacer(Modifier.height(18.dp))
        Text("TestKampı", color = Tk.Fg, fontSize = 22.sp, fontWeight = FontWeight.SemiBold)
        Text("Tester uygulaması · günlük check-in", color = Tk.Muted, fontSize = 13.sp)
        Spacer(Modifier.height(32.dp))

        Panel(Modifier.widthIn(max = 420.dp)) {
            TkField(email, { email = it }, "E-posta",
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = ImeAction.Next))
            TkField(password, { password = it }, "Şifre", password = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done))
            s.error?.let { Notice(it, Tk.Danger) }
            PrimaryButton(
                "Giriş yap", { vm.signIn(email.trim(), password) }, Modifier.fillMaxWidth(),
                enabled = email.isNotBlank() && password.isNotEmpty(), loading = s.busy,
            )
        }

        Spacer(Modifier.height(20.dp))
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text("Hesabın yok mu?", color = Tk.Muted, fontSize = 13.sp)
            Text(
                "Web'den tester olarak kayıt ol →", color = Tk.Brand, fontSize = 13.sp,
                modifier = Modifier.clickableNoRipple { uri.openUri("${BuildConfig.WEB_BASE_URL}/kayit?rol=tester") },
            )
        }
    }
}
