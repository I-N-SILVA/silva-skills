package com.loopigeon.app.di

import android.content.Context
import androidx.room.Room
import com.loopigeon.app.data.local.LooPigeonDatabase
import com.loopigeon.app.data.local.FacilityDao
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.android.qualifiers.ApplicationContext
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton

@Module
@InstallIn(SingletonComponent::class)
object DatabaseModule {

    @Provides
    @Singleton
    fun provideDatabase(@ApplicationContext context: Context): LooPigeonDatabase =
        Room.databaseBuilder(context, LooPigeonDatabase::class.java, LooPigeonDatabase.NAME)
            .fallbackToDestructiveMigration() // pre-launch; real migrations added at v2
            .build()

    @Provides
    fun provideFacilityDao(db: LooPigeonDatabase): FacilityDao = db.facilityDao()
}
