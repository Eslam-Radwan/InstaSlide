import os
import subprocess
import sys

REPO_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "Auto-Slides/"))

def run_autoslides(input_path: str, output_dir: str):
    print(f"Running the slide generator for: {input_path}...")
    
    subprocess.run(["pip", "install", "-r", os.path.join(AUTO_SLIDES_REPO_DIR, "requirements.txt")], check=True)
    subprocess.run(["python", os.path.join(AUTO_SLIDES_REPO_DIR, "down_model.py")], check=True)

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

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python auto_slide.py <input_pdf> <output_dir> [theme]")
        sys.exit(1)
    input_pdf = sys.argv[1]
    output_dir = sys.argv[2]
    generate_slides(input_pdf, output_dir)
