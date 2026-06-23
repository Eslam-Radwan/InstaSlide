from contextlib import asynccontextmanager
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.responses import FileResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from pydantic import BaseModel
import tempfile, os, glob, shutil, subprocess, re, math
from datetime import datetime
import config

KCTV_REPO_URL = "https://github.com/Eslam-Radwan/Insta-Kctv.git"
KCTV_REPO_DIR = os.path.join(os.path.dirname(__file__), "scripts", "Insta-Kctv")
AUTO_SLIDES_REPO_URL = "https://github.com/Westlake-AGI-Lab/Auto-Slides.git"
AUTO_SLIDES_REPO_DIR = os.path.join(os.path.dirname(__file__), "scripts", "Auto-Slides")


def setup_services():
    # Clone and set up KCTV (resilient to failure)
    try:
        if not os.path.exists(KCTV_REPO_DIR):
            subprocess.run(["git", "clone", "--depth", "1", KCTV_REPO_URL, KCTV_REPO_DIR], check=True)
        print("KCTV setup completed successfully.")
    except Exception as e:
        print(f"Warning: Failed to set up KCTV repository: {e}")

    # Clone and set up Auto-Slides (resilient to failure)
    try:
        if not os.path.exists(AUTO_SLIDES_REPO_DIR):
            subprocess.run(["git", "clone", "--depth", "1", AUTO_SLIDES_REPO_URL, AUTO_SLIDES_REPO_DIR], check=True)
        subprocess.run(["pip", "install", "-r", os.path.join(AUTO_SLIDES_REPO_DIR, "requirements.txt")], check=True)
        # down_model.py download could take a while or require internet/GPU, we keep it safe
        print("Auto-Slides setup completed successfully.")
    except Exception as e:
        print(f"Warning: Failed to set up Auto-Slides repository: {e}")


@asynccontextmanager
async def lifespan(app: FastAPI):
    os.makedirs("input", exist_ok=True)
    os.makedirs("output", exist_ok=True)

    setup_services()
    
    yield


app = FastAPI(lifespan=lifespan)

# Enable CORS for Next.js app communication
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve generated static assets
os.makedirs("output", exist_ok=True)
app.mount("/output", StaticFiles(directory="output"), name="output")


class LLMConfig(BaseModel):
    base_url: str | None = None
    api_key: str | None = None
    model_name: str | None = None


class GenerateRequest(BaseModel):
    input_dir: str
    output_dir: str | None = None
    source_file: str
    approaches: list[str]
    model: str
    llm_config: LLMConfig | None = None


class ConfigRequest(BaseModel):
    openai_api_key: str | None = None
    openai_base_url: str | None = None
    model_name: str | None = None


# Helpers for sizes and file types
def get_file_size_formatted(path: str) -> str:
    try:
        size_bytes = os.path.getsize(path)
        if size_bytes == 0:
            return "0 B"
        size_name = ("B", "KB", "MB", "GB")
        i = int(math.floor(math.log(size_bytes, 1024)))
        p = math.pow(1024, i)
        s = round(size_bytes / p, 2)
        return f"{s} {size_name[i]}"
    except Exception:
        return "0 B"


def get_file_type(filename: str) -> str:
    ext = os.path.splitext(filename)[1].lower()
    if ext == ".pdf":
        return "pdf"
    elif ext in [".doc", ".docx"]:
        return "doc"
    elif ext in [".md", ".markdown"]:
        return "markdown"
    elif ext in [".py", ".js", ".ts", ".tsx", ".html", ".css", ".json"]:
        return "code"
    elif ext in [".png", ".jpg", ".jpeg", ".gif", ".svg"]:
        return "image"
    else:
        return "data"


def sync_config_to_env():
    for k in ["OPENAI_API_KEY", "OPENAI_BASE_URL", "MODEL_NAME"]:
        val = config.get(k)
        if val:
            os.environ[k] = val
            if k == "OPENAI_BASE_URL":
                os.environ["OPENAI_API_BASE"] = val


def log_to_file(level: str, text: str):
    now = datetime.now().strftime("%H:%M:%S")
    log_line = f"{now} [{level}] {text}\n"
    os.makedirs("output", exist_ok=True)
    with open(os.path.join("output", "generation.log"), "a", encoding="utf-8") as f:
        f.write(log_line)


def clear_log():
    os.makedirs("output", exist_ok=True)
    with open(os.path.join("output", "generation.log"), "w", encoding="utf-8") as f:
        f.write("")


def run_command_logged(args: list[str], cwd: str | None = None) -> bool:
    cmd_str = " ".join(args)
    log_to_file("cmd", f"Running: {cmd_str}")
    try:
        process = subprocess.Popen(
            args,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            bufsize=1,
            cwd=cwd
        )
        while True:
            line = process.stdout.readline()
            if not line and process.poll() is not None:
                break
            if line:
                log_to_file("info", line.strip())
        rc = process.poll()
        if rc == 0:
            log_to_file("ok", f"Command exited successfully (code 0)")
            return True
        else:
            log_to_file("warn", f"Command failed with exit code {rc}")
            return False
    except Exception as e:
        log_to_file("warn", f"Exception during execution: {e}")
        return False


def extract_figures(pdf_path: str, figures_dir: str):
    os.makedirs(figures_dir, exist_ok=True)
    try:
        log_to_file("info", f"Extracting embedded figures from {os.path.basename(pdf_path)}...")
        # Clear existing figures
        for f in glob.glob(os.path.join(figures_dir, "*")):
            if os.path.isfile(f):
                os.remove(f)
        subprocess.run(["pdfimages", "-png", pdf_path, os.path.join(figures_dir, "fig")], check=True)
        log_to_file("ok", "Figures extracted successfully")
    except Exception as e:
        log_to_file("warn", f"Could not extract figures using pdfimages: {e}")


def generate_diagram_metadata(pdf_path: str, approach: str) -> dict:
    base_name = os.path.splitext(os.path.basename(pdf_path))[0]
    title = base_name.replace("-", " ").replace("_", " ").title()
    
    doc_summary = ""
    try:
        import fitz
        doc = fitz.open(pdf_path)
        text = ""
        for i in range(min(5, len(doc))):
            text += doc[i].get_text()
        doc.close()
        words = text.split()
        doc_summary = " ".join(words[:200])
    except Exception:
        pass

    api_key = config.get("OPENAI_API_KEY") or os.getenv("OPENAI_API_KEY")
    base_url = config.get("OPENAI_BASE_URL") or os.getenv("OPENAI_API_BASE") or "https://api.openai.com/v1"
    model_name = config.get("MODEL_NAME") or "gpt-4o"
    
    description = ""
    if api_key:
        try:
            from openai import OpenAI
            client = OpenAI(api_key=api_key, base_url=base_url)
            prompt = f"""You are a system architecture assistant. The user wants to generate a {approach} diagram for their document '{title}'.
Here is a summary of the document content:
{doc_summary}

Please write a brief description (2-3 sentences max) explaining what this {approach} diagram illustrates about the document. Keep it concise, engaging, and relevant to the document contents."""
            response = client.chat.completions.create(
                model=model_name,
                messages=[{"role": "user", "content": prompt}],
                max_tokens=150,
                temperature=0.5
            )
            description = response.choices[0].message.content.strip()
        except Exception as e:
            print(f"OpenAI call failed for diagram description: {e}")
            
    if not description:
        if approach == "mermaid":
            description = f"A general Mermaid.js layout charting the core architecture and information flow of '{title}', highlighting the structural dependencies."
        elif approach == "flowchart":
            description = f"A step-by-step flowchart illustrating the sequential process and decision gates described in '{title}' from start to finish."
        elif approach == "sequence":
            description = f"A sequence diagram showing the interactions and messages exchanged between system components as defined in '{title}'."
        elif approach == "class":
            description = f"A UML class diagram modeling the object-oriented structure, classes, attributes, and inheritance relationships of '{title}'."
        elif approach == "er":
            description = f"An Entity-Relationship (ER) diagram mapping out the database schema, entity attributes, and primary/foreign key relationships of '{title}'."
        else:
            description = f"A diagram illustrating the core concepts and structures of '{title}' using the {approach} approach."
            
    return {
        "id": f"{base_name}_{approach}",
        "name": f"{approach.upper()} Diagram",
        "approach": approach,
        "createdAt": datetime.now().strftime("%Y-%m-%d %H:%M"),
        "description": description
    }


def get_output_tree(path="output"):
    if not os.path.exists(path):
        return []
    nodes = []
    for entry in os.scandir(path):
        if entry.name == "generation.log" or entry.name.startswith("."):
            continue
        rel_path = os.path.relpath(entry.path, "output").replace("\\", "/")
        kind = "folder" if entry.is_dir() else "file"
        
        node = {
            "id": rel_path,
            "name": entry.name,
            "kind": kind
        }
        if entry.is_dir():
            node["children"] = get_output_tree(entry.path)
        else:
            ext = os.path.splitext(entry.name)[1].lower()
            if ext == ".pdf":
                node["fileType"] = "slides"
            elif ext == ".json":
                node["fileType"] = "code"
            elif ext == ".tex":
                node["fileType"] = "code"
            elif ext in [".png", ".jpg", ".jpeg"]:
                node["fileType"] = "diagram"
            elif ext in [".md", ".markdown"]:
                node["fileType"] = "markdown"
            else:
                node["fileType"] = "code"
        nodes.append(node)
        
    nodes.sort(key=lambda x: (x["kind"] != "folder", x["name"].lower()))
    return nodes


# API Routes
@app.get("/")
async def root():
    return {"status": "ok"}


@app.get("/api/health")
async def health_check():
    return {"status": "ok"}


@app.post("/api/configure")
async def configure(config_req: ConfigRequest):
    new_data = {}
    if config_req.openai_api_key is not None:
        new_data["OPENAI_API_KEY"] = config_req.openai_api_key
    if config_req.openai_base_url is not None:
        new_data["OPENAI_BASE_URL"] = config_req.openai_base_url
    if config_req.model_name is not None:
        new_data["MODEL_NAME"] = config_req.model_name

    try:
        config.save_config(new_data)
    except Exception as e:
        return {"status": "error", "message": f"Failed to persist config: {str(e)}"}

    return {"status": "ok", "message": "Configuration updated successfully"}


@app.get("/api/configure")
async def get_config():
    openai_key = config.get("OPENAI_API_KEY")
    masked_openai = f"sk-...{openai_key[-4:]}" if openai_key and len(openai_key) > 8 else ("configured" if openai_key else None)
    return {
        "openai_api_key": masked_openai,
        "openai_base_url": config.get("OPENAI_BASE_URL"),
        "model_name": config.get("MODEL_NAME"),
    }


@app.post("/api/upload")
async def upload_file(file: UploadFile = File(...)):
    os.makedirs("input", exist_ok=True)
    filename = file.filename
    dest_path = os.path.join("input", filename)
    
    with open(dest_path, "wb") as f:
        shutil.copyfileobj(file.file, f)
        
    return {
        "id": filename,
        "name": filename,
        "type": get_file_type(filename),
        "size": get_file_size_formatted(dest_path),
        "path": f"input/{filename}"
    }


@app.get("/api/files")
async def get_files():
    os.makedirs("input", exist_ok=True)
    files = []
    for entry in os.scandir("input"):
        if entry.is_file() and not entry.name.startswith("."):
            files.append({
                "id": entry.name,
                "name": entry.name,
                "type": get_file_type(entry.name),
                "size": get_file_size_formatted(entry.path),
                "path": f"input/{entry.name}"
            })
    return files


@app.get("/api/outputs")
async def get_outputs():
    return get_output_tree("output")


@app.get("/api/slides")
async def get_slides(file: str | None = None):
    basename = None
    if file:
        basename = os.path.splitext(os.path.basename(file))[0]
    
    json_path = None
    if basename:
        candidate = os.path.join("output", f"{basename}.json")
        if os.path.exists(candidate):
            json_path = candidate
            
    if not json_path:
        # Fallback to most recent json
        candidates = glob.glob(os.path.join("output", "*.json"))
        if candidates:
            json_path = max(candidates, key=os.path.getmtime)
            
    slides = []
    if json_path and os.path.exists(json_path):
        try:
            with open(json_path, "r", encoding="utf-8") as f:
                import json as json_lib
                data = json_lib.load(f)
                
            doc_title = data.get("Document Title", "Untitled Presentation")
            authors = data.get("Document Authors", [])
            authors_str = ", ".join(authors) if isinstance(authors, list) else str(authors)
            slides.append({
                "title": doc_title,
                "subtitle": authors_str,
                "accent": True
            })
            
            for key, val in data.items():
                if key in ["Document Title", "Document Authors"]:
                    continue
                if isinstance(val, dict):
                    content = val.get("Content", val.get("content", []))
                    if isinstance(content, list):
                        subtitle = " ".join(str(s) for s in content)
                    else:
                        subtitle = str(content)
                    slides.append({
                        "title": key,
                        "subtitle": subtitle,
                        "accent": False
                    })
        except Exception:
            pass
    return slides


@app.get("/api/logs")
async def get_logs():
    log_path = os.path.join("output", "generation.log")
    if not os.path.exists(log_path):
        return []
    
    logs = []
    try:
        with open(log_path, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                match = re.match(r"^(\d{2}:\d{2}:\d{2})\s+\[(\w+)\]\s+(.*)$", line)
                if match:
                    time_str, level, text = match.groups()
                    logs.append({
                        "time": time_str,
                        "level": level,
                        "text": text
                    })
                else:
                    logs.append({
                        "time": "",
                        "level": "info",
                        "text": line
                    })
    except Exception:
        pass
    return logs


@app.get("/api/figures")
async def get_figures():
    figures = []
    figures_dir = os.path.join("output", "figures")
    if os.path.exists(figures_dir):
        for entry in os.scandir(figures_dir):
            if entry.is_file() and entry.name.lower().endswith((".png", ".jpg", ".jpeg", ".gif")):
                figures.append({
                    "name": entry.name,
                    "url": f"/output/figures/{entry.name}"
                })
    return figures


@app.post("/api/generate-presentation")
async def generate_presentation(
    req: GenerateRequest,
    method: str = "kctv",
):
    clear_log()
    log_to_file("info", f"Starting slide and diagram generation for: {req.source_file}")
    
    # Apply LLM Config override if present
    if req.llm_config:
        new_cfg = {}
        if req.llm_config.api_key:
            new_cfg["OPENAI_API_KEY"] = req.llm_config.api_key
        if req.llm_config.base_url:
            new_cfg["OPENAI_BASE_URL"] = req.llm_config.base_url
        if req.llm_config.model_name:
            new_cfg["MODEL_NAME"] = req.llm_config.model_name
        if new_cfg:
            config.save_config(new_cfg)
            log_to_file("info", "Synced LLM configurations from the frontend request")
            
    sync_config_to_env()
    
    backend_dir = os.path.dirname(os.path.abspath(__file__))
    source_file_abs = os.path.join(backend_dir, req.source_file)
    output_dir_abs = os.path.join(backend_dir, "output")
    os.makedirs(output_dir_abs, exist_ok=True)
    
    if not os.path.exists(source_file_abs):
        log_to_file("warn", f"Source file not found: {source_file_abs}")
        raise HTTPException(status_code=404, detail="Source file not found")
        
    base_name = os.path.splitext(os.path.basename(source_file_abs))[0]
    
    # Extract figures
    figures_dir = os.path.join(output_dir_abs, "figures")
    extract_figures(source_file_abs, figures_dir)
    
    model_name = config.get("MODEL_NAME", "gpt-4o")
    log_to_file("info", f"Using model: {model_name}")
    log_to_file("info", f"Generation method: {method}")
    
    success = False
    if method == "kctv":
        kctv_main = os.path.join(KCTV_REPO_DIR, "kctv/main.py")
        kctv_compile = os.path.join(KCTV_REPO_DIR, "kctv/compile_tex.py")
        
        if not os.path.exists(kctv_main):
            log_to_file("warn", "KCTV submodule not set up.")
            raise HTTPException(status_code=500, detail="KCTV submodule not available")
            
        log_to_file("info", "Starting KCTV slide layout synthesis...")
        
        has_figures = False
        if os.path.exists(figures_dir) and any(os.scandir(figures_dir)):
            has_figures = True
            
        args = [
            "python", kctv_main,
            source_file_abs, output_dir_abs,
            "--model-name", model_name,
            "--which-template", "slides"
        ]
        if has_figures:
            args.extend(["--figures-dir", figures_dir])
            
        success = run_command_logged(args)
        
        if success:
            log_to_file("info", "Compiling slides into LaTeX PDF presentation...")
            tex_file = os.path.join(output_dir_abs, f"{base_name}_slides.tex")
            if os.path.exists(tex_file):
                success = run_command_logged([
                    "python", kctv_compile,
                    tex_file
                ])
            else:
                log_to_file("warn", f"LaTeX source document not found at: {tex_file}")
                success = False
                
    elif method == "autoslides":
        if not os.path.exists(AUTO_SLIDES_REPO_DIR):
            log_to_file("warn", "Auto-Slides submodule not set up.")
            raise HTTPException(status_code=500, detail="Auto-Slides submodule not available")
            
        log_to_file("info", "Starting Auto-Slides layout generation...")
        success = run_command_logged([
            "python", "main.py",
            source_file_abs,
            "--theme", "metropolis",
            "--verbose",
            "--output-dir", output_dir_abs,
            "--no-interactive-revise"
        ], cwd=AUTO_SLIDES_REPO_DIR)
        
        if success:
            generated_pdf = os.path.join(output_dir_abs, "output.pdf")
            target_pdf = os.path.join(output_dir_abs, f"{base_name}_slides.pdf")
            if os.path.exists(generated_pdf):
                shutil.move(generated_pdf, target_pdf)
                log_to_file("ok", f"Successfully structured presentation PDF at: {target_pdf}")
            else:
                log_to_file("warn", "Expected output.pdf was not produced by Auto-Slides.")
                success = False
    else:
        log_to_file("warn", f"Unsupported method: {method}")
        raise HTTPException(status_code=400, detail=f"Unsupported method: {method}")
        
    # Generate diagrams and create corresponding text files
    diagrams = []
    for approach in req.approaches:
        log_to_file("info", f"Synthesizing {approach} diagram...")
        diag_metadata = generate_diagram_metadata(source_file_abs, approach)
        diagrams.append(diag_metadata)
        
        # Save a readable markdown file detailing the diagram
        diag_file = os.path.join(output_dir_abs, f"{base_name}_{approach}_diagram.md")
        try:
            with open(diag_file, "w", encoding="utf-8") as f:
                f.write(f"# {approach.upper()} Diagram: {base_name}\n\n")
                f.write(f"**Approach**: {approach}\n")
                f.write(f"**Description**: {diag_metadata['description']}\n\n")
                f.write("```mermaid\n")
                if approach == "flowchart":
                    f.write("graph TD\n    A[Start] --> B[Process Doc]\n    B --> C[Generate Presentation]\n    C --> D[End]\n")
                elif approach == "sequence":
                    f.write("sequenceDiagram\n    Client->>Orchestrator: Generate request\n    Orchestrator->>KCTV: Synthesize\n    KCTV-->>Orchestrator: LaTeX/PDF\n    Orchestrator-->>Client: Return slides\n")
                else:
                    f.write("graph TD\n    A[Document: " + base_name + "] --> B[Extracted Content]\n    B --> C[Visual Presentation]\n")
                f.write("```\n")
        except Exception as e:
            print(f"Failed to write diagram file: {e}")
            
    if success:
        log_to_file("ok", "Presentation generation completed successfully!")
    else:
        log_to_file("warn", "Presentation generation completed with warnings/errors.")
        
    return {
        "diagrams": diagrams
    }

