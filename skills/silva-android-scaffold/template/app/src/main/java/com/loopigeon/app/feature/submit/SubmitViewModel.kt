package com.loopigeon.app.feature.submit

import androidx.lifecycle.ViewModel
import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.viewModelScope
import com.loopigeon.app.data.repository.FacilityRepository
import com.loopigeon.app.domain.model.AccessProfile
import com.loopigeon.app.domain.model.ConditionProfile
import com.loopigeon.app.domain.model.Facility
import com.loopigeon.app.domain.model.QueueLevel
import com.loopigeon.app.domain.model.VenueType
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import javax.inject.Inject

/** Backs the 5-step submit flow (PRD F4, C6). One flat form; steps just render slices of it. */
data class SubmitFormState(
    val name: String = "",
    val area: String = "",
    val venueType: VenueType = VenueType.OTHER,
    val lat: Double? = null,
    val lng: Double? = null,
    val isFree: Boolean = true,
    val requiresPurchase: Boolean = false,
    val requiresStaffPermission: Boolean = false,
    val requiresCode: Boolean = false,
    val isGenderNeutral: Boolean = false,
    val isStepFree: Boolean = false,
    val hasBabyChanging: Boolean = false,
    val hasRadarKey: Boolean = false,
    val openingHours: String = "",
    val entryNote: String = "",
    val cleanliness: Int? = null,
    val queueLikelihood: QueueLevel? = null,
    val findability: Int? = null,
    val safetyNote: String = "",
    val submitting: Boolean = false,
    val errorMessage: String? = null,
)

@HiltViewModel
class SubmitViewModel @Inject constructor(
    private val repository: FacilityRepository,
    private val savedStateHandle: SavedStateHandle,
) : ViewModel() {

    private val _form = MutableStateFlow(savedStateHandle.restoreSubmitForm())
    val form: StateFlow<SubmitFormState> = _form.asStateFlow()
    val step: StateFlow<Int> = savedStateHandle.getStateFlow(STEP_KEY, 0)

    fun update(transform: (SubmitFormState) -> SubmitFormState) {
        _form.value = transform(_form.value).copy(errorMessage = null)
        savedStateHandle.persist(_form.value)
    }

    fun nextStep() {
        if (canProceed(step.value) && step.value < LAST_STEP) savedStateHandle[STEP_KEY] = step.value + 1
    }

    fun previousStep() {
        if (step.value > 0) savedStateHandle[STEP_KEY] = step.value - 1
    }

    fun useLocation(lat: Double, lng: Double) {
        // Don't clobber a manual edit with a slow-arriving location fix.
        if (_form.value.lat == null) update { it.copy(lat = lat, lng = lng) }
    }

    /** Only the Place step (0) is a hard gate, Evidence is optional while CameraX is stubbed. */
    fun canProceed(step: Int): Boolean = when (step) {
        0 -> _form.value.name.isNotBlank() && _form.value.lat != null && _form.value.lng != null
        else -> true
    }

    fun submit(onSubmitted: (Facility) -> Unit) {
        val f = _form.value
        val lat = f.lat ?: return
        val lng = f.lng ?: return
        viewModelScope.launch {
            update { it.copy(submitting = true) }
            val access = AccessProfile(
                isFree = f.isFree,
                requiresPurchase = f.requiresPurchase,
                requiresStaffPermission = f.requiresStaffPermission,
                requiresCode = f.requiresCode,
                isGenderNeutral = f.isGenderNeutral,
                isStepFree = f.isStepFree,
                hasBabyChanging = f.hasBabyChanging,
                hasRadarKey = f.hasRadarKey,
                openingHours = f.openingHours.ifBlank { null },
                entryNote = f.entryNote.ifBlank { null }?.take(140),
            )
            val hasCondition = f.cleanliness != null || f.queueLikelihood != null ||
                f.findability != null || f.safetyNote.isNotBlank()
            val condition = if (hasCondition) {
                ConditionProfile(f.cleanliness, f.queueLikelihood, f.safetyNote.ifBlank { null }, f.findability)
            } else {
                null
            }
            runCatching {
                repository.submitFacility(
                    name = f.name,
                    area = f.area.ifBlank { null },
                    lat = lat,
                    lng = lng,
                    venueType = f.venueType,
                    access = access,
                    condition = condition,
                )
            }.onSuccess { facility ->
                savedStateHandle.clearSubmitDraft()
                onSubmitted(facility)
            }.onFailure {
                update {
                    it.copy(
                        submitting = false,
                        errorMessage = "That spot didn't land. Check your connection and try again.",
                    )
                }
            }
        }
    }

    private companion object {
        const val STEP_KEY = "submit.step"
        const val LAST_STEP = 4
    }
}

private const val FORM_PREFIX = "submit.form."

/** SavedStateHandle only receives Bundle-safe primitives so drafts survive real process death. */
private fun SavedStateHandle.persist(form: SubmitFormState) {
    this[FORM_PREFIX + "name"] = form.name
    this[FORM_PREFIX + "area"] = form.area
    this[FORM_PREFIX + "venueType"] = form.venueType.name
    this[FORM_PREFIX + "lat"] = form.lat
    this[FORM_PREFIX + "lng"] = form.lng
    this[FORM_PREFIX + "isFree"] = form.isFree
    this[FORM_PREFIX + "requiresPurchase"] = form.requiresPurchase
    this[FORM_PREFIX + "requiresStaffPermission"] = form.requiresStaffPermission
    this[FORM_PREFIX + "requiresCode"] = form.requiresCode
    this[FORM_PREFIX + "isGenderNeutral"] = form.isGenderNeutral
    this[FORM_PREFIX + "isStepFree"] = form.isStepFree
    this[FORM_PREFIX + "hasBabyChanging"] = form.hasBabyChanging
    this[FORM_PREFIX + "hasRadarKey"] = form.hasRadarKey
    this[FORM_PREFIX + "openingHours"] = form.openingHours
    this[FORM_PREFIX + "entryNote"] = form.entryNote
    this[FORM_PREFIX + "cleanliness"] = form.cleanliness
    this[FORM_PREFIX + "queueLikelihood"] = form.queueLikelihood?.name
    this[FORM_PREFIX + "findability"] = form.findability
    this[FORM_PREFIX + "safetyNote"] = form.safetyNote
}

private fun SavedStateHandle.restoreSubmitForm() = SubmitFormState(
    name = get(FORM_PREFIX + "name") ?: "",
    area = get(FORM_PREFIX + "area") ?: "",
    venueType = enumValueOrDefault(get(FORM_PREFIX + "venueType"), VenueType.OTHER) ?: VenueType.OTHER,
    lat = get(FORM_PREFIX + "lat"),
    lng = get(FORM_PREFIX + "lng"),
    isFree = get(FORM_PREFIX + "isFree") ?: true,
    requiresPurchase = get(FORM_PREFIX + "requiresPurchase") ?: false,
    requiresStaffPermission = get(FORM_PREFIX + "requiresStaffPermission") ?: false,
    requiresCode = get(FORM_PREFIX + "requiresCode") ?: false,
    isGenderNeutral = get(FORM_PREFIX + "isGenderNeutral") ?: false,
    isStepFree = get(FORM_PREFIX + "isStepFree") ?: false,
    hasBabyChanging = get(FORM_PREFIX + "hasBabyChanging") ?: false,
    hasRadarKey = get(FORM_PREFIX + "hasRadarKey") ?: false,
    openingHours = get(FORM_PREFIX + "openingHours") ?: "",
    entryNote = get(FORM_PREFIX + "entryNote") ?: "",
    cleanliness = get(FORM_PREFIX + "cleanliness"),
    queueLikelihood = enumValueOrDefault<QueueLevel>(get(FORM_PREFIX + "queueLikelihood"), null),
    findability = get(FORM_PREFIX + "findability"),
    safetyNote = get(FORM_PREFIX + "safetyNote") ?: "",
)

private inline fun <reified T : Enum<T>> enumValueOrDefault(value: String?, default: T?): T? =
    value?.let { runCatching { enumValueOf<T>(it) }.getOrNull() } ?: default

private fun SavedStateHandle.clearSubmitDraft() {
    keys().filter { it.startsWith(FORM_PREFIX) || it == "submit.step" }
        .forEach { key -> remove<Any>(key) }
}
