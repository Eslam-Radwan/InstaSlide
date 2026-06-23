import os
import subprocess
import sys
import config

REPO_DIR = os.path.join(os.path.dirname(__file__), "Insta-Kctv/")


def run(input_pdf: str, output_dir: str):
    model_name = config.get("MODEL_NAME", "gemma4:31b-cloud")

    subprocess.run(["pip", "install", "-r", os.path.join(KCTV_REPO_DIR, "requirements.txt")], check=True)
    subprocess.run([
        "python",
        os.path.join(REPO_DIR, "kctv/main.py"),
        input_pdf, output_dir,
        "--model-name", model_name,
        "--which-template", "slides",
    ], check=True)

    base_name = os.path.splitext(os.path.basename(input_pdf))[0]
    tex_file = os.path.join(output_dir, f"{base_name}_slides.tex")
    subprocess.run([
        "python",
        os.path.join(REPO_DIR, "kctv/compile_tex.py"),
        tex_file
    ], check=True)

if __name__ == "__main__":
    input_pdf  = sys.argv[1]
    output_dir = sys.argv[2]
    run(input_pdf, output_dir)
