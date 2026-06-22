from fastapi import FastAPI, UploadFile, File, BackgroundTasks, Depends
from fastapi.responses import FileResponse
from scripts.kctv import run as run_kctv
from scripts.auto_slide import generate_slides
from auth import verify_api_key
from pydantic import BaseModel
import tempfile, os, glob, shutil
import config

app = FastAPI()

class ConfigRequest(BaseModel):
    openai_api_key: str | None = None
    openai_base_url: str | None = None
    model_name: str | None = None
    api_key: str | None = None


@app.get("/")
async def root():
    return {"status": "ok"}


@app.post("/configure")
async def configure(
    config_req: ConfigRequest,
    _: str | None = Depends(verify_api_key),
):
    new_data = {}
    if config_req.openai_api_key is not None:
        new_data["OPENAI_API_KEY"] = config_req.openai_api_key
    if config_req.openai_base_url is not None:
        new_data["OPENAI_BASE_URL"] = config_req.openai_base_url
    if config_req.model_name is not None:
        new_data["MODEL_NAME"] = config_req.model_name
    if config_req.api_key is not None:
        new_data["API_KEY"] = config_req.api_key

    try:
        config.save_config(new_data)
    except Exception as e:
        return {"status": "error", "message": f"Failed to persist config: {str(e)}"}

    return {"status": "ok", "message": "Configuration updated successfully"}


@app.get("/configure")
async def get_config(
    _: str | None = Depends(verify_api_key),
):
    openai_key = config.get("OPENAI_API_KEY")
    api_key = config.get("API_KEY")
    
    masked_openai = f"sk-...{openai_key[-4:]}" if openai_key and len(openai_key) > 8 else ("configured" if openai_key else None)
    masked_api = f"...{api_key[-4:]}" if api_key and len(api_key) > 4 else ("configured" if api_key else None)

    return {
        "openai_api_key": masked_openai,
        "openai_base_url": config.get("OPENAI_BASE_URL"),
        "model_name": config.get("MODEL_NAME"),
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
