"use client"

import * as React from "react"

import { AppHeader } from "@/components/studio/app-header"
import { LeftPanel } from "@/components/studio/left-panel"
import { CenterPanel } from "@/components/studio/center-panel"
import { LlmConfigDialog } from "@/components/studio/llm-config-dialog"
import { type WorkspaceFile, type LlmConfig } from "@/lib/studio-data"
import {
  API_BASE,
  saveConfig,
  generate,
  pollOutput,
  type LogLine,
} from "@/lib/api"

export default function Page() {
  const [files, setFiles] = React.useState<(WorkspaceFile & { fileObject: File })[]>([])
  const [selectedFileId, setSelectedFileId] = React.useState<string | null>(null)
  const [selectedPresentation, setSelectedPresentation] = React.useState<"kctv" | "autoslides">("kctv")
  const [runDiagram, setRunDiagram] = React.useState(false)
  const [activeTab, setActiveTab] = React.useState("presentation")
  const [logs, setLogs] = React.useState<LogLine[]>([])
  const [pdfUrl, setPdfUrl] = React.useState<string | null>(null)
  const [isGenerating, setIsGenerating] = React.useState(false)
  const [settingsOpen, setSettingsOpen] = React.useState(false)
  const [backendStatus, setBackendStatus] = React.useState<"checking" | "online" | "offline">("checking")
  const [config, setConfig] = React.useState<LlmConfig>(() => {
    const saved = localStorage.getItem("studio_api_key")
    return {
      studioApiKey: saved || "",
    }
  })

  React.useEffect(() => {
    async function checkHealth() {
      try {
        const res = await fetch(`${API_BASE}/health`)
        if (res.ok) {
          const data = await res.json()
          if (data.status === "ok") {
            setBackendStatus("online")
            return
          }
        }
        setBackendStatus("offline")
      } catch (err) {
        setBackendStatus("offline")
      }
    }
    checkHealth()
    const interval = setInterval(checkHealth, 10000)
    return () => clearInterval(interval)
  }, [])

  async function handleSaveConfig(newConfig: LlmConfig) {
    try {
      if (newConfig.studioApiKey) {
        await saveConfig(newConfig)
      }
      localStorage.setItem("studio_api_key", newConfig.studioApiKey)
      setConfig(newConfig)
    } catch (err) {
      alert(`Failed to verify key on backend: ${err instanceof Error ? err.message : "Unknown error"}`)
    }
  }

  const addLog = (text: string, level: LogLine["level"] = "info") => {
    const time = new Date().toLocaleTimeString()
    setLogs((prev) => [...prev, { time, level, text }])
  }

  async function handleGenerate() {
    if (!selectedFileId) {
      alert("Please upload and select a source file first.")
      return
    }

    const fileRecord = files.find((f) => f.id === selectedFileId)
    if (!fileRecord) {
      alert("Selected file not found.")
      return
    }

    setIsGenerating(true)
    setActiveTab("output")
    setLogs([])
    setPdfUrl(null)

    // Log diagram agent startup if enabled
    if (runDiagram) {
      addLog("Starting Diagram Agent (Independent Module)...", "info")
      addLog("Diagram Agent is analyzing source document layout...", "cmd")
      
      // Simulate diagram agent running independently
      setTimeout(() => {
        addLog("Diagram Agent: Method is currently a placeholder. No diagram output will be returned.", "warn")
        addLog("Diagram Agent process completed.", "ok")
      }, 2500)
    }

    addLog(`Initiating presentation generation using ${selectedPresentation.toUpperCase()}...`, "info")
    addLog(`Uploading file: ${fileRecord.name} (${fileRecord.size})`, "info")

    try {
      const jobId = await generate(fileRecord.fileObject, selectedPresentation, config.studioApiKey)
      addLog(`Generation job successfully started! Job ID: ${jobId}`, "ok")
      addLog(`Waiting for backend compilation... (this might take a few minutes)`, "info")

      let attempts = 0
      const maxAttempts = 150
      const poll = setInterval(async () => {
        attempts++
        if (attempts > maxAttempts) {
          clearInterval(poll)
          addLog("Generation timed out. Please check backend logs.", "warn")
          setIsGenerating(false)
          return
        }

        try {
          addLog(`Polling job status (Attempt ${attempts})...`, "cmd")
          const result = await pollOutput(jobId)

          if (result.status === "error") {
            clearInterval(poll)
            addLog(`Compilation failed: ${result.reason}`, "warn")
            setIsGenerating(false)
            alert(`Generation failed: ${result.reason}`)
          } else if (result.status === "done") {
            clearInterval(poll)
            addLog(`Job completed! PDF generated successfully.`, "ok")
            const url = URL.createObjectURL(result.blob)
            setPdfUrl(url)
            setActiveTab("presentation")
            setIsGenerating(false)
          } else {
            addLog(`Job ${jobId} is still processing in the background...`, "info")
          }
        } catch (pollErr) {
          addLog(`Polling connection error: ${pollErr instanceof Error ? pollErr.message : "Unknown error"}`, "warn")
        }
      }, 4000)
    } catch (err) {
      addLog(`Generation initialization failed: ${err instanceof Error ? err.message : "Unknown error"}`, "warn")
      setIsGenerating(false)
      alert(`Generation failed: ${err instanceof Error ? err.message : "Unknown error"}`)
    }
  }

  function formatBytes(bytes: number, decimals = 2) {
    if (bytes === 0) return "0 Bytes"
    const k = 1024
    const dm = decimals < 0 ? 0 : decimals
    const sizes = ["Bytes", "KB", "MB", "GB"]
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + " " + sizes[i]
  }

  function getFileType(fileName: string): WorkspaceFile["type"] {
    const ext = fileName.split(".").pop()?.toLowerCase() || ""
    if (ext === "pdf") return "pdf"
    if (["doc", "docx"].includes(ext)) return "doc"
    if (["md", "markdown"].includes(ext)) return "markdown"
    if (["txt", "py", "js", "ts", "tsx", "html", "css", "c", "cpp"].includes(ext)) return "code"
    if (["png", "jpg", "jpeg", "gif", "svg"].includes(ext)) return "image"
    if (["csv", "xlsx", "xls", "json"].includes(ext)) return "data"
    return "pdf"
  }

  async function handleUpload() {
    const input = document.createElement("input")
    input.type = "file"
    input.onchange = () => {
      const file = input.files?.[0]
      if (!file) return

      const newFileId = Math.random().toString(36).substring(7)
      const newFile = {
        id: newFileId,
        name: file.name,
        type: getFileType(file.name),
        size: formatBytes(file.size),
        fileObject: file,
      }

      setFiles((prev) => [newFile, ...prev])
      setSelectedFileId(newFileId)
    }
    input.click()
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background text-foreground animate-in fade-in">
      <AppHeader onOpenSettings={() => setSettingsOpen(true)} />

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
        <LeftPanel
          files={files}
          selectedFileId={selectedFileId}
          onSelectFile={setSelectedFileId}
          onUpload={handleUpload}
          selectedPresentation={selectedPresentation}
          onSelectPresentation={setSelectedPresentation}
          runDiagram={runDiagram}
          onToggleDiagram={setRunDiagram}
          onGenerate={handleGenerate}
          isGenerating={isGenerating}
        />

        <main className="flex min-h-0 flex-1 flex-col">
          <CenterPanel
            activeTab={activeTab}
            onTabChange={setActiveTab}
            backendStatus={backendStatus}
            logs={logs}
            pdfUrl={pdfUrl}
            onGenerate={handleGenerate}
            isGenerating={isGenerating}
          />
        </main>
      </div>

      <LlmConfigDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        config={config}
        onSave={handleSaveConfig}
      />
    </div>
  )
}


