(function () {
    "use strict";

    class LokaEditor {
        constructor(api) {
            this.api = api || null;
            this.input = null;
            this.statusElement = null;
            this.gutterElement = null;
            this.backendConnected = false;
            this.syncing = false;
            this.state = {
                text: "",
                cursor: 0,
                status: null
            };
            this.savedText = "";
        }

        attach(input, statusElement = null, gutterElement = null) {
            this.input = input;
            this.statusElement = statusElement;
            this.gutterElement = gutterElement;

            if (!input) return;

            this.state.text = input.value || "";
            this.state.cursor = input.selectionStart || 0;
            this.savedText = this.state.text;

            input.addEventListener("input", () => this.handleInput());

            input.addEventListener("scroll", () => {
                this.renderLineNumbers();
            });

            ["keyup", "click", "select"].forEach(eventName => {
                input.addEventListener(eventName, () => {
                    this.state.cursor = input.selectionStart || 0;
                    this.renderStatus();
                });
            });

            input.addEventListener("keydown", event => {
                this.handleKeydown(event);
            });

            this.renderLineNumbers();
            this.renderStatus();
        }

        async refresh() {
            if (!this.api ||
                typeof this.api.getEditorState !== "function") {
                return this.state;
            }

            const result = await this.api.getEditorState();
            this.applyState(result);
            return result;
        }

        applyState(state) {
            if (!state || typeof state !== "object") return;

            const text = typeof state.text === "string"
                ? state.text
                : (this.input ? this.input.value : this.state.text);

            const cursor = Number.isFinite(state.cursor)
                ? Math.max(0, Math.min(state.cursor, text.length))
                : text.length;

            this.state = {
                ...this.state,
                ...state,
                text,
                cursor
            };

            if (this.input) {
                this.syncing = true;
                this.input.value = text;
                this.input.setSelectionRange(cursor, cursor);
                this.syncing = false;
            }

            this.savedText = text;
            this.renderLineNumbers();
            this.renderStatus(state.status);
        }

        handleInput() {
            if (!this.input || this.syncing) return;

            this.state.text = this.input.value;
            this.state.cursor = this.input.selectionStart || 0;

            this.renderLineNumbers();
            this.renderStatus();
        }

        handleKeydown(event) {
            if (!this.input || event.key !== "Tab") return;

            event.preventDefault();

            const start = this.input.selectionStart;
            const end = this.input.selectionEnd;

            this.input.setRangeText("    ", start, end, "end");
            this.input.dispatchEvent(
                new Event("input", { bubbles: true })
            );
        }

        insertText(value) {
            if (!this.input || typeof value !== "string") return false;

            const start = this.input.selectionStart;
            const end = this.input.selectionEnd;

            this.input.setRangeText(value, start, end, "end");
            this.input.dispatchEvent(
                new Event("input", { bubbles: true })
            );
            return true;
        }

        renderLineNumbers() {
            if (!this.input || !this.gutterElement) return;

            const count = this.input.value.split("\n").length;
            this.gutterElement.textContent = Array.from(
                { length: count },
                (_, index) => index + 1
            ).join("\n");
        }

        renderStatus(status = null) {
            if (!this.input || !this.statusElement) return;

            const text = this.input.value;
            const cursor = this.input.selectionStart || 0;
            const before = text.slice(0, cursor);
            const lines = text.split("\n");
            const line = before.split("\n").length;
            const column = before.length - before.lastIndexOf("\n");
            const dirty = text !== this.savedText;

            this.state.text = text;
            this.state.cursor = cursor;

            const connection = this.backendConnected
                ? "Backend connected"
                : "Local editing";

            this.statusElement.textContent =
                `${connection} · ${dirty ? "Modified" : "Saved"} · ` +
                `Line ${line}, Column ${column} · ${lines.length} lines`;
        }

        markSaved() {
            if (!this.input) return;
            this.savedText = this.input.value;
            this.renderStatus();
        }

        showError(error) {
            if (this.statusElement) {
                this.statusElement.textContent =
                    "Error: " + (error && error.message
                        ? error.message
                        : String(error));
            }
        }
    }

    window.LokaEditor = LokaEditor;
})();
