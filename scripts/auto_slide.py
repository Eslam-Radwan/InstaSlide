import os
import subprocess
import sys

REPO_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "Auto-Slides/"))

def run_autoslides(input_path: str, output_dir: str):
    print(f"Running the slide generator for: {input_path}...")
    
    subprocess.run(
        [
            "python", "main.py", 
            input_path, 
            "--theme", "metropolis", 
            "--verbose",
            "--output-dir", output_dir,
            "--no-interactive-revise"
        ],
        cwd=REPO_DIR,
        check=True
    )
    print("Slide generation process completed successfully!")
