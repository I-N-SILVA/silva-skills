package com.loopigeon.app.ui.theme

import androidx.compose.material3.Typography
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp

/**
 * Typography (PRD Section 7.3).
 *
 * The chosen families are **Satoshi** (UI) and **IBM Plex Mono** (data).
 * Drop the .ttf/.otf weights into `res/font/` and switch [PigeonSans]/[PigeonMono]
 * to the commented `FontFamily(Font(R.font.satoshi_regular, ...))` form. Until the
 * binaries are added, we fall back to the platform sans/mono so the project compiles.
 *
 * See res/font/README.md for the exact filenames expected.
 */
val PigeonSans: FontFamily = FontFamily.SansSerif
// val PigeonSans = FontFamily(
//     Font(R.font.satoshi_regular, FontWeight.Normal),
//     Font(R.font.satoshi_medium, FontWeight.Medium),
//     Font(R.font.satoshi_semibold, FontWeight.SemiBold),
// )

val PigeonMono: FontFamily = FontFamily.Monospace
// val PigeonMono = FontFamily(
//     Font(R.font.ibm_plex_mono_regular, FontWeight.Normal),
//     Font(R.font.ibm_plex_mono_semibold, FontWeight.SemiBold),
// )

// Non-Material roles the PRD calls out explicitly.
object PigeonText {
    /** Confirmation times, IDs, coordinates. */
    val metadata = TextStyle(
        fontFamily = PigeonMono,
        fontWeight = FontWeight.Normal,
        fontSize = 12.sp,
        lineHeight = 16.sp,
    )

    /** Verification stamps: uppercase, letter-spaced. */
    val stamp = TextStyle(
        fontFamily = PigeonMono,
        fontWeight = FontWeight.SemiBold,
        fontSize = 11.sp,
        letterSpacing = 0.08.em,
    )
}

/**
 * Material 3 typography. Note the PRD hard rule: 20sp is the largest type in the app,
 * so display/headline slots are deliberately capped at the title size.
 */
val PigeonTypography = Typography(
    titleLarge = TextStyle(       // Screen title, max size in app
        fontFamily = PigeonSans,
        fontWeight = FontWeight.SemiBold,
        fontSize = 20.sp,
        lineHeight = 25.sp,
    ),
    titleMedium = TextStyle(      // Section header
        fontFamily = PigeonSans,
        fontWeight = FontWeight.SemiBold,
        fontSize = 16.sp,
        lineHeight = 20.sp,
    ),
    bodyLarge = TextStyle(        // Body
        fontFamily = PigeonSans,
        fontWeight = FontWeight.Normal,
        fontSize = 15.sp,
        lineHeight = 22.sp,
    ),
    bodyMedium = TextStyle(
        fontFamily = PigeonSans,
        fontWeight = FontWeight.Normal,
        fontSize = 14.sp,
        lineHeight = 20.sp,
    ),
    labelLarge = TextStyle(       // Label / button
        fontFamily = PigeonSans,
        fontWeight = FontWeight.Medium,
        fontSize = 13.sp,
        lineHeight = 16.sp,
    ),
    labelMedium = TextStyle(
        fontFamily = PigeonSans,
        fontWeight = FontWeight.Medium,
        fontSize = 12.sp,
        lineHeight = 15.sp,
    ),
)
