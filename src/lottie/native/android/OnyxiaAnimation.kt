package dev.onyxia.lottie

import android.animation.Animator
import android.animation.AnimatorListenerAdapter
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import com.airbnb.lottie.LottieAnimationView
import com.airbnb.lottie.LottieComposition
import com.airbnb.lottie.LottieCompositionFactory
import com.airbnb.lottie.LottieDrawable
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.withContext
import org.json.JSONObject

private data class Playback(
    val fit: String,
    val speed: Double,
    val loop: Boolean,
    val playing: Boolean,
    val progress: Double,
    val seekRevision: Int,
)

@Composable
fun OnyxiaAnimation(
    json: String,
    command: String,
    onReady: (Double) -> Unit,
    onProgress: (Double) -> Unit,
    onEnded: () -> Unit,
    onFailure: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val currentOnReady by rememberUpdatedState(onReady)
    val currentOnProgress by rememberUpdatedState(onProgress)
    val currentOnEnded by rememberUpdatedState(onEnded)
    val currentOnFailure by rememberUpdatedState(onFailure)
    var composition by remember(json) { mutableStateOf<LottieComposition?>(null) }
    var view by remember { mutableStateOf<LottieAnimationView?>(null) }
    var isPlaying by remember { mutableStateOf(false) }
    var seekRevision by remember(view) { mutableIntStateOf(-1) }

    LaunchedEffect(json) {
        composition = null
        isPlaying = false
        try {
            // Parse off the UI thread; large compositions can take long enough to block a frame.
            val result = withContext(Dispatchers.IO) {
                LottieCompositionFactory.fromJsonStringSync(json, null)
            }
            val parsed = result.value
            if (parsed == null) {
                currentOnFailure(result.exception?.message ?: "Invalid Lottie composition.")
            } else {
                composition = parsed
                currentOnReady(parsed.duration.toDouble())
            }
        } catch (error: CancellationException) {
            throw error
        } catch (error: Exception) {
            currentOnFailure(error.message ?: "Could not parse the Lottie composition.")
        }
    }

    DisposableEffect(view) {
        val animationView = view
        if (animationView == null) {
            onDispose { }
        } else {
            val listener = object : AnimatorListenerAdapter() {
                private var cancelled = false

                override fun onAnimationStart(animation: Animator) {
                    cancelled = false
                }

                override fun onAnimationCancel(animation: Animator) {
                    cancelled = true
                }

                override fun onAnimationEnd(animation: Animator) {
                    isPlaying = false
                    if (!cancelled) currentOnEnded()
                }
            }
            animationView.addAnimatorListener(listener)
            onDispose {
                animationView.removeAnimatorListener(listener)
                animationView.cancelAnimation()
            }
        }
    }

    LaunchedEffect(view, composition, command) {
        val animationView = view ?: return@LaunchedEffect
        val loaded = composition ?: return@LaunchedEffect
        if (animationView.composition !== loaded) {
            animationView.setComposition(loaded)
        }
        if (command.isEmpty()) return@LaunchedEffect

        try {
            val value = JSONObject(command)
            val playback = Playback(
                fit = value.optString("fit", "contain"),
                speed = value.optDouble("speed", 1.0),
                loop = value.optBoolean("loop", false),
                playing = value.optBoolean("playing", false),
                progress = value.optDouble("progress", 0.0),
                seekRevision = value.optInt("seekRevision", 0),
            )

            animationView.scaleType = when (playback.fit) {
                "cover" -> android.widget.ImageView.ScaleType.CENTER_CROP
                "fill" -> android.widget.ImageView.ScaleType.FIT_XY
                else -> android.widget.ImageView.ScaleType.FIT_CENTER
            }
            animationView.speed = playback.speed.toFloat()
            animationView.repeatCount = if (playback.loop) LottieDrawable.INFINITE else 0

            val moved = seekRevision != playback.seekRevision
            val wasPlaying = isPlaying

            if (wasPlaying && (!playback.playing || moved)) {
                animationView.pauseAnimation()
                isPlaying = false
            }
            if (moved) {
                animationView.progress = playback.progress.toFloat()
                seekRevision = playback.seekRevision
            }
            if (playback.playing && !isPlaying) {
                isPlaying = true
                // playAnimation resets the frame, including after an explicit seek.
                animationView.resumeAnimation()
            }
        } catch (error: Exception) {
            currentOnFailure(error.message ?: "Could not update Lottie playback.")
        }
    }

    LaunchedEffect(view, composition, isPlaying) {
        val animationView = view ?: return@LaunchedEffect
        if (composition == null || !isPlaying) return@LaunchedEffect
        while (isActive) {
            currentOnProgress(animationView.progress.toDouble())
            delay(33)
        }
    }

    AndroidView(
        modifier = modifier.fillMaxSize(),
        factory = { context -> LottieAnimationView(context).also { view = it } },
        update = { animationView ->
            composition?.let { if (animationView.composition !== it) animationView.setComposition(it) }
        },
    )
}
