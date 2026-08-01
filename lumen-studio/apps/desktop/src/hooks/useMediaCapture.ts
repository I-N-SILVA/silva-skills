import { useEffect, useState, useCallback } from "react";
import { native } from "../native/client";

export function useMediaCapture(webcamEnabled: boolean) {
	const [webcamStream, setWebcamStream] = useState<MediaStream | null>(null);
	const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
	const [error, setError] = useState<Error | null>(null);

	// Fetch screen stream
	const startScreenCapture = useCallback(async () => {
		try {
			const isElectron = typeof window !== "undefined" && !!window.lumenBridge;

			if (isElectron) {
				const sources = await native.capture.listSources();
				const screenSource = sources.find((s) => s.kind === "screen");
				if (!screenSource) {
					throw new Error("No screen source found");
				}

				const stream = await navigator.mediaDevices.getUserMedia({
					audio: false,
					video: {
						mandatory: {
							chromeMediaSource: "desktop",
							chromeMediaSourceId: screenSource.id,
						},
					} as any,
				});
				setScreenStream(stream);
			} else {
				// Web fallback
				const stream = await navigator.mediaDevices.getDisplayMedia({
					audio: false,
					video: true,
				});
				setScreenStream(stream);
			}
		} catch (err) {
			console.error("Failed to start screen capture:", err);
			setError(err instanceof Error ? err : new Error(String(err)));
		}
	}, []);

	// Fetch webcam stream
	const startWebcam = useCallback(async () => {
		try {
			const stream = await navigator.mediaDevices.getUserMedia({
				audio: false,
				video: {
					width: { ideal: 1280 },
					height: { ideal: 720 },
				},
			});
			setWebcamStream(stream);
		} catch (err) {
			console.error("Failed to start webcam:", err);
			setError(err instanceof Error ? err : new Error(String(err)));
		}
	}, []);

	const stopStream = (stream: MediaStream | null) => {
		if (stream) {
			for (const track of stream.getTracks()) {
				track.stop();
			}
		}
	};

	// Start screen capture on mount
	useEffect(() => {
		startScreenCapture();
		return () => {
			setScreenStream((prev) => {
				stopStream(prev);
				return null;
			});
		};
	}, [startScreenCapture]);

	// Manage webcam stream based on active toggle state
	useEffect(() => {
		if (webcamEnabled) {
			startWebcam();
		} else {
			setWebcamStream((prev) => {
				stopStream(prev);
				return null;
			});
		}
		return () => {
			setWebcamStream((prev) => {
				stopStream(prev);
				return null;
			});
		};
	}, [webcamEnabled, startWebcam]);

	return { webcamStream, screenStream, error };
}
