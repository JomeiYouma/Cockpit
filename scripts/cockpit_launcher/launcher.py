"""Cockpit GUI launcher: starts/stops the local stack in one click.

Managed components:
  - Docker Desktop (started if the daemon is not running)
  - Postgres + Adminer (docker compose up -d / down)
  - Node backend (npm run dev, port 3001)
  - Vite frontend (npm run dev, port 5174)

Each Node service runs in its own console (CREATE_NEW_CONSOLE) so the logs stay
readable; Stop kills the process trees with taskkill /T /F.
"""

from __future__ import annotations

import os
import socket
import subprocess
import sys
import threading
import time
import tkinter as tk
import urllib.request
import webbrowser
from pathlib import Path
from tkinter import ttk

REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = REPO_ROOT / "backend"
FRONTEND_DIR = REPO_ROOT / "frontend"
ICON_PATH = Path(__file__).resolve().parent / "cockpit.ico"
FRONTEND_URL = "http://localhost:5174"
BACKEND_HEALTH = "http://localhost:3001/api/health"
DOCKER_DESKTOP_EXE = r"C:\Program Files\Docker\Docker\Docker Desktop.exe"

POLL_INTERVAL_MS = 2000

# Windows: flags to open each service in its own console and to be able to
# kill the process tree cleanly with taskkill /T.
CREATE_NEW_CONSOLE = 0x00000010
CREATE_NEW_PROCESS_GROUP = 0x00000200


def port_open(port: int, host: str = "127.0.0.1") -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.3)
        try:
            return s.connect_ex((host, port)) == 0
        except OSError:
            return False


def http_ok(url: str) -> bool:
    try:
        with urllib.request.urlopen(url, timeout=1) as r:
            return 200 <= r.status < 400
    except Exception:
        return False


def docker_ready() -> bool:
    try:
        r = subprocess.run(
            ["docker", "info"],
            capture_output=True,
            timeout=3,
            creationflags=subprocess.CREATE_NO_WINDOW,
        )
        return r.returncode == 0
    except Exception:
        return False


def compose_status() -> dict[str, bool]:
    """Returns {service: running} for postgres/adminer via `docker compose ps`."""
    out = {"postgres": False, "adminer": False}
    try:
        r = subprocess.run(
            ["docker", "compose", "ps", "--format", "{{.Service}}|{{.State}}"],
            cwd=REPO_ROOT,
            capture_output=True,
            text=True,
            timeout=5,
            creationflags=subprocess.CREATE_NO_WINDOW,
        )
        if r.returncode != 0:
            return out
        for line in r.stdout.splitlines():
            if "|" not in line:
                continue
            svc, state = line.split("|", 1)
            if svc in out:
                out[svc] = state.lower() == "running"
    except Exception:
        pass
    return out


class Launcher:
    def __init__(self, root: tk.Tk) -> None:
        self.root = root
        self.root.title("Cockpit Launcher")
        self.root.geometry("420x360")
        self.root.resizable(False, False)
        if ICON_PATH.exists():
            try:
                self.root.iconbitmap(default=str(ICON_PATH))
            except tk.TclError:
                pass

        self.backend_proc: subprocess.Popen | None = None
        self.frontend_proc: subprocess.Popen | None = None
        self._busy = False

        self._build_ui()
        self._poll_status()

    # --- UI ---------------------------------------------------------------

    def _build_ui(self) -> None:
        pad = {"padx": 12, "pady": 6}

        header = ttk.Label(
            self.root, text="Cockpit — stack local", font=("Segoe UI", 14, "bold")
        )
        header.pack(**pad, anchor="w")

        status_frame = ttk.LabelFrame(self.root, text="État")
        status_frame.pack(fill="x", **pad)

        self.status_vars: dict[str, tk.StringVar] = {}
        for key, label in [
            ("docker", "Docker daemon"),
            ("postgres", "Postgres (5434)"),
            ("adminer", "Adminer (8081)"),
            ("backend", "Backend (3001)"),
            ("frontend", "Frontend (5174)"),
        ]:
            row = ttk.Frame(status_frame)
            row.pack(fill="x", padx=10, pady=2)
            ttk.Label(row, text=label, width=20, anchor="w").pack(side="left")
            var = tk.StringVar(value="…")
            self.status_vars[key] = var
            ttk.Label(row, textvariable=var, width=12, anchor="w").pack(side="left")

        btn_frame = ttk.Frame(self.root)
        btn_frame.pack(fill="x", **pad)
        self.start_btn = ttk.Button(btn_frame, text="Démarrer", command=self.on_start)
        self.stop_btn = ttk.Button(btn_frame, text="Arrêter", command=self.on_stop)
        self.open_btn = ttk.Button(
            btn_frame, text="Ouvrir dans le navigateur", command=self.on_open
        )
        self.start_btn.pack(side="left", padx=4)
        self.stop_btn.pack(side="left", padx=4)
        self.open_btn.pack(side="left", padx=4)

        self.log_var = tk.StringVar(value="Prêt.")
        ttk.Label(
            self.root, textvariable=self.log_var, anchor="w", foreground="#555"
        ).pack(fill="x", **pad)

    def log(self, msg: str) -> None:
        self.log_var.set(msg)

    # --- status polling ---------------------------------------------------

    def _poll_status(self) -> None:
        threading.Thread(target=self._refresh_status, daemon=True).start()
        self.root.after(POLL_INTERVAL_MS, self._poll_status)

    def _refresh_status(self) -> None:
        d_ok = docker_ready()
        compose = compose_status() if d_ok else {"postgres": False, "adminer": False}
        states = {
            "docker": d_ok,
            "postgres": compose["postgres"] or port_open(5434),
            "adminer": compose["adminer"] or port_open(8081),
            "backend": port_open(3001),
            "frontend": port_open(5174),
        }
        for k, ok in states.items():
            self.status_vars[k].set("✓ up" if ok else "✗ down")

    # --- actions ---------------------------------------------------------

    def _run_async(self, fn) -> None:
        if self._busy:
            return
        self._busy = True
        self.start_btn.state(["disabled"])
        self.stop_btn.state(["disabled"])

        def wrapper() -> None:
            try:
                fn()
            finally:
                self._busy = False
                self.root.after(
                    0, lambda: (self.start_btn.state(["!disabled"]), self.stop_btn.state(["!disabled"]))
                )

        threading.Thread(target=wrapper, daemon=True).start()

    def on_start(self) -> None:
        self._run_async(self._start_all)

    def on_stop(self) -> None:
        self._run_async(self._stop_all)

    def on_open(self) -> None:
        webbrowser.open(FRONTEND_URL)

    # --- start/stop logic -------------------------------------------------

    def _start_all(self) -> None:
        # 1. Docker Desktop
        if not docker_ready():
            self.log("Lancement de Docker Desktop…")
            if Path(DOCKER_DESKTOP_EXE).exists():
                subprocess.Popen([DOCKER_DESKTOP_EXE])
            else:
                self.log("Docker Desktop introuvable.")
                return
            deadline = time.time() + 120
            while time.time() < deadline and not docker_ready():
                time.sleep(2)
            if not docker_ready():
                self.log("Docker n'a pas démarré dans le délai.")
                return

        # 2. docker compose up -d
        self.log("docker compose up -d…")
        r = subprocess.run(
            ["docker", "compose", "up", "-d"],
            cwd=REPO_ROOT,
            capture_output=True,
            text=True,
            creationflags=subprocess.CREATE_NO_WINDOW,
        )
        if r.returncode != 0:
            self.log(f"compose up a échoué : {r.stderr.strip()[:200]}")
            return

        # 3. Backend
        if not port_open(3001):
            self.log("Démarrage backend…")
            self.backend_proc = subprocess.Popen(
                ["cmd.exe", "/c", "npm.cmd", "run", "dev"],
                cwd=BACKEND_DIR,
                creationflags=CREATE_NEW_CONSOLE | CREATE_NEW_PROCESS_GROUP,
            )

        # 4. Frontend
        if not port_open(5174):
            self.log("Démarrage frontend…")
            self.frontend_proc = subprocess.Popen(
                ["cmd.exe", "/c", "npm.cmd", "run", "dev"],
                cwd=FRONTEND_DIR,
                creationflags=CREATE_NEW_CONSOLE | CREATE_NEW_PROCESS_GROUP,
            )

        # 5. Wait for the frontend, then open the browser
        self.log("Attente du frontend…")
        deadline = time.time() + 90
        while time.time() < deadline and not http_ok(FRONTEND_URL):
            time.sleep(1)
        if http_ok(FRONTEND_URL):
            self.log("Stack prêt. Ouverture du navigateur.")
            webbrowser.open(FRONTEND_URL)
        else:
            self.log("Frontend n'a pas répondu dans le délai.")

    def _stop_all(self) -> None:
        # 1. Kill backend/frontend by port (covers the case where the app was
        #    restarted and lost the subprocess reference).
        for port in (3001, 5174):
            self._kill_port(port)

        # 2. docker compose down (leaves Docker Desktop running)
        self.log("docker compose down…")
        subprocess.run(
            ["docker", "compose", "down"],
            cwd=REPO_ROOT,
            capture_output=True,
            creationflags=subprocess.CREATE_NO_WINDOW,
        )
        self.backend_proc = None
        self.frontend_proc = None
        self.log("Arrêté.")

    def _kill_port(self, port: int) -> None:
        try:
            r = subprocess.run(
                ["powershell", "-NoProfile", "-Command",
                 f"(Get-NetTCPConnection -State Listen -LocalPort {port} -ErrorAction SilentlyContinue).OwningProcess"],
                capture_output=True, text=True, timeout=5,
                creationflags=subprocess.CREATE_NO_WINDOW,
            )
            pids = {line.strip() for line in r.stdout.splitlines() if line.strip().isdigit()}
            for pid in pids:
                subprocess.run(
                    ["taskkill", "/PID", pid, "/T", "/F"],
                    capture_output=True,
                    creationflags=subprocess.CREATE_NO_WINDOW,
                )
            if pids:
                self.log(f"Port {port} libéré (pid {', '.join(pids)}).")
        except Exception as e:
            self.log(f"Erreur arrêt port {port} : {e}")


def main() -> None:
    root = tk.Tk()
    Launcher(root)
    root.mainloop()


if __name__ == "__main__":
    main()
