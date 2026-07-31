package com.loopigeon.app.ui.theme

import android.provider.Settings
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.platform.LocalContext

/**
 * True when the OS animation scale is 0 (developer setting or accessibility).
 * Motion-sensitive composables read this and collapse animations to instant
 * state changes with no loss of meaning (PRD Section 7.5).
 */
val LocalReducedMotion = staticCompositionLocalOf { false }

private fun lightMaterialScheme() = lightColorScheme(
    primary = CivicAqua,
    onPrimary = SoftTile,
    primaryContainer = UtilityBeige,
    onPrimaryContainer = CivicAquaDark,
    secondary = CivicAquaDark,
    background = Porcelain,
    onBackground = DrainCharcoal,
    surface = SoftTile,
    onSurface = DrainCharcoal,
    surfaceVariant = UtilityBeige,
    onSurfaceVariant = PermitGray,
    outline = WetConcrete,
    error = InspectionCoral,
)

private fun darkMaterialScheme() = darkColorScheme(
    primary = BrightAquaSeal,
    onPrimary = MidnightTile,
    primaryContainer = PipeShadow,
    onPrimaryContainer = BrightAquaSeal,
    secondary = BrightAquaSeal,
    background = MidnightTile,
    onBackground = ChalkPorcelain,
    surface = DarkCeramic,
    onSurface = ChalkPorcelain,
    surfaceVariant = PipeShadow,
    onSurfaceVariant = WornSignageGray,
    outline = BorderDark,
    error = CoralDark,
)

@Composable
fun LooPigeonTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit,
) {
    val pigeonColors = if (darkTheme) DarkPigeonColors else LightPigeonColors
    val materialScheme = if (darkTheme) darkMaterialScheme() else lightMaterialScheme()

    val resolver = LocalContext.current.contentResolver
    val animatorScale = Settings.Global.getFloat(
        resolver,
        Settings.Global.ANIMATOR_DURATION_SCALE,
        1f,
    )
    val reducedMotion = animatorScale == 0f

    CompositionLocalProvider(
        LocalPigeonColors provides pigeonColors,
        LocalReducedMotion provides reducedMotion,
    ) {
        MaterialTheme(
            colorScheme = materialScheme,
            typography = PigeonTypography,
            content = content,
        )
    }
}
