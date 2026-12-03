package app.testkampi.companion

import android.graphics.Color
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.testkampi.companion.ui.AppViewModel
import app.testkampi.companion.ui.CheckinScreen
import app.testkampi.companion.ui.HomeScreen
import app.testkampi.companion.ui.LoginScreen
import app.testkampi.companion.ui.LogoMark
import app.testkampi.companion.ui.Route
import app.testkampi.companion.ui.Tk
import app.testkampi.companion.ui.TkTheme

class MainActivity : ComponentActivity() {
    private val vm: AppViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
        )
        setContent { TkTheme { AppRoot(vm) } }
    }
}

@Composable
private fun AppRoot(vm: AppViewModel) {
    val route by vm.route.collectAsStateWithLifecycle()
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { vm.onResume() }
    BackHandler(enabled = route is Route.Checkin) { vm.closeCheckin() }

    Box(Modifier.fillMaxSize().background(Tk.Bg).windowInsetsPadding(WindowInsets.safeDrawing)) {
        when (val r = route) {
            Route.Splash -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { LogoMark(48.dp) }
            Route.Login -> LoginScreen(vm)
            Route.Home -> HomeScreen(vm)
            is Route.Checkin -> CheckinScreen(vm, r.assignmentId)
        }
    }
}
