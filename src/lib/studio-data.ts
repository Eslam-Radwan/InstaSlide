export type WorkspaceFile = {
  id: string
  name: string
  type: "pdf" | "doc" | "markdown" | "code" | "image" | "data"
  size: string
  path?: string
}

export type LlmConfig = {
  studioApiKey: string
}
