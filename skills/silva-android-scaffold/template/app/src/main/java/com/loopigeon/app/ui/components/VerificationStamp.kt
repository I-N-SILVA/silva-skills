package com.loopigeon.app.ui.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.unit.dp
import com.loopigeon.app.ui.theme.PigeonText
import com.loopigeon.app.ui.theme.LocalPigeonColors
import com.loopigeon.app.ui.theme.LocalReducedMotion
import com.loopigeon.app.ui.theme.Radius

enum class StampTone { CONFIRMED, CHALLENGED, PENDING }

/**
 * The signature stamped mark (PRD C2, Section 7.5). On appearance it lands with an
 * overshoot (scale 1.15 -> 1.0) and a slight ink-spread alpha, then settles with a
 * 2dp offset shadow. Honours reduced motion: when animations are off it renders
 * settled immediately.
 */
@Composable
fun VerificationStamp(
    label: String,
    modifier: Modifier = Modifier,
    tone: StampTone = StampTone.CONFIRMED,
    animate: Boolean = true,
) {
    val colors = LocalPigeonColors.current
    val reducedMotion = LocalReducedMotion.current

    val accent = when (tone) {
        StampTone.CONFIRMED -> colors.success
        StampTone.CHALLENGED -> colors.warning
        StampTone.PENDING -> colors.caution
    }

    val scale = remember { Animatable(if (animate && !reducedMotion) 1.15f else 1f) }
    val alpha = remember { Animatable(if (animate && !reducedMotion) 0.4f else 1f) }

    LaunchedEffect(label, tone) {
        if (animate && !reducedMotion) {
            scale.snapTo(1.15f)
            alpha.snapTo(0.4f)
            // Overshoot then settle (~320ms) with ink-spread alpha.
            alpha.animateTo(1f, tween(durationMillis = 200))
            scale.animateTo(1f, tween(durationMillis = 320))
        } else {
            scale.snapTo(1f)
            alpha.snapTo(1f)
        }
    }

    Surface(
        modifier = modifier
            .graphicsLayer {
                scaleX = scale.value
                scaleY = scale.value
                this.alpha = alpha.value
            }
            .shadow(2.dp, RoundedCornerShape(Radius.stamp), clip = false),
        shape = RoundedCornerShape(Radius.stamp),
        color = colors.surface,
        contentColor = accent,
        border = BorderStroke(1.dp, accent),
    ) {
        Text(
            text = label.uppercase(),
            style = PigeonText.stamp,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
        )
    }
}
