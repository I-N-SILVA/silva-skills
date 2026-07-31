package com.loopigeon.app.domain

import com.loopigeon.app.domain.model.Facility
import java.time.Duration
import java.time.Instant

/**
 * Client-derived freshness state, the core "pins you can trust" wedge (PRD Section 10).
 *
 * Precedence: an unresolved challenge overrides age. Otherwise age buckets apply.
 *
 *   challengeCount >= 2 (unresolved)  -> CHALLENGED
 *   lastConfirmedAt within 30d        -> CONFIRMED
 *   within 180d                       -> STANDARD
 *   older / null                      -> STALE
 */
enum class ConfirmationStatus { CONFIRMED, STANDARD, STALE, CHALLENGED }

object ConfirmationRules {

    val CONFIRMED_WINDOW: Duration = Duration.ofDays(30)
    val STANDARD_WINDOW: Duration = Duration.ofDays(180)
    const val CHALLENGE_THRESHOLD = 2

    fun statusOf(facility: Facility, now: Instant = Instant.now()): ConfirmationStatus {
        if (facility.challengeCount >= CHALLENGE_THRESHOLD) return ConfirmationStatus.CHALLENGED

        val confirmedAt = facility.lastConfirmedAt ?: return ConfirmationStatus.STALE
        val age = Duration.between(confirmedAt, now)
        return when {
            age <= CONFIRMED_WINDOW -> ConfirmationStatus.CONFIRMED
            age <= STANDARD_WINDOW -> ConfirmationStatus.STANDARD
            else -> ConfirmationStatus.STALE
        }
    }

    /** Short Loo Pigeon microcopy for each status. */
    fun label(status: ConfirmationStatus): String = when (status) {
        ConfirmationStatus.CONFIRMED -> "Free access confirmed"
        ConfirmationStatus.STANDARD -> "Recently on record"
        ConfirmationStatus.STALE -> "Public access unclear"
        ConfirmationStatus.CHALLENGED -> "This report has been challenged"
    }
}
