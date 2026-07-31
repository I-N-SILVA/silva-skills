package com.loopigeon.app.navigation

import androidx.compose.animation.AnimatedContentTransitionScope
import androidx.compose.animation.core.tween
import androidx.compose.runtime.Composable
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import com.loopigeon.app.feature.map.MapScreen
import com.loopigeon.app.feature.onboarding.OnboardingScreen
import com.loopigeon.app.feature.saved.SavedScreen
import com.loopigeon.app.feature.submit.SubmitScreen

/** Shared-axis X screen transitions (PRD Section 7.5). */
@Composable
fun LooPigeonNavHost() {
    val nav = rememberNavController()

    NavHost(
        navController = nav,
        startDestination = Routes.Onboarding,
        enterTransition = {
            slideIntoContainer(AnimatedContentTransitionScope.SlideDirection.Left, tween(250))
        },
        exitTransition = {
            slideOutOfContainer(AnimatedContentTransitionScope.SlideDirection.Left, tween(250))
        },
        popEnterTransition = {
            slideIntoContainer(AnimatedContentTransitionScope.SlideDirection.Right, tween(250))
        },
        popExitTransition = {
            slideOutOfContainer(AnimatedContentTransitionScope.SlideDirection.Right, tween(250))
        },
    ) {
        composable<Routes.Onboarding> {
            OnboardingScreen(
                onFinished = {
                    nav.navigate(Routes.Map) {
                        popUpTo(Routes.Onboarding) { inclusive = true }
                    }
                },
            )
        }
        composable<Routes.Map> {
            MapScreen(
                onSubmit = { nav.navigate(Routes.Submit) },
                onOpenSaved = { nav.navigate(Routes.Saved) },
            )
        }
        composable<Routes.Submit> {
            SubmitScreen(onDone = { nav.popBackStack() })
        }
        composable<Routes.Saved> {
            SavedScreen(onBack = { nav.popBackStack() })
        }
    }
}
