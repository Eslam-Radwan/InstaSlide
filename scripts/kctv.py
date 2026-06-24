import os
import subprocess
import sys
import config

REPO_DIR = os.path.join(os.path.dirname(__file__), "Insta-Kctv/")


def run_kctv(input_pdf: str, output_dir: str, template: str = "slides"):
    model_name = config.get("MODEL_NAME", "gemma4:31b-cloud")


    subprocess.run([
        "python",
        os.path.join(REPO_DIR, "kctv/main.py"),
        input_pdf, output_dir,
        "--model-name", model_name,
        "--which-template", template,
    ], check=True)

    base_name = os.path.splitext(os.path.basename(input_pdf))[0]
    tex_file = os.path.join(output_dir, f"{base_name}_{template}.tex")
    subprocess.run([
        "python",
        os.path.join(REPO_DIR, "kctv/compile_tex.py"),
        tex_file
    ], check=True)
