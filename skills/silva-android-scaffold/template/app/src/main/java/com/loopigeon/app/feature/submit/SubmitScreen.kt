@file:OptIn(
    androidx.compose.material3.ExperimentalMaterial3Api::class,
    androidx.compose.foundation.layout.ExperimentalLayoutApi::class,
)

package com.loopigeon.app.feature.submit

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.MyLocation
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Slider
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.loopigeon.app.domain.model.QueueLevel
import com.loopigeon.app.domain.model.VenueType
import com.loopigeon.app.ui.theme.LocalPigeonColors
import com.loopigeon.app.ui.theme.Radius
import com.loopigeon.app.util.bestEffortLastLocation
import kotlin.math.roundToInt

/**
 * Five-step submission (PRD F4, C6). Progressive disclosure, one step per screen,
 * docket-style progress. Evidence (CameraX capture) is stubbed with a clear TODO,
 * everything else writes a real, locally-persisted UNDER_REVIEW facility on submit.
 * The draft and current step are retained across process recreation by [SubmitViewModel].
 * Offline WorkManager queueing is still TODO.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SubmitScreen(
    onDone: () -> Unit,
    viewModel: SubmitViewModel = hiltViewModel(),
) {
    val colors = LocalPigeonColors.current
    val context = LocalContext.current
    val form by viewModel.form.collectAsStateWithLifecycle()
    val step by viewModel.step.collectAsStateWithLifecycle()
    val steps = listOf("Place", "Evidence", "Access", "Condition", "Review")

    LaunchedEffect(Unit) {
        bestEffortLastLocation(context)?.let { viewModel.useLocation(it.latitude, it.longitude) }
    }

    Scaffold(
        containerColor = colors.background,
        topBar = {
            TopAppBar(
                title = { Text("Submit spot") },
                navigationIcon = {
                    IconButton(onClick = onDone) {
                        Icon(Icons.Filled.Close, contentDescription = "Cancel")
                    }
                },
            )
        },
    ) { padding ->
        Column(
            modifier = Modifier.fillMaxSize().padding(padding).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            DocketProgress(steps = steps, current = step)

            Surface(
                modifier = Modifier.fillMaxWidth().weight(1f),
                shape = RoundedCornerShape(Radius.md),
                color = colors.surface,
                border = androidx.compose.foundation.BorderStroke(1.dp, colors.border),
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .verticalScroll(rememberScrollState())
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Text(steps[step], style = MaterialTheme.typography.titleLarge)
                    when (step) {
                        0 -> PlaceStep(
                            form = form,
                            onUpdate = viewModel::update,
                            onUseCurrentLocation = {
                                bestEffortLastLocation(context)?.let {
                                    viewModel.update { f -> f.copy(lat = it.latitude, lng = it.longitude) }
                                }
                            },
                        )
                        1 -> EvidenceStep()
                        2 -> AccessStep(form = form, onUpdate = viewModel::update)
                        3 -> ConditionStep(form = form, onUpdate = viewModel::update)
                        4 -> ReviewStep(form = form)
                    }
                }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                if (step > 0) {
                    OutlinedButton(onClick = viewModel::previousStep, modifier = Modifier.weight(1f)) {
                        Text("Back")
                    }
                }
                Button(
                    onClick = {
                        if (step < steps.lastIndex) {
                            viewModel.nextStep()
                        } else {
                            viewModel.submit { onDone() }
                        }
                    },
                    enabled = viewModel.canProceed(step) && !form.submitting,
                    modifier = Modifier.weight(1f),
                ) {
                    if (form.submitting) {
                        CircularProgressIndicator(modifier = Modifier.size(20.dp), strokeWidth = 2.dp)
                    } else {
                        Text(if (step < steps.lastIndex) "Next" else "Send to the flock")
                    }
                }
            }
            form.errorMessage?.let { message ->
                Text(message, color = MaterialTheme.colorScheme.error)
            }
        }
    }
}

private val venueTypeLabels: Map<VenueType, String> = linkedMapOf(
    VenueType.STATION to "Station",
    VenueType.PARK to "Park",
    VenueType.MALL to "Mall",
    VenueType.CAFE to "Cafe",
    VenueType.LIBRARY to "Library",
    VenueType.CIVIC to "Civic building",
    VenueType.OTHER to "Other",
)

@Composable
private fun PlaceStep(
    form: SubmitFormState,
    onUpdate: ((SubmitFormState) -> SubmitFormState) -> Unit,
    onUseCurrentLocation: () -> Unit,
) {
    val colors = LocalPigeonColors.current
    OutlinedTextField(
        value = form.name,
        onValueChange = { name -> onUpdate { it.copy(name = name) } },
        label = { Text("Name") },
        modifier = Modifier.fillMaxWidth(),
    )
    OutlinedTextField(
        value = form.area,
        onValueChange = { area -> onUpdate { it.copy(area = area) } },
        label = { Text("Area (optional)") },
        modifier = Modifier.fillMaxWidth(),
    )
    Text("Venue type", style = MaterialTheme.typography.titleMedium)
    androidx.compose.foundation.layout.FlowRow(
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        venueTypeLabels.forEach { (type, label) ->
            FilterChip(
                selected = form.venueType == type,
                onClick = { onUpdate { it.copy(venueType = type) } },
                label = { Text(label) },
            )
        }
    }

    Text("Location", style = MaterialTheme.typography.titleMedium)
    if (form.lat != null && form.lng != null) {
        Text(
            "%.5f, %.5f".format(form.lat, form.lng),
            style = MaterialTheme.typography.bodyLarge,
            color = colors.textPrimary,
        )
    } else {
        Text(
            "No location fix yet.",
            style = MaterialTheme.typography.bodyMedium,
            color = colors.textMuted,
        )
    }
    OutlinedButton(onClick = onUseCurrentLocation) {
        Icon(Icons.Filled.MyLocation, contentDescription = null)
        Text("  Use my current location")
    }
}

/**
 * TODO: wire CameraX capture (permission already declared in the manifest), this step
 * is deliberately non-blocking (see [SubmitViewModel.canProceed]) until that lands.
 */
@Composable
private fun EvidenceStep() {
    val colors = LocalPigeonColors.current
    Text(
        "Photo capture isn't wired up yet, you can continue without one for now. " +
            "Add 1–3 photos here once CameraX capture is in place: an exterior clue and " +
            "an access photo help future confirmations.",
        style = MaterialTheme.typography.bodyLarge,
        color = colors.textMuted,
    )
}

@Composable
private fun AccessStep(
    form: SubmitFormState,
    onUpdate: ((SubmitFormState) -> SubmitFormState) -> Unit,
) {
    ToggleRow("Free to use", form.isFree) { v -> onUpdate { it.copy(isFree = v) } }
    ToggleRow("Requires a purchase", form.requiresPurchase) { v -> onUpdate { it.copy(requiresPurchase = v) } }
    ToggleRow("Requires staff permission", form.requiresStaffPermission) { v -> onUpdate { it.copy(requiresStaffPermission = v) } }
    ToggleRow("Requires an entry code", form.requiresCode) { v -> onUpdate { it.copy(requiresCode = v) } }
    ToggleRow("Gender-neutral", form.isGenderNeutral) { v -> onUpdate { it.copy(isGenderNeutral = v) } }
    ToggleRow("Step-free", form.isStepFree) { v -> onUpdate { it.copy(isStepFree = v) } }
    ToggleRow("Baby changing", form.hasBabyChanging) { v -> onUpdate { it.copy(hasBabyChanging = v) } }
    ToggleRow("RADAR key", form.hasRadarKey) { v -> onUpdate { it.copy(hasRadarKey = v) } }
    OutlinedTextField(
        value = form.openingHours,
        onValueChange = { v -> onUpdate { it.copy(openingHours = v) } },
        label = { Text("Opening hours (optional)") },
        modifier = Modifier.fillMaxWidth(),
    )
    OutlinedTextField(
        value = form.entryNote,
        onValueChange = { v -> if (v.length <= 140) onUpdate { it.copy(entryNote = v) } },
        label = { Text("Entry note (optional), ${form.entryNote.length}/140") },
        modifier = Modifier.fillMaxWidth(),
    )
}

@Composable
private fun ToggleRow(label: String, checked: Boolean, onChange: (Boolean) -> Unit) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(label, style = MaterialTheme.typography.bodyLarge, modifier = Modifier.weight(1f))
        Switch(checked = checked, onCheckedChange = onChange)
    }
}

@Composable
private fun ConditionStep(
    form: SubmitFormState,
    onUpdate: ((SubmitFormState) -> SubmitFormState) -> Unit,
) {
    val colors = LocalPigeonColors.current
    Text(
        "All optional, skip anything you're not sure about.",
        style = MaterialTheme.typography.bodyMedium,
        color = colors.textMuted,
    )

    Text("Cleanliness: ${form.cleanliness ?: "—"}/5", style = MaterialTheme.typography.titleMedium)
    Slider(
        value = (form.cleanliness ?: 3).toFloat(),
        onValueChange = { v -> onUpdate { it.copy(cleanliness = v.roundToInt()) } },
        valueRange = 1f..5f,
        steps = 3,
    )

    Text("Findability: ${form.findability ?: "—"}/5", style = MaterialTheme.typography.titleMedium)
    Slider(
        value = (form.findability ?: 3).toFloat(),
        onValueChange = { v -> onUpdate { it.copy(findability = v.roundToInt()) } },
        valueRange = 1f..5f,
        steps = 3,
    )

    Text("Queue likelihood", style = MaterialTheme.typography.titleMedium)
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        QueueLevel.entries.forEach { level ->
            FilterChip(
                selected = form.queueLikelihood == level,
                onClick = {
                    onUpdate { it.copy(queueLikelihood = if (it.queueLikelihood == level) null else level) }
                },
                label = { Text(level.name.lowercase().replaceFirstChar(Char::uppercase)) },
            )
        }
    }

    OutlinedTextField(
        value = form.safetyNote,
        onValueChange = { v -> onUpdate { it.copy(safetyNote = v) } },
        label = { Text("Lighting & safety note (optional)") },
        modifier = Modifier.fillMaxWidth(),
    )
}

@Composable
private fun ReviewStep(form: SubmitFormState) {
    val colors = LocalPigeonColors.current
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(form.name.ifBlank { "(unnamed)" }, style = MaterialTheme.typography.titleMedium)
        if (form.area.isNotBlank()) {
            Text(form.area, style = MaterialTheme.typography.bodyMedium, color = colors.textMuted)
        }
        Text(venueTypeLabels.getValue(form.venueType), style = MaterialTheme.typography.bodyMedium)
        Spacer(Modifier.height(8.dp))
        val lines = buildList {
            add(if (form.isFree) "Free to use" else "Not free")
            if (form.requiresPurchase) add("Requires a purchase")
            if (form.requiresStaffPermission) add("Ask staff for access")
            if (form.requiresCode) add("Entry code required")
            if (form.isGenderNeutral) add("Gender-neutral")
            if (form.isStepFree) add("Step-free")
            if (form.hasBabyChanging) add("Baby changing")
            if (form.hasRadarKey) add("RADAR key")
            form.openingHours.takeIf { it.isNotBlank() }?.let { add("Hours: $it") }
            form.entryNote.takeIf { it.isNotBlank() }?.let { add(it) }
        }
        lines.forEach { Text("• $it", style = MaterialTheme.typography.bodyLarge) }

        form.cleanliness?.let { Text("Cleanliness: $it/5", style = MaterialTheme.typography.bodyLarge) }
        form.findability?.let { Text("Findability: $it/5", style = MaterialTheme.typography.bodyLarge) }
        form.queueLikelihood?.let {
            Text(
                "Queue likelihood: ${it.name.lowercase().replaceFirstChar(Char::uppercase)}",
                style = MaterialTheme.typography.bodyLarge,
            )
        }
        form.safetyNote.takeIf { it.isNotBlank() }?.let { Text("• $it", style = MaterialTheme.typography.bodyLarge) }

        Spacer(Modifier.height(8.dp))
        Text(
            "The flock will check this spot before it appears for everyone.",
            style = MaterialTheme.typography.bodyMedium,
            color = colors.textMuted,
        )
    }
}

@Composable
private fun DocketProgress(steps: List<String>, current: Int) {
    val colors = LocalPigeonColors.current
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        steps.forEachIndexed { index, _ ->
            Surface(
                modifier = Modifier.weight(1f).height(6.dp),
                shape = RoundedCornerShape(Radius.stamp),
                color = if (index <= current) colors.primary else colors.border,
            ) {}
        }
    }
}
