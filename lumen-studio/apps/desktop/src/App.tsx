import { useEffect, useState } from "react";
import { PixiCompositor } from "./compositor/PixiCompositor";
import { native } from "./native/client";
import { useLookStore } from "./stores/lookStore";
import { useTransportStore } from "./stores/transportStore";
import { useMediaCapture } from "./hooks/useMediaCapture";
import { useLiveDirector } from "./director/useLiveDirector";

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

	const { webcamStream, screenStream } = useMediaCapture(transport.webcamEnabled);
	const { feed } = useLiveDirector(transport.mode !== "idle");

	useEffect(() => {
		native.system
			.ping()
			.then((r) => setPlatform(r.platform))
			.catch(() => setPlatform("browser-dev"));
	}, []);

	useEffect(() => {
		if (transport.mode === "idle") return;
		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.key === "Control" || e.key === "Meta" || e.key === "Alt" || e.key === "Shift") return;
			const relativeT = transport.startedAt ? Date.now() - transport.startedAt : 0;
			feed({ kind: "key", t: relativeT, target: "text-field" });
		};
		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [transport.mode, transport.startedAt, feed]);

	const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
		if (transport.mode === "idle") return;
		const rect = e.currentTarget.getBoundingClientRect();
		const x = (e.clientX - rect.left) / rect.width;
		const y = (e.clientY - rect.top) / rect.height;
		const relativeT = transport.startedAt ? Date.now() - transport.startedAt : 0;
		feed({
			kind: "click",
			t: relativeT,
			x,
			y,
			button: "left",
			target: "text-field",
		});
	};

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
				<div className="stage-canvas" onClick={handleCanvasClick}>
					<PixiCompositor webcamStream={webcamStream} screenStream={screenStream} />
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
