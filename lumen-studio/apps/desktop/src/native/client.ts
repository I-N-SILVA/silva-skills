import type {
	BridgeResult,
	CaptureCapabilities,
	CaptureSource,
	StreamHealth,
} from "../../electron/bridge/contracts";

declare global {
	interface Window {
		lumenBridge: {
			invoke: (domain: string, op: string, payload?: unknown) => Promise<BridgeResult>;
		};
	}
}

async function invoke<T>(domain: string, op: string, payload?: unknown): Promise<T> {
	const result = (await window.lumenBridge.invoke(domain, op, payload)) as BridgeResult<T>;
	if (!result.ok) throw new Error(`${domain}.${op}: [${result.error.code}] ${result.error.message}`);
	return result.data;
}

/** Typed renderer SDK — React code never touches IPC channels directly. */
export const native = {
	system: {
		ping: () => invoke<{ pong: boolean; platform: string }>("system", "ping"),
	},
	capture: {
		capabilities: () => invoke<CaptureCapabilities>("capture", "capabilities"),
		listSources: () => invoke<CaptureSource[]>("capture", "listSources"),
	},
	stream: {
		health: () => invoke<StreamHealth>("stream", "health"),
	},
};
