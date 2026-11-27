/* LOKA Fusion — Editor Interface Integration */

(() => {
    "use strict";

    class LokaEditor {
        constructor(api) {
            if (!api) {
                throw new Error("LokaAPI is required");
            }

            this.api = api;
            this.state = null;
            this.input = null;
            this.statusElement = null;
            this.syncing = false;
        }

        attach(input, statusElement = null, gutterElement = null) {
            if (!input) {
                throw new Error("Editor input element is required");
            }

            this.input = input;
            this.statusElement = statusElement;
            this.gutterElement = gutterElement;

            if (this.gutterElement) {
                input.addEventListener("scroll", () => {
                    this.gutterElement.scrollTop = input.scrollTop;
                });
            }

            input.addEventListener("input", () => {
                this.renderLineNumbers();
                this.renderStatus(this.state?.status);
                this.handleInput().catch(error => this.showError(error));
            });

            for (const eventName of ["keyup", "click", "select"]) {
                input.addEventListener(eventName, () => {
                    this.renderStatus(this.state?.status);
                });
            }

            input.addEventListener("keydown", event => {
                this.handleKeydown(event).catch(error => this.showError(error));
            });
        }

        async refresh() {
            const state = await this.api.getEditorState();
            this.applyState(state);
            return state;
        }

        applyState(state) {
            this.state = state;

            if (this.input && this.input.value !== state.text) {
                const previousStart = this.input.selectionStart;
                const previousEnd = this.input.selectionEnd;

                this.syncing = true;
                this.input.value = state.text;

                const position = Math.min(
                    Number(state.cursor) || 0,
                    this.input.value.length
                );

                this.input.setSelectionRange(position, position);
                this.syncing = false;

                if (previousStart === previousEnd) {
                    this.input.setSelectionRange(position, position);
                }
            }

            this.renderLineNumbers();
            this.renderStatus(state.status);
        }

        renderLineNumbers() {
            if (!this.gutterElement || !this.input) {
                return;
            }

            const lineCount = this.input.value.split("\n").length;
            this.gutterElement.textContent = Array.from(
                { length: lineCount },
                (_, index) => index + 1
            ).join("\n");
            this.gutterElement.scrollTop = this.input.scrollTop;
        }

        renderStatus(status = {}) {
            if (!this.statusElement) {
                return;
            }

            const language = document.documentElement.lang || "ar";
            const arabic = language === "ar";

            const dirty = status.is_dirty
                ? (arabic ? "● تم التعديل" : "● Modified")
                : (arabic ? "محفوظ" : "Saved");

            const connection = this.backendConnected === true
                ? (arabic ? "الخادم متصل" : "Backend connected")
                : this.backendConnected === false
                    ? (arabic ? "الخادم غير متصل" : "Backend unavailable")
                    : "";

            const lines = arabic
                ? `الأسطر: ${status.line_count ?? 1}`
                : `Lines: ${status.line_count ?? 1}`;

            let line = 1;
            let column = 1;

            if (this.input) {
                const position = this.input.selectionStart ?? 0;
                const before = this.input.value.slice(0, position);
                const lastNewline = before.lastIndexOf("\n");

                line = 1 + (before.match(/\n/g) || []).length;
                column = before.length - lastNewline;
            }

            const cursor = arabic
                ? `السطر: ${line} | العمود: ${column}`
                : `Ln: ${line}, Col: ${column}`;

            this.statusElement.textContent =
                [connection, dirty, lines, cursor]
                    .filter(Boolean)
                    .join(" | ");
        }

        async handleInput() {
            if (this.syncing || !this.input) {
                return;
            }

            const value = this.input.value;
            const current = this.state?.text ?? "";

            let prefix = 0;

            while (
                prefix < current.length &&
                prefix < value.length &&
                current[prefix] === value[prefix]
            ) {
                prefix++;
            }

            let suffix = 0;

            while (
                suffix < current.length - prefix &&
                suffix < value.length - prefix &&
                current[current.length - 1 - suffix] ===
                    value[value.length - 1 - suffix]
            ) {
                suffix++;
            }

            const removedLength = current.length - prefix - suffix;
            const inserted = value.slice(prefix, value.length - suffix);

            if (removedLength > 0) {
                const moveResult = await this.api.move("file_start");
                this.state = moveResult;

                for (let i = 0; i < prefix; i++) {
                    await this.api.move("right");
                }

                for (let i = 0; i < removedLength; i++) {
                    await this.api.deleteForward();
                }
            } else {
                const moveResult = await this.api.move("file_start");
                this.state = moveResult;

                for (let i = 0; i < prefix; i++) {
                    await this.api.move("right");
                }
            }

            if (inserted) {
                await this.api.insertText(inserted);
            }

            await this.refresh();

            if (this.input) {
                const position = Math.min(
                    prefix + inserted.length,
                    this.input.value.length
                );

                this.input.setSelectionRange(position, position);
            }
        }

        async handleKeydown(event) {
            if (!this.input) {
                return;
            }

            const commands = {
                Backspace: "backspace",
                Delete: "delete_forward",
                ArrowLeft: "left",
                ArrowRight: "right",
                ArrowUp: "up",
                ArrowDown: "down",
                Home: "home",
                End: "end"
            };

            if (event.key === "Enter") {
                event.preventDefault();
                this.applyState(await this.api.newline());
                return;
            }

            if (event.key === "Tab") {
                event.preventDefault();
                this.applyState(await this.api.insertText("    "));
                return;
            }

            const command = commands[event.key];

            if (command) {
                event.preventDefault();

                const result = command === "backspace"
                    ? await this.api.backspace()
                    : command === "delete_forward"
                        ? await this.api.deleteForward()
                        : await this.api.move(command);

                this.applyState(result);
            }
        }

        showError(error) {
            if (this.statusElement) {
                this.statusElement.textContent =
                    `Error: ${error.message}`;
            }
        }
    }

    window.LokaEditor = LokaEditor;
})();
