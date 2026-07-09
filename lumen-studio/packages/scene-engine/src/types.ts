/** Pixel-space rectangle. */
export interface Rect {
	x: number;
	y: number;
	w: number;
	h: number;
}

export interface ZoomTransform {
	scale: number;
	/** Translation applied after scaling, in canvas pixels. */
	tx: number;
	ty: number;
}

/**
 * A flat, z-ordered list of drawing instructions. This is the single contract
 * consumed by all three renderers (live preview, offline exporter, web preview) —
 * they must never re-derive layout on their own.
 */
export type RenderNode =
	| {
			kind: "background";
			id: string;
			rect: Rect;
			fill:
				| { type: "solid"; color: string }
				| { type: "gradient"; angleDeg: number; stops: { at: number; color: string }[] }
				| { type: "image"; src: string; blur: number }
				| { type: "shader"; src: string };
	  }
	| {
			kind: "screen";
			id: string;
			rect: Rect;
			cornerRadius: number;
			shadow: string;
			zoom: ZoomTransform;
	  }
	| {
			kind: "webcam";
			id: string;
			rect: Rect;
			shape: string;
			cornerRadius: number;
			mirrored: boolean;
			border: { width: number; color: string } | null;
	  }
	| {
			kind: "widget";
			id: string;
			widgetType: string;
			rect: Rect;
			style: Record<string, unknown>;
	  };

/** Runtime state the engine needs beyond the (static) Look. */
export interface SceneState {
	/** Canvas size in pixels. */
	canvasWidth: number;
	canvasHeight: number;
	/** Aspect ratio (w/h) of the captured screen source. */
	sourceAspect: number;
	/** Current zoom: scale >= 1 and a normalized focus point in screen space. */
	zoomScale: number;
	zoomFocus: { cx: number; cy: number };
	webcamEnabled: boolean;
	/** Active scene variant, e.g. "live" | "recording" | "brb". */
	scene: string;
}
