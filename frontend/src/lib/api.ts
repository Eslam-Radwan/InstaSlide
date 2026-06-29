export const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000"

export type LogLine = {
  time: string
  level: "info" | "ok" | "warn" | "cmd"
  text: string
}

export async function generate(file: File, method: string, studioApiKey: string): Promise<string> {
  const form = new FormData()
  form.append("file", file)

  const res = await fetch(`${API_BASE}/api/generate?method=${method}`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${studioApiKey}`,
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

