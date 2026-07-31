package com.loopigeon.app.feature.map

import android.graphics.PointF
import android.os.Bundle
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.loopigeon.app.BuildConfig
import com.loopigeon.app.domain.ConfirmationRules
import com.loopigeon.app.domain.ConfirmationStatus
import com.loopigeon.app.domain.model.Facility
import com.loopigeon.app.ui.components.facilityPinBitmap
import com.loopigeon.app.ui.components.facilityPinIconKey
import com.loopigeon.app.ui.theme.PigeonColors
import com.loopigeon.app.ui.theme.LocalPigeonColors
import org.maplibre.android.MapLibre
import org.maplibre.android.camera.CameraPosition
import org.maplibre.android.geometry.LatLng
import org.maplibre.android.maps.MapLibreMap
import org.maplibre.android.maps.MapView
import org.maplibre.android.maps.Style
import org.maplibre.android.style.expressions.Expression
import org.maplibre.android.style.layers.PropertyFactory
import org.maplibre.android.style.layers.SymbolLayer
import org.maplibre.android.style.sources.GeoJsonSource
import org.maplibre.geojson.Feature
import org.maplibre.geojson.FeatureCollection
import org.maplibre.geojson.Point

private const val FACILITY_SOURCE_ID = "facility-source"
private const val FACILITY_LAYER_ID = "facility-layer"
private const val FEATURE_KEY_ID = "id"
private const val FEATURE_KEY_ICON = "icon"

/**
 * MapLibre map hosted in Compose (PRD Section 9, MapLibre + vector tiles).
 *
 * Style: a MapTiler style when a key is present, otherwise the MapLibre demo style
 * so the scaffold renders without credentials. Replace the MapTiler URL with the
 * custom porcelain style JSON (PRD Section 7 / Phase 0) once authored.
 *
 * Facility pins render via a data-driven `SymbolLayer`: [facilityPinBitmap] draws one
 * bitmap per (status, accessible) combination (8 total), registered as style images,
 * and each feature's `icon` property picks the right one. Tapping a pin resolves back
 * to a facility id via [MapLibreMap.queryRenderedFeatures] on the click point.
 */
@Composable
fun MapLibreMap(
    facilities: List<Facility>,
    modifier: Modifier = Modifier,
    initial: LatLng = LatLng(51.5074, -0.1278), // London
    initialZoom: Double = 12.0,
    onFacilityClick: (String) -> Unit = {},
    onMapReady: (MapLibreMap) -> Unit = {},
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val colors = LocalPigeonColors.current
    val density = LocalDensity.current.density
    val currentOnFacilityClick by rememberUpdatedState(onFacilityClick)

    // MapLibre must be initialised once before any MapView is created.
    remember { MapLibre.getInstance(context) }

    // Porcelain cartography. With a MapTiler key we load the custom porcelain style
    // (assets/porcelain-style.json) over MapTiler's OpenMapTiles vector source. Without a
    // key we fall back to a flat porcelain canvas so the map reads as intentional brand
    // surface (aqua pins on porcelain) instead of the demo style's ocean-blue.
    val styleJson = remember {
        if (BuildConfig.MAPTILER_KEY.isNotBlank()) {
            context.assets.open("porcelain-style.json").bufferedReader().use { it.readText() }
                .replace("{MAPTILER_KEY}", BuildConfig.MAPTILER_KEY)
        } else {
            """{"version":8,"sources":{},"layers":[
                {"id":"bg","type":"background","paint":{"background-color":"#F7F6F2"}}
            ]}"""
        }
    }

    var readyMap by remember { mutableStateOf<MapLibreMap?>(null) }

    val mapView = remember {
        MapView(context).apply {
            onCreate(Bundle())
            getMapAsync { map ->
                map.cameraPosition = CameraPosition.Builder()
                    .target(initial)
                    .zoom(initialZoom)
                    .build()
                map.setStyle(Style.Builder().fromJson(styleJson)) { style ->
                    setUpFacilityLayer(style, colors, density)
                    map.addOnMapClickListener { latLng ->
                        val screenPoint: PointF = map.projection.toScreenLocation(latLng)
                        val tapped = map.queryRenderedFeatures(screenPoint, FACILITY_LAYER_ID)
                            .firstOrNull()
                            ?.getStringProperty(FEATURE_KEY_ID)
                        if (tapped != null) {
                            currentOnFacilityClick(tapped)
                            true
                        } else {
                            false
                        }
                    }
                    readyMap = map
                    onMapReady(map)
                }
            }
        }
    }

    // Re-push facility features whenever the list changes or the style finishes loading,
    // whichever happens second.
    LaunchedEffect(facilities, readyMap) {
        val style = readyMap?.style ?: return@LaunchedEffect
        updateFacilitySource(style, facilities)
    }

    // Forward Compose lifecycle to the MapView (required by the MapLibre SDK).
    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            when (event) {
                Lifecycle.Event.ON_START -> mapView.onStart()
                Lifecycle.Event.ON_RESUME -> mapView.onResume()
                Lifecycle.Event.ON_PAUSE -> mapView.onPause()
                Lifecycle.Event.ON_STOP -> mapView.onStop()
                Lifecycle.Event.ON_DESTROY -> mapView.onDestroy()
                else -> Unit
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
            mapView.onStop()
        }
    }

    AndroidView(factory = { mapView }, modifier = modifier)
}

private fun setUpFacilityLayer(style: Style, colors: PigeonColors, density: Float) {
    val sizePx = (36 * density).toInt().coerceAtLeast(1)
    for (status in ConfirmationStatus.entries) {
        for (accessible in listOf(false, true)) {
            style.addImage(
                facilityPinIconKey(status, accessible),
                facilityPinBitmap(status, accessible, colors, sizePx),
            )
        }
    }
    if (style.getSource(FACILITY_SOURCE_ID) == null) {
        style.addSource(GeoJsonSource(FACILITY_SOURCE_ID, FeatureCollection.fromFeatures(emptyList())))
    }
    if (style.getLayer(FACILITY_LAYER_ID) == null) {
        style.addLayer(
            SymbolLayer(FACILITY_LAYER_ID, FACILITY_SOURCE_ID).withProperties(
                PropertyFactory.iconImage(Expression.get(FEATURE_KEY_ICON)),
                PropertyFactory.iconAllowOverlap(true),
                PropertyFactory.iconIgnorePlacement(true),
            ),
        )
    }
}

private fun updateFacilitySource(style: Style, facilities: List<Facility>) {
    val source = style.getSourceAs<GeoJsonSource>(FACILITY_SOURCE_ID) ?: return
    val features = facilities.map { facility ->
        val status = ConfirmationRules.statusOf(facility)
        val accessible = facility.access.isStepFree == true
        Feature.fromGeometry(Point.fromLngLat(facility.lng, facility.lat)).apply {
            addStringProperty(FEATURE_KEY_ID, facility.id)
            addStringProperty(FEATURE_KEY_ICON, facilityPinIconKey(status, accessible))
        }
    }
    source.setGeoJson(FeatureCollection.fromFeatures(features))
}
