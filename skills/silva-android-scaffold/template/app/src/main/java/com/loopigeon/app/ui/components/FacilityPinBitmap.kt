package com.loopigeon.app.ui.components

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import androidx.core.graphics.createBitmap
import androidx.compose.ui.graphics.toArgb
import com.loopigeon.app.domain.ConfirmationStatus
import com.loopigeon.app.ui.theme.PigeonColors

/**
 * Plain-[android.graphics.Canvas] twin of [FacilityPin]'s draw logic, for MapLibre's
 * `SymbolLayer` (which needs a [Bitmap] per icon). Snapshotting an off-screen Compose
 * composable to a bitmap reliably needs an attached window (ComposeView + PixelCopy),
 * a lot of fragile plumbing for a shape this simple, so the two draw functions are kept
 * visually in sync by hand instead. If [FacilityPin]'s shapes change, mirror the change
 * here too.
 */
fun facilityPinBitmap(
    status: ConfirmationStatus,
    isAccessible: Boolean,
    colors: PigeonColors,
    sizePx: Int,
): Bitmap {
    val bitmap = createBitmap(sizePx, sizePx, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    val w = sizePx.toFloat()
    val h = sizePx.toFloat()
    val r = w * 0.34f
    val cx = w / 2f
    val cy = h * 0.42f
    val strokeWidth = w * 0.07f

    val aqua = colors.primary.toArgb()
    val coral = colors.warning.toArgb()
    val hollowBg = colors.surface.toArgb()

    val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
    val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        this.strokeWidth = strokeWidth
    }

    when (status) {
        ConfirmationStatus.CONFIRMED -> {
            fillPaint.color = aqua
            canvas.drawCircle(cx, cy, r, fillPaint)
            strokePaint.color = aqua
            canvas.drawCircle(cx, cy, r * 1.28f, strokePaint)
        }
        ConfirmationStatus.STANDARD -> {
            fillPaint.color = aqua
            canvas.drawCircle(cx, cy, r, fillPaint)
        }
        ConfirmationStatus.STALE -> {
            fillPaint.color = hollowBg
            canvas.drawCircle(cx, cy, r, fillPaint)
            strokePaint.color = aqua
            canvas.drawCircle(cx, cy, r, strokePaint)
        }
        ConfirmationStatus.CHALLENGED -> {
            fillPaint.color = hollowBg
            canvas.drawCircle(cx, cy, r, fillPaint)
            strokePaint.color = coral
            canvas.drawCircle(cx, cy, r, strokePaint)
            canvas.drawLine(cx - r * 0.7f, cy + r * 0.7f, cx + r * 0.7f, cy - r * 0.7f, strokePaint)
        }
    }

    if (isAccessible) {
        val glyphColor = if (status == ConfirmationStatus.STALE || status == ConfirmationStatus.CHALLENGED) {
            aqua
        } else {
            hollowBg
        }
        fillPaint.color = glyphColor
        canvas.drawCircle(cx, cy, r * 0.34f, fillPaint)
    }

    return bitmap
}

/** Stable image id for a given pin state, used both as the style image key and the per-feature `icon` property. */
fun facilityPinIconKey(status: ConfirmationStatus, isAccessible: Boolean): String =
    "pin-${status.name.lowercase()}-$isAccessible"
