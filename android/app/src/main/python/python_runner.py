import contextlib
import io
import traceback

_namespace = {"__name__": "__main__"}

def run(code):
    if not isinstance(code, str):
        return "Error: Python code must be text."

    output = io.StringIO()

    try:
        with contextlib.redirect_stdout(output), contextlib.redirect_stderr(output):
            exec(compile(code, "<loka-editor>", "exec"), _namespace, _namespace)
    except Exception:
        traceback.print_exc(file=output)

    result = output.getvalue()
    return result if result else "Execution completed (no output)."

def reset():
    _namespace.clear()
    _namespace["__name__"] = "__main__"
    return "Python session reset."
