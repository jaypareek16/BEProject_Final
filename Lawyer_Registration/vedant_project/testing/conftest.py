import sys
from pathlib import Path

VEDANT_ROOT = Path(__file__).resolve().parents[1]
TEMPLET_SERVICE = VEDANT_ROOT / "temlet_filler-new_branch" / "python-pdf-service"
LOCAL_RAG = VEDANT_ROOT / "Local-RAG"

for path in (TEMPLET_SERVICE, LOCAL_RAG):
    path_str = str(path)
    if path_str not in sys.path:
        sys.path.insert(0, path_str)
