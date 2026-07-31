package com.loopigeon.app.util

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationManager
import androidx.core.content.ContextCompat

/**
 * Best-effort last-known device location via the framework [LocationManager], this
 * project declares no Play Services location dependency. Returns null if neither
 * location permission is granted or no provider has a fix yet.
 *
 * TODO: upgrade to a single fresh-fix request (`LocationManager.getCurrentLocation` on
 * API 30+, or `FusedLocationProviderClient` if a Play Services dependency is ever added)
 * once "how fresh is this fix" starts to matter, last-known can be stale or null on a
 * device that hasn't located recently.
 */
fun bestEffortLastLocation(context: Context): Location? {
    val hasPermission = ContextCompat.checkSelfPermission(
        context,
        Manifest.permission.ACCESS_FINE_LOCATION,
    ) == PackageManager.PERMISSION_GRANTED ||
        ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.ACCESS_COARSE_LOCATION,
        ) == PackageManager.PERMISSION_GRANTED
    if (!hasPermission) return null

    val manager = context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager ?: return null
    return listOf(LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER, LocationManager.PASSIVE_PROVIDER)
        .mapNotNull { provider -> runCatching { manager.getLastKnownLocation(provider) }.getOrNull() }
        .maxByOrNull { it.time }
}
