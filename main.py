from fastapi import FastAPI, UploadFile, File, BackgroundTasks
from fastapi.responses import FileResponse
from scripts.kctv import run as run_kctv
import tempfile, os, glob, shutil

app = FastAPI()


@app.post("/generate-presentation")
async def generate_presentation(
    file: UploadFile = File(...),
    background_tasks: BackgroundTasks = BackgroundTasks(),
    method = "kctv"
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