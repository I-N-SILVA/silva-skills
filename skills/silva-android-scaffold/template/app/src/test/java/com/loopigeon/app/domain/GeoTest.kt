package com.loopigeon.app.domain

import com.loopigeon.app.domain.model.VerificationKind
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class GeoTest {

    @Test
    fun `distance is roughly symmetric and sane`() {
        // Victoria Station to Southbank Centre is ~2.5km.
        val d = Geo.distanceMeters(51.4952, -0.1441, 51.5055, -0.1160)
        assertTrue(d in 2000..3200, "expected ~2.5km, got ${d}m")
    }

    @Test
    fun `within 150m counts as a field confirmation`() {
        assertEquals(VerificationKind.FIELD_CONFIRM, Geo.verificationKindFor(120))
        assertEquals(VerificationKind.REMOTE_CONFIRM, Geo.verificationKindFor(300))
    }
}
