package app.testkampi.companion

import android.app.Application
import app.testkampi.companion.work.Notifier
import app.testkampi.companion.work.ReminderScheduler

class App : Application() {
    override fun onCreate() {
        super.onCreate()
        Notifier.createChannels(this)
        ReminderScheduler.ensureScheduled(this)
    }
}
