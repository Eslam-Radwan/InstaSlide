import os
import subprocess
import sys

REPO_URL = "https://github.com/Westlake-AGI-Lab/Auto-Slides.git"
REPO_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "Auto-Slides/"))

def generate_slides(input_path: str, output_dir: str):
    if not os.path.exists(REPO_DIR):
        print(f"Cloning repository into {REPO_DIR}...")
        subprocess.run(
            ["git", "clone", "--depth", "1", REPO_URL, REPO_DIR],
            check=True
        )
    
    # 2. Install required Python packages (usually already installed in Docker)
    print("Installing Python dependencies for Auto-Slides...")
    subprocess.run(["pip", "install", "-r", os.path.join(REPO_DIR, "requirements.txt")], check=True)

    # 3. Download the necessary models (usually pre-downloaded in Docker)
    print("Downloading marker-pdf models...")
    subprocess.run(["python", "down_model.py"], cwd=REPO_DIR, check=True)

    # 4. Run the main slide generation pipeline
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

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python auto_slide.py <input_pdf> <output_dir> [theme]")
        sys.exit(1)
    input_pdf = sys.argv[1]
    output_dir = sys.argv[2]
    theme = sys.argv[3] if len(sys.argv) > 3 else "Madrid"
    generate_slides(input_pdf, output_dir, theme)
