package dev.onyxia.files

import android.net.Uri
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.contract.ActivityResultContracts
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import dev.onejs.one.app.OneAppContext
import dev.onejs.one.source.OneModule
import java.io.File
import java.util.concurrent.ConcurrentHashMap
import kotlin.coroutines.resume
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext

object DocumentExport : OneModule {
    private val active = ConcurrentHashMap.newKeySet<String>()

    fun cancel(id: String) {
        active.remove(id)
    }

    private suspend fun choose(id: String, name: String, mime: String): Uri? =
        withContext(Dispatchers.Main.immediate) {
            val activity = OneAppContext.currentActivity ?: error("No active export window.")
            suspendCancellableCoroutine { continuation ->
                lateinit var launcher: ActivityResultLauncher<String>
                val observer = LifecycleEventObserver { _, event ->
                    if (event == Lifecycle.Event.ON_DESTROY && continuation.isActive) {
                        launcher.unregister()
                        continuation.resume(null)
                    }
                }
                launcher = activity.activityResultRegistry.register(
                    "onyxia-export-$id", ActivityResultContracts.CreateDocument(mime)
                ) { uri ->
                    activity.lifecycle.removeObserver(observer)
                    launcher.unregister()
                    if (continuation.isActive) continuation.resume(uri)
                }
                activity.lifecycle.addObserver(observer)
                try {
                    launcher.launch(name)
                } catch (cause: Throwable) {
                    activity.lifecycle.removeObserver(observer)
                    launcher.unregister()
                    throw cause
                }
            }
        }

    suspend fun save(id: String, name: String, source: String, mime: String): Boolean {
        active.add(id)
        try {
            val destination = choose(id, name, mime) ?: return false
            return withContext(Dispatchers.IO) {
                val resolver = OneAppContext.applicationContext.contentResolver
                try {
                    val file = File(Uri.parse(source).path ?: error("Missing staged file."))
                    file.inputStream().use { input ->
                        val stream = resolver.openOutputStream(destination, "wt")
                            ?: error("Could not open the selected document.")
                        stream.use { output ->
                            val buffer = ByteArray(65536)
                            while (true) {
                                check(active.contains(id)) { "Export aborted." }
                                val count = input.read(buffer)
                                if (count < 0) break
                                output.write(buffer, 0, count)
                            }
                        }
                    }
                    true
                } catch (cause: Throwable) {
                    // CreateDocument allocates a new document even on a name collision.
                    runCatching { resolver.delete(destination, null, null) }
                    throw cause
                }
            }
        } finally {
            active.remove(id)
        }
    }
}
