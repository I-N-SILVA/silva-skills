import { create } from "zustand";

/** Recording/streaming transport state — the single Go Live / Record brain. */
export type TransportMode = "idle" | "recording" | "live";

interface TransportState {
	mode: TransportMode;
	startedAt: number | null;
	zoomScale: number;
	zoomFocus: { cx: number; cy: number };
	webcamEnabled: boolean;
	sourceId: string | null;
	start: (mode: Exclude<TransportMode, "idle">) => void;
	stop: () => void;
	setZoom: (scale: number, focus?: { cx: number; cy: number }) => void;
	toggleWebcam: () => void;
	setSource: (sourceId: string | null) => void;
}

export const useTransportStore = create<TransportState>((set) => ({
	mode: "idle",
	startedAt: null,
	zoomScale: 1,
	zoomFocus: { cx: 0.5, cy: 0.5 },
	webcamEnabled: true,
	sourceId: null,
	start: (mode) => set({ mode, startedAt: Date.now() }),
	stop: () => set({ mode: "idle", startedAt: null, zoomScale: 1 }),
	setZoom: (scale, focus) =>
		set((s) => ({ zoomScale: Math.max(1, scale), zoomFocus: focus ?? s.zoomFocus })),
	toggleWebcam: () => set((s) => ({ webcamEnabled: !s.webcamEnabled })),
	setSource: (sourceId) => set({ sourceId }),
}));
