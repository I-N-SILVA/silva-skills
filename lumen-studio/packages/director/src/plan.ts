/**
 * A DirectorPlan is the output contract every director (heuristic today, AI
 * tomorrow) must produce. It is a set of time-ranged *directives* describing
 * how the scene should behave — deliberately decoupled from the Look so the
 * same plan renders under any visual style.
 */

export interface ZoomDirective {
	kind: "zoom";
	startMs: number;
	endMs: number;
	/** Normalized focus point in source space. */
	focus: { cx: number; cy: number };
	/** Suggested zoom depth 1–6. */
	depth: number;
	/** Why the director chose this — surfaced in the editor for trust/undo. */
	reason: string;
	/** "auto" so a user toggle can strip director suggestions but keep manual edits. */
	source: "auto";
}

export interface SceneDirective {
	kind: "scene";
	atMs: number;
	scene: string;
	reason: string;
	source: "auto";
}

/** A candidate cut of dead air (no input activity). */
export interface CutDirective {
	kind: "cut";
	startMs: number;
	endMs: number;
	reason: string;
	source: "auto";
}

export type Directive = ZoomDirective | SceneDirective | CutDirective;

export interface DirectorPlan {
	directives: Directive[];
}

/** Pluggable director interface — HeuristicDirector now, AIDirector later. */
export interface Director {
	readonly name: string;
	plan(input: DirectorInput): DirectorPlan;
}

export interface DirectorInput {
	durationMs: number;
	sourceAspect: number;
	telemetry: import("./telemetry.js").TelemetryEvent[];
}

/** Split a plan by directive kind for convenient consumption. */
export function partitionPlan(plan: DirectorPlan) {
	return {
		zooms: plan.directives.filter((d): d is ZoomDirective => d.kind === "zoom"),
		scenes: plan.directives.filter((d): d is SceneDirective => d.kind === "scene"),
		cuts: plan.directives.filter((d): d is CutDirective => d.kind === "cut"),
	};
}
