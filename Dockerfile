FROM python:3.13-slim

WORKDIR /app

# Install system dependencies (LaTeX, Git, and build tools for compilation)
RUN apt-get update && apt-get install -y \
    texlive-latex-base \
    texlive-latex-extra \
    texlive-fonts-recommended \
    git \
    gcc \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Install main application requirements
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Clone and install dependencies for Insta-Kctv
RUN git clone https://github.com/Eslam-Radwan/Insta-Kctv.git ./scripts/Insta-Kctv && \
    pip install --no-cache-dir -r ./scripts/Insta-Kctv/requirements.txt

# Clone, install dependencies, and download models for Auto-Slides
RUN git clone --depth 1 https://github.com/Westlake-AGI-Lab/Auto-Slides.git ./scripts/Auto-Slides && \
    pip install --no-cache-dir -r ./scripts/Auto-Slides/requirements.txt && \
    cd ./scripts/Auto-Slides && python down_model.py

# Copy the rest of the application
COPY . .

# Expose backend port
EXPOSE 8000

# Start uvicorn server
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
