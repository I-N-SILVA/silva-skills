package com.loopigeon.app.ui.components

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.loopigeon.app.ui.theme.LocalPigeonColors

/** Multi-select facility filters (PRD F6). "Free only" defaults ON. */
data class Filters(
    val freeOnly: Boolean = true,
    val accessible: Boolean = false,
    val babyChanging: Boolean = false,
    val openNow: Boolean = false,
    val noPurchase: Boolean = false,
    val confirmedRecently: Boolean = false,
)

private data class ChipSpec(val label: String, val selected: Boolean, val toggle: (Filters) -> Filters)

@Composable
fun FilterChipRow(
    filters: Filters,
    onChange: (Filters) -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = LocalPigeonColors.current
    val chips = listOf(
        ChipSpec("Free only", filters.freeOnly) { it.copy(freeOnly = !it.freeOnly) },
        ChipSpec("Accessible", filters.accessible) { it.copy(accessible = !it.accessible) },
        ChipSpec("Baby changing", filters.babyChanging) { it.copy(babyChanging = !it.babyChanging) },
        ChipSpec("Open now", filters.openNow) { it.copy(openNow = !it.openNow) },
        ChipSpec("No purchase", filters.noPurchase) { it.copy(noPurchase = !it.noPurchase) },
        ChipSpec("Confirmed recently", filters.confirmedRecently) { it.copy(confirmedRecently = !it.confirmedRecently) },
    )

    Row(
        modifier = modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 12.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        chips.forEach { chip ->
            FilterChip(
                selected = chip.selected,
                onClick = { onChange(chip.toggle(filters)) },
                label = { Text(chip.label) },
                leadingIcon = if (chip.selected) {
                    { Icon(Icons.Filled.Check, contentDescription = null, modifier = Modifier.padding(0.dp)) }
                } else null,
                colors = FilterChipDefaults.filterChipColors(
                    selectedContainerColor = colors.primary,
                    selectedLabelColor = colors.surface,
                    selectedLeadingIconColor = colors.surface,
                ),
            )
        }
    }
}
