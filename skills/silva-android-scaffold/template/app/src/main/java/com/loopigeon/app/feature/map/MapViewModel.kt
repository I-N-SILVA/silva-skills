package com.loopigeon.app.feature.map

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.loopigeon.app.data.repository.Bounds
import com.loopigeon.app.data.repository.FacilityRepository
import com.loopigeon.app.domain.ConfirmationRules
import com.loopigeon.app.domain.ConfirmationStatus
import com.loopigeon.app.domain.model.Facility
import com.loopigeon.app.ui.components.Filters
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import javax.inject.Inject

data class MapUiState(
    val facilities: List<Facility> = emptyList(),
    val filters: Filters = Filters(),
    val loading: Boolean = true,
)

@OptIn(ExperimentalCoroutinesApi::class)
@HiltViewModel
class MapViewModel @Inject constructor(
    private val repository: FacilityRepository,
) : ViewModel() {

    private val filters = MutableStateFlow(Filters())

    // Viewport bounds. Scaffold uses a London-wide box; wire to the map camera next.
    private val bounds = MutableStateFlow(
        Bounds(minLat = 51.28, maxLat = 51.70, minLng = -0.51, maxLng = 0.33),
    )

    val uiState: StateFlow<MapUiState> =
        combine(
            bounds.flatMapLatest { repository.observeInBounds(it) },
            filters,
        ) { facilities, f ->
            MapUiState(
                facilities = facilities.filter { it.matches(f) },
                filters = f,
                loading = false,
            )
        }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), MapUiState())

    init {
        viewModelScope.launch { repository.seedIfEmpty() }
        viewModelScope.launch { repository.refreshBounds(bounds.value) }
    }

    fun setFilters(new: Filters) {
        filters.value = new
    }

    fun onBoundsChanged(new: Bounds) {
        bounds.value = new
        viewModelScope.launch { repository.refreshBounds(new) }
    }

    private fun Facility.matches(f: Filters): Boolean {
        if (f.freeOnly && !access.isFree) return false
        if (f.accessible && access.isStepFree != true) return false
        if (f.babyChanging && access.hasBabyChanging != true) return false
        if (f.noPurchase && access.requiresPurchase) return false
        if (f.confirmedRecently &&
            ConfirmationRules.statusOf(this) != ConfirmationStatus.CONFIRMED
        ) return false
        // openNow requires structured hours parsing, deferred (hours are human-readable in v1).
        return true
    }
}
