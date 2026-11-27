from prompt_toolkit.application import Application
from prompt_toolkit.key_binding import KeyBindings
from prompt_toolkit.key_binding import merge_key_bindings

from editor.integration import EditorIntegration
from terminal.renderer import TerminalRenderer
from terminal.keyboard import KeyboardController


class TerminalIDE:
    """Main terminal application for LOKA HYBRID IDE."""

    def __init__(self, text="", android_clipboard=None):
        self.editor = EditorIntegration(
            text=text,
            android_clipboard=android_clipboard,
        )

        self.renderer = TerminalRenderer(self.editor)

        self.keyboard = KeyboardController(
            self.editor,
            self.renderer,
        )

        self.app_bindings = self._create_app_bindings()

        bindings = merge_key_bindings([
            self.keyboard.get_bindings(),
            self.app_bindings,
        ])

        self.application = Application(
            layout=self.renderer.get_layout(),
            key_bindings=bindings,
            full_screen=True,
        )

    def _create_app_bindings(self):
        bindings = KeyBindings()

        @bindings.add("c-q")
        def exit_application(event):
            event.app.exit()

        @bindings.add("c-s")
        def save_file(event):
            if self.editor.files.current_path is not None:
                self.editor.save_file()

            self.renderer.refresh()
            event.app.invalidate()

        return bindings

    def run(self):
        self.renderer.refresh()
        return self.application.run()


def main():
    TerminalIDE().run()


if __name__ == "__main__":
    main()
