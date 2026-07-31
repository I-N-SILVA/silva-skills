package com.loopigeon.app.data.local

import androidx.room.Database
import androidx.room.RoomDatabase

@Database(
    entities = [FacilityEntity::class, SavedFacilityEntity::class],
    version = 1,
    exportSchema = true,
)
abstract class LooPigeonDatabase : RoomDatabase() {
    abstract fun facilityDao(): FacilityDao

    companion object {
        const val NAME = "loo_pigeon.db"
    }
}
