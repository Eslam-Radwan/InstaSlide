from fastapi import FastAPI, UploadFile, File, BackgroundTasks, Depends
from fastapi.responses import FileResponse
from scripts.kctv import run as run_kctv
from scripts.auto_slide import generate_slides
from auth import verify_api_key
import tempfile, os, glob, shutil

app = FastAPI()


@app.get("/")
async def root():
    return {"status": "ok"}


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
