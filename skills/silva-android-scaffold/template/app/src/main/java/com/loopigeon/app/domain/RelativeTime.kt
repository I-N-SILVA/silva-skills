package com.loopigeon.app.domain

import java.time.Duration
import java.time.Instant

/** Formats confirmation ages for the monospace metadata line, e.g. "Last confirmed 2d ago". */
object RelativeTime {

    fun lastConfirmed(at: Instant?, now: Instant = Instant.now()): String {
        if (at == null) return "Never confirmed"
        val d = Duration.between(at, now)
        val phrase = when {
            d.toMinutes() < 1 -> "just now"
            d.toHours() < 1 -> "${d.toMinutes()}m ago"
            d.toDays() < 1 -> "${d.toHours()}h ago"
            d.toDays() < 30 -> "${d.toDays()}d ago"
            d.toDays() < 365 -> "${d.toDays() / 30}mo ago"
            else -> "${d.toDays() / 365}y ago"
        }
        return "Last confirmed $phrase"
    }
}
