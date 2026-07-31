package com.loopigeon.app.domain

import com.loopigeon.app.data.SeedData
import com.loopigeon.app.domain.model.AccessProfile
import com.loopigeon.app.domain.model.Facility
import com.loopigeon.app.domain.model.FacilityStatus
import com.loopigeon.app.domain.model.VenueType
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.time.Instant
import java.time.temporal.ChronoUnit

class ConfirmationRulesTest {

    private val now = Instant.parse("2026-07-22T12:00:00Z")

    private fun facility(
        confirmedDaysAgo: Long?,
        challenges: Int = 0,
    ): Facility = Facility(
        id = "t", name = "Test", area = null, lat = 0.0, lng = 0.0,
        venueType = VenueType.OTHER,
        access = AccessProfile(true, false, false, false, null, null, null, null, null, null),
        condition = null, photos = emptyList(), status = FacilityStatus.ACTIVE,
        lastConfirmedAt = confirmedDaysAgo?.let { now.minus(it, ChronoUnit.DAYS) },
        confirmationCount = 1, challengeCount = challenges,
        submittedBy = "t", createdAt = now,
    )

    @Test
    fun `within 30 days is confirmed`() {
        assertEquals(ConfirmationStatus.CONFIRMED, ConfirmationRules.statusOf(facility(2), now))
        assertEquals(ConfirmationStatus.CONFIRMED, ConfirmationRules.statusOf(facility(30), now))
    }

    @Test
    fun `between 30 and 180 days is standard`() {
        assertEquals(ConfirmationStatus.STANDARD, ConfirmationRules.statusOf(facility(31), now))
        assertEquals(ConfirmationStatus.STANDARD, ConfirmationRules.statusOf(facility(180), now))
    }

    @Test
    fun `older than 180 days is stale`() {
        assertEquals(ConfirmationStatus.STALE, ConfirmationRules.statusOf(facility(181), now))
    }

    @Test
    fun `never confirmed is stale`() {
        assertEquals(ConfirmationStatus.STALE, ConfirmationRules.statusOf(facility(null), now))
    }

    @Test
    fun `two or more challenges overrides age`() {
        assertEquals(
            ConfirmationStatus.CHALLENGED,
            ConfirmationRules.statusOf(facility(1, challenges = 2), now),
        )
    }

    @Test
    fun `seed data covers each freshness state`() {
        val statuses = SeedData.london(now).map { ConfirmationRules.statusOf(it, now) }.toSet()
        // Seed is intentionally varied so the map demonstrates every pin state.
        assert(statuses.contains(ConfirmationStatus.CONFIRMED))
        assert(statuses.contains(ConfirmationStatus.STALE))
        assert(statuses.contains(ConfirmationStatus.CHALLENGED))
    }
}
