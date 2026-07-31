package com.loopigeon.app.feature.onboarding

import android.Manifest
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.Image
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.google.accompanist.permissions.ExperimentalPermissionsApi
import com.google.accompanist.permissions.rememberMultiplePermissionsState
import com.loopigeon.app.R
import com.loopigeon.app.ui.theme.LocalPigeonColors

/**
 * Location rationale + permission request. Camera isn't requested here, CameraX
 * capture in the submit flow's Evidence step is still stubbed (see
 * SubmitScreen.EvidenceStep), so there's nothing yet to justify asking for it; that
 * permission should be requested contextually once capture is wired up, not upfront.
 */
@OptIn(ExperimentalPermissionsApi::class)
@Composable
fun OnboardingScreen(onFinished: () -> Unit) {
    val colors = LocalPigeonColors.current
    val locationPermissions = rememberMultiplePermissionsState(
        listOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION),
    )

    // Skip straight through on repeat launches once permission is already granted.
    LaunchedEffect(locationPermissions.allPermissionsGranted) {
        if (locationPermissions.allPermissionsGranted) onFinished()
    }

    Scaffold(containerColor = colors.background) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(24.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Image(
                painter = painterResource(R.drawable.ic_launcher_foreground),
                contentDescription = "Loo Pigeon mascot",
                modifier = Modifier.size(120.dp),
            )
            Text(
                "Let the pigeon sniff out a spot",
                style = MaterialTheme.typography.titleLarge,
                textAlign = TextAlign.Center,
            )
            Text(
                "Share your approximate location and Loo Pigeon can show the nearest usable " +
                    "toilets and recognise when you confirm one in person. Your location stays " +
                    "on this device unless you choose to add or confirm a spot.",
                style = MaterialTheme.typography.bodyLarge,
                color = colors.textMuted,
                textAlign = TextAlign.Center,
            )
            Button(onClick = { locationPermissions.launchMultiplePermissionRequest() }) {
                Text("Find me a loo")
            }
            TextButton(onClick = onFinished) {
                Text("Continue without location", color = colors.textMuted)
            }
        }
    }
}
