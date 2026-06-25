import type { LlmConfig } from "@/lib/studio-data"

export const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000"

export type LogLine = {
  time: string
  level: "info" | "ok" | "warn" | "cmd"
  text: string
}

export async function fetchConfig(): Promise<LlmConfig> {
  const key = import.meta.env.VITE_API_KEY || ""
  const res = await fetch(`${API_BASE}/api/config`, {
    headers: {
      "Authorization": `Bearer ${key}`,
    },
  })
  if (!res.ok) throw new Error("Failed to fetch LLM config")
  const data = await res.json()
  return {
    baseUrl: data.openai_base_url || "",
    apiKey: data.openai_api_key || "",
    modelName: data.model_name || "",
  }
}

export async function saveConfig(config: LlmConfig): Promise<{ status: string }> {
  const key = import.meta.env.VITE_API_KEY || ""
  const res = await fetch(`${API_BASE}/api/config`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      openai_api_key: config.apiKey,
      openai_base_url: config.baseUrl,
      model_name: config.modelName,
    }),
  })
  if (!res.ok) throw new Error("Failed to save LLM config")
  return res.json()
}

export async function generate(file: File, method: string): Promise<string> {
  const key = import.meta.env.VITE_API_KEY || ""
  const form = new FormData()
  form.append("file", file)

  const res = await fetch(`${API_BASE}/api/generate?method=${method}`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${key}`,
    },
    body: form,
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Generation failed (${res.status}): ${text}`)
  }

  const data = await res.json()
  if (!data.job_id) {
    throw new Error("No job_id returned from backend")
  }
  return data.job_id
}

export type PollResult =
  | { status: "processing" }
  | { status: "error"; reason: string }
  | { status: "done"; blob: Blob; filename: string }

export async function pollOutput(jobId: string): Promise<PollResult> {
  const url = `${API_BASE}/api/output/${jobId}`
  const res = await fetch(url)
  if (!res.ok) {
    throw new Error(`Failed to fetch job output (${res.status})`)
  }

  const contentType = res.headers.get("content-type")
  if (contentType && contentType.includes("application/json")) {
    const data = await res.json()
    if (data.status === "error") {
      return { status: "error", reason: data.reason || "Unknown backend error" }
    }
    return { status: "processing" }
  } else {
    const blob = await res.blob()
    const contentDisposition = res.headers.get("content-disposition")
    let filename = `presentation_${jobId}.pdf`
    if (contentDisposition) {
      const match = contentDisposition.match(/filename="(.+?)"/)
      if (match && match[1]) {
        filename = match[1]
      }
    }
    return { status: "done", blob, filename }
  }
}

