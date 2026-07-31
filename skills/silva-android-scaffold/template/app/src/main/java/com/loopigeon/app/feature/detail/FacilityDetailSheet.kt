package com.loopigeon.app.feature.detail

import android.content.Intent
import android.location.Location
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.BookmarkBorder
import androidx.compose.material.icons.filled.Directions
import androidx.compose.material.icons.filled.Flag
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.core.net.toUri
import com.loopigeon.app.domain.ConfirmationRules
import com.loopigeon.app.domain.Geo
import com.loopigeon.app.domain.RelativeTime
import com.loopigeon.app.domain.model.ConditionProfile
import com.loopigeon.app.domain.model.Facility
import com.loopigeon.app.domain.model.ReportReason
import com.loopigeon.app.domain.model.VerificationKind
import com.loopigeon.app.ui.components.StatusStrip
import com.loopigeon.app.ui.components.VerificationStamp
import com.loopigeon.app.ui.theme.LocalPigeonColors
import com.loopigeon.app.ui.theme.PigeonText
import com.loopigeon.app.util.bestEffortLastLocation

/**
 * Facility detail (PRD F3, C3 FullDetail) as a modal bottom sheet over the map, tapping
 * a pin or a nearby-list card opens this, the map stays alive underneath, and swiping
 * down (or tapping the scrim) dismisses it. This replaces the old full-screen route:
 * that pattern (Lyft/Apple Maps place-card style) was the whole point of the Mobbin
 * references, a separate screen with a back button lost the "map state survives"
 * behavior those references were chosen for.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FacilityDetailSheet(
    facilityId: String,
    onDismiss: () -> Unit,
) {
    val viewModel: FacilityDetailViewModel = hiltViewModel<FacilityDetailViewModel, FacilityDetailViewModel.Factory>(
        creationCallback = { factory -> factory.create(facilityId) },
    )
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val colors = LocalPigeonColors.current
    val context = LocalContext.current

    var lastLocation by remember { mutableStateOf<Location?>(null) }
    LaunchedEffect(Unit) {
        lastLocation = bestEffortLastLocation(context)
    }
    var showReportSheet by remember { mutableStateOf(false) }

    ModalBottomSheet(onDismissRequest = onDismiss) {
        val facility = state.facility ?: return@ModalBottomSheet

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp)
                .padding(bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            Text(facility.name, style = MaterialTheme.typography.titleLarge)
            facility.area?.let {
                Text(it, style = MaterialTheme.typography.bodyMedium, color = colors.textMuted)
            }

            StatusStrip(facility = facility)

            AccessBlock(facility)

            facility.condition?.let { ConditionBlock(it) }

            val status = ConfirmationRules.statusOf(facility)
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                VerificationStamp(
                    label = ConfirmationRules.label(status),
                    animate = false,
                )
            }
            Text(
                text = RelativeTime.lastConfirmed(facility.lastConfirmedAt),
                style = PigeonText.metadata,
                color = colors.textMuted,
            )

            val distanceMeters = lastLocation?.let {
                Geo.distanceMeters(it.latitude, it.longitude, facility.lat, facility.lng)
            }
            val verificationKind = distanceMeters?.let(Geo::verificationKindFor) ?: VerificationKind.REMOTE_CONFIRM

            ActionRow(
                isSaved = state.isSaved,
                verifyLabel = if (verificationKind == VerificationKind.FIELD_CONFIRM) {
                    "Confirm, field verified"
                } else {
                    "Confirm from memory"
                },
                onVerify = { viewModel.verify(distanceMeters) },
                onSave = viewModel::toggleSave,
                onDirections = {
                    val query = java.net.URLEncoder.encode(facility.name, Charsets.UTF_8.name())
                    val uri = "geo:${facility.lat},${facility.lng}?q=${facility.lat},${facility.lng}($query)".toUri()
                    context.startActivity(Intent(Intent.ACTION_VIEW, uri))
                },
                onReport = { showReportSheet = true },
            )
        }

        if (showReportSheet) {
            ReportIssueSheet(
                onDismiss = { showReportSheet = false },
                onSubmit = { reason, note ->
                    viewModel.report(reason, note)
                    showReportSheet = false
                },
            )
        }
    }
}

@Composable
private fun AccessBlock(facility: Facility) {
    val colors = LocalPigeonColors.current
    val a = facility.access
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text("Access", style = MaterialTheme.typography.titleMedium)
        val lines = buildList {
            add(if (a.isFree) "Free to use" else "Not free")
            if (a.requiresPurchase) add("Requires a purchase")
            if (a.requiresStaffPermission) add("Ask staff for access")
            if (a.requiresCode) add("Entry code required")
            a.openingHours?.let { add("Hours: $it") }
            a.entryNote?.let { add(it) }
        }
        lines.forEach {
            Text("• $it", style = MaterialTheme.typography.bodyLarge, color = colors.textPrimary)
        }
    }
}

@Composable
private fun ConditionBlock(condition: ConditionProfile) {
    val colors = LocalPigeonColors.current
    val lines = buildList {
        condition.cleanliness?.let { add("Cleanliness: $it/5") }
        condition.queueLikelihood?.let {
            add("Queue likelihood: ${it.name.lowercase().replaceFirstChar(Char::uppercase)}")
        }
        condition.findability?.let { add("Findability: $it/5") }
        condition.safetyNote?.let { add(it) }
    }
    if (lines.isEmpty()) return

    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text("Condition", style = MaterialTheme.typography.titleMedium)
        lines.forEach {
            Text("• $it", style = MaterialTheme.typography.bodyLarge, color = colors.textPrimary)
        }
    }
}

@Composable
private fun ActionRow(
    isSaved: Boolean,
    verifyLabel: String,
    onVerify: () -> Unit,
    onSave: () -> Unit,
    onDirections: () -> Unit,
    onReport: () -> Unit,
) {
    val colors = LocalPigeonColors.current
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Button(
            onClick = onVerify,
            modifier = Modifier.fillMaxWidth(),
        ) {
            Icon(Icons.Filled.Verified, contentDescription = null)
            Text("  $verifyLabel", fontWeight = FontWeight.Medium)
        }
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            OutlinedButton(onClick = onSave, modifier = Modifier.weight(1f)) {
                Icon(
                    if (isSaved) Icons.Filled.Bookmark else Icons.Filled.BookmarkBorder,
                    contentDescription = null,
                )
                Text(if (isSaved) "  Saved" else "  Save")
            }
            OutlinedButton(onClick = onDirections, modifier = Modifier.weight(1f)) {
                Icon(Icons.Filled.Directions, contentDescription = null)
                Text("  Directions")
            }
        }
        OutlinedButton(
            onClick = onReport,
            modifier = Modifier.fillMaxWidth(),
        ) {
            Icon(Icons.Filled.Flag, contentDescription = null, tint = colors.warning)
            Text("  Report issue", color = colors.warning)
        }
    }
}

private val reportReasonLabels: Map<ReportReason, String> = linkedMapOf(
    ReportReason.CLOSED_PERMANENT to "Closed for good",
    ReportReason.CLOSED_TEMP to "Temporarily closed",
    ReportReason.NOW_PAID to "Now requires purchase",
    ReportReason.ACCESS_RESTRICTED to "Access restricted",
    ReportReason.WRONG_LOCATION to "Wrong location",
    ReportReason.NOT_ACCESSIBLE to "Not accessible",
)

/** Reason picker + 140-char note (PRD F5). Reasons are tappable rows, not a dropdown. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun ReportIssueSheet(
    onDismiss: () -> Unit,
    onSubmit: (ReportReason, String?) -> Unit,
) {
    var selected by remember { mutableStateOf<ReportReason?>(null) }
    var note by remember { mutableStateOf("") }

    ModalBottomSheet(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Text("Report an issue", style = MaterialTheme.typography.titleLarge)

            reportReasonLabels.forEach { (reason, label) ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { selected = reason },
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    RadioButton(selected = selected == reason, onClick = { selected = reason })
                    Text(label, style = MaterialTheme.typography.bodyLarge)
                }
            }

            OutlinedTextField(
                value = note,
                onValueChange = { if (it.length <= 140) note = it },
                label = { Text("Note (optional), ${note.length}/140") },
                modifier = Modifier.fillMaxWidth(),
            )

            Button(
                onClick = { selected?.let { onSubmit(it, note.ifBlank { null }) } },
                enabled = selected != null,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text("Send report")
            }
        }
    }
}
