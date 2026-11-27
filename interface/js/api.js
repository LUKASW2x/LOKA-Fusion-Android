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

    const LokaAPI = {
        health() {
            return request("health");
        },

        getEditorState() {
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
            return post("files/open", {
                path,
                discard_changes: discardChanges
            });
        },

        saveFile(path = null) {
            return post("files/save", {path});
        },

        newFile(discardChanges = false) {
            return post("files/new", {
                path: "untitled",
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
            const query = new URLSearchParams({path});
            return request(`files/list?${query.toString()}`);
        },

        getTerminalState() {
            return request("terminal/state");
        }
    };

    window.LokaAPI = Object.freeze(LokaAPI);
})();
