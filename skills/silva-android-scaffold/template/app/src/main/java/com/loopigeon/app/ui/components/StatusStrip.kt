package com.loopigeon.app.ui.components

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Accessible
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.ChildCare
import androidx.compose.material.icons.filled.HourglassEmpty
import androidx.compose.material.icons.filled.Lock
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.loopigeon.app.domain.model.Facility
import com.loopigeon.app.domain.model.FacilityStatus

/**
 * Horizontal, scrollable row of [AttributePill] (PRD C5): Free / Open / Accessible /
 * Baby changing / Under review. Derived from the facility's access profile + status.
 */
@Composable
fun StatusStrip(
    facility: Facility,
    modifier: Modifier = Modifier,
) {
    val a = facility.access
    Row(
        modifier = modifier.horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        if (a.isFree) {
            AttributePill("Free", icon = Icons.Filled.CheckCircle, tone = PillTone.GREEN)
        } else if (a.requiresPurchase) {
            AttributePill("Requires purchase", icon = Icons.Filled.Lock, tone = PillTone.CORAL)
        }
        if (a.isStepFree == true) {
            AttributePill("Step-free", icon = Icons.AutoMirrored.Filled.Accessible, tone = PillTone.AQUA)
        }
        if (a.hasBabyChanging == true) {
            AttributePill("Baby changing", icon = Icons.Filled.ChildCare, tone = PillTone.NEUTRAL)
        }
        if (facility.status == FacilityStatus.UNDER_REVIEW) {
            AttributePill("Under review", icon = Icons.Filled.HourglassEmpty, tone = PillTone.YELLOW)
        }
    }
}
