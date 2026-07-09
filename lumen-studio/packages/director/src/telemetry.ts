/**
 * Input telemetry captured alongside the raw screen video. This is the
 * "record events, not pixels" data OpenScreen pioneered for cursor smoothing —
 * generalized here so it can drive *both* post-hoc auto-editing (Record mode)
 * and live auto-direction (Stream mode) from the same stream.
 *
 * All spatial coordinates are normalized to the captured source (0–1), so a
 * plan is resolution-independent and survives re-rendering into any Look.
 */

export type TelemetryEvent =
	| CursorSample
	| ClickEvent
	| KeyEvent
	| WindowFocusEvent
	| ScrollEvent;

export interface CursorSample {
	kind: "cursor";
	/** Milliseconds from recording start. */
	t: number;
	x: number;
	y: number;
}

export interface ClickEvent {
	kind: "click";
	t: number;
	x: number;
	y: number;
	button: "left" | "right" | "middle";
	/** Whether the click landed in an editable/text target, when known. */
	target?: TargetKind;
}

export interface KeyEvent {
	kind: "key";
	t: number;
	/** Where the keystroke was directed, when the platform can tell. */
	target?: TargetKind;
}

export interface WindowFocusEvent {
	kind: "focus";
	t: number;
	appName: string;
	/** Coarse category used for scene selection. */
	appCategory: AppCategory;
}

export interface ScrollEvent {
	kind: "scroll";
	t: number;
	x: number;
	y: number;
}

export type TargetKind = "text-field" | "button" | "other";

export type AppCategory =
	| "editor" // IDEs, code editors
	| "browser"
	| "terminal"
	| "design" // Figma, Photoshop
	| "comms" // Slack, Discord
	| "media"
	| "other";

/**
 * A recorded session, persisted separately from any Look. This is the
 * deterministic replay format (design doc #11): keep the source video +
 * telemetry, and *any* Look can be applied to re-render it later.
 */
export interface RecordingSession {
	id: string;
	durationMs: number;
	/** Aspect ratio of the captured source (w/h). */
	sourceAspect: number;
	/** Reference to the raw video asset (bundle-relative or storage id). */
	sourceRef: string;
	telemetry: TelemetryEvent[];
	/** Look applied when this session was last rendered, if any. */
	lookId?: string;
}

/** Sort telemetry by timestamp; the director assumes monotonic input. */
export function normalizeTelemetry(events: TelemetryEvent[]): TelemetryEvent[] {
	return [...events].sort((a, b) => a.t - b.t);
}
