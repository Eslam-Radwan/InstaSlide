"use client"

import * as React from "react"
import {
  SparklesIcon,
  ArrowRightIcon,
  PresentationIcon,
  TerminalIcon,
} from "lucide-react"

import { Routes, Route, useNavigate } from "react-router-dom"

import { AppHeader } from "@/components/studio/app-header"
import { LeftPanel } from "@/components/studio/left-panel"
import { CenterPanel } from "@/components/studio/center-panel"
import { LlmConfigDialog } from "@/components/studio/llm-config-dialog"
import { type WorkspaceFile, type LlmConfig } from "@/lib/studio-data"
import {
  API_BASE,
  generate,
  pollOutput,
  type LogLine,
} from "@/lib/api"

export default function Page() {
  const navigate = useNavigate()
  const [files, setFiles] = React.useState<(WorkspaceFile & { fileObject: File })[]>([])
  const [selectedFileId, setSelectedFileId] = React.useState<string | null>(null)
  const [selectedPresentation, setSelectedPresentation] = React.useState<"kctv" | "autoslides">("kctv")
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

  React.useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setActiveTab("setup")
    }
  }, [])

  function handleSaveConfig(newConfig: LlmConfig) {
    localStorage.setItem("studio_api_key", newConfig.studioApiKey)
    setConfig(newConfig)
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
    <Routes>
      <Route
        path="/dashboard"
        element={
          <div className="flex h-screen flex-col overflow-hidden bg-background text-foreground animate-in fade-in">
            <AppHeader onOpenSettings={() => setSettingsOpen(true)} onNavigate={navigate} />

            <div className="flex min-h-0 flex-1 flex-col lg:flex-row lg:overflow-hidden">
              {/* Desktop Sidebar */}
              <div className="hidden lg:block lg:w-80 lg:shrink-0 lg:border-r">
                <LeftPanel
                  files={files}
                  selectedFileId={selectedFileId}
                  onSelectFile={setSelectedFileId}
                  onUpload={handleUpload}
                  selectedPresentation={selectedPresentation}
                  onSelectPresentation={setSelectedPresentation}
                  onGenerate={handleGenerate}
                  isGenerating={isGenerating}
                  className="h-full"
                />
              </div>

              <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <CenterPanel
                  activeTab={activeTab}
                  onTabChange={setActiveTab}
                  backendStatus={backendStatus}
                  logs={logs}
                  pdfUrl={pdfUrl}
                  onGenerate={handleGenerate}
                  isGenerating={isGenerating}
                  mobileLeftPanel={
                    <LeftPanel
                      files={files}
                      selectedFileId={selectedFileId}
                      onSelectFile={setSelectedFileId}
                      onUpload={handleUpload}
                      selectedPresentation={selectedPresentation}
                      onSelectPresentation={setSelectedPresentation}
                      onGenerate={handleGenerate}
                      isGenerating={isGenerating}
                      className="h-full border-0"
                    />
                  }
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
        }
      />
      <Route
        path="*"
        element={
          <div className="relative min-h-screen overflow-x-hidden bg-background text-foreground flex flex-col font-sans select-none selection:bg-primary/20">
            {/* Ambient background glows */}
            <div className="absolute top-[-10%] left-[-10%] -z-10 size-[500px] rounded-full bg-primary/10 blur-3xl opacity-70 animate-pulse" />
            <div className="absolute bottom-[10%] right-[-10%] -z-10 size-[600px] rounded-full bg-indigo-500/10 blur-3xl opacity-50" />

            {/* Hero Section */}
            <section className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center lg:px-12 relative animate-in fade-in slide-in-from-bottom-6 duration-700">
              {/* Logo Branding directly inside Hero */}
              <div className="flex items-center gap-2.5 mb-10">
                <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-lg shadow-primary/20">
                  <SparklesIcon className="size-4.5" />
                </div>
                <span className="font-heading text-sm font-semibold tracking-tight">InstaSlide Studio</span>
              </div>
              <div className="max-w-3xl flex flex-col items-center gap-6">
                {/* Tagline pill */}
                <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs text-primary font-medium animate-bounce">
                  <SparklesIcon className="size-3" />
                  <span>Next Generation PDF to Slides Compiler</span>
                </div>

                {/* Main Headline */}
                <h1 className="font-heading text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl bg-clip-text text-transparent bg-gradient-to-r from-foreground via-foreground/90 to-primary">
                  Transform Papers into Presentations. Instantly.
                </h1>

                {/* Subtitle */}
                <p className="max-w-xl text-sm sm:text-base text-muted-foreground leading-relaxed">
                  Leverage multi-agent AI workflows to convert academic PDFs and papers into beautifully structured, compiled LaTeX Beamer presentations.
                </p>

                {/* CTA Button */}
                <div className="mt-4 flex flex-col sm:flex-row items-center gap-4 w-full justify-center">
                  <button
                    onClick={() => navigate("/dashboard")}
                    className="group relative inline-flex h-12 w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-primary px-8 text-sm font-semibold text-primary-foreground transition-all hover:bg-primary/95 cursor-pointer shadow-lg shadow-primary/25 hover:shadow-primary/35 hover:scale-[1.02] active:scale-[0.98] duration-200"
                  >
                    Go to Dashboard
                    <ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-1" />
                  </button>
                </div>
              </div>

              {/* Features Grid */}
              <div className="mt-24 grid w-full max-w-5xl gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {/* Feature 1 */}
                <div className="flex flex-col items-start text-left p-6 rounded-2xl border border-foreground/5 bg-card hover:border-primary/20 transition-all duration-200">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary mb-4">
                    <PresentationIcon className="size-5" />
                  </div>
                  <h3 className="font-heading text-sm font-bold">KCTV Beamer</h3>
                  <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                    Generate sleek, formal academic LaTeX presentation slide decks automatically compiled with our native TeX workflows.
                  </p>
                </div>

                {/* Feature 2 */}
                <div className="flex flex-col items-start text-left p-6 rounded-2xl border border-foreground/5 bg-card hover:border-primary/20 transition-all duration-200">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-500 mb-4">
                    <SparklesIcon className="size-5" />
                  </div>
                  <h3 className="font-heading text-sm font-bold">Auto-Slides</h3>
                  <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                    Render vibrant presentation slides themed after modern designs such as Metropolis Beamer, fully customized dynamically.
                  </p>
                </div>

                {/* Feature 3 */}
                <div className="flex flex-col items-start text-left p-6 rounded-2xl border border-foreground/5 bg-card hover:border-primary/20 transition-all duration-200 sm:col-span-2 lg:col-span-1">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-500 mb-4">
                    <TerminalIcon className="size-5" />
                  </div>
                  <h3 className="font-heading text-sm font-bold">Real-time Compiler Logs</h3>
                  <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                    Watch execution logs, compiler stdout, and warning streams line-by-line as the AI constructs and compiles slides.
                  </p>
                </div>
              </div>
            </section>

            {/* Footer */}
            <footer className="mt-auto border-t border-foreground/5 py-6 text-center text-xs text-muted-foreground bg-background/50">
              <p>© 2026 InstaSlide Studio. Built for research &amp; academic presentations.</p>
            </footer>
          </div>
        }
      />
    </Routes>
  )
}


