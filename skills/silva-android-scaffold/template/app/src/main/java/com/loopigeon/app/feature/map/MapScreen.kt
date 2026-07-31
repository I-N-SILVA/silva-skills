package com.loopigeon.app.feature.map

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Bookmarks
import androidx.compose.material3.BottomSheetScaffold
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.rememberBottomSheetScaffoldState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.loopigeon.app.R
import com.loopigeon.app.feature.detail.FacilityDetailSheet
import com.loopigeon.app.ui.components.FacilityCard
import com.loopigeon.app.ui.components.FilterChipRow
import com.loopigeon.app.ui.theme.LocalPigeonColors

/**
 * Map home (PRD F1). Full-bleed MapLibre map, floating filter chips, and a persistent
 * draggable nearby-facilities sheet (Lyft/Snapchat pattern, peek shows a couple of
 * results, dragging up reveals the full scrollable list, the map never re-fetches).
 * Tapping a pin or a card opens [FacilityDetailSheet] as a second, modal sheet on top,
 * the map and this sheet's scroll position stay exactly where they were underneath it.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MapScreen(
    onSubmit: () -> Unit,
    onOpenSaved: () -> Unit,
    viewModel: MapViewModel = hiltViewModel(),
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val colors = LocalPigeonColors.current
    val sheetState = rememberBottomSheetScaffoldState()
    var selectedFacilityId by remember { mutableStateOf<String?>(null) }

    val sheetPeekHeight = 180.dp

    BottomSheetScaffold(
        scaffoldState = sheetState,
        sheetPeekHeight = sheetPeekHeight,
        containerColor = colors.background,
        sheetContainerColor = colors.surface,
        sheetContent = {
            NearbyHeader(state = state, onOpenSaved = onOpenSaved)
            LazyColumn(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f),
                contentPadding = PaddingValues(start = 12.dp, end = 12.dp, bottom = 12.dp),
            ) {
                items(state.facilities, key = { it.id }) { facility ->
                    FacilityCard(
                        facility = facility,
                        modifier = Modifier.padding(vertical = 6.dp),
                        onClick = { selectedFacilityId = facility.id },
                    )
                }
            }
        },
    ) {
        // Ignore the padding this lambda receives (it reflects the sheet's peek height),
        // the map goes edge-to-edge under the sheet, same as Lyft/Google Maps.
        Box(modifier = Modifier.fillMaxSize()) {
            MapLibreMap(
                facilities = state.facilities,
                modifier = Modifier.fillMaxSize(),
                onFacilityClick = { selectedFacilityId = it },
            )

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .padding(top = 8.dp),
            ) {
                FilterChipRow(
                    filters = state.filters,
                    onChange = viewModel::setFilters,
                )
            }

            // BottomSheetScaffold (Material3) has no floatingActionButton slot of its
            // own, unlike the plain Scaffold, so the FAB is placed here, floating
            // just above the sheet's peek height.
            ExtendedFloatingActionButton(
                onClick = onSubmit,
                containerColor = colors.primary,
                contentColor = colors.surface,
                icon = { Icon(Icons.Filled.Add, contentDescription = null) },
                text = { Text(stringResource(R.string.action_submit_spot)) },
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .padding(end = 16.dp, bottom = sheetPeekHeight + 16.dp),
            )
        }
    }

    selectedFacilityId?.let { id ->
        FacilityDetailSheet(
            facilityId = id,
            onDismiss = { selectedFacilityId = null },
        )
    }
}

@Composable
private fun NearbyHeader(
    state: MapUiState,
    onOpenSaved: () -> Unit,
) {
    androidx.compose.foundation.layout.Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp)
            .padding(bottom = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = if (state.loading) "Locating records…"
            else "${state.facilities.size} nearby",
            style = MaterialTheme.typography.labelLarge,
            modifier = Modifier.padding(start = 4.dp),
        )
        androidx.compose.foundation.layout.Spacer(Modifier.weight(1f))
        IconButton(onClick = onOpenSaved) {
            Icon(Icons.Filled.Bookmarks, contentDescription = "Saved facilities")
        }
    }
}
