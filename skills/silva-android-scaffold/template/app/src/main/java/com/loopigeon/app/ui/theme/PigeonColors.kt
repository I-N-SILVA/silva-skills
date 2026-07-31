package com.loopigeon.app.ui.theme

import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color

/**
 * Non-Material semantic tokens (PRD Section 7.2). Material's [ColorScheme] doesn't
 * have slots for "coral = closures" or "queue yellow", so those live here and are
 * surfaced through [LocalPigeonColors].
 *
 * Semantic rules:
 *   aqua   = action, location, confirmation, system emphasis
 *   coral  = reports, closures, "may no longer be free"
 *   green  = verified access / open status
 *   yellow = queue, maintenance, uncertainty only
 */
@Immutable
data class PigeonColors(
    val background: Color,
    val surface: Color,
    val surfaceAlt: Color,
    val textPrimary: Color,
    val textMuted: Color,
    val border: Color,
    val primary: Color,
    val primaryDark: Color,
    val warning: Color,   // coral
    val success: Color,   // green
    val caution: Color,   // yellow
)

val LightPigeonColors = PigeonColors(
    background = Porcelain,
    surface = SoftTile,
    surfaceAlt = UtilityBeige,
    textPrimary = DrainCharcoal,
    textMuted = PermitGray,
    border = WetConcrete,
    primary = CivicAqua,
    primaryDark = CivicAquaDark,
    warning = InspectionCoral,
    success = HygieneGreen,
    caution = QueueYellow,
)

val DarkPigeonColors = PigeonColors(
    background = MidnightTile,
    surface = DarkCeramic,
    surfaceAlt = PipeShadow,
    textPrimary = ChalkPorcelain,
    textMuted = WornSignageGray,
    border = BorderDark,
    primary = BrightAquaSeal,
    primaryDark = CivicAquaDark,
    warning = CoralDark,
    success = SuccessDark,
    caution = QueueYellow,
)

val LocalPigeonColors = staticCompositionLocalOf { LightPigeonColors }
