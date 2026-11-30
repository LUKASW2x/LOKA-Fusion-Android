/* LOKA Fusion — Backend API Client */
(() => {
    "use strict";
    const API_BASE = "";

    async function request(endpoint, options = {}) {
        const config = {
            method: options.method || "GET",
            headers: {
                "Accept": "application/json",
                ...(options.body ? {"Content-Type": "application/json"} : {}),
                ...options.headers
            },
            ...options
        };
        const response = await fetch(`${API_BASE}/api/${endpoint}`, config);
        const contentType = response.headers.get("content-type") || "";
        let result = contentType.includes("application/json")
            ? await response.json() : await response.text();
        if (!response.ok) {
            const message = result && typeof result === "object"
                ? result.detail || `HTTP ${response.status}`
                : result || `HTTP ${response.status}`;
            throw new Error(String(message));
        }
        return result;
    }

    function post(endpoint, data = {}) {
        return request(endpoint, {method: "POST", body: JSON.stringify(data)});
    }

    function hasAndroidFileBridge() {
        const bridge = window.LokaAndroid;
        return !!bridge &&
            typeof bridge.listProjectFiles === "function" &&
            typeof bridge.readProjectFile === "function" &&
            typeof bridge.saveProjectFile === "function";
    }

    function hasLinuxBridge() {
        const bridge = window.LokaAndroid;
        return !!bridge &&
            typeof bridge.getLinuxRuntimeStatus === "function" &&
            typeof bridge.runLinuxCommand === "function" &&
            typeof bridge.getLinuxCommandStatus === "function" &&
            typeof bridge.stopLinuxCommand === "function";
    }

    function nativeResult(raw) {
        let result;
        try { result = typeof raw === "string" ? JSON.parse(raw) : raw; }
        catch (_) { throw new Error("Invalid response from Android native bridge"); }
        if (!result || result.success !== true) {
            throw new Error(result?.message || "Android operation failed");
        }
        return result;
    }

    async function runNativeTerminal(command, timeout = 30) {
        const bridge = window.LokaAndroid;
        const started = nativeResult(bridge.runLinuxCommand(command, String(timeout)));
        if (!started.jobId) throw new Error(started.message || "Could not start Linux command");

        const deadline = Date.now() + (Math.max(1, Math.min(300, timeout)) + 8) * 1000;
        while (Date.now() < deadline) {
            await new Promise(resolve => setTimeout(resolve, 250));
            const state = nativeResult(bridge.getLinuxCommandStatus(started.jobId));
            if (!state.running) {
                if (state.error && !state.stderr) state.stderr = state.error;
                return {
                    success: state.state === "completed" && state.returncode === 0,
                    stdout: state.stdout || "",
                    stderr: state.stderr || "",
                    returncode: state.returncode == null ? -1 : state.returncode,
                    timed_out: state.timed_out === true,
                    cwd: state.cwd || ""
                };
            }
        }
        throw new Error("انتهت مهلة انتظار الطرفية؛ يمكنك إيقاف الأمر ثم المحاولة مجددًا.");
    }

    const LokaAPI = {
        health() {
            if (hasAndroidFileBridge()) return Promise.resolve({status: "ok", platform: "android"});
            return request("health");
        },
        getEditorState() {
            if (hasAndroidFileBridge()) return Promise.resolve({text: "", cursor: 0});
            return request("editor/state");
        },
        insertText(value) { return post("editor/insert", {value}); },
        newline() { return post("editor/newline"); },
        backspace() { return post("editor/backspace"); },
        deleteForward() { return post("editor/delete-forward"); },
        move(direction, extend = false) { return post("editor/move", {direction, extend}); },
        selectAll() { return post("editor/select-all"); },
        openFile(path, discardChanges = false) {
            if (hasAndroidFileBridge()) {
                return Promise.resolve(nativeResult(window.LokaAndroid.readProjectFile(path)));
            }
            return post("files/open", {path, discard_changes: discardChanges});
        },
        saveFile(path = null, content = "") {
            if (hasAndroidFileBridge()) {
                return Promise.resolve(nativeResult(window.LokaAndroid.saveProjectFile(path || "", content)));
            }
            return post("files/save", {path});
        },
        saveFileAs(path, content = "") {
            if (hasAndroidFileBridge()) {
                return Promise.resolve(nativeResult(window.LokaAndroid.saveProjectFileAs(path || "", content)));
            }
            return Promise.reject(new Error("Save As is currently available through Android project storage only"));
        },
        newFile(path, discardChanges = false) {
            if (hasAndroidFileBridge()) {
                const result = nativeResult(window.LokaAndroid.newProjectFile(path));
                return Promise.resolve({text: "", cursor: 0, ...result});
            }
            return post("files/new", {path, discard_changes: discardChanges});
        },
        runTerminal(command, timeout = 30) {
            if (hasLinuxBridge()) return runNativeTerminal(command, timeout);
            if (hasAndroidFileBridge()) {
                return Promise.reject(new Error("محرك Linux لم يُربط بعد بهذا الإصدار. لم يتم إرسال الأمر إلى خادم غير موجود."));
            }
            return post("terminal/run", {command, timeout});
        },
        stopTerminal() {
            if (hasLinuxBridge()) {
                return Promise.resolve(nativeResult(window.LokaAndroid.stopLinuxCommand()));
            }
            if (hasAndroidFileBridge()) {
                return Promise.reject(new Error("جسر إيقاف Linux غير متاح في هذا الإصدار."));
            }
            return post("terminal/stop");
        },
        listFiles(path = ".") {
            if (hasAndroidFileBridge()) {
                return Promise.resolve(nativeResult(window.LokaAndroid.listProjectFiles(path)));
            }
            const query = new URLSearchParams({path});
            return request(`files/list?${query.toString()}`);
        },
        renameFile(path, newName) {
            if (hasAndroidFileBridge()) return Promise.resolve(nativeResult(window.LokaAndroid.renameProjectEntry(path, newName)));
            return Promise.reject(new Error("Rename is currently available through Android project storage only"));
        },
        deleteFile(path) {
            if (hasAndroidFileBridge()) return Promise.resolve(nativeResult(window.LokaAndroid.deleteProjectEntry(path)));
            return Promise.reject(new Error("Delete is currently available through Android project storage only"));
        },
        createDirectory(path) {
            if (hasAndroidFileBridge()) return Promise.resolve(nativeResult(window.LokaAndroid.createProjectDirectory(path)));
            return Promise.reject(new Error("Folder creation is currently available through Android project storage only"));
        },
        startTransfer(operation, paths, destination = "") {
            if (hasAndroidFileBridge() && typeof window.LokaAndroid.startFileTransfer === "function") {
                return Promise.resolve(nativeResult(window.LokaAndroid.startFileTransfer(operation, JSON.stringify(paths), destination)));
            }
            return Promise.reject(new Error("Copy and move are currently available through Android project storage only"));
        },
        getTransferStatus(jobId) {
            if (hasAndroidFileBridge() && typeof window.LokaAndroid.getFileTransferStatus === "function") {
                return Promise.resolve(nativeResult(window.LokaAndroid.getFileTransferStatus(jobId)));
            }
            return Promise.reject(new Error("File transfer bridge is unavailable"));
        },
        cancelTransfer(jobId) {
            if (hasAndroidFileBridge() && typeof window.LokaAndroid.cancelFileTransfer === "function") {
                return Promise.resolve(nativeResult(window.LokaAndroid.cancelFileTransfer(jobId)));
            }
            return Promise.reject(new Error("File transfer bridge is unavailable"));
        },
        getActiveTransfer() {
            if (hasAndroidFileBridge() && typeof window.LokaAndroid.getActiveFileTransfer === "function") {
                return Promise.resolve(nativeResult(window.LokaAndroid.getActiveFileTransfer()));
            }
            return Promise.resolve({active: false});
        },
        getTerminalState() {
            if (hasLinuxBridge()) return Promise.resolve(nativeResult(window.LokaAndroid.getLinuxRuntimeStatus()));
            if (hasAndroidFileBridge()) return Promise.resolve({cwd: "", state: "linux_bridge_not_connected"});
            return request("terminal/state");
        },
        getLinuxRuntimeStatus() {
            if (!hasLinuxBridge()) return Promise.resolve({
                success: false, state: "bridge_not_connected",
                message: "جسر Linux لم يُضف إلى MainActivity بعد."
            });
            return Promise.resolve(nativeResult(window.LokaAndroid.getLinuxRuntimeStatus()));
        }
    };

    window.LokaAPI = Object.freeze(LokaAPI);
})();
