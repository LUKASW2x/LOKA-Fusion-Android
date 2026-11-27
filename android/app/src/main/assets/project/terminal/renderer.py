from prompt_toolkit.layout import HSplit, Layout
from prompt_toolkit.widgets import TextArea
from prompt_toolkit.layout.containers import Window
from prompt_toolkit.layout.controls import FormattedTextControl
from prompt_toolkit.lexers import PygmentsLexer
from pygments.lexers import PythonLexer


class TerminalRenderer:
    """Renders the LOKA editor inside a terminal interface."""

    def __init__(self, editor):
        self.editor = editor

        self.code_area = TextArea(
            text=editor.text,
            read_only=True,
            focusable=True,
            scrollbar=True,
            wrap_lines=False,
            lexer=PygmentsLexer(PythonLexer),
        )

        self.status_bar = Window(
            content=FormattedTextControl(
                lambda: self.get_status_text()
            ),
            height=1,
        )

        self.layout = Layout(
            HSplit([
                self.code_area,
                self.status_bar,
            ]),
            focused_element=self.code_area,
        )

        self.refresh()

    def get_status_text(self):
        text = self.editor.text
        cursor = self.editor.cursor

        before_cursor = text[:cursor]
        line = before_cursor.count("\\n") + 1
        column = len(before_cursor.rsplit("\\n", 1)[-1]) + 1

        path = self.editor.files.current_path
        filename = path.name if path else "[No Name]"

        modified = " MODIFIED" if self.editor.is_dirty else " SAVED"

        return (
            f" LOKA | {filename} | "
            f"Ln {line}, Col {column} |{modified} "
        )

    def refresh(self):
        from prompt_toolkit.document import Document as PromptDocument

        content = self.editor.text
        position = min(self.editor.cursor, len(content))

        self.code_area.buffer.set_document(
            PromptDocument(
                text=content,
                cursor_position=position,
            ),
            bypass_readonly=True,
        )

        return self.get_status_text()

    def get_layout(self):
        return self.layout
