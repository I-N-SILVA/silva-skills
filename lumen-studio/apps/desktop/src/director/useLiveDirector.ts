import { LiveDirector, type TelemetryEvent } from "@lumen/director";
import { useEffect, useRef } from "react";
import { useLookStore } from "../stores/lookStore";
import { useTransportStore } from "../stores/transportStore";

/**
 * Bridges captured telemetry → the LiveDirector → the transport/look stores,
 * so the compositor's zoom and active scene follow user intent automatically
 * while recording or streaming. The renderer's spring smoothing (scene-engine)
 * eases toward the targets the director emits.
 *
 * `feed` is where the native capture layer pushes real cursor/click/key events;
 * until that lands, `demoTelemetry()` exercises the whole path end-to-end.
 */
export function useLiveDirector(enabled: boolean) {
	const directorRef = useRef(new LiveDirector());
	const setZoom = useTransportStore((s) => s.setZoom);
	const setScene = useLookStore((s) => s.setScene);

	useEffect(() => {
		if (!enabled) return;
		const director = directorRef.current;

		const apply = (t: number) => {
			const d = director.tick(t);
			setZoom(d.zoomScale, d.zoomFocus);
			setScene(d.scene);
		};

		// Poll the director on a tick so zooms expire smoothly even without events.
		const started = performance.now();
		const interval = setInterval(() => apply(performance.now() - started), 100);
		return () => clearInterval(interval);
	}, [enabled, setZoom, setScene]);

	return {
		feed(event: TelemetryEvent) {
			const d = directorRef.current.push(event);
			setZoom(d.zoomScale, d.zoomFocus);
			setScene(d.scene);
		},
	};
}

/** Deterministic sample telemetry for demoing the auto-director without capture. */
export function demoTelemetry(): TelemetryEvent[] {
	return [
		{ kind: "focus", t: 0, appName: "VS Code", appCategory: "editor" },
		{ kind: "click", t: 500, x: 0.3, y: 0.4, button: "left", target: "text-field" },
		{ kind: "key", t: 700, target: "text-field" },
		{ kind: "key", t: 1100, target: "text-field" },
		{ kind: "focus", t: 3000, appName: "Chrome", appCategory: "browser" },
		{ kind: "click", t: 3500, x: 0.8, y: 0.2, button: "left" },
	];
}
