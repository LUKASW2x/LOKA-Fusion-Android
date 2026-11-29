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

        const response = await fetch(
            `${API_BASE}/api/${endpoint}`,
            config
        );

        const contentType = response.headers.get("content-type") || "";
        let result = null;

        if (contentType.includes("application/json")) {
            result = await response.json();
        } else {
            result = await response.text();
        }

        if (!response.ok) {
            const message =
                result && typeof result === "object"
                    ? result.detail || `HTTP ${response.status}`
                    : result || `HTTP ${response.status}`;

            throw new Error(String(message));
        }

        return result;
    }

    function post(endpoint, data = {}) {
        return request(endpoint, {
            method: "POST",
            body: JSON.stringify(data)
        });
    }

    function hasAndroidFileBridge() {
        const bridge = window.LokaAndroid;
        return !!bridge &&
            typeof bridge.listProjectFiles === "function" &&
            typeof bridge.readProjectFile === "function" &&
            typeof bridge.saveProjectFile === "function";
    }

    function nativeResult(raw) {
        let result;
        try {
            result = typeof raw === "string" ? JSON.parse(raw) : raw;
        } catch (_) {
            throw new Error("Invalid response from Android file bridge");
        }

        if (!result || result.success !== true) {
            throw new Error(result?.message || "Android file operation failed");
        }
        return result;
    }

    const LokaAPI = {
        health() {
            if (hasAndroidFileBridge()) {
                return Promise.resolve({status: "ok", platform: "android"});
            }
            return request("health");
        },

        getEditorState() {
            if (hasAndroidFileBridge()) {
                return Promise.resolve({text: "", cursor: 0});
            }
            return request("editor/state");
        },

        insertText(value) {
            return post("editor/insert", {value});
        },

        newline() {
            return post("editor/newline");
        },

        backspace() {
            return post("editor/backspace");
        },

        deleteForward() {
            return post("editor/delete-forward");
        },

        move(direction, extend = false) {
            return post("editor/move", {direction, extend});
        },

        selectAll() {
            return post("editor/select-all");
        },

        openFile(path, discardChanges = false) {
            if (hasAndroidFileBridge()) {
                return Promise.resolve(nativeResult(
                    window.LokaAndroid.readProjectFile(path)
                ));
            }
            return post("files/open", {
                path,
                discard_changes: discardChanges
            });
        },

        saveFile(path = null, content = "") {
            if (hasAndroidFileBridge()) {
                return Promise.resolve(nativeResult(
                    window.LokaAndroid.saveProjectFile(path || "", content)
                ));
            }
            return post("files/save", {path});
        },

        saveFileAs(path, content = "") {
            if (hasAndroidFileBridge()) {
                return Promise.resolve(nativeResult(
                    window.LokaAndroid.saveProjectFileAs(path || "", content)
                ));
            }
            return Promise.reject(new Error(
                "Save As is currently available through Android project storage only"
            ));
        },

        newFile(path, discardChanges = false) {
            if (hasAndroidFileBridge()) {
                const result = nativeResult(window.LokaAndroid.newProjectFile(path));
                return Promise.resolve({text: "", cursor: 0, ...result});
            }
            return post("files/new", {
                path,
                discard_changes: discardChanges
            });
        },
        runTerminal(command, timeout = 30) {
            return post("terminal/run", {command, timeout});
        },
        stopTerminal() {
            return post("terminal/stop");
        },
        listFiles(path = ".") {
            if (hasAndroidFileBridge()) {
                return Promise.resolve(nativeResult(
                    window.LokaAndroid.listProjectFiles(path)
                ));
            }
            const query = new URLSearchParams({path});
            return request(`files/list?${query.toString()}`);
        },

        renameFile(path, newName) {
            if (hasAndroidFileBridge()) {
                return Promise.resolve(nativeResult(
                    window.LokaAndroid.renameProjectEntry(path, newName)
                ));
            }
            return Promise.reject(new Error(
                "Rename is currently available through Android project storage only"
            ));
        },

        deleteFile(path) {
            if (hasAndroidFileBridge()) {
                return Promise.resolve(nativeResult(
                    window.LokaAndroid.deleteProjectEntry(path)
                ));
            }
            return Promise.reject(new Error(
                "Delete is currently available through Android project storage only"
            ));
        },

        createDirectory(path) {
            if (hasAndroidFileBridge()) {
                return Promise.resolve(nativeResult(
                    window.LokaAndroid.createProjectDirectory(path)
                ));
            }
            return Promise.reject(new Error(
                "Folder creation is currently available through Android project storage only"
            ));
        },

        getTerminalState() {
            if (hasAndroidFileBridge()) {
                return Promise.resolve({cwd: ""});
            }
            return request("terminal/state");
        }
    };

    window.LokaAPI = Object.freeze(LokaAPI);
})();
