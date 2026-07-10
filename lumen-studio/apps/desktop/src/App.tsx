import { useEffect, useState } from "react";
import { PixiCompositor } from "./compositor/PixiCompositor";
import { native } from "./native/client";
import { useLookStore } from "./stores/lookStore";
import { useTransportStore } from "./stores/transportStore";

/**
 * Editor shell, canvas-first per the design system: the scene preview owns the
 * room, chrome is a thin titlebar and a transport bar. All styling flows from
 * design tokens (see styles.css); contextual per-layer inspectors replace
 * settings panels as features land.
 */
export function App() {
	const look = useLookStore((s) => s.look);
	const scene = useLookStore((s) => s.scene);
	const setScene = useLookStore((s) => s.setScene);
	const transport = useTransportStore();
	const [platform, setPlatform] = useState<string>("…");

	useEffect(() => {
		native.system
			.ping()
			.then((r) => setPlatform(r.platform))
			.catch(() => setPlatform("browser-dev"));
	}, []);

	const recording = transport.mode === "recording";
	const live = transport.mode === "live";

	return (
		<div className="shell">
			<header className="titlebar">
				<span className="wordmark">Lumen</span>
				<span className="context">
					{look.name} · {platform}
				</span>
				<div className="spacer" />
				{(["recording", "live", "brb"] as const).map((s) => (
					<button
						key={s}
						type="button"
						className="chip"
						data-active={scene === s}
						onClick={() => setScene(s)}
					>
						{s}
					</button>
				))}
			</header>

			<main className="stage">
				<div className="stage-canvas">
					<PixiCompositor />
				</div>
			</main>

			<footer className="transport">
				<button
					type="button"
					className="btn btn-record"
					data-armed={recording}
					onClick={() => (transport.mode === "idle" ? transport.start("recording") : transport.stop())}
				>
					<span className="rec-dot" />
					{recording ? "Stop" : "Record"}
				</button>
				<button
					type="button"
					className="btn btn-ghost"
					onClick={() => (transport.mode === "idle" ? transport.start("live") : transport.stop())}
				>
					{live ? "End stream" : "Go Live"}
				</button>
				<button type="button" className="btn btn-ghost" onClick={transport.toggleWebcam}>
					{transport.webcamEnabled ? "Hide webcam" : "Show webcam"}
				</button>
				<label className="zoom-control">
					Zoom
					<input
						type="range"
						min={1}
						max={3}
						step={0.05}
						value={transport.zoomScale}
						onChange={(e) => transport.setZoom(Number(e.target.value))}
					/>
					<span className="zoom-value">{transport.zoomScale.toFixed(2)}x</span>
				</label>
			</footer>
		</div>
	);
}
