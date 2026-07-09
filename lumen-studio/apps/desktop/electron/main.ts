import path from "node:path";
import { fileURLToPath } from "node:url";
import { app, BrowserWindow, ipcMain } from "electron";
import { BRIDGE_CHANNEL, BRIDGE_VERSION, type BridgeRequest } from "./bridge/contracts.js";
import { dispatch } from "./bridge/services.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function createWindow() {
	const win = new BrowserWindow({
		width: 1440,
		height: 900,
		minWidth: 1024,
		minHeight: 640,
		backgroundColor: "#0b0b0f",
		titleBarStyle: "hiddenInset",
		webPreferences: {
			preload: path.join(__dirname, "preload.mjs"),
			contextIsolation: true,
			nodeIntegration: false,
			sandbox: true,
		},
	});

	if (process.env.VITE_DEV_SERVER_URL) {
		win.loadURL(process.env.VITE_DEV_SERVER_URL);
	} else {
		win.loadFile(path.join(__dirname, "../dist/index.html"));
	}
}

app.whenReady().then(() => {
	ipcMain.handle(BRIDGE_CHANNEL, async (_event, request: BridgeRequest) => {
		if (request?.v !== BRIDGE_VERSION) {
			return {
				ok: false,
				error: { code: "INVALID_REQUEST", message: `Expected bridge v${BRIDGE_VERSION}` },
			};
		}
		return dispatch(request.domain, request.op, request.payload);
	});

	createWindow();
	app.on("activate", () => {
		if (BrowserWindow.getAllWindows().length === 0) createWindow();
	});
});

app.on("window-all-closed", () => {
	if (process.platform !== "darwin") app.quit();
});
