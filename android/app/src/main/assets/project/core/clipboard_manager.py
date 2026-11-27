from core.android_clipboard import AndroidClipboard


class ClipboardManager:
    """Coordinates internal and Android clipboard operations."""

    def __init__(self, android_clipboard=None):
        self.android = android_clipboard or AndroidClipboard()

    def copy_to_system(self, document):
        copied = document.copy()

        if not copied:
            return ""

        self.android.set_text(copied)
        return copied

    def cut_to_system(self, document):
        if not document.has_selection:
            return ""

        copied = document.selected_text

        if not copied:
            return ""

        self.android.set_text(copied)
        return document.cut()

    def paste_internal(self, document):
        return document.paste()

    def paste_from_system(self, document):
        content = self.android.get_text()

        if not content:
            return False

        before = document.text
        document.insert(content)

        return document.text != before
