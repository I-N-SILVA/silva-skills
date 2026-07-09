import { useEffect, useState } from "react";
import { PixiCompositor } from "./compositor/PixiCompositor";
import { native } from "./native/client";
import { useLookStore } from "./stores/lookStore";
import { useTransportStore } from "./stores/transportStore";

/**
 * v0 shell: canvas-first layout — the scene preview dominates, controls are
 * a thin transport bar. Contextual per-layer inspectors (Figma-style) replace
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
			.catch(() => setPlatform("no bridge (browser dev)"));
	}, []);

	return (
		<div style={styles.shell}>
			<header style={styles.header}>
				<span style={{ fontWeight: 700 }}>Lumen Studio</span>
				<span style={styles.dim}>
					Look: {look.name} · {platform}
				</span>
				<div style={{ flex: 1 }} />
				{(["recording", "live", "brb"] as const).map((s) => (
					<button
						key={s}
						type="button"
						onClick={() => setScene(s)}
						style={{ ...styles.chip, ...(scene === s ? styles.chipActive : {}) }}
					>
						{s}
					</button>
				))}
			</header>

			<main style={styles.stage}>
				<PixiCompositor />
			</main>

			<footer style={styles.transport}>
				<button
					type="button"
					style={styles.primary}
					onClick={() =>
						transport.mode === "idle" ? transport.start("recording") : transport.stop()
					}
				>
					{transport.mode === "idle" ? "● Record" : "■ Stop"}
				</button>
				<button
					type="button"
					style={styles.secondary}
					onClick={() => (transport.mode === "idle" ? transport.start("live") : transport.stop())}
				>
					{transport.mode === "live" ? "End stream" : "Go Live"}
				</button>
				<button type="button" style={styles.secondary} onClick={transport.toggleWebcam}>
					{transport.webcamEnabled ? "Hide webcam" : "Show webcam"}
				</button>
				<label style={styles.dim}>
					Zoom
					<input
						type="range"
						min={1}
						max={3}
						step={0.05}
						value={transport.zoomScale}
						onChange={(e) => transport.setZoom(Number(e.target.value))}
						style={{ marginLeft: 8, verticalAlign: "middle" }}
					/>
				</label>
			</footer>
		</div>
	);
}

const styles: Record<string, React.CSSProperties> = {
	shell: {
		display: "flex",
		flexDirection: "column",
		height: "100vh",
		background: "#0b0b0f",
		color: "#e8e8ec",
		fontFamily: "ui-sans-serif, system-ui, sans-serif",
		fontSize: 14,
	},
	header: { display: "flex", alignItems: "center", gap: 12, padding: "10px 16px" },
	stage: { flex: 1, display: "grid", placeItems: "center", padding: "0 24px" },
	transport: {
		display: "flex",
		alignItems: "center",
		gap: 10,
		padding: "12px 16px",
		borderTop: "1px solid #1c1c24",
	},
	primary: {
		background: "#ff5d5d",
		color: "#fff",
		border: "none",
		borderRadius: 8,
		padding: "8px 18px",
		fontWeight: 600,
		cursor: "pointer",
	},
	secondary: {
		background: "#1b1b23",
		color: "#e8e8ec",
		border: "1px solid #2a2a34",
		borderRadius: 8,
		padding: "8px 14px",
		cursor: "pointer",
	},
	chip: {
		background: "transparent",
		color: "#9a9aa6",
		border: "1px solid #2a2a34",
		borderRadius: 999,
		padding: "4px 12px",
		cursor: "pointer",
	},
	chipActive: { color: "#fff", borderColor: "#ff9e7d" },
	dim: { color: "#9a9aa6" },
};
