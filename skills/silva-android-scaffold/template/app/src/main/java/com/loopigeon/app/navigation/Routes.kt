package com.loopigeon.app.navigation

import kotlinx.serialization.Serializable

/** Type-safe Navigation Compose routes (PRD Section 9). */
object Routes {
    @Serializable
    data object Onboarding

    @Serializable
    data object Map

    @Serializable
    data object Submit

    @Serializable
    data object Saved
}
