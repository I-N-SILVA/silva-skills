package com.loopigeon.app.data.local

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import kotlinx.coroutines.flow.Flow

@Dao
interface FacilityDao {

    /** Viewport query: everything inside a bounding box. Backs the offline-first map. */
    @Query(
        """
        SELECT * FROM facilities
        WHERE lat BETWEEN :minLat AND :maxLat
          AND lng BETWEEN :minLng AND :maxLng
        """,
    )
    fun observeInBounds(
        minLat: Double,
        maxLat: Double,
        minLng: Double,
        maxLng: Double,
    ): Flow<List<FacilityEntity>>

    @Query("SELECT * FROM facilities WHERE id = :id")
    fun observeById(id: String): Flow<FacilityEntity?>

    /** One-shot read for optimistic mutations (verify/report), see [FacilityRepositoryImpl]. */
    @Query("SELECT * FROM facilities WHERE id = :id")
    suspend fun getById(id: String): FacilityEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(facilities: List<FacilityEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(facility: FacilityEntity)

    @Query("SELECT COUNT(*) FROM facilities")
    suspend fun count(): Int

    // Saved list
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun save(saved: SavedFacilityEntity)

    @Query("DELETE FROM saved_facilities WHERE facilityId = :id")
    suspend fun unsave(id: String)

    @Query(
        """
        SELECT f.* FROM facilities f
        INNER JOIN saved_facilities s ON s.facilityId = f.id
        ORDER BY s.savedAtEpoch DESC
        """,
    )
    fun observeSaved(): Flow<List<FacilityEntity>>

    @Query("SELECT EXISTS(SELECT 1 FROM saved_facilities WHERE facilityId = :id)")
    fun observeIsSaved(id: String): Flow<Boolean>
}
