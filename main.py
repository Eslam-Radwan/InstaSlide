from fastapi import FastAPI, UploadFile, File, BackgroundTasks, Depends
from fastapi.responses import FileResponse
from scripts.kctv import run as run_kctv
from scripts.auto_slide import generate_slides
from auth import verify_api_key
from pydantic import BaseModel
import tempfile, os, glob, shutil, json

app = FastAPI()

CONFIG_FILE = "config.json"

class ConfigRequest(BaseModel):
    openai_api_key: str | None = None
    openai_base_url: str | None = None
    model_name: str | None = None
    api_key: str | None = None

def load_config():
    if os.path.exists(CONFIG_FILE):
        try:
            with open(CONFIG_FILE, "r") as f:
                config = json.load(f)
                for k, v in config.items():
                    if v is not None:
                        os.environ[k] = v
        except Exception as e:
            print(f"Error loading config.json: {e}")

load_config()


@app.get("/")
async def root():
    return {"status": "ok"}


@app.post("/configure")
async def configure(
    config: ConfigRequest,
    _: str | None = Depends(verify_api_key),
):
    existing_config = {}
    if os.path.exists(CONFIG_FILE):
        try:
            with open(CONFIG_FILE, "r") as f:
                existing_config = json.load(f)
        except Exception:
            pass

    if config.openai_api_key is not None:
        os.environ["OPENAI_API_KEY"] = config.openai_api_key
        existing_config["OPENAI_API_KEY"] = config.openai_api_key

    if config.openai_base_url is not None:
        os.environ["OPENAI_BASE_URL"] = config.openai_base_url
        existing_config["OPENAI_BASE_URL"] = config.openai_base_url

    if config.model_name is not None:
        os.environ["MODEL_NAME"] = config.model_name
        existing_config["MODEL_NAME"] = config.model_name

    if config.api_key is not None:
        os.environ["API_KEY"] = config.api_key
        existing_config["API_KEY"] = config.api_key

    try:
        with open(CONFIG_FILE, "w") as f:
            json.dump(existing_config, f, indent=4)
    except Exception as e:
        return {"status": "error", "message": f"Failed to persist config: {str(e)}"}

    return {"status": "ok", "message": "Configuration updated successfully"}


@app.get("/configure")
async def get_config(
    _: str | None = Depends(verify_api_key),
):
    openai_key = os.environ.get("OPENAI_API_KEY")
    api_key = os.environ.get("API_KEY")
    
    masked_openai = f"sk-...{openai_key[-4:]}" if openai_key and len(openai_key) > 8 else ("configured" if openai_key else None)
    masked_api = f"...{api_key[-4:]}" if api_key and len(api_key) > 4 else ("configured" if api_key else None)

    return {
        "openai_api_key": masked_openai,
        "openai_base_url": os.environ.get("OPENAI_BASE_URL"),
        "model_name": os.environ.get("MODEL_NAME"),
        "api_key": masked_api
    }


@app.post("/generate-presentation")
async def generate_presentation(
    file: UploadFile = File(...),
    background_tasks: BackgroundTasks = BackgroundTasks(),
    method = "kctv",
    _: str | None = Depends(verify_api_key),
):
    if method == "kctv":
        tmpdir = tempfile.mkdtemp()
        input_path = os.path.join(tmpdir, "input.pdf")
        output_dir = os.path.join(tmpdir, "output")
        os.makedirs(output_dir, exist_ok=True)

        with open(input_path, "wb") as f:
            f.write(await file.read())

        run_kctv(input_path, output_dir)

        pdf_path = os.path.join(output_dir, "input_slides.pdf")
        if not os.path.exists(pdf_path):
            shutil.rmtree(tmpdir, ignore_errors=True)
            return {"error": "No PDF generated"}

        background_tasks.add_task(shutil.rmtree, tmpdir, ignore_errors=True)
        return FileResponse(pdf_path)

    elif method == "autoslides":
        tmpdir = tempfile.mkdtemp()
        input_path = os.path.join(tmpdir, "input.pdf")
        output_dir = os.path.join(tmpdir, "output")
        os.makedirs(output_dir, exist_ok=True)

        with open(input_path, "wb") as f:
            f.write(await file.read())

        try:
            generate_slides(input_path, output_dir)
        except Exception as e:
            shutil.rmtree(tmpdir, ignore_errors=True)
            return {"error": f"Auto-Slides generation failed: {str(e)}"}

        pdf_files = glob.glob(os.path.join(output_dir, "**", "*.pdf"), recursive=True)
        if not pdf_files:
            shutil.rmtree(tmpdir, ignore_errors=True)
            return {"error": "No PDF generated"}

        pdf_path = pdf_files[0]
        background_tasks.add_task(shutil.rmtree, tmpdir, ignore_errors=True)
        return FileResponse(pdf_path)
