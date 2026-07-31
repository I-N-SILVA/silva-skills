package com.loopigeon.app.feature.detail

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.loopigeon.app.data.repository.FacilityRepository
import com.loopigeon.app.domain.Geo
import com.loopigeon.app.domain.model.Facility
import com.loopigeon.app.domain.model.ReportReason
import com.loopigeon.app.domain.model.VerificationKind
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import javax.inject.Inject

data class DetailUiState(
    val facility: Facility? = null,
    val isSaved: Boolean = false,
)

@HiltViewModel(assistedFactory = FacilityDetailViewModel.Factory::class)
class FacilityDetailViewModel @dagger.assisted.AssistedInject constructor(
    @dagger.assisted.Assisted private val facilityId: String,
    private val repository: FacilityRepository,
) : ViewModel() {

    val uiState: StateFlow<DetailUiState> =
        combine(
            repository.observeById(facilityId),
            repository.observeIsSaved(facilityId),
        ) { facility, saved -> DetailUiState(facility, saved) }
            .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), DetailUiState())

    fun toggleSave() {
        viewModelScope.launch {
            repository.setSaved(facilityId, !uiState.value.isSaved)
        }
    }

    /**
     * [distanceMeters] is computed by the caller from the device's last-known location
     * (see [com.loopigeon.app.util.bestEffortLastLocation]), null when no fix is
     * available, which is treated as a remote confirm since presence can't be proven.
     */
    fun verify(distanceMeters: Int?) {
        val kind = distanceMeters?.let { Geo.verificationKindFor(it) } ?: VerificationKind.REMOTE_CONFIRM
        viewModelScope.launch {
            repository.verify(facilityId, kind)
        }
    }

    fun report(reason: ReportReason, note: String?) {
        viewModelScope.launch {
            repository.report(facilityId, reason, note)
        }
    }

    // TODO: queue verify()/report() offline via WorkManager when the network call is
    // wired in (PRD F5), both currently write to Room only, see FacilityRepositoryImpl.

    @dagger.assisted.AssistedFactory
    interface Factory {
        fun create(facilityId: String): FacilityDetailViewModel
    }
}
