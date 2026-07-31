package com.loopigeon.app.data.local

import androidx.room.Entity
import androidx.room.Index
import androidx.room.PrimaryKey

/**
 * Room entity, the single source of truth the UI observes (PRD Section 9).
 * Lat/lng are indexed for bounding-box viewport queries; complex sub-objects are
 * stored as JSON to keep the row flat (see [Converters]).
 */
@Entity(
    tableName = "facilities",
    indices = [Index(value = ["lat", "lng"]), Index(value = ["status"])],
)
data class FacilityEntity(
    @PrimaryKey val id: String,
    val name: String,
    val area: String?,
    val lat: Double,
    val lng: Double,
    val venueType: String,
    val accessJson: String,
    val conditionJson: String?,
    val photosJson: String,
    val status: String,
    val lastConfirmedAtEpoch: Long?,
    val confirmationCount: Int,
    val challengeCount: Int,
    val submittedBy: String,
    val createdAtEpoch: Long,
)

@Entity(tableName = "saved_facilities")
data class SavedFacilityEntity(
    @PrimaryKey val facilityId: String,
    val savedAtEpoch: Long,
)
