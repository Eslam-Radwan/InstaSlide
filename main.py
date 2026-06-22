from fastapi import FastAPI, UploadFile, File
from fastapi.responses import FileResponse
import subprocess, tempfile, os, shutil

app = FastAPI()

@app.post("/generate-presentation")
async def run_script1(file: UploadFile = File(...), method ="kctv"):
    if method == "kctv":
        with tempfile.TemporaryDirectory() as tmpdir:
            input_path = os.path.join(tmpdir, file.filename)
            output_path = os.path.join(tmpdir, "output")
            with open(input_path, "wb") as f:
                f.write(await file.read())
            subprocess.run(["python", "scripts/kctv.py", input_path, output_path], check=True)
            return FileResponse(output_path)
