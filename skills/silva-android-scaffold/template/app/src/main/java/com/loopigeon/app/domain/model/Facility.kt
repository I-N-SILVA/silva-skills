package com.loopigeon.app.domain.model

import kotlinx.serialization.Serializable
import java.time.Instant

/**
 * A public toilet record. Mirrors the PRD data model (Section 10).
 * This is the domain representation used by the UI; Room entities and API DTOs
 * map to and from this type in the data layer.
 */
data class Facility(
    val id: String,
    val name: String,
    val area: String?,
    val lat: Double,
    val lng: Double,
    val venueType: VenueType,
    val access: AccessProfile,
    val condition: ConditionProfile?,
    val photos: List<PhotoRef>,
    val status: FacilityStatus,
    val lastConfirmedAt: Instant?,
    val confirmationCount: Int,
    val challengeCount: Int,
    val submittedBy: String,
    val createdAt: Instant,
)

enum class VenueType { STATION, PARK, MALL, CAFE, LIBRARY, CIVIC, OTHER }

/** Server-authoritative lifecycle state. Distinct from the client-derived [ConfirmationStatus]. */
enum class FacilityStatus { ACTIVE, UNDER_REVIEW, CHALLENGED, CLOSED }

@Serializable
data class AccessProfile(
    val isFree: Boolean,
    val requiresPurchase: Boolean,
    val requiresStaffPermission: Boolean,
    val requiresCode: Boolean,
    val isGenderNeutral: Boolean?,
    val isStepFree: Boolean?,
    val hasBabyChanging: Boolean?,
    val hasRadarKey: Boolean?,
    val openingHours: String?,
    val entryNote: String?, // max 140 chars, enforced at input
)

@Serializable
data class ConditionProfile(
    val cleanliness: Int?,        // 1-5
    val queueLikelihood: QueueLevel?,
    val safetyNote: String?,
    val findability: Int?,        // 1-5, how hidden
)

@Serializable
enum class QueueLevel { LOW, MEDIUM, HIGH }

@Serializable
data class PhotoRef(
    val id: String,
    val url: String,
    val caption: String?,
)

data class Verification(
    val id: String,
    val facilityId: String,
    val userId: String,
    val kind: VerificationKind,
    val distanceMeters: Int,
    val createdAt: Instant,
)

enum class VerificationKind { FIELD_CONFIRM, REMOTE_CONFIRM }

data class Report(
    val id: String,
    val facilityId: String,
    val userId: String,
    val reason: ReportReason,
    val note: String?,
    val createdAt: Instant,
)

enum class ReportReason {
    CLOSED_PERMANENT,
    CLOSED_TEMP,
    NOW_PAID,
    ACCESS_RESTRICTED,
    WRONG_LOCATION,
    NOT_ACCESSIBLE,
}
