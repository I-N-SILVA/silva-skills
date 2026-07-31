package com.loopigeon.app.data.remote

import com.loopigeon.app.data.remote.dto.FacilityDto
import com.loopigeon.app.data.remote.dto.ReportRequest
import com.loopigeon.app.data.remote.dto.SubmitFacilityRequest
import com.loopigeon.app.data.remote.dto.VerifyRequest
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.Query

/**
 * Supabase (PostgREST + Edge Functions) surface (PRD Section 10, Core API).
 * bbox order is minLng,minLat,maxLng,maxLat.
 */
interface LooPigeonApi {

    @GET("facilities")
    suspend fun facilitiesInBounds(
        @Query("bbox") bbox: String,
        @Query("free") free: Boolean? = null,
        @Query("accessible") accessible: Boolean? = null,
        @Query("limit") limit: Int = 300,
    ): List<FacilityDto>

    @GET("facilities/{id}")
    suspend fun facility(@Path("id") id: String): FacilityDto

    /** Returns the created record with status UNDER_REVIEW (human moderation queue). */
    @POST("facilities")
    suspend fun submit(@Body body: SubmitFacilityRequest): FacilityDto

    @POST("facilities/{id}/verify")
    suspend fun verify(@Path("id") id: String, @Body body: VerifyRequest)

    @POST("facilities/{id}/report")
    suspend fun report(@Path("id") id: String, @Body body: ReportRequest)
}
