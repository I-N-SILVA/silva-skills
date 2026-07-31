package com.loopigeon.app.data.remote.dto

import com.loopigeon.app.domain.model.AccessProfile
import com.loopigeon.app.domain.model.ConditionProfile
import kotlinx.serialization.Serializable

/** Wire models. Kept separate from domain + Room so the API can evolve independently. */
@Serializable
data class FacilityDto(
    val id: String,
    val name: String,
    val area: String? = null,
    val lat: Double,
    val lng: Double,
    val venueType: String,
    val access: AccessProfile,
    val condition: ConditionProfile? = null,
    val photos: List<PhotoDto> = emptyList(),
    val status: String,
    val lastConfirmedAt: String? = null, // ISO-8601
    val confirmationCount: Int = 0,
    val challengeCount: Int = 0,
    val submittedBy: String = "",
    val createdAt: String,
)

@Serializable
data class PhotoDto(val id: String, val url: String, val caption: String? = null)

@Serializable
data class SubmitFacilityRequest(
    val name: String,
    val area: String? = null,
    val lat: Double,
    val lng: Double,
    val venueType: String,
    val access: AccessProfile,
    val condition: ConditionProfile? = null,
    val photoIds: List<String> = emptyList(),
)

@Serializable
data class VerifyRequest(val lat: Double, val lng: Double)

@Serializable
data class ReportRequest(val reason: String, val note: String? = null)
