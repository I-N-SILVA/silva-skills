package com.loopigeon.app.data.repository

import com.loopigeon.app.domain.model.AccessProfile
import com.loopigeon.app.domain.model.ConditionProfile
import com.loopigeon.app.domain.model.Facility
import com.loopigeon.app.domain.model.ReportReason
import com.loopigeon.app.domain.model.VenueType
import com.loopigeon.app.domain.model.VerificationKind
import kotlinx.coroutines.flow.Flow

/** Bounding box in decimal degrees. */
data class Bounds(
    val minLat: Double,
    val maxLat: Double,
    val minLng: Double,
    val maxLng: Double,
)

/**
 * Single source of truth for facilities. The UI always observes local storage
 * (offline-first); network refresh writes into Room, never straight to the UI.
 */
interface FacilityRepository {
    fun observeInBounds(bounds: Bounds): Flow<List<Facility>>
    fun observeById(id: String): Flow<Facility?>
    fun observeSaved(): Flow<List<Facility>>
    fun observeIsSaved(id: String): Flow<Boolean>

    suspend fun setSaved(facilityId: String, saved: Boolean)

    /** Populate the DB with launch-city seed data if it is empty. */
    suspend fun seedIfEmpty()

    /** Refresh a viewport from the backend (writes into Room). No-op until backend wired. */
    suspend fun refreshBounds(bounds: Bounds)

    /**
     * Record a confirmation. [kind] is decided by the caller via
     * [com.loopigeon.app.domain.Geo.verificationKindFor] before this is called, so the
     * field-vs-remote distinction is visible to the user before they tap, not after.
     * Optimistic local write only, see the TODO on the impl for the backend call.
     */
    suspend fun verify(facilityId: String, kind: VerificationKind)

    /** Records a report. Optimistic local write only, see the TODO on the impl. */
    suspend fun report(facilityId: String, reason: ReportReason, note: String?)

    /** Creates a new facility, landing it as [com.loopigeon.app.domain.model.FacilityStatus.UNDER_REVIEW]. */
    suspend fun submitFacility(
        name: String,
        area: String?,
        lat: Double,
        lng: Double,
        venueType: VenueType,
        access: AccessProfile,
        condition: ConditionProfile?,
    ): Facility
}
