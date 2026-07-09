/**
 * Closed-form damped spring (unit mass), used for zoom/webcam/layer motion.
 * Deterministic in time — the exporter can evaluate any frame independently,
 * which is what keeps preview, export, and stream identical.
 */
export interface SpringParams {
	stiffness: number;
	damping: number;
}

/** Parse an easing string like "spring(180,24)". Falls back to a smooth default. */
export function parseEasing(easing: string): SpringParams {
	const match = /^spring\(\s*([\d.]+)\s*,\s*([\d.]+)\s*\)$/.exec(easing);
	if (!match) return { stiffness: 180, damping: 24 };
	return { stiffness: Number(match[1]), damping: Number(match[2]) };
}

/**
 * Position at time `t` seconds of a spring moving from `from` to `to`,
 * starting at rest. Handles under-, critically- and over-damped cases.
 */
export function springValue(
	t: number,
	from: number,
	to: number,
	{ stiffness, damping }: SpringParams,
): number {
	if (t <= 0) return from;
	const delta = from - to;
	const omega = Math.sqrt(stiffness);
	const zeta = damping / (2 * omega);

	if (zeta < 1) {
		const omegaD = omega * Math.sqrt(1 - zeta * zeta);
		const envelope = Math.exp(-zeta * omega * t);
		return (
			to +
			delta * envelope * (Math.cos(omegaD * t) + ((zeta * omega) / omegaD) * Math.sin(omegaD * t))
		);
	}
	if (zeta === 1) {
		return to + delta * Math.exp(-omega * t) * (1 + omega * t);
	}
	const s = omega * Math.sqrt(zeta * zeta - 1);
	const r1 = -zeta * omega + s;
	const r2 = -zeta * omega - s;
	const c2 = (r1 * delta) / (r1 - r2);
	const c1 = delta - c2;
	return to + c1 * Math.exp(r1 * t) + c2 * Math.exp(r2 * t);
}

/** Time (s) after which the spring stays within `epsilon` of the target. */
export function springSettleTime(params: SpringParams, epsilon = 0.001): number {
	const omega = Math.sqrt(params.stiffness);
	const zeta = params.damping / (2 * omega);
	const decay = Math.min(zeta, 1) * omega;
	return decay > 0 ? -Math.log(epsilon) / decay : Number.POSITIVE_INFINITY;
}
