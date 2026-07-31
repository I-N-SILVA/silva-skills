package com.loopigeon.app.ui.components

import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.loopigeon.app.domain.ConfirmationStatus
import com.loopigeon.app.ui.theme.LocalPigeonColors
import com.loopigeon.app.ui.theme.LocalReducedMotion

/**
 * Map pin (PRD C1, F2). Visual carries state by fill/ring/shape, never colour alone:
 *   CONFIRMED  -> aqua fill + seal ring
 *   STANDARD   -> aqua fill, no ring
 *   STALE      -> hollow outline only
 *   CHALLENGED -> coral outline with slash
 * Accessible facilities add a distinct glyph (a dot) inside the pin.
 *
 * Rendered with Compose so it can be snapshotted to a bitmap for MapLibre, or used
 * directly in the list-view accessibility alternative.
 */
@Composable
fun FacilityPin(
    status: ConfirmationStatus,
    isAccessible: Boolean,
    isSelected: Boolean,
    modifier: Modifier = Modifier,
    contentDescription: String? = null,
) {
    val colors = LocalPigeonColors.current
    val reducedMotion = LocalReducedMotion.current

    val targetScale = if (isSelected) 1.2f else 1.0f
    val scale by animateFloatAsState(
        targetValue = if (reducedMotion) targetScale else targetScale,
        animationSpec = spring(dampingRatio = 0.8f, stiffness = Spring.StiffnessMedium),
        label = "pinScale",
    )

    val aqua = colors.primary
    val coral = colors.warning
    val hollowBg = colors.surface

    Canvas(
        modifier = modifier
            .size(36.dp)
            .graphicsLayer { scaleX = scale; scaleY = scale }
            .semantics { if (contentDescription != null) this.contentDescription = contentDescription },
    ) {
        val w = size.width
        val h = size.height
        val r = w * 0.34f
        val center = Offset(w / 2f, h * 0.42f)

        when (status) {
            ConfirmationStatus.CONFIRMED -> {
                drawCircle(color = aqua, radius = r, center = center)
                drawCircle(color = aqua, radius = r * 1.28f, center = center, style = Stroke(width = w * 0.06f))
            }
            ConfirmationStatus.STANDARD -> {
                drawCircle(color = aqua, radius = r, center = center)
            }
            ConfirmationStatus.STALE -> {
                drawCircle(color = hollowBg, radius = r, center = center)
                drawCircle(color = aqua, radius = r, center = center, style = Stroke(width = w * 0.07f))
            }
            ConfirmationStatus.CHALLENGED -> {
                drawCircle(color = hollowBg, radius = r, center = center)
                drawCircle(color = coral, radius = r, center = center, style = Stroke(width = w * 0.07f))
                // Slash
                drawLine(
                    color = coral,
                    start = Offset(center.x - r * 0.7f, center.y + r * 0.7f),
                    end = Offset(center.x + r * 0.7f, center.y - r * 0.7f),
                    strokeWidth = w * 0.07f,
                )
            }
        }

        if (isAccessible) {
            val glyphColor: Color = if (status == ConfirmationStatus.STALE ||
                status == ConfirmationStatus.CHALLENGED
            ) aqua else hollowBg
            drawCircle(color = glyphColor, radius = r * 0.34f, center = center)
        }
    }
}

/**
 * Builds the TalkBack description for a pin, e.g.
 * "Free toilet, Victoria Station, confirmed 2 days ago, wheelchair accessible" (PRD 7.6).
 */
fun pinContentDescription(
    name: String,
    statusLabel: String,
    relativeTime: String,
    isAccessible: Boolean,
): String = buildString {
    append("Free toilet, ")
    append(name)
    append(", ")
    append(statusLabel)
    append(", ")
    append(relativeTime)
    if (isAccessible) append(", wheelchair accessible")
}
