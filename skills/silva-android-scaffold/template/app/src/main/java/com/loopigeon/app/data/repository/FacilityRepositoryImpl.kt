package com.loopigeon.app.data.repository

import com.loopigeon.app.data.SeedData
import com.loopigeon.app.data.local.FacilityDao
import com.loopigeon.app.data.local.SavedFacilityEntity
import com.loopigeon.app.data.mapper.toDomain
import com.loopigeon.app.data.mapper.toEntity
import com.loopigeon.app.domain.model.AccessProfile
import com.loopigeon.app.domain.model.ConditionProfile
import com.loopigeon.app.domain.model.Facility
import com.loopigeon.app.domain.model.FacilityStatus
import com.loopigeon.app.domain.model.ReportReason
import com.loopigeon.app.domain.model.VenueType
import com.loopigeon.app.domain.model.VerificationKind
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import java.time.Instant
import java.util.UUID
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class FacilityRepositoryImpl @Inject constructor(
    private val dao: FacilityDao,
    // private val api: LooPigeonApi,  // wired once the Supabase backend is live
) : FacilityRepository {

    override fun observeInBounds(bounds: Bounds): Flow<List<Facility>> =
        dao.observeInBounds(bounds.minLat, bounds.maxLat, bounds.minLng, bounds.maxLng)
            .map { list -> list.map { it.toDomain() } }

    override fun observeById(id: String): Flow<Facility?> =
        dao.observeById(id).map { it?.toDomain() }

    override fun observeSaved(): Flow<List<Facility>> =
        dao.observeSaved().map { list -> list.map { it.toDomain() } }

    override fun observeIsSaved(id: String): Flow<Boolean> = dao.observeIsSaved(id)

    override suspend fun setSaved(facilityId: String, saved: Boolean) {
        if (saved) dao.save(SavedFacilityEntity(facilityId, Instant.now().epochSecond))
        else dao.unsave(facilityId)
    }

    override suspend fun seedIfEmpty() {
        if (dao.count() == 0) {
            dao.upsertAll(SeedData.london().map { it.toEntity() })
        }
    }

    override suspend fun refreshBounds(bounds: Bounds) {
        // TODO: GET /facilities?bbox=... via LooPigeonApi, then dao.upsertAll(...).
        // Until the backend is provisioned the UI runs entirely on local + seed data.
    }

    override suspend fun verify(facilityId: String, kind: VerificationKind) {
        val entity = dao.getById(facilityId) ?: return
        dao.upsert(
            entity.copy(
                lastConfirmedAtEpoch = Instant.now().epochSecond,
                confirmationCount = entity.confirmationCount + 1,
            ),
        )
        // TODO: POST /facilities/{id}/verify via LooPigeonApi (carrying `kind`) once the
        // Supabase backend is live; queue via WorkManager when offline. Optimistic
        // local write only for now, matching refreshBounds' current scope.
    }

    override suspend fun report(facilityId: String, reason: ReportReason, note: String?) {
        val entity = dao.getById(facilityId) ?: return
        dao.upsert(entity.copy(challengeCount = entity.challengeCount + 1))
        // TODO: POST /facilities/{id}/report via LooPigeonApi (carrying reason/note) once
        // the Supabase backend is live; queue via WorkManager when offline. There's no
        // local reports table yet, only the aggregate challengeCount the UI reads via
        // ConfirmationRules.statusOf.
    }

    override suspend fun submitFacility(
        name: String,
        area: String?,
        lat: Double,
        lng: Double,
        venueType: VenueType,
        access: AccessProfile,
        condition: ConditionProfile?,
    ): Facility {
        val facility = Facility(
            id = UUID.randomUUID().toString(),
            name = name,
            area = area,
            lat = lat,
            lng = lng,
            venueType = venueType,
            access = access,
            condition = condition,
            photos = emptyList(), // TODO: CameraX capture + upload, stubbed for now.
            status = FacilityStatus.UNDER_REVIEW,
            lastConfirmedAt = null,
            confirmationCount = 0,
            challengeCount = 0,
            submittedBy = "local-user", // TODO: real user id once auth is wired.
            createdAt = Instant.now(),
        )
        dao.upsert(facility.toEntity())
        // TODO: POST /facilities via LooPigeonApi once the Supabase backend is live;
        // queue via WorkManager when offline. Local-first write only for now.
        return facility
    }
}
