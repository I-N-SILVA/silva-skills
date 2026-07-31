package com.loopigeon.app.domain

import com.loopigeon.app.domain.model.VerificationKind
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.sqrt

object Geo {
    private const val EARTH_RADIUS_M = 6_371_000.0

    /** Soft geofence: within this radius a verification counts as a field confirmation (PRD F5). */
    const val FIELD_CONFIRM_RADIUS_M = 150

    /** Great-circle distance in metres (haversine). */
    fun distanceMeters(lat1: Double, lng1: Double, lat2: Double, lng2: Double): Int {
        val dLat = Math.toRadians(lat2 - lat1)
        val dLng = Math.toRadians(lng2 - lng1)
        val a = sin(dLat / 2) * sin(dLat / 2) +
            cos(Math.toRadians(lat1)) * cos(Math.toRadians(lat2)) *
            sin(dLng / 2) * sin(dLng / 2)
        val c = 2 * atan2(sqrt(a), sqrt(1 - a))
        return (EARTH_RADIUS_M * c).toInt()
    }

    fun verificationKindFor(distanceMeters: Int): VerificationKind =
        if (distanceMeters <= FIELD_CONFIRM_RADIUS_M) VerificationKind.FIELD_CONFIRM
        else VerificationKind.REMOTE_CONFIRM
}
