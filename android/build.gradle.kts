// AGP 9 Kotlin'i kendisi derler (built-in Kotlin). supabase-kt 3.9, Kotlin 2.4 metadata'sı ile yayınlandığı
// için Kotlin Gradle eklentisini 2.4'e sabitliyoruz.
buildscript {
    dependencies {
        classpath("org.jetbrains.kotlin:kotlin-gradle-plugin:2.4.0")
    }
}

plugins {
    id("com.android.application") version "9.1.0" apply false
    id("org.jetbrains.kotlin.plugin.compose") version "2.4.0" apply false
    id("org.jetbrains.kotlin.plugin.serialization") version "2.4.0" apply false
}
