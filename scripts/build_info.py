#!/usr/bin/env python3
import json
import os
import re
import sys
from pathlib import Path


def find_wsgi_module(root: Path) -> str:
    for wsgi in sorted(root.rglob("wsgi.py")):
        rel = wsgi.relative_to(root)
        module = ".".join(rel.parts).removesuffix(".py")
        return f"{module}:application"
    return "app.wsgi:application"


def find_fastapi_module(root: Path) -> str:
    candidates = list(root.glob("*.py")) if root.is_dir() else []
    # Prefer main.py / app.py, otherwise any .py containing FastAPI
    for name in ("main.py", "app.py"):
        for p in candidates:
            if p.name == name:
                module = p.stem
                var = "app"
                try:
                    text = p.read_text(encoding="utf-8", errors="ignore")
                    m = re.search(r"^(\w+)\s*=\s*FastAPI\b", text, re.MULTILINE)
                    if m:
                        var = m.group(1)
                except Exception:
                    pass
                return f"{module}:{var}"
    for p in candidates:
        try:
            text = p.read_text(encoding="utf-8", errors="ignore")
            if re.search(r"\bFastAPI\b", text):
                var = "app"
                m = re.search(r"^(\w+)\s*=\s*FastAPI\b", text, re.MULTILINE)
                if m:
                    var = m.group(1)
                return f"{p.stem}:{var}"
        except Exception:
            pass
    return "main:app"


def find_python_entrypoint(root: Path) -> str:
    for name in ("main.py", "app.py"):
        if (root / name).is_file():
            return name
    for p in sorted(root.glob("*.py")):
        try:
            text = p.read_text(encoding="utf-8", errors="ignore")
            if '__name__' in text and '"__main__"' in text and "if" in text:
                return p.name
        except Exception:
            pass
    return "main.py"


def main():
    if len(sys.argv) > 1:
        root = Path(sys.argv[1])
    else:
        root = Path(".")

    info = {
        "DJANGO_WSGI": find_wsgi_module(root),
        "APP_MODULE": find_fastapi_module(root),
        "PYTHON_ENTRYPOINT": find_python_entrypoint(root),
    }
    for k, v in info.items():
        print(f"{k}={v}")


if __name__ == "__main__":
    main()
