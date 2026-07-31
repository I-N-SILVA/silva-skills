package com.loopigeon.app.di

import retrofit2.converter.kotlinx.serialization.asConverterFactory
import com.loopigeon.app.BuildConfig
import com.loopigeon.app.data.remote.LooPigeonApi
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import kotlinx.serialization.json.Json
import okhttp3.Interceptor
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import javax.inject.Singleton

@Module
@InstallIn(SingletonComponent::class)
object NetworkModule {

    @Provides
    @Singleton
    fun provideJson(): Json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
        explicitNulls = false
    }

    @Provides
    @Singleton
    fun provideOkHttp(): OkHttpClient {
        val logging = HttpLoggingInterceptor().apply {
            level = if (BuildConfig.DEBUG) HttpLoggingInterceptor.Level.BODY
            else HttpLoggingInterceptor.Level.NONE
        }
        // Supabase requires the anon key on every PostgREST request.
        val auth = Interceptor { chain ->
            val req = chain.request().newBuilder()
                .apply {
                    if (BuildConfig.SUPABASE_ANON_KEY.isNotBlank()) {
                        addHeader("apikey", BuildConfig.SUPABASE_ANON_KEY)
                        addHeader("Authorization", "Bearer ${BuildConfig.SUPABASE_ANON_KEY}")
                    }
                }
                .build()
            chain.proceed(req)
        }
        return OkHttpClient.Builder()
            .addInterceptor(auth)
            .addInterceptor(logging)
            .build()
    }

    @Provides
    @Singleton
    fun provideRetrofit(client: OkHttpClient, json: Json): Retrofit {
        val base = BuildConfig.SUPABASE_URL.ifBlank { "https://placeholder.invalid" }
            .trimEnd('/') + "/rest/v1/"
        return Retrofit.Builder()
            .baseUrl(base)
            .client(client)
            .addConverterFactory(json.asConverterFactory("application/json".toMediaType()))
            .build()
    }

    @Provides
    @Singleton
    fun provideLooPigeonApi(retrofit: Retrofit): LooPigeonApi = retrofit.create(LooPigeonApi::class.java)
}
