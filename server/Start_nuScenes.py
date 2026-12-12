"""Local setup for Windows. No uploads, push or changes to existing checkouts."""
from pathlib import Path
import subprocess
import sys

BASE = Path(__file__).resolve().parent


def main():
    root = BASE.parent
    env = BASE / ".venv"
    python = env / "Scripts" / "python.exe"
    if not python.exists():
        subprocess.run([sys.executable, "-m", "venv", str(env)], check=True)
    ready = env / "installed-m2"
    if not ready.exists():
        subprocess.run([python, "-m", "pip", "install", "-r",
                        "server/requirements-real.txt"], cwd=root, check=True)
        ready.touch()
    subprocess.run([python, "-m", "server.real", "--run", "--limit", "4",
                    "--fetch-published"], cwd=root, check=True)


if __name__ == "__main__":
    main()
