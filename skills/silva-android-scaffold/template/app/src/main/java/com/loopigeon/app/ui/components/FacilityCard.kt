package com.loopigeon.app.ui.components

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.loopigeon.app.domain.ConfirmationRules
import com.loopigeon.app.domain.RelativeTime
import com.loopigeon.app.domain.model.Facility
import com.loopigeon.app.ui.theme.PigeonText
import com.loopigeon.app.ui.theme.LocalPigeonColors
import com.loopigeon.app.ui.theme.Radius

/**
 * Compact facility preview (PRD C3, MapPreview variant): name/area/distance, one
 * status line, and the monospace confirmation age. Used in the map bottom sheet
 * and the saved/list-view accessibility alternative.
 */
@Composable
fun FacilityCard(
    facility: Facility,
    modifier: Modifier = Modifier,
    distanceLabel: String? = null,
    onClick: () -> Unit = {},
) {
    val colors = LocalPigeonColors.current
    val status = ConfirmationRules.statusOf(facility)

    Surface(
        modifier = modifier
            .fillMaxWidth()
            .clickable(onClick = onClick),
        shape = RoundedCornerShape(Radius.md),
        color = colors.surface,
        contentColor = colors.textPrimary,
        tonalElevation = 1.dp,
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(modifier = Modifier.semantics { heading() }) {
                    Text(
                        text = facility.name,
                        style = MaterialTheme.typography.titleMedium,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    facility.area?.let {
                        Text(
                            text = it,
                            style = MaterialTheme.typography.bodyMedium,
                            color = colors.textMuted,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
                distanceLabel?.let {
                    Text(text = it, style = PigeonText.metadata, color = colors.textMuted)
                }
            }

            StatusStrip(facility = facility)

            Text(
                text = "${ConfirmationRules.label(status)} · ${RelativeTime.lastConfirmed(facility.lastConfirmedAt)}",
                style = PigeonText.metadata,
                color = colors.textMuted,
            )
        }
    }
}
