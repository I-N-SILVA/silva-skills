import { contextBridge, ipcRenderer } from "electron";
import { BRIDGE_CHANNEL, BRIDGE_VERSION } from "./bridge/contracts.js";

/**
 * The only surface exposed to the renderer: one typed invoke function.
 * No ad-hoc `window.electronAPI` sprawl — every native capability goes
 * through the versioned bridge.
 */
contextBridge.exposeInMainWorld("lumenBridge", {
	invoke: (domain: string, op: string, payload?: unknown) =>
		ipcRenderer.invoke(BRIDGE_CHANNEL, { v: BRIDGE_VERSION, domain, op, payload }),
});
