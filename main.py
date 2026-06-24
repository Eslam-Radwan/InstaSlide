import os, uuid, threading, tempfile, shutil
from contextlib import asynccontextmanager
from fastapi import FastAPI, UploadFile, File, HTTPException, Query, Depends
from fastapi.responses import Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel
import subprocess
from dotenv import load_dotenv

load_dotenv()

API_KEY = os.environ.get("API_KEY")

if not API_KEY:
    raise RuntimeError("API_KEY environment variable is required")

AUTO_SLIDES_DIR = os.path.join(os.path.dirname(__file__), "scripts", "Auto-Slides")
KCTV_DIR = os.path.join(os.path.dirname(__file__), "scripts", "Insta-Kctv")

openai_config = {"openai_api_key": "", "openai_base_url": "", "model_name": "gpt-4o"}

jobs: dict[str, dict] = {}
lock = threading.Lock()
security = HTTPBearer(auto_error=False)


class ConfigBody(BaseModel):
    openai_api_key: str | None = None
    openai_base_url: str | None = None
    model_name: str | None = None


async def verify_token(credentials: HTTPAuthorizationCredentials = Depends(security)):
    if credentials is None or credentials.credentials != API_KEY:
        raise HTTPException(status_code=401, detail="Invalid or missing API key")
    return credentials.credentials


def setup_repos():
    subprocess.run(["git", "submodule", "update", "--init", "--recursive"], check=True)


def run_generation(job_id: str, input_bytes: bytes, filename: str, method: str):
    tmp = tempfile.mkdtemp()
    try:
        input_path = os.path.join(tmp, filename)
        with open(input_path, "wb") as f:
            f.write(input_bytes)

        output_dir = os.path.join(tmp, "out")
        os.makedirs(output_dir, exist_ok=True)

        if method == "autoslides":
            subprocess.run(
                ["python", "main.py", input_path, "--theme", "metropolis",
                 "--verbose", "--output-dir", output_dir, "--no-interactive-revise"],
                cwd=AUTO_SLIDES_DIR, check=True, capture_output=True, text=True, timeout=600
            )
            candidates = [f for f in os.listdir(output_dir) if f.endswith(".pdf")]
            result_file = os.path.join(output_dir, candidates[0]) if candidates else None

        elif method == "kctv":
            subprocess.run(
                ["python", "kctv/main.py", input_path, output_dir,
                 "--model-name", openai_config["model_name"], "--which-template", "slides"],
                cwd=KCTV_DIR, check=True, capture_output=True, text=True, timeout=600
            )
            base = os.path.splitext(filename)[0]
            tex = os.path.join(output_dir, f"{base}_slides.tex")
            if os.path.exists(tex):
                subprocess.run(
                    ["python", "kctv/compile_tex.py", tex],
                    cwd=KCTV_DIR, check=True, capture_output=True, text=True, timeout=120
                )
            pdf_path = os.path.join(output_dir, f"{base}_slides.pdf")
            result_file = pdf_path if os.path.exists(pdf_path) else None
        else:
            raise ValueError(f"Unknown method: {method}")

        if result_file and os.path.exists(result_file):
            with open(result_file, "rb") as f:
                pdf_bytes = f.read()
            with lock:
                jobs[job_id] = {"status": "done", "pdf": pdf_bytes, "filename": os.path.basename(result_file)}
        else:
            with lock:
                jobs[job_id] = {"status": "error", "reason": "No PDF output produced"}

    except subprocess.TimeoutExpired:
        with lock:
            jobs[job_id] = {"status": "error", "reason": "Generation timed out"}
    except subprocess.CalledProcessError as e:
        with lock:
            jobs[job_id] = {"status": "error", "reason": f"Process failed: {e.stderr or e.stdout}"}
    except Exception as e:
        with lock:
            jobs[job_id] = {"status": "error", "reason": str(e)}
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        setup_repos()
    except Exception as e:
        print(f"Setup warning: {e}")
    yield


app = FastAPI(lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/config")
async def get_config(_: str = Depends(verify_token)):
    key = openai_config["openai_api_key"]
    masked = f"sk-...{key[-4:]}" if key and len(key) > 8 else ("configured" if key else "")
    return {"openai_api_key": masked, "openai_base_url": openai_config["openai_base_url"], "model_name": openai_config["model_name"]}


@app.post("/api/config")
async def set_config(body: ConfigBody, _: str = Depends(verify_token)):
    if body.openai_api_key is not None:
        openai_config["openai_api_key"] = body.openai_api_key
        os.environ["OPENAI_API_KEY"] = body.openai_api_key
    if body.openai_base_url is not None:
        openai_config["openai_base_url"] = body.openai_base_url
        os.environ["OPENAI_BASE_URL"] = body.openai_base_url
    if body.model_name is not None:
        openai_config["model_name"] = body.model_name
    return {"status": "ok"}


@app.post("/api/generate")
async def generate(
    file: UploadFile = File(...),
    method: str = Query("kctv", pattern="^(autoslides|kctv)$"),
    _: str = Depends(verify_token),
):
    job_id = uuid.uuid4().hex[:12]
    input_bytes = await file.read()

    with lock:
        jobs[job_id] = {"status": "processing"}

    threading.Thread(target=run_generation, args=(job_id, input_bytes, file.filename or "input.pdf", method), daemon=True).start()

    return {"job_id": job_id}


@app.get("/api/output/{job_id}")
async def get_output(job_id: str):
    with lock:
        job = jobs.get(job_id)

    if job is None:
        raise HTTPException(status_code=404, detail="Job not found")

    if job["status"] == "processing":
        return {"status": "processing"}

    if job["status"] == "error":
        return {"status": "error", "reason": job["reason"]}

    return Response(
        content=job["pdf"],
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{job["filename"]}"'},
    )
