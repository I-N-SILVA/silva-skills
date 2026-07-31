package com.loopigeon.app.ui.theme

import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.unit.dp

/** Spacing, radius, elevation scale (PRD Section 7.4). */
@Immutable
object Space {
    val xs = 4.dp
    val sm = 8.dp
    val md = 12.dp
    val lg = 16.dp
    val xl = 24.dp
    val xxl = 32.dp
    val xxxl = 48.dp
}

@Immutable
object Radius {
    val sm = 6.dp
    val md = 10.dp
    val lg = 14.dp
    val pill = 999.dp

    /** System labels + metadata strips use harder corners. */
    val stamp = 4.dp
}

@Immutable
object Elevation {
    val card = 1.dp
    val pin = 4.dp
    val sheet = 8.dp
}

/** Exposed for previews/tests that want to assert on the scale. */
val LocalSpace = staticCompositionLocalOf { Space }
