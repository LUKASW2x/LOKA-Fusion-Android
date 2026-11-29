/* LOKA Fusion — Main Application */

(() => {
    "use strict";

    const main = document.getElementById("main-content");

    if (!main || !window.LokaAPI || !window.LokaEditor) {
        throw new Error("LOKA application dependencies are missing");
    }

    main.insertAdjacentHTML("beforeend", `
        <section id="explorer" class="screen">
            <div class="welcome-panel">
                <h1 data-i18n="filesTitle">مستكشف الملفات</h1>
                <p data-i18n="filesDescription">افتح ملفات مشروعك واحفظ تعديلاتك.</p>
            </div>

            <div class="editor-panel">
                <label for="file-path" data-i18n="filePath">مسار الملف</label>
                <input id="file-path" type="text"
                    placeholder="example.py"
                    dir="ltr">

                <div class="explorer-actions">
                    <button id="open-file" type="button" data-i18n="open">فتح</button>
                    <button id="new-file" type="button" data-i18n="new">ملف جديد</button>
                    <button id="create-folder" type="button" data-i18n="createFolder">مجلد جديد</button>
                    <button id="choose-project-folder" type="button" data-i18n="chooseProjectFolder">اختيار مجلد المشروع</button>
                </div>

                <p id="file-message" role="status"></p>
            </div>
        </section>

        <section id="editor" class="screen">

            <div class="editor-workspace">
                <aside id="editor-file-sidebar" class="file-sidebar">
                    <div class="file-sidebar-header">
                        <span>ملفات المشروع</span>
                        <button id="file-tree-refresh" type="button"
                                aria-label="Refresh files">↻</button>
                    </div>
                    <div id="file-action-bar" class="file-action-bar" role="toolbar" hidden></div>
                    <div id="file-tree-path" class="file-tree-path" dir="ltr">.</div>
                    <div id="file-tree" class="file-tree" role="tree">
                        <p class="file-tree-loading">جارٍ تحميل الملفات...</p>
                    </div>
                </aside>
                <div id="file-sidebar-backdrop" class="file-sidebar-backdrop"></div>
                <div class="editor-container">
                <div class="editor-toolbar">
                    <button id="file-sidebar-toggle" type="button" aria-label="Toggle project files">☷ الملفات</button>
                    <span class="editor-file-name">untitled</span>
                    <button id="save-file" type="button" data-i18n="save">حفظ</button>
                </div>

                <div class="editor-body">
                    <div id="editor-gutter" class="editor-gutter" aria-hidden="true">1</div>
                    <textarea
                        id="code-input"
                        class="editor-input"
                        dir="ltr"
                        spellcheck="false"
                        autocapitalize="off"
                        autocomplete="off"
                        autocorrect="off"
                        aria-label="Code editor"
                        placeholder="Start coding..."
                    ></textarea>
                </div>
            </div>


            </div>
<div class="editor-panel">
                <p class="editor-panel-title" data-i18n="editorStatus">حالة المحرر</p>
                <p id="editor-status" role="status">Waiting for backend...</p>
            </div>
        </section>

        <section id="terminal" class="screen">
            <div class="welcome-panel">
                <h1 data-i18n="terminalTitle">الطرفية</h1>
                <p data-i18n="terminalDescription">نفّذ أوامر Linux داخل بيئة Termux.</p>
            </div>
            <div class="terminal-container">
                <div class="terminal-toolbar">
                    <span id="terminal-cwd" dir="ltr">~/loka-hybrid-ide</span>
                    <button id="terminal-stop" type="button" disabled data-i18n="terminalStop">إيقاف</button>
                </div>
                <div id="terminal-output" class="terminal-output" role="log" aria-live="polite" dir="ltr">
                    <div class="terminal-welcome">LOKA Fusion Terminal — Ready</div>
                </div>
                <form id="terminal-form" class="terminal-input-row">
                    <label for="terminal-command" dir="ltr">$</label>
                    <input id="terminal-command" type="text" dir="ltr"
                        autocomplete="off" autocapitalize="off"
                        spellcheck="false" placeholder="Enter Linux command..."
                        aria-label="Linux command">
                    <button id="terminal-run" type="submit" data-i18n="terminalRun">تشغيل</button>
                </form>
                <p id="terminal-status" role="status" data-i18n="terminalReady">جاهز لاستقبال الأوامر</p>
            </div>
        </section>

        <section id="settings" class="screen">
            <div class="welcome-panel">
                <h1 data-i18n="settingsTitle">الإعدادات</h1>
                <p data-i18n="settingsDescription">
                    إعدادات واجهة LOKA Fusion.
                </p>
                <button id="settings-language" type="button">
                    Change language / تغيير اللغة
                </button>
            </div>
        </section>
    `);

    const screens = Array.from(
        document.querySelectorAll(".screen")
    );

    const topbar = document.getElementById("topbar");
    const editorToolbar = document.querySelector("#editor .editor-toolbar");
    const fileNameElement = document.querySelector(".editor-file-name");
    const saveButton = document.getElementById("save-file");
    const topbarActions = topbar?.querySelector(".topbar-actions");

    if (!topbar || !editorToolbar || !fileNameElement || !saveButton || !topbarActions) {
        throw new Error("LOKA topbar integration elements are missing");
    }

    const saveAsButton = document.createElement("button");
    saveAsButton.id = "save-file-as";
    saveAsButton.type = "button";
    saveAsButton.dataset.i18n = "saveAs";
    saveAsButton.textContent = "حفظ باسم";

    const editorControls = document.createElement("div");
    editorControls.className = "topbar-editor-controls";
    editorControls.append(fileNameElement, saveButton, saveAsButton);
    topbar.insertBefore(editorControls, topbarActions);

    function showScreen(name) {
        topbar.classList.toggle("editor-mode", name === "editor");
        screens.forEach(screen => {
            screen.classList.toggle(
                "active",
                screen.id === name
            );
        });

        document.querySelectorAll(".nav-item").forEach(button => {
            button.classList.toggle(
                "active",
                button.dataset.screen === name
            );
        });
    }

    document.querySelectorAll("[data-screen]").forEach(button => {
        button.addEventListener("click", () => {
            showScreen(button.dataset.screen);
        });
    });

    const translations = {
        ar: {
            welcome: "مرحباً بك في LOKA Fusion",
            subtitle: "بيئة تطويرك، في مكان واحد.",
            home: "الرئيسية",
            files: "الملفات",
            editor: "المحرر",
            terminal: "الطرفية",
            filesTitle: "مستكشف الملفات",
            filesDescription: "افتح ملفات مشروعك واحفظ تعديلاتك.",
            filePath: "مسار الملف",
            open: "فتح",
            new: "ملف جديد",
            chooseProjectFolder: "اختيار مجلد المشروع",
            createFolder: "مجلد جديد",
            save: "حفظ",
            saveAs: "حفظ باسم",
            editorStatus: "حالة المحرر",
            terminalTitle: "الطرفية",
            terminalDescription: "نفّذ أوامر Linux داخل بيئة Termux.",
            terminalStop: "إيقاف",
            terminalRun: "تشغيل",
            terminalReady: "جاهز لاستقبال الأوامر",
            terminalNote: "لم نربط تنفيذ أوامر النظام بعد.",
            settingsTitle: "الإعدادات",
            settingsDescription: "إعدادات واجهة LOKA Fusion."
        },
        en: {
            welcome: "Welcome to LOKA Fusion",
            subtitle: "Your development environment in one place.",
            home: "Home",
            files: "Files",
            editor: "Editor",
            terminal: "Terminal",
            filesTitle: "Project Explorer",
            filesDescription: "Open project files and save your changes.",
            filePath: "File path",
            open: "Open",
            new: "New file",
            chooseProjectFolder: "Choose project folder",
            createFolder: "New folder",
            save: "Save",
            saveAs: "Save As",
            editorStatus: "Editor status",
            terminalTitle: "Terminal",
            terminalDescription: "Run Linux commands in your Termux environment.",
            terminalStop: "Stop",
            terminalRun: "Run",
            terminalReady: "Ready for commands",
            terminalNote: "System command execution is not connected yet.",
            settingsTitle: "Settings",
            settingsDescription: "LOKA Fusion interface settings."
        }
    };

    let language = "ar";

    function setLanguage(nextLanguage) {
        language = nextLanguage;

        document.documentElement.lang = language;
        document.documentElement.dir =
            language === "ar" ? "rtl" : "ltr";

        document.querySelectorAll("[data-i18n]").forEach(element => {
            const key = element.dataset.i18n;
            const value = translations[language][key];

            if (value) {
                element.textContent = value;
            }
        });

        const toggle = document.getElementById("language-toggle");
        if (toggle) {
            toggle.textContent = language === "ar" ? "EN" : "عربي";
        }

        editor.renderStatus(editor.state?.status);
    }

    function toggleLanguage() {
        setLanguage(language === "ar" ? "en" : "ar");
    }

    document.getElementById("language-toggle")
        ?.addEventListener("click", toggleLanguage);

    document.getElementById("settings-language")
        ?.addEventListener("click", toggleLanguage);

    document.getElementById("settings-button")
        ?.addEventListener("click", () => showScreen("settings"));

    const input = document.getElementById("code-input");
    const status = document.getElementById("editor-status");
    const message = document.getElementById("file-message");
    const pathInput = document.getElementById("file-path");
    let currentOpenFilePath = null;

    const editor = new window.LokaEditor(window.LokaAPI);
    const gutter = document.getElementById("editor-gutter");
    editor.attach(input, status, gutter);

    let activeLokaDialogClose = null;

    function showLokaDialog(options) {
        if (activeLokaDialogClose) activeLokaDialogClose();

        return new Promise(resolve => {
            const previousFocus = document.activeElement;
            const isArabic = language === "ar";
            const overlay = document.createElement("div");
            overlay.className = "loka-dialog-backdrop";
            overlay.dir = isArabic ? "rtl" : "ltr";

            const panel = document.createElement("section");
            panel.className = "loka-dialog";
            panel.setAttribute("role", "dialog");
            panel.setAttribute("aria-modal", "true");
            panel.setAttribute("aria-labelledby", "loka-dialog-title");
            panel.setAttribute("aria-describedby", "loka-dialog-message");

            const heading = document.createElement("h2");
            heading.id = "loka-dialog-title";
            heading.className = "loka-dialog-title";
            heading.textContent = options.title;

            const messageText = document.createElement("p");
            messageText.id = "loka-dialog-message";
            messageText.className = "loka-dialog-message";
            messageText.textContent = options.message;

            const form = document.createElement("form");
            form.className = "loka-dialog-form";
            form.noValidate = true;

            let field = null;
            if (options.input) {
                const fieldLabel = document.createElement("label");
                fieldLabel.className = "loka-dialog-label";
                fieldLabel.textContent = options.inputLabel || "";
                field = document.createElement("input");
                field.className = "loka-dialog-input";
                field.type = "text";
                field.value = options.inputValue || "";
                field.placeholder = options.placeholder || "";
                field.autocomplete = "off";
                field.spellcheck = false;
                field.dir = "auto";
                field.setAttribute("aria-label", options.inputLabel || options.title);
                fieldLabel.appendChild(field);
                form.appendChild(fieldLabel);
            }

            const actions = document.createElement("div");
            actions.className = "loka-dialog-actions";

            const cancelButton = document.createElement("button");
            cancelButton.type = "button";
            cancelButton.className = "loka-dialog-button loka-dialog-cancel";
            cancelButton.textContent = "×";
            cancelButton.title = isArabic ? "إلغاء" : "Cancel";
            cancelButton.setAttribute("aria-label", cancelButton.title);

            const confirmButton = document.createElement("button");
            confirmButton.type = "submit";
            confirmButton.className = "loka-dialog-button loka-dialog-confirm";
            if (options.danger) confirmButton.classList.add("is-danger");
            confirmButton.textContent = options.confirmIcon || "✓";
            confirmButton.title = options.confirmLabel || (isArabic ? "تأكيد" : "Confirm");
            confirmButton.setAttribute("aria-label", confirmButton.title);

            actions.append(cancelButton, confirmButton);
            form.appendChild(actions);
            panel.append(heading, messageText, form);
            overlay.appendChild(panel);

            let settled = false;
            const finish = confirmed => {
                if (settled) return;
                settled = true;
                document.removeEventListener("keydown", onKeyDown, true);
                overlay.remove();
                if (activeLokaDialogClose === closeDialog) activeLokaDialogClose = null;
                if (previousFocus && typeof previousFocus.focus === "function") {
                    previousFocus.focus();
                }
                resolve({ confirmed, value: field ? field.value : "" });
            };
            const closeDialog = () => finish(false);
            const onKeyDown = event => {
                if (event.key === "Escape") {
                    event.preventDefault();
                    finish(false);
                    return;
                }
                if (event.key === "Tab") {
                    const focusable = field
                        ? [field, cancelButton, confirmButton]
                        : [cancelButton, confirmButton];
                    const first = focusable[0];
                    const last = focusable[focusable.length - 1];
                    if (event.shiftKey && document.activeElement === first) {
                        event.preventDefault();
                        last.focus();
                    } else if (!event.shiftKey && document.activeElement === last) {
                        event.preventDefault();
                        first.focus();
                    }
                }
            };

            cancelButton.addEventListener("click", closeDialog);
            form.addEventListener("submit", event => {
                event.preventDefault();
                if (field && !field.value.trim()) {
                    field.focus();
                    return;
                }
                finish(true);
            });
            overlay.addEventListener("click", event => {
                if (event.target === overlay) closeDialog();
            });
            document.addEventListener("keydown", onKeyDown, true);
            activeLokaDialogClose = closeDialog;
            document.body.appendChild(overlay);
            if (field) {
                field.focus();
                field.select();
            } else {
                confirmButton.focus();
            }
        });
    }

    async function confirmDiscardUnsavedChanges() {
        if (input.value === editor.savedText) return true;
        const result = await showLokaDialog({
            title: language === "ar" ? "تعديلات غير محفوظة" : "Unsaved changes",
            message: language === "ar"
                ? "لديك تعديلات لم تحفظها. هل تريد المتابعة والتخلص منها؟"
                : "You have unsaved changes. Continue and discard them?",
            confirmLabel: language === "ar" ? "متابعة دون حفظ" : "Discard changes",
            confirmIcon: "↪",
            danger: true
        });
        return result.confirmed;
    }

    // LOKA Fusion: direct Python execution
    const pythonRunButton = document.createElement("button");
    pythonRunButton.id = "python-run";
    pythonRunButton.type = "button";
    pythonRunButton.textContent = "▶ تشغيل";
    pythonRunButton.setAttribute("aria-label", "Run Python code");
    editorControls.appendChild(pythonRunButton);

    const editorContainer = document.querySelector("#editor .editor-container");
    if (!editorContainer) {
        throw new Error("Editor container is missing");
    }

    const pythonOutputPanel = document.createElement("section");
    pythonOutputPanel.className = "python-output-panel is-collapsed";

    const pythonOutputHeader = document.createElement("div");
    pythonOutputHeader.className = "python-output-header";

    const pythonOutputTitle = document.createElement("button");
    pythonOutputTitle.className = "python-output-title";
    pythonOutputTitle.type = "button";
    pythonOutputTitle.textContent = "مخرجات Python";
    pythonOutputTitle.setAttribute("aria-expanded", "false");

    const pythonOutputClear = document.createElement("button");
    pythonOutputClear.className = "python-output-clear";
    pythonOutputClear.type = "button";
    pythonOutputClear.textContent = "مسح";
    pythonOutputClear.setAttribute("aria-label", "مسح نتائج Python");

    const pythonOutputDragHandle = document.createElement("div");
    pythonOutputDragHandle.className = "python-output-drag-handle";
    pythonOutputDragHandle.setAttribute("role", "separator");
    pythonOutputDragHandle.setAttribute("aria-label", "اسحب لتغيير ارتفاع لوحة النتائج");

    pythonOutputHeader.append(
        pythonOutputDragHandle,
        pythonOutputTitle,
        pythonOutputClear
    );

    const pythonOutput = document.createElement("pre");
    pythonOutput.id = "python-output";
    pythonOutput.className = "python-output";
    pythonOutput.textContent = "Ready to run Python code.";

    pythonOutputPanel.append(pythonOutputHeader, pythonOutput);

    const pythonOutputPanelScreen = document.getElementById("editor");
    if (!pythonOutputPanelScreen) {
        throw new Error("Editor screen is missing");
    }
    pythonOutputPanelScreen.appendChild(pythonOutputPanel);

    pythonOutputTitle.addEventListener("click", () => {
        const expanded = !pythonOutputPanel.classList.contains("is-expanded");

        pythonOutputPanel.style.height = "";
        pythonOutputPanel.classList.toggle("is-expanded", expanded);
        pythonOutputPanel.classList.toggle("is-collapsed", !expanded);
        pythonOutputTitle.setAttribute("aria-expanded", String(expanded));
    });

    pythonOutputClear.addEventListener("click", () => {
        pythonOutput.textContent = "لا توجد نتائج بعد.";
    });

    let pythonOutputDragStartY = 0;
    let pythonOutputDragStartHeight = 0;

    pythonOutputDragHandle.addEventListener("pointerdown", (event) => {
        event.preventDefault();

        pythonOutputDragStartY = event.clientY;
        pythonOutputDragStartHeight =
            pythonOutputPanel.getBoundingClientRect().height;

        pythonOutputPanel.style.transition = "none";
        pythonOutputDragHandle.setPointerCapture(event.pointerId);
    });

    pythonOutputDragHandle.addEventListener("pointermove", (event) => {
        if (!pythonOutputDragHandle.hasPointerCapture(event.pointerId)) {
            return;
        }

        const movement = pythonOutputDragStartY - event.clientY;
        const maximumHeight = Math.min(
            Math.round(window.innerHeight * 0.65),
            520
        );

        const newHeight = Math.max(
            46,
            Math.min(maximumHeight, pythonOutputDragStartHeight + movement)
        );

        pythonOutputPanel.style.height = newHeight + "px";

        const expanded = newHeight > 70;
        pythonOutputPanel.classList.toggle("is-expanded", expanded);
        pythonOutputPanel.classList.toggle("is-collapsed", !expanded);
        pythonOutputTitle.setAttribute("aria-expanded", String(expanded));
    });

    function finishPythonOutputDrag(event) {
        if (!pythonOutputDragHandle.hasPointerCapture(event.pointerId)) {
            return;
        }

        pythonOutputDragHandle.releasePointerCapture(event.pointerId);
        pythonOutputPanel.style.transition = "";

        const currentHeight =
            pythonOutputPanel.getBoundingClientRect().height;

        if (currentHeight <= 70) {
            pythonOutputPanel.style.height = "46px";
            pythonOutputPanel.classList.remove("is-expanded");
            pythonOutputPanel.classList.add("is-collapsed");
            pythonOutputTitle.setAttribute("aria-expanded", "false");
        } else {
            pythonOutputPanel.classList.add("is-expanded");
            pythonOutputPanel.classList.remove("is-collapsed");
            pythonOutputTitle.setAttribute("aria-expanded", "true");
        }
    }

    pythonOutputDragHandle.addEventListener(
        "pointerup",
        finishPythonOutputDrag
    );
    pythonOutputDragHandle.addEventListener(
        "pointercancel",
        finishPythonOutputDrag
    );

    pythonRunButton.addEventListener("click", () => {
        const bridge = window.LokaAndroid;

        if (!bridge || typeof bridge.runPython !== "function") {
            pythonOutput.textContent =
                "Error: Android Python bridge is unavailable.";
            return;
        }

        pythonRunButton.disabled = true;
        pythonOutput.textContent = "Running Python...";

        try {
            const result = bridge.runPython(input.value);
            pythonOutput.textContent = String(result ?? "");
        } catch (error) {
            pythonOutput.textContent =
                "Python error: " + (error.message || String(error));
        } finally {
            pythonRunButton.disabled = false;
        }
    });


    async function runAction(action, successMessage) {
        try {
            const result = await action();

            if (result && result.text !== undefined) {
                editor.applyState(result);
            }

            if (successMessage) {
                message.textContent = successMessage;
            }

            return result;
        } catch (error) {
            const target = message || status;
            target.textContent = `Error: ${error.message}`;
            throw error;
        }
    }


    const terminalForm = document.getElementById("terminal-form");
    const terminalInput = document.getElementById("terminal-command");
    const terminalOutput = document.getElementById("terminal-output");
    const terminalStatus = document.getElementById("terminal-status");
    const terminalCwd = document.getElementById("terminal-cwd");
    const terminalRunButton = document.getElementById("terminal-run");
    const terminalStopButton = document.getElementById("terminal-stop");

    let terminalRunning = false;

    function appendTerminalText(parent, className, value) {
        if (!value) return;
        const element = document.createElement("div");
        element.className = className;
        element.textContent = value;
        parent.appendChild(element);
    }

    function appendTerminalEntry(command, result = null, error = null) {
        const entry = document.createElement("div");
        entry.className = "terminal-entry";

        appendTerminalText(entry, "terminal-command", "$ " + command);

        if (result) {
            appendTerminalText(entry, "terminal-result", result.stdout);
            appendTerminalText(entry, "terminal-error", result.stderr);

            if (result.returncode !== 0) {
                appendTerminalText(
                    entry,
                    "terminal-error",
                    "[exit code: " + result.returncode + "]"
                );
            }
        }

        if (error) {
            appendTerminalText(entry, "terminal-error", error);
        }

        terminalOutput.appendChild(entry);
        terminalOutput.scrollTop = terminalOutput.scrollHeight;
    }

    function setTerminalRunning(running) {
        terminalRunning = running;
        terminalInput.disabled = running;
        terminalRunButton.disabled = running;
        terminalStopButton.disabled = !running;
    }

    if (terminalForm) {
        terminalForm.addEventListener("submit", async event => {
            event.preventDefault();

            const command = terminalInput.value.trim();
            if (!command || terminalRunning) return;

            if (command === "clear") {
                terminalOutput.replaceChildren();
            }

            appendTerminalEntry(command);
            terminalInput.value = "";
            setTerminalRunning(true);

            terminalStatus.textContent =
                language === "ar" ? "جارٍ تنفيذ الأمر..." : "Running command...";

            try {
                const result = await window.LokaAPI.runTerminal(command, 30);

                if (result.cwd) {
                    terminalCwd.textContent = result.cwd;
                }

                const lastEntry = terminalOutput.lastElementChild;
                if (lastEntry) {
                    if (result.stdout) {
                        appendTerminalText(lastEntry, "terminal-result", result.stdout);
                    }
                    if (result.stderr) {
                        appendTerminalText(lastEntry, "terminal-error", result.stderr);
                    }
                    if (result.returncode !== 0) {
                        appendTerminalText(
                            lastEntry,
                            "terminal-error",
                            "[exit code: " + result.returncode + "]"
                        );
                    }
                }

                terminalStatus.textContent = result.timed_out
                    ? (language === "ar" ? "انتهت مهلة التنفيذ" : "Command timed out")
                    : (result.success
                        ? (language === "ar" ? "اكتمل التنفيذ" : "Command completed")
                        : (language === "ar" ? "انتهى الأمر بخطأ" : "Command failed"));
            } catch (error) {
                appendTerminalEntry("", null, error.message);
                terminalStatus.textContent =
                    language === "ar" ? "تعذر تنفيذ الأمر" : "Command failed";
            } finally {
                setTerminalRunning(false);
                terminalInput.focus();
            }
        });
    }

    if (terminalStopButton) {
        terminalStopButton.addEventListener("click", async () => {
            if (!terminalRunning) return;

            terminalStopButton.disabled = true;
            terminalStatus.textContent =
                language === "ar" ? "جارٍ طلب إيقاف الأمر..." : "Requesting command stop...";

            try {
                const result = await window.LokaAPI.stopTerminal();

                terminalStatus.textContent = result.stopped
                    ? (language === "ar" ? "تم إيقاف الأمر" : "Command stopped")
                    : (language === "ar" ? "لا يوجد أمر جارٍ إيقافه" : "No running command");
            } catch (error) {
                terminalStatus.textContent = error.message;
            }
        });
    }

    document.getElementById("open-file")
        .addEventListener("click", async () => {
            const path = pathInput.value.trim();

            if (!path) {
                message.textContent = "Enter a file path first.";
                return;
            }

            if (!(await confirmDiscardUnsavedChanges())) return;

            try {
                const result = await runAction(
                    () => window.LokaAPI.openFile(path),
                    "File opened"
                );

                currentOpenFilePath = result.path || path;
                pathInput.value = currentOpenFilePath;
                document.querySelector(".editor-file-name").textContent =
                    currentOpenFilePath;

                showScreen("editor");
                input.focus();
                return result;
            } catch (_) {
                // Error is displayed by runAction.
            }
        });

    document.getElementById("save-file")
        .addEventListener("click", async () => {
            try {
                const targetPath = currentOpenFilePath || pathInput.value.trim();
                if (!targetPath) {
                    message.textContent = language === "ar"
                        ? "اكتب اسم الملف أو مساره أولاً."
                        : "Enter a file name or path first.";
                    pathInput.focus();
                    return;
                }

                const result = await runAction(
                    () => window.LokaAPI.saveFile(targetPath, input.value),
                    "File saved"
                );

                if (result.saved_path) {
                    currentOpenFilePath = result.saved_path;
                    pathInput.value = result.saved_path;
                    document.querySelector(".editor-file-name").textContent =
                        result.saved_path;
                    editor.markSaved();
                    await loadFileDirectory(currentDirectory);
                }
            } catch (_) {
                // Error is displayed by runAction.
            }
        });

    saveAsButton.addEventListener("click", async () => {
        const targetPath = pathInput.value.trim();
        if (!targetPath) {
            message.textContent = language === "ar"
                ? "اكتب الاسم أو المسار الجديد في حقل مسار الملف."
                : "Enter the new name or path in the file path field.";
            pathInput.focus();
            return;
        }

        try {
            const result = await runAction(
                () => window.LokaAPI.saveFileAs(targetPath, input.value),
                "File saved as a new copy"
            );
            currentOpenFilePath = result.saved_path;
            pathInput.value = result.saved_path;
            document.querySelector(".editor-file-name").textContent = result.saved_path;
            editor.markSaved();
            await loadFileDirectory(currentDirectory);
        } catch (_) {
            // The error is displayed by runAction; an existing destination is never overwritten.
        }
    });

    document.getElementById("new-file")
        .addEventListener("click", async () => {
            const newPath = pathInput.value.trim();
            if (!newPath) {
                message.textContent = language === "ar"
                    ? "اكتب اسم الملف أو مساره أولاً."
                    : "Enter a file name or path first.";
                pathInput.focus();
                return;
            }

            if (!(await confirmDiscardUnsavedChanges())) return;

            try {
                const result = await runAction(
                    () => window.LokaAPI.newFile(newPath, false),
                    language === "ar" ? "تم إنشاء الملف" : "File created"
                );

                currentOpenFilePath = result.saved_path || newPath;
                pathInput.value = currentOpenFilePath;
                document.querySelector(".editor-file-name").textContent =
                    currentOpenFilePath;
                editor.applyState({text: "", cursor: 0});
                await loadFileDirectory(currentDirectory);
                showScreen("editor");
                input.focus();
            } catch (_) {
                // The file is not opened unless creation succeeds.
            }
        });


    document.getElementById("create-folder")
        .addEventListener("click", async () => {
            const folderPath = pathInput.value.trim();
            if (!folderPath) {
                message.textContent = language === "ar"
                    ? "اكتب اسم المجلد أو مساره أولاً."
                    : "Enter a folder name or path first.";
                pathInput.focus();
                return;
            }

            try {
                await runAction(
                    () => window.LokaAPI.createDirectory(folderPath),
                    language === "ar" ? "تم إنشاء المجلد" : "Folder created"
                );
                await loadFileDirectory(currentDirectory);
            } catch (_) {
                // Error is displayed by runAction.
            }
        });

    // Android Storage Access Framework: project folder selection test.
    const chooseProjectFolderButton =
        document.getElementById("choose-project-folder");

    window.onLokaFolderPicked = async (result) => {
        if (chooseProjectFolderButton) {
            chooseProjectFolderButton.disabled = false;
        }

        if (!result || result.success !== true) {
            message.textContent = result?.cancelled
                ? (language === "ar" ? "تم إلغاء اختيار المجلد." : "Folder selection cancelled.")
                : (language === "ar"
                    ? "تعذر اختيار المجلد. حاول مرة أخرى."
                    : "Could not select the folder. Please try again.");
            return;
        }

        try {
            const savedResult = JSON.parse(
                window.LokaAndroid.getSelectedProjectFolder()
            );

            const sameUri = !result.uri || result.uri === savedResult.uri;
            const verified = savedResult.success === true &&
                typeof savedResult.uri === "string" &&
                savedResult.uri.length > 0 && sameUri;

            message.textContent = verified
                ? (language === "ar"
                    ? "تم اختيار مجلد المشروع وربطه بمستكشف الملفات."
                    : "Project folder selected and connected to the file explorer.")
                : (language === "ar"
                    ? "لم نتمكن من التحقق من حفظ صلاحية المجلد."
                    : "Could not verify the saved folder permission.");

            if (verified) {
                currentOpenFilePath = null;
                pathInput.value = "";
                await loadFileDirectory(".");
            }
        } catch (error) {
            message.textContent = (language === "ar"
                ? "حدث خطأ أثناء التحقق: "
                : "Verification error: ") + error.message;
        }
    };

    chooseProjectFolderButton?.addEventListener("click", () => {
        const bridge = window.LokaAndroid;

        if (!bridge ||
            typeof bridge.chooseProjectFolder !== "function" ||
            typeof bridge.getSelectedProjectFolder !== "function") {
            message.textContent = language === "ar"
                ? "جسر Android غير متاح في هذا الإصدار."
                : "Android folder bridge is unavailable in this build.";
            return;
        }

        chooseProjectFolderButton.disabled = true;
        message.textContent = language === "ar"
            ? "جارٍ فتح نافذة اختيار المجلد..."
            : "Opening folder picker...";

        try {
            const request = JSON.parse(bridge.chooseProjectFolder());

            if (request.success !== true || request.pending !== true) {
                chooseProjectFolderButton.disabled = false;
                message.textContent = request.message || (language === "ar"
                    ? "تعذر فتح نافذة اختيار المجلد."
                    : "Could not open the folder picker.");
            }
        } catch (error) {
            chooseProjectFolderButton.disabled = false;
            message.textContent = (language === "ar"
                ? "حدث خطأ: "
                : "Error: ") + error.message;
        }
    });

/* LOKA REAL FILE EXPLORER */
let currentDirectory = ".";
let activeFileEntryMenu = null;

/* LOKA FILE TRANSFER — multi-select, clipboard, copy / cut / paste */
const fileActionBar = document.getElementById("file-action-bar");
let selectionMode = false;
const selectedEntries = new Map();
let fileClipboard = null;
let transferInProgress = false;

function fileIcon(name) {
    const shapes = {
        copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
        cut: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12"/>',
        paste: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>',
        select: '<path d="m9 11 3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
        close: '<path d="M18 6 6 18M6 6l12 12"/>'
    };
    return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" ' +
        'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ' +
        'focusable="false">' + (shapes[name] || "") + '</svg>';
}

function entryRef(entry) {
    return {path: entry.path, name: entry.name, is_directory: !!entry.is_directory};
}

function refreshSelectionMarks() {
    const cutEntries = fileClipboard && fileClipboard.operation === "cut"
        ? fileClipboard.entries : [];
    document.querySelectorAll("#file-tree .file-tree-item[data-path]").forEach(button => {
        const path = button.dataset.path;
        const selected = selectedEntries.has(path);
        button.classList.toggle("is-selected", selected);
        button.classList.toggle("is-cut", cutEntries.some(
            item => path === item.path || path.startsWith(item.path + "/")
        ));
        const box = button.querySelector(".file-select-box");
        if (box) box.setAttribute("aria-checked", String(selected));
    });
}

function setSelectionMode(enabled) {
    selectionMode = enabled;
    if (!enabled) selectedEntries.clear();
    const tree = document.getElementById("file-tree");
    if (tree) tree.classList.toggle("is-selecting", selectionMode);
    refreshSelectionMarks();
    updateFileActionBar();
}

function toggleEntrySelection(entry) {
    if (selectedEntries.has(entry.path)) {
        selectedEntries.delete(entry.path);
    } else {
        selectedEntries.set(entry.path, entryRef(entry));
    }
    refreshSelectionMarks();
    updateFileActionBar();
}

function setFileClipboard(operation, entries) {
    if (!entries || entries.length === 0) return;
    fileClipboard = {operation, entries: entries.map(entryRef)};
    message.textContent = language === "ar"
        ? (operation === "cut" ? "تم قص " : "تم نسخ ") + entries.length + " — اختر مكان اللصق"
        : (operation === "cut" ? "Cut " : "Copied ") + entries.length + " — choose where to paste";
    setSelectionMode(false);
}

function clearFileClipboard() {
    fileClipboard = null;
    setSelectionMode(false);
}

function updateFileActionBar() {
    if (!fileActionBar) return;
    const visible = selectionMode || !!fileClipboard;
    fileActionBar.hidden = !visible;
    fileActionBar.replaceChildren();
    if (!visible) return;

    const ar = language === "ar";
    const addButton = (icon, label, disabled, onClick) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "file-action-btn";
        button.innerHTML = fileIcon(icon);
        button.title = label;
        button.setAttribute("aria-label", label);
        button.disabled = !!disabled || transferInProgress;
        button.addEventListener("click", onClick);
        fileActionBar.appendChild(button);
    };

    if (selectionMode) {
        const count = document.createElement("span");
        count.className = "file-action-count";
        count.textContent = String(selectedEntries.size);
        count.setAttribute("aria-label", ar ? "عدد العناصر المحددة" : "Selected items");
        fileActionBar.appendChild(count);
        addButton("copy", ar ? "نسخ" : "Copy", selectedEntries.size === 0,
            () => setFileClipboard("copy", Array.from(selectedEntries.values())));
        addButton("cut", ar ? "قص" : "Cut", selectedEntries.size === 0,
            () => setFileClipboard("cut", Array.from(selectedEntries.values())));
    }

    if (fileClipboard) {
        const chip = document.createElement("span");
        chip.className = "file-action-chip";
        chip.innerHTML = fileIcon(fileClipboard.operation === "cut" ? "cut" : "copy");
        chip.append(String(fileClipboard.entries.length));
        chip.title = ar ? "الحافظة" : "Clipboard";
        fileActionBar.appendChild(chip);
        addButton("paste", ar ? "لصق هنا" : "Paste here", false,
            () => pasteFileClipboard(currentDirectory));
    }

    addButton("close", ar ? "إغلاق وإلغاء الحافظة" : "Close and clear clipboard", false,
        () => clearFileClipboard());
}

function remapOpenFilePath(oldPath, newPath) {
    if (!currentOpenFilePath) return;
    if (currentOpenFilePath === oldPath || currentOpenFilePath.startsWith(oldPath + "/")) {
        currentOpenFilePath = newPath + currentOpenFilePath.slice(oldPath.length);
        pathInput.value = currentOpenFilePath;
        const title = document.querySelector(".editor-file-name");
        if (title) {
            title.textContent = currentOpenFilePath;
            title.title = currentOpenFilePath;
        }
    }
}

function createTransferView(operation) {
    const ar = language === "ar";
    const overlay = document.createElement("div");
    overlay.className = "loka-dialog-backdrop";
    overlay.dir = ar ? "rtl" : "ltr";

    const panel = document.createElement("section");
    panel.className = "loka-dialog file-transfer-dialog";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    panel.setAttribute("aria-live", "polite");

    const title = document.createElement("h2");
    title.className = "loka-dialog-title";
    title.textContent = operation === "move"
        ? (ar ? "جارٍ نقل العناصر" : "Moving items")
        : (ar ? "جارٍ نسخ العناصر" : "Copying items");

    const current = document.createElement("p");
    current.className = "loka-dialog-message file-transfer-current";
    current.dir = "auto";

    const bar = document.createElement("div");
    bar.className = "file-transfer-bar";
    bar.setAttribute("role", "progressbar");
    bar.setAttribute("aria-valuemin", "0");
    bar.setAttribute("aria-valuemax", "100");
    bar.setAttribute("aria-valuenow", "0");
    const fill = document.createElement("div");
    fill.className = "file-transfer-fill";
    bar.appendChild(fill);

    const stats = document.createElement("p");
    stats.className = "file-transfer-stats";

    const actions = document.createElement("div");
    actions.className = "loka-dialog-actions";
    const cancelButton = document.createElement("button");
    cancelButton.type = "button";
    cancelButton.className = "loka-dialog-button loka-dialog-cancel";
    cancelButton.textContent = "×";
    cancelButton.title = ar ? "إلغاء العملية" : "Cancel transfer";
    cancelButton.setAttribute("aria-label", cancelButton.title);
    actions.appendChild(cancelButton);

    panel.append(title, current, bar, stats, actions);
    overlay.appendChild(panel);
    document.body.appendChild(overlay);

    const phaseLabels = ar
        ? {scanning: "فحص العناصر", copying: "نسخ الملفات", verifying: "التحقق من الملفات", removing: "إكمال النقل"}
        : {scanning: "Scanning", copying: "Copying files", verifying: "Verifying files", removing: "Finishing move"};

    return {
        attach(jobId) {
            cancelButton.addEventListener("click", async () => {
                cancelButton.disabled = true;
                try {
                    await window.LokaAPI.cancelTransfer(jobId);
                } catch (_) {
                    // The status poll reports the final state.
                }
            });
        },
        update(status) {
            const percent = Math.round((status.progress || 0) * 100);
            fill.style.width = percent + "%";
            bar.setAttribute("aria-valuenow", String(percent));
            current.textContent = status.current || "";
            const phase = status.cancel_requested
                ? (ar ? "جارٍ الإلغاء…" : "Cancelling…")
                : (phaseLabels[status.phase] || "");
            stats.textContent = phase + " · " + (status.done_files || 0) + "/" +
                (status.total_files || 0) + " · " + percent + "%";
            if (status.cancel_requested) cancelButton.disabled = true;
        },
        close() {
            overlay.remove();
        }
    };
}

async function runFileTransfer(operation, entries, destination, resumeStatus = null) {
    if (transferInProgress) return;
    transferInProgress = true;
    updateFileActionBar();
    const ar = language === "ar";
    const view = createTransferView(operation);
    let finalStatus = null;

    try {
        let status = resumeStatus;
        if (!status) {
            status = await window.LokaAPI.startTransfer(
                operation,
                entries.map(item => item.path),
                destination === "." ? "" : destination
            );
        }
        view.attach(status.job_id);
        while (true) {
            view.update(status);
            if (status.state === "done" || status.state === "cancelled" || status.state === "failed") break;
            await new Promise(resolve => window.setTimeout(resolve, 350));
            status = await window.LokaAPI.getTransferStatus(status.job_id);
        }
        finalStatus = status;
    } catch (error) {
        view.close();
        transferInProgress = false;
        updateFileActionBar();
        message.textContent = (ar ? "تعذر تنفيذ العملية: " : "Transfer error: ") +
            (error.message || String(error));
        try { await loadFileDirectory(currentDirectory); } catch (_) { /* shown by loader */ }
        return;
    }

    view.close();
    transferInProgress = false;
    await finishFileTransfer(operation, finalStatus);
}

async function finishFileTransfer(operation, status) {
    const ar = language === "ar";
    const results = Array.isArray(status.results) ? status.results : [];
    const byStatus = name => results.filter(item => item.status === name);
    const done = byStatus("done");
    const failed = byStatus("failed");
    const cancelled = byStatus("cancelled");
    const leftovers = results.filter(item => Array.isArray(item.leftover) && item.leftover.length > 0);
    const baseName = path => String(path).split("/").pop();

    if (operation === "move") {
        for (const item of done) {
            if (item.source_removed && item.dest_path) remapOpenFilePath(item.source, item.dest_path);
        }
        if (fileClipboard && fileClipboard.operation === "cut") {
            const doneSources = new Set(done.map(item => item.source));
            const remaining = fileClipboard.entries.filter(item => !doneSources.has(item.path));
            fileClipboard = remaining.length > 0 ? {operation: "cut", entries: remaining} : null;
        }
    }
    setSelectionMode(false);

    const verb = operation === "move"
        ? (ar ? "نقل" : "moved") : (ar ? "نسخ" : "copied");
    const issues = failed.length > 0 || cancelled.length > 0 || leftovers.length > 0 ||
        status.state === "failed" || status.state === "cancelled";

    if (status.state === "failed" && done.length === 0) {
        message.textContent = (ar ? "فشلت العملية: " : "Transfer failed: ") + (status.message || "");
    } else if (status.state === "cancelled") {
        message.textContent = ar
            ? `أُلغيت العملية. اكتمل ${done.length} عنصر، ولم يتغير المصدر في الباقي.`
            : `Transfer cancelled. ${done.length} item(s) completed; the rest were left unchanged.`;
    } else {
        message.textContent = ar
            ? `تم ${verb} ${done.length} عنصر بعد التحقق.`
            : `${done.length} item(s) ${verb} and verified.`;
    }

    try { await loadFileDirectory(currentDirectory); } catch (_) { /* shown by loader */ }

    if (issues) {
        const lines = [];
        for (const item of failed.concat(cancelled).slice(0, 6)) {
            lines.push("• " + baseName(item.source) + ": " + item.message);
        }
        for (const item of leftovers.slice(0, 4)) {
            lines.push("• " + baseName(item.source) + ": " +
                (ar ? "بقيت عناصر في المصدر لأنها تغيّرت أو تعذر حذفها." : "some source items were kept (changed or not deletable)."));
        }
        if (status.state === "failed" && status.message) lines.push("• " + status.message);
        if (lines.length > 0) {
            await showLokaDialog({
                title: ar ? "اكتملت العملية مع ملاحظات" : "Transfer finished with notes",
                message: lines.join("\n") + "\n" + (ar
                    ? "لم يُحذف أي مصدر قبل التحقق من نسخته."
                    : "No source was deleted before its copy was verified."),
                confirmLabel: ar ? "موافق" : "OK",
                confirmIcon: "✓"
            });
        }
    }
}

async function pasteFileClipboard(destination) {
    if (!fileClipboard || transferInProgress) return;
    const operation = fileClipboard.operation === "cut" ? "move" : "copy";
    await runFileTransfer(operation, fileClipboard.entries.slice(), destination);
}

async function attachActiveFileTransfer() {
    try {
        const status = await window.LokaAPI.getActiveTransfer();
        if (status && status.active === true) {
            await runFileTransfer(status.operation, [], "", status);
        }
    } catch (_) {
        // No running transfer, or the Android bridge is unavailable.
    }
}

function closeFileEntryMenu() {
    if (activeFileEntryMenu) {
        activeFileEntryMenu.remove();
        activeFileEntryMenu = null;
    }
}

function showFileEntryMenu(entry, anchor) {
    closeFileEntryMenu();

    const menu = document.createElement("div");
    menu.className = "file-entry-menu";
    menu.setAttribute("role", "group");
    menu.setAttribute("aria-label", language === "ar" ? "عمليات العنصر" : "Item actions");

    const actions = [
        {
            icon: "✎",
            label: language === "ar" ? "إعادة تسمية" : "Rename",
            run: async () => {
                const oldName = entry.name;
                const renameDialog = await showLokaDialog({
                    title: language === "ar" ? "إعادة تسمية العنصر" : "Rename item",
                    message: language === "ar"
                        ? "اكتب الاسم الجديد للملف أو المجلد."
                        : "Enter a new name for this file or folder.",
                    input: true,
                    inputLabel: language === "ar" ? "الاسم الجديد" : "New name",
                    inputValue: oldName,
                    confirmLabel: language === "ar" ? "حفظ الاسم" : "Save name",
                    confirmIcon: "✓"
                });
                if (!renameDialog.confirmed) return;
                const newName = renameDialog.value.trim();
                if (!newName || newName === oldName) return;

                try {
                    const result = await runAction(
                        () => window.LokaAPI.renameFile(entry.path, newName),
                        language === "ar" ? "تمت إعادة التسمية" : "Item renamed"
                    );
                    if (currentOpenFilePath && (
                        currentOpenFilePath === entry.path ||
                        currentOpenFilePath.startsWith(entry.path + "/")
                    )) {
                        currentOpenFilePath = result.new_path +
                            currentOpenFilePath.slice(entry.path.length);
                        pathInput.value = currentOpenFilePath;
                        const title = document.querySelector(".editor-file-name");
                        if (title) {
                            title.textContent = currentOpenFilePath;
                            title.title = currentOpenFilePath;
                        }
                    }
                    await loadFileDirectory(currentDirectory);
                } catch (_) {
                    // runAction displays the operation error.
                }
            }
        },
        {
            icon: "⌫",
            label: language === "ar" ? "حذف" : "Delete",
            run: async () => {
                const isOpen = !!currentOpenFilePath && (
                    currentOpenFilePath === entry.path ||
                    currentOpenFilePath.startsWith(entry.path + "/")
                );
                if (isOpen && !(await confirmDiscardUnsavedChanges())) return;

                const description = entry.is_directory
                    ? (language === "ar" ? "المجلد" : "folder")
                    : (language === "ar" ? "الملف" : "file");
                const deleteDialog = await showLokaDialog({
                    title: language === "ar" ? "تأكيد الحذف" : "Confirm deletion",
                    message: language === "ar"
                        ? `هل تريد حذف ${description} «${entry.name}»؟ لا يمكن التراجع عن هذا الإجراء.`
                        : `Delete ${description} “${entry.name}”? This action cannot be undone.`,
                    confirmLabel: language === "ar" ? "حذف نهائي" : "Delete permanently",
                    confirmIcon: "⌫",
                    danger: true
                });
                if (!deleteDialog.confirmed) return;

                try {
                    const result = await runAction(
                        () => window.LokaAPI.deleteFile(entry.path),
                        language === "ar" ? "تم حذف العنصر" : "Item deleted"
                    );
                    if (result.was_open || isOpen) {
                        currentOpenFilePath = null;
                        pathInput.value = "";
                        editor.applyState({text: "", cursor: 0});
                        editor.markSaved();
                        const title = document.querySelector(".editor-file-name");
                        if (title) {
                            title.textContent = language === "ar" ? "لا يوجد ملف مفتوح" : "No file open";
                            title.removeAttribute("title");
                        }
                    }
                    await loadFileDirectory(currentDirectory);
                } catch (_) {
                    // runAction displays the operation error, including non-empty folders.
                }
            }
        }
    ];

    const transferTargets = () => (selectionMode && selectedEntries.has(entry.path))
        ? Array.from(selectedEntries.values())
        : [entryRef(entry)];
    actions.push(
        {
            svg: "select",
            label: language === "ar" ? "تحديد متعدد" : "Select",
            run: async () => {
                if (!selectionMode) setSelectionMode(true);
                toggleEntrySelection(entry);
            }
        },
        {
            svg: "copy",
            label: language === "ar" ? "نسخ" : "Copy",
            run: async () => setFileClipboard("copy", transferTargets())
        },
        {
            svg: "cut",
            label: language === "ar" ? "قص" : "Cut",
            run: async () => setFileClipboard("cut", transferTargets())
        }
    );
    if (entry.is_directory && fileClipboard) {
        actions.push({
            svg: "paste",
            label: language === "ar" ? "لصق داخل المجلد" : "Paste into folder",
            run: async () => pasteFileClipboard(entry.path)
        });
    }

    for (const action of actions) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "file-entry-action";
        if (action.svg) {
            button.innerHTML = fileIcon(action.svg);
        } else {
            button.textContent = action.icon;
        }
        button.title = action.label;
        button.setAttribute("aria-label", action.label);
        button.addEventListener("click", async event => {
            event.stopPropagation();
            closeFileEntryMenu();
            await action.run();
        });
        menu.appendChild(button);
    }

    document.body.appendChild(menu);
    const rect = anchor.getBoundingClientRect();
    const menuWidth = menu.offsetWidth || 112;
    const menuHeight = menu.offsetHeight || 52;
    menu.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - menuWidth - 8))}px`;
    menu.style.top = `${Math.max(8, Math.min(rect.bottom + 4, window.innerHeight - menuHeight - 8))}px`;
    activeFileEntryMenu = menu;
}

document.addEventListener("click", event => {
    if (!activeFileEntryMenu || activeFileEntryMenu.contains(event.target)) return;
    if (event.target.closest?.(".file-tree-item")) return;
    closeFileEntryMenu();
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeFileEntryMenu();
});

async function loadFileDirectory(directory = currentDirectory) {
    const tree = document.getElementById("file-tree");
    const pathLabel = document.getElementById("file-tree-path");

    if (!tree || !pathLabel) {
        console.error("LOKA: File explorer elements not found");
        return;
    }

    tree.textContent = "جارٍ تحميل الملفات...";

    try {
        const result = await window.LokaAPI.listFiles(directory);
        currentDirectory = result.path || ".";
        pathLabel.textContent = currentDirectory;
        tree.replaceChildren();

        function renderEntries(entries, container) {
            if (!entries || entries.length === 0) {
                const empty = document.createElement("p");
                empty.className = "file-tree-loading";
                empty.textContent = "هذا المجلد فارغ";
                container.appendChild(empty);
                return;
            }

            for (const entry of entries) {
                const row = document.createElement("div");
                row.className = "file-tree-node";

                const button = document.createElement("button");
                button.type = "button";
                button.className = "file-tree-item";
                button.setAttribute("role", "treeitem");
                button.dir = "auto";
                button.title = language === "ar"
                    ? "اضغط مطولاً لعمليات الملف أو المجلد"
                    : "Long-press for file or folder actions";
                let longPressTimer = null;
                let suppressClickAfterLongPress = false;
                button.addEventListener("pointerdown", event => {
                    if (event.pointerType !== "touch") return;
                    suppressClickAfterLongPress = false;
                    longPressTimer = window.setTimeout(() => {
                        longPressTimer = null;
                        suppressClickAfterLongPress = true;
                        window.setTimeout(() => {
                            suppressClickAfterLongPress = false;
                        }, 1200);
                        showFileEntryMenu(entry, button);
                    }, 560);
                });
                ["pointerup", "pointercancel", "pointerleave"].forEach(type => {
                    button.addEventListener(type, () => {
                        if (longPressTimer !== null) {
                            window.clearTimeout(longPressTimer);
                            longPressTimer = null;
                        }
                    });
                });
                button.addEventListener("contextmenu", event => {
                    event.preventDefault();
                    event.stopPropagation();
                    showFileEntryMenu(entry, button);
                });
                button.addEventListener("keydown", event => {
                    if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) {
                        event.preventDefault();
                        showFileEntryMenu(entry, button);
                    }
                });

                const icon = document.createElement("span");
                icon.className = entry.is_directory
                    ? "file-tree-icon folder-icon"
                    : "file-tree-icon file-icon";
                icon.setAttribute("aria-hidden", "true");

                const label = document.createElement("span");
                label.className = "file-tree-label";
                label.textContent = entry.name;

                const selectBox = document.createElement("span");
                selectBox.className = "file-select-box";
                selectBox.setAttribute("role", "checkbox");
                selectBox.setAttribute("aria-checked", "false");
                selectBox.setAttribute("aria-label", language === "ar" ? "تحديد العنصر" : "Select item");
                selectBox.addEventListener("pointerdown", event => event.stopPropagation());
                selectBox.addEventListener("click", event => {
                    event.preventDefault();
                    event.stopPropagation();
                    toggleEntrySelection(entry);
                });
                button.dataset.path = entry.path;

                button.append(selectBox, icon, label);
                row.appendChild(button);

                if (entry.is_directory) {
                    button.setAttribute("aria-expanded", "false");

                    const children = document.createElement("div");
                    children.className = "file-tree-children";
                    children.hidden = true;
                    row.appendChild(children);

                    button.addEventListener("click", async event => {
                        if (suppressClickAfterLongPress) {
                            suppressClickAfterLongPress = false;
                            event.preventDefault();
                            return;
                        }
                        closeFileEntryMenu();
                        const opening = children.hidden;
                        children.hidden = !opening;
                        button.setAttribute("aria-expanded", String(opening));

                        if (!opening || children.dataset.loaded === "true") {
                            return;
                        }

                        children.textContent = "جارٍ التحميل...";

                        try {
                            const nested = await window.LokaAPI.listFiles(entry.path);
                            children.replaceChildren();
                            renderEntries(nested.entries, children);
                            children.dataset.loaded = "true";
                            refreshSelectionMarks();
                        } catch (error) {
                            children.textContent =
                                "تعذر تحميل المجلد: " +
                                (error.message || "خطأ غير معروف");
                        }
                    });
                } else {
                    button.addEventListener("click", async event => {
                        if (suppressClickAfterLongPress) {
                            suppressClickAfterLongPress = false;
                            event.preventDefault();
                            return;
                        }
                        closeFileEntryMenu();
                        if (!(await confirmDiscardUnsavedChanges())) return;

                        try {
                            const state = await window.LokaAPI.openFile(entry.path);
                            editor.applyState(state);
                            currentOpenFilePath = state.path || entry.path;
                            pathInput.value = currentOpenFilePath;

                            const fileName = document.querySelector(".editor-file-name");
                            if (fileName) {
                                fileName.textContent = currentOpenFilePath;
                                fileName.title = currentOpenFilePath;
                            }

                            showScreen("editor");
                            closeFileDrawer();
                            input.focus();
                        } catch (error) {
                            editor.showError(error.message || "تعذر فتح الملف");
                        }
                    });
                }

                container.appendChild(row);
            }
        }

        renderEntries(result.entries, tree);
        refreshSelectionMarks();
    } catch (error) {
        tree.textContent = "تعذر تحميل الملفات: " +
            (error.message || "خطأ غير معروف");
        console.error("LOKA file explorer:", error);
    }
}

const fileTreeRefresh = document.getElementById("file-tree-refresh");

if (fileTreeRefresh) {
    fileTreeRefresh.addEventListener("click", () => {
        loadFileDirectory();
    });
}

updateFileActionBar();
attachActiveFileTransfer();


/* LOKA FILE DRAWER CONTROLS */
const pythonOutputScreen = document.getElementById("editor");
const fileSidebarToggle = document.getElementById("file-sidebar-toggle");
const fileSidebarBackdrop = document.getElementById("file-sidebar-backdrop");

const fileSidebar = document.getElementById("editor-file-sidebar");
const fileWorkspace = fileSidebar?.parentElement;

if (fileSidebar && fileWorkspace) {
    const fileSidebarResizeHandle = document.createElement("div");
    fileSidebarResizeHandle.className = "file-sidebar-resize-handle";
    fileSidebarResizeHandle.setAttribute("role", "separator");
    fileSidebarResizeHandle.setAttribute("aria-orientation", "vertical");
    fileSidebarResizeHandle.setAttribute("aria-label", "اسحب لتغيير عرض درج الملفات");
    fileSidebarResizeHandle.setAttribute("tabindex", "0");

    fileWorkspace.appendChild(fileSidebarResizeHandle);

    let resizeStartX = 0;
    let resizeStartWidth = 0;

    function applyFileSidebarWidth(width) {
        const maximumWidth = Math.max(
            0,
            Math.min(Math.round(window.innerWidth * 0.75), 520)
        );

        const newWidth = Math.max(
            0,
            Math.min(maximumWidth, Math.round(width))
        );

        fileSidebar.style.width = newWidth + "px";
        fileSidebar.style.flexBasis = newWidth + "px";
        fileSidebar.style.minWidth = "0";
        fileSidebar.style.maxWidth = newWidth + "px";

        fileWorkspace.classList.toggle(
            "file-sidebar-collapsed",
            newWidth === 0
        );

        fileSidebarResizeHandle.style.right = newWidth + "px";
        fileSidebarResizeHandle.setAttribute(
            "aria-valuenow",
            String(newWidth)
        );

        return newWidth;
    }

    applyFileSidebarWidth(fileSidebar.getBoundingClientRect().width);

    fileSidebarResizeHandle.addEventListener("pointerdown", (event) => {
        if (!event.isPrimary) return;

        event.preventDefault();
        resizeStartX = event.clientX;
        resizeStartWidth = fileSidebar.getBoundingClientRect().width;
        fileSidebarResizeHandle.setPointerCapture(event.pointerId);
    });

    fileSidebarResizeHandle.addEventListener("pointermove", (event) => {
        if (!fileSidebarResizeHandle.hasPointerCapture(event.pointerId)) {
            return;
        }

        const movement = resizeStartX - event.clientX;
        applyFileSidebarWidth(resizeStartWidth + movement);
    });

    function finishFileSidebarResize(event) {
        if (fileSidebarResizeHandle.hasPointerCapture(event.pointerId)) {
            fileSidebarResizeHandle.releasePointerCapture(event.pointerId);
        }
    }

    fileSidebarResizeHandle.addEventListener("pointerup", finishFileSidebarResize);
    fileSidebarResizeHandle.addEventListener("pointercancel", finishFileSidebarResize);

    fileSidebarResizeHandle.addEventListener("keydown", (event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
            return;
        }

        event.preventDefault();

        const currentWidth = fileSidebar.getBoundingClientRect().width;
        const change = event.key === "ArrowLeft" ? 20 : -20;

        applyFileSidebarWidth(currentWidth + change);
    });
}

function closeFileDrawer() {
    pythonOutputScreen?.classList.remove("file-drawer-open");
}

fileSidebarToggle?.addEventListener("click", () => {
    pythonOutputScreen?.classList.toggle("file-drawer-open");
});

fileSidebarBackdrop?.addEventListener("click", closeFileDrawer);

async function initialize() {
        try {
            await window.LokaAPI.health();
            editor.backendConnected = true;
            await editor.refresh();
            await loadFileDirectory('.');

            const terminalState = await window.LokaAPI.getTerminalState();
            if (terminalState.cwd) {
                terminalCwd.textContent = terminalState.cwd;
            }
        } catch (error) {
            editor.backendConnected = false;
            editor.renderStatus(editor.state?.status);
            console.error("LOKA initialization:", error);
        }
    }

    setLanguage("ar");
    initialize();

    window.LokaApp = Object.freeze({
        showScreen,
        toggleLanguage,
        getLanguage: () => language
    });
})();
