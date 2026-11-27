from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from pathlib import Path

from server.editor_service import EditorService
from core.code_updater import LokaCodeUpdater
from server.terminal_service import TerminalService


ROOT = Path(__file__).resolve().parent.parent
INTERFACE_DIR = ROOT / "interface"

app = FastAPI(
    title="LOKA Fusion API",
    description="Backend services for LOKA Fusion IDE",
    version="3.0.0",
)

# One shared editor session for the lifetime of the server.
editor_service = EditorService()
terminal_service = TerminalService(ROOT)


class TextRequest(BaseModel):
    value: str


class MoveRequest(BaseModel):
    direction: str
    extend: bool = False


class FileRequest(BaseModel):
    path: str = Field(min_length=1, max_length=4096)
    discard_changes: bool = False


class SaveRequest(BaseModel):
    path: str | None = Field(default=None, max_length=4096)


class TerminalRequest(BaseModel):
    command: str = Field(min_length=1, max_length=4096)
    timeout: int = Field(default=30, ge=1, le=120)

def execute(operation, *args, **kwargs):
    try:
        return operation(*args, **kwargs)
    except PermissionError as error:
        raise HTTPException(status_code=403, detail=str(error))
    except FileNotFoundError as error:
        raise HTTPException(status_code=404, detail=str(error))
    except FileExistsError as error:
        raise HTTPException(status_code=409, detail=str(error))
    except RuntimeError as error:
        raise HTTPException(status_code=409, detail=str(error))
    except (ValueError, TypeError) as error:
        raise HTTPException(status_code=400, detail=str(error))


@app.get("/", include_in_schema=False)
async def serve_interface():
    return FileResponse(INTERFACE_DIR / "index.html")


@app.get("/api/health")
async def health():
    return {
        "status": "ok",
        "project": "LOKA Fusion",
        "version": "3.0.0",
    }


@app.get("/api/editor/state")
async def editor_state():
    return execute(editor_service.get_state)


@app.post("/api/editor/insert")
async def editor_insert(request: TextRequest):
    return execute(editor_service.insert_text, request.value)


@app.post("/api/editor/newline")
async def editor_newline():
    return execute(editor_service.newline)


@app.post("/api/editor/backspace")
async def editor_backspace():
    return execute(editor_service.backspace)


@app.post("/api/editor/delete-forward")
async def editor_delete_forward():
    return execute(editor_service.delete_forward)


@app.post("/api/editor/move")
async def editor_move(request: MoveRequest):
    return execute(
        editor_service.move,
        request.direction,
        request.extend,
    )


@app.post("/api/editor/select-all")
async def editor_select_all():
    return execute(editor_service.select_all)


@app.post("/api/files/open")
async def file_open(request: FileRequest):
    return execute(
        editor_service.open_file,
        request.path,
        request.discard_changes,
    )


@app.post("/api/files/save")
async def file_save(request: SaveRequest):
    return execute(editor_service.save_file, request.path)


@app.post("/api/files/new")
async def file_new(request: FileRequest):
    return execute(
        editor_service.new_file,
        request.discard_changes,
    )


@app.get("/api/project/info")
async def project_info():
    updater = LokaCodeUpdater(Path.cwd())
    return {
        "project": "LOKA Fusion",
        "version": "3.0.0",
        "root": str(updater.root),
    }


# Serve interface assets using the relative paths in index.html.
app.mount(
    "/css",
    StaticFiles(directory=INTERFACE_DIR / "css"),
    name="css",
)
app.mount(
    "/js",
    StaticFiles(directory=INTERFACE_DIR / "js"),
    name="js",
)
app.mount(
    "/assets",
    StaticFiles(directory=INTERFACE_DIR / "assets"),
    name="assets",
)

@app.post("/api/terminal/run")
def run_terminal(request: TerminalRequest):
    return execute(
        terminal_service.run,
        request.command,
        request.timeout,
    )


@app.post("/api/terminal/stop")
def stop_terminal():
    return terminal_service.stop()


@app.get("/api/terminal/state")
def terminal_state():
    return terminal_service.get_state()

from core.file_manager import LokaFileManager

file_manager = LokaFileManager(ROOT)


@app.get("/api/files/list")
async def files_list(path: str = "."):
    def operation():
        directory = file_manager.resolve_path(path)

        if not directory.is_dir():
            raise ValueError("Path is not a directory")

        entries = []

        for item in file_manager.list_directory(path):
            info = file_manager.get_file_info(item)
            info["path"] = item.relative_to(ROOT).as_posix()
            entries.append(info)

        return {
            "path": directory.relative_to(ROOT).as_posix(),
            "entries": entries,
        }

    return execute(operation)
