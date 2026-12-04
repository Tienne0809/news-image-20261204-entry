"""Place the bundled entry image into the shared output folder.

Running this script copies entry.png, which lives alongside this
file, to /output/entry.png. The source location is resolved from
this script's own path, so the current working directory does not
matter. The output folder is created when it is not already present.
"""

import shutil
from pathlib import Path


def deliver_image() -> None:
    here = Path(__file__).resolve().parent
    source_path = here / "entry.png"

    target_folder = Path("/output")
    target_folder.mkdir(parents=True, exist_ok=True)
    target_path = target_folder / "entry.png"

    shutil.copyfile(source_path, target_path)


if __name__ == "__main__":
    deliver_image()
