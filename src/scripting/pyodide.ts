import { loadScript } from 'harmony-browser-utils';
import { PyodideAPI } from 'pyodide';

let initialized = false;
let pyodide: PyodideAPI;

let readyPromiseResolve: (value: boolean) => void;
const readyPromise = new Promise<boolean>((resolve) => readyPromiseResolve = resolve);

export async function getPyodide(): Promise<PyodideAPI> {
	if (!initialized) {
		await initPyodide();
	}
	await readyPromise;

	return pyodide;
}

export async function initPyodide(): Promise<boolean> {
	if (initialized) {
		return true;
	}
	initialized = true;

	if (!await loadScript('./assets/js/pyodide/pyodide.js')) {
		return false;
	}

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	pyodide = await (globalThis as any).loadPyodide({ jsglobals: {} });
	pyodide.setDebug(true);
	pyodide.setStderr({ batched: (msg) => console.log(msg) });

	for (const [name, module] of modules) {
		pyodide.registerJsModule(name, module);
	}

	readyPromiseResolve(true);
	return true;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const modules = new Map<string, any>();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function registerPyodideModule(name: string, module: any): void {
	if (pyodide) {
		// If pyodide is already initialized, register the module
		pyodide.registerJsModule(name, module);
	} else {
		// Save the module for later
		modules.set(name, module);
	}
}
