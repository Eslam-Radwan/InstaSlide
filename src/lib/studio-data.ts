export type WorkspaceFile = {
  id: string
  name: string
  type: "pdf" | "doc" | "markdown" | "code" | "image" | "data"
  size: string
  path?: string
}

export type LlmConfig = {
  baseUrl: string
  apiKey: string
  modelName: string
  studioApiKey: string
}

export type OutputNode = {
  id: string
  name: string
  kind: "folder" | "file"
  fileType?: "slides" | "diagram" | "markdown" | "code"
  children?: OutputNode[]
}

export type GeneratedDiagram = {
  id: string
  name: string
  approach: string
  createdAt: string
  description: string
}

export type PresentationModel = {
  value: string
  label: string
  vendor: string
}

export type DiagramApproach = {
  value: string
  label: string
  hint: string
}

export const PRESENTATION_MODELS: PresentationModel[] = [
  { value: "gpt-4o", label: "GPT-4o", vendor: "OpenAI" },
  { value: "claude-3-5-sonnet", label: "Claude 3.5 Sonnet", vendor: "Anthropic" },
  { value: "gemini-1-5-pro", label: "Gemini 1.5 Pro", vendor: "Google" },
  { value: "llama-3-1-70b", label: "Llama 3.1 70B", vendor: "Meta" },
]

export const DIAGRAM_APPROACHES: DiagramApproach[] = [
  { value: "mermaid", label: "Mermaid.js", hint: "Markdown-based diagrams" },
  { value: "flowchart", label: "Flowchart", hint: "Process & decision flows" },
  { value: "sequence", label: "Sequence Diagram", hint: "Interaction over time" },
  { value: "class", label: "Class Diagram", hint: "Object relationships" },
  { value: "er", label: "Entity Relationship", hint: "Database schemas" },
]
