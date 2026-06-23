import type { GeneratedDiagram, LlmConfig, WorkspaceFile, OutputNode } from "@/lib/studio-data"

export const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000"

export type UploadResult = {
  id: string
  name: string
  type: string
  size: string
  path: string
}

export type GenerateParams = {
  inputDir: string
  outputDir?: string
  sourceFile: string
  approaches: string[]
  model: string
  llmConfig: LlmConfig
}

export type GenerateResponse = {
  diagrams: GeneratedDiagram[]
}

export type SlideData = {
  title: string
  subtitle: string
  accent?: boolean
}

export type LogLine = {
  time: string
  level: "info" | "ok" | "warn" | "cmd"
  text: string
}

export async function uploadFile(file: File): Promise<UploadResult> {
  const form = new FormData()
  form.append("file", file)

  const res = await fetch(`${API_BASE}/api/upload`, {
    method: "POST",
    body: form,
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Upload failed (${res.status}): ${text}`)
  }

  return res.json()
}

export async function generatePresentation(params: GenerateParams): Promise<GenerateResponse> {
  const res = await fetch(`${API_BASE}/api/generate-presentation`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      input_dir: params.inputDir,
      output_dir: params.outputDir,
      source_file: params.sourceFile,
      approaches: params.approaches,
      model: params.model,
      llm_config: params.llmConfig ? {
        base_url: params.llmConfig.baseUrl,
        api_key: params.llmConfig.apiKey,
        model_name: params.llmConfig.modelName,
      } : undefined,
    }),
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Generation failed (${res.status}): ${text}`)
  }

  return res.json()
}

export async function fetchFiles(): Promise<WorkspaceFile[]> {
  const res = await fetch(`${API_BASE}/api/files`)
  if (!res.ok) throw new Error("Failed to fetch files")
  return res.json()
}

export async function fetchOutputs(): Promise<OutputNode[]> {
  const res = await fetch(`${API_BASE}/api/outputs`)
  if (!res.ok) throw new Error("Failed to fetch outputs")
  return res.json()
}

export async function fetchSlides(file?: string): Promise<SlideData[]> {
  const url = file ? `${API_BASE}/api/slides?file=${encodeURIComponent(file)}` : `${API_BASE}/api/slides`
  const res = await fetch(url)
  if (!res.ok) throw new Error("Failed to fetch slides")
  return res.json()
}

export type FigureData = {
  name: string
  url: string
}

export async function fetchLogs(): Promise<LogLine[]> {
  const res = await fetch(`${API_BASE}/api/logs`)
  if (!res.ok) throw new Error("Failed to fetch logs")
  return res.json()
}

export async function fetchFigures(): Promise<FigureData[]> {
  const res = await fetch(`${API_BASE}/api/figures`)
  if (!res.ok) throw new Error("Failed to fetch figures")
  return res.json()
}
