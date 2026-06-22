import os
import subprocess
import sys
import tempfile
import shutil

REPO_URL = "https://github.com/Eslam-Radwan/Insta-Kctv.git"
REPO_DIR = os.path.join(os.path.dirname(__file__), "Insta-Kctv/output")


def run(input_pdf: str, output_dir: str):
    if not os.path.exists(REPO_DIR):
        subprocess.run(["git", "clone", REPO_URL, REPO_DIR], check=True)

    model_name = os.getenv("MODEL_NAME", "gemma4:31b-cloud")

    subprocess.run([
        "pip", "install", "-r",
        os.path.join(REPO_DIR, "requirements.txt")
    ], check=True)

    subprocess.run([
        "python",
        os.path.join(REPO_DIR, "kctv/main.py"),
        input_pdf, output_dir,
        "--model-name", model_name,
        "--which-template", "slides",
    ], check=True)

    tex_file = os.path.join(output_dir, f"{os.filename(__file__)}_slides.tex")
    subprocess.run([
        "python",
        os.path.join(REPO_DIR, "kctv/compile_tex.py"),
        tex_file
    ], check=True)

if __name__ == "__main__":
    input_pdf  = sys.argv[1]
    output_dir = sys.argv[2]
    run(input_pdf, output_dir)