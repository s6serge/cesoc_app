"""Lanceur uvicorn pour le build PyInstaller."""
import multiprocessing
import uvicorn

from server.app.core.config import get_settings


if __name__ == "__main__":
    multiprocessing.freeze_support()
    settings = get_settings()
    uvicorn.run(
        "server.app.main:app",
        host=settings.server_host,
        port=settings.server_port,
        log_level="info",
    )
