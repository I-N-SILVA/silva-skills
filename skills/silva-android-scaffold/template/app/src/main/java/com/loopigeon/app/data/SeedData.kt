package com.loopigeon.app.data

import com.loopigeon.app.domain.model.AccessProfile
import com.loopigeon.app.domain.model.ConditionProfile
import com.loopigeon.app.domain.model.Facility
import com.loopigeon.app.domain.model.FacilityStatus
import com.loopigeon.app.domain.model.QueueLevel
import com.loopigeon.app.domain.model.VenueType
import java.time.Instant
import java.time.temporal.ChronoUnit

/**
 * Cold-start seed so the map is never empty on first run (PRD Risk: cold-start emptiness).
 * Replace with the real OpenStreetMap import for launch cities. London coordinates.
 */
object SeedData {

    fun london(now: Instant = Instant.now()): List<Facility> = listOf(
        Facility(
            id = "seed-victoria",
            name = "Victoria Station",
            area = "Victoria, London",
            lat = 51.4952,
            lng = -0.1441,
            venueType = VenueType.STATION,
            access = AccessProfile(
                isFree = true, requiresPurchase = false, requiresStaffPermission = false,
                requiresCode = false, isGenderNeutral = false, isStepFree = true,
                hasBabyChanging = true, hasRadarKey = true,
                openingHours = "05:00–00:30", entryNote = "Near platform 8, follow the toilet signage.",
            ),
            condition = ConditionProfile(4, QueueLevel.MEDIUM, "Well lit, staffed nearby.", 2),
            photos = emptyList(),
            status = FacilityStatus.ACTIVE,
            lastConfirmedAt = now.minus(2, ChronoUnit.DAYS),
            confirmationCount = 12, challengeCount = 0, submittedBy = "seed", createdAt = now.minus(200, ChronoUnit.DAYS),
        ),
        Facility(
            id = "seed-southbank",
            name = "Southbank Centre",
            area = "Lambeth, London",
            lat = 51.5055,
            lng = -0.1160,
            venueType = VenueType.CIVIC,
            access = AccessProfile(
                isFree = true, requiresPurchase = false, requiresStaffPermission = false,
                requiresCode = false, isGenderNeutral = true, isStepFree = true,
                hasBabyChanging = true, hasRadarKey = false,
                openingHours = "10:00–22:00", entryNote = null,
            ),
            condition = ConditionProfile(3, QueueLevel.LOW, null, 3),
            photos = emptyList(),
            status = FacilityStatus.ACTIVE,
            lastConfirmedAt = now.minus(60, ChronoUnit.DAYS),
            confirmationCount = 5, challengeCount = 0, submittedBy = "seed", createdAt = now.minus(120, ChronoUnit.DAYS),
        ),
        Facility(
            id = "seed-hydepark",
            name = "Hyde Park, Serpentine",
            area = "Westminster, London",
            lat = 51.5058,
            lng = -0.1650,
            venueType = VenueType.PARK,
            access = AccessProfile(
                isFree = true, requiresPurchase = false, requiresStaffPermission = false,
                requiresCode = false, isGenderNeutral = false, isStepFree = true,
                hasBabyChanging = false, hasRadarKey = true,
                openingHours = "06:00–20:00", entryNote = "By the boathouse.",
            ),
            condition = null,
            photos = emptyList(),
            status = FacilityStatus.ACTIVE,
            lastConfirmedAt = now.minus(220, ChronoUnit.DAYS), // STALE
            confirmationCount = 2, challengeCount = 0, submittedBy = "seed", createdAt = now.minus(300, ChronoUnit.DAYS),
        ),
        Facility(
            id = "seed-camden",
            name = "Camden Market",
            area = "Camden, London",
            lat = 51.5416,
            lng = -0.1462,
            venueType = VenueType.MALL,
            access = AccessProfile(
                isFree = false, requiresPurchase = true, requiresStaffPermission = false,
                requiresCode = false, isGenderNeutral = false, isStepFree = false,
                hasBabyChanging = false, hasRadarKey = false,
                openingHours = "10:00–18:00", entryNote = "Ask a stall for the code.",
            ),
            condition = ConditionProfile(2, QueueLevel.HIGH, null, 4),
            photos = emptyList(),
            status = FacilityStatus.CHALLENGED,
            lastConfirmedAt = now.minus(10, ChronoUnit.DAYS),
            confirmationCount = 3, challengeCount = 2, submittedBy = "seed", createdAt = now.minus(90, ChronoUnit.DAYS),
        ),
    )
}
