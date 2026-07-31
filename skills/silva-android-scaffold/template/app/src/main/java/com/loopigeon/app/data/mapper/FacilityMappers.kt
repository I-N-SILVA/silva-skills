package com.loopigeon.app.data.mapper

import com.loopigeon.app.data.local.FacilityEntity
import com.loopigeon.app.domain.model.AccessProfile
import com.loopigeon.app.domain.model.ConditionProfile
import com.loopigeon.app.domain.model.Facility
import com.loopigeon.app.domain.model.FacilityStatus
import com.loopigeon.app.domain.model.PhotoRef
import com.loopigeon.app.domain.model.VenueType
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.Json
import java.time.Instant

private val json = Json { ignoreUnknownKeys = true; encodeDefaults = true }

fun FacilityEntity.toDomain(): Facility = Facility(
    id = id,
    name = name,
    area = area,
    lat = lat,
    lng = lng,
    venueType = runCatching { VenueType.valueOf(venueType) }.getOrDefault(VenueType.OTHER),
    access = json.decodeFromString(AccessProfile.serializer(), accessJson),
    condition = conditionJson?.let { json.decodeFromString(ConditionProfile.serializer(), it) },
    photos = json.decodeFromString(ListSerializer(PhotoRef.serializer()), photosJson),
    status = runCatching { FacilityStatus.valueOf(status) }.getOrDefault(FacilityStatus.ACTIVE),
    lastConfirmedAt = lastConfirmedAtEpoch?.let { Instant.ofEpochSecond(it) },
    confirmationCount = confirmationCount,
    challengeCount = challengeCount,
    submittedBy = submittedBy,
    createdAt = Instant.ofEpochSecond(createdAtEpoch),
)

fun Facility.toEntity(): FacilityEntity = FacilityEntity(
    id = id,
    name = name,
    area = area,
    lat = lat,
    lng = lng,
    venueType = venueType.name,
    accessJson = json.encodeToString(AccessProfile.serializer(), access),
    conditionJson = condition?.let { json.encodeToString(ConditionProfile.serializer(), it) },
    photosJson = json.encodeToString(ListSerializer(PhotoRef.serializer()), photos),
    status = status.name,
    lastConfirmedAtEpoch = lastConfirmedAt?.epochSecond,
    confirmationCount = confirmationCount,
    challengeCount = challengeCount,
    submittedBy = submittedBy,
    createdAtEpoch = createdAt.epochSecond,
)
