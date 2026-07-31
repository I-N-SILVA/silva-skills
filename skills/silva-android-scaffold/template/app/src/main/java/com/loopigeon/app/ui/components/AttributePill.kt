package com.loopigeon.app.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.unit.dp
import com.loopigeon.app.ui.theme.LocalPigeonColors
import com.loopigeon.app.ui.theme.Radius

/** Semantic tone for a pill; maps to a Loo Pigeon colour. */
enum class PillTone { NEUTRAL, AQUA, CORAL, GREEN, YELLOW }

/**
 * A compact attribute chip (PRD C4). **Always renders a label**, icon-only is forbidden,
 * so colour is never the sole carrier of meaning (PRD Sections 7.1, 7.6).
 */
@Composable
fun AttributePill(
    label: String,
    modifier: Modifier = Modifier,
    icon: ImageVector? = null,
    tone: PillTone = PillTone.NEUTRAL,
) {
    val colors = LocalPigeonColors.current
    val fg: Color = when (tone) {
        PillTone.NEUTRAL -> colors.textMuted
        PillTone.AQUA -> colors.primary
        PillTone.CORAL -> colors.warning
        PillTone.GREEN -> colors.success
        PillTone.YELLOW -> colors.caution
    }

    Surface(
        modifier = modifier.clearAndSetSemantics { contentDescription = label },
        shape = RoundedCornerShape(Radius.sm),
        color = colors.surface,
        contentColor = fg,
        border = BorderStroke(1.dp, colors.border),
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            if (icon != null) {
                Icon(imageVector = icon, contentDescription = null, tint = fg)
            }
            Text(
                text = label,
                style = androidx.compose.material3.MaterialTheme.typography.labelMedium,
            )
        }
    }
}
