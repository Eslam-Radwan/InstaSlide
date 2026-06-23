"use client"

import * as React from "react"

import { AppHeader } from "@/components/studio/app-header"
import { LeftPanel } from "@/components/studio/left-panel"
import { CenterPanel } from "@/components/studio/center-panel"
import { RightPanel } from "@/components/studio/right-panel"
import { LlmConfigDialog } from "@/components/studio/llm-config-dialog"
import {
  DIAGRAM_APPROACHES,
  PRESENTATION_MODELS,
  type GeneratedDiagram,
  type WorkspaceFile,
  type LlmConfig,
  type OutputNode,
} from "@/lib/studio-data"
import {
  uploadFile,
  generatePresentation,
  fetchFiles,
  fetchOutputs,
  fetchSlides,
  fetchLogs,
  fetchFigures,
  API_BASE,
  type SlideData,
  type LogLine,
  type FigureData,
} from "@/lib/api"

export default function Page() {
  const [files, setFiles] = React.useState<WorkspaceFile[]>([])
  const [selectedInputId, setSelectedInputId] = React.useState<string | null>(null)
  const [selectedApproaches, setSelectedApproaches] = React.useState<Set<string>>(
    () => new Set([DIAGRAM_APPROACHES[0].value]),
  )
  const [model, setModel] = React.useState(PRESENTATION_MODELS[0].value)
  const [activeTab, setActiveTab] = React.useState("presentation")
  const [diagrams, setDiagrams] = React.useState<GeneratedDiagram[]>([])
  const [selectedDiagramId, setSelectedDiagramId] = React.useState<string | null>(null)
  const [outputTree, setOutputTree] = React.useState<OutputNode[]>([])
  const [selectedOutputId, setSelectedOutputId] = React.useState<string | null>(null)
  const [slides, setSlides] = React.useState<SlideData[]>([])
  const [logs, setLogs] = React.useState<LogLine[]>([])
  const [figures, setFigures] = React.useState<FigureData[]>([])
  const [isGenerating, setIsGenerating] = React.useState(false)
  const [settingsOpen, setSettingsOpen] = React.useState(false)
  const [backendStatus, setBackendStatus] = React.useState<"checking" | "online" | "offline">("checking")
  const [config, setConfig] = React.useState<LlmConfig>({
    baseUrl: "https://api.openai.com/v1",
    apiKey: "",
    modelName: "gpt-4o",
  })

  React.useEffect(() => {
    async function checkHealth() {
      try {
        const res = await fetch(`${API_BASE}/api/health`)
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

  // Select first output PDF by default if none selected
  React.useEffect(() => {
    if (outputTree.length > 0 && !selectedOutputId) {
      const firstPdf = outputTree.find(node => node.name.endsWith(".pdf"))
      if (firstPdf) {
        setSelectedOutputId(firstPdf.id)
      }
    }
  }, [outputTree, selectedOutputId])

  const selectedOutput = outputTree.find((node) => node.id === selectedOutputId) ?? null
  const pdfUrl = selectedOutput && selectedOutput.name.endsWith(".pdf")
    ? `${API_BASE}/output/${selectedOutput.name}`
    : (outputTree.find(node => node.name.endsWith(".pdf")) 
       ? `${API_BASE}/output/${outputTree.find(node => node.name.endsWith(".pdf"))?.name}` 
       : null)

  React.useEffect(() => {
    async function loadData() {
      try {
        const loadedFiles = await fetchFiles()
        setFiles(loadedFiles)
        if (loadedFiles.length > 0) {
          setSelectedInputId(loadedFiles[0].id)
        }
        
        const loadedOutputs = await fetchOutputs()
        setOutputTree(loadedOutputs)
        
        const loadedSlides = await fetchSlides()
        setSlides(loadedSlides)
        
        const loadedLogs = await fetchLogs()
        setLogs(loadedLogs)

        const loadedFigures = await fetchFigures()
        setFigures(loadedFigures)
      } catch (err) {
        console.error("Failed to load initial data", err)
      }
    }
    loadData()
  }, [])

  function toggleApproach(value: string) {
    setSelectedApproaches((prev) => {
      const next = new Set(prev)
      if (next.has(value)) next.delete(value)
      else next.add(value)
      return next
    })
  }

  async function handleUpload() {
    const input = document.createElement("input")
    input.type = "file"
    input.onchange = async () => {
      const file = input.files?.[0]
      if (!file) return
      try {
        const result = await uploadFile(file)
        const newFile: WorkspaceFile = {
          id: result.id,
          name: result.name,
          type: result.type as WorkspaceFile["type"],
          size: result.size,
          path: result.path,
        }
        setFiles((prev) => [newFile, ...prev])
        setSelectedInputId(newFile.id)
      } catch (e) {
        alert(`Upload failed: ${e instanceof Error ? e.message : "Unknown error"}`)
      }
    }
    input.click()
  }

  async function handleGenerate() {
    if (!selectedInputId || selectedApproaches.size === 0) return
    setIsGenerating(true)
    setActiveTab("diagram")

    const sourceFile = files.find((f) => f.id === selectedInputId)
    if (!sourceFile?.path) {
      alert("Please upload a file first (file path missing).")
      setIsGenerating(false)
      return
    }

    try {
      const result = await generatePresentation({
        inputDir: "input",
        sourceFile: sourceFile.path,
        approaches: Array.from(selectedApproaches),
        model,
        llmConfig: config,
      })

      const created: GeneratedDiagram[] = result.diagrams.map((d) => ({
        id: d.id,
        name: d.name,
        approach: d.approach,
        createdAt: d.createdAt,
        description: d.description,
      }))

      setDiagrams((prev) => [...created, ...prev])
      if (created[0]) setSelectedDiagramId(created[0].id)

      // Dynamically load the generated slides, outputs, and log outputs from the backend
      try {
        setSelectedOutputId(null)
        const loadedOutputs = await fetchOutputs()
        setOutputTree(loadedOutputs)
        
        const loadedSlides = await fetchSlides(sourceFile.path)
        setSlides(loadedSlides)
        
        const loadedLogs = await fetchLogs()
        setLogs(loadedLogs)

        const loadedFigures = await fetchFigures()
        setFigures(loadedFigures)
      } catch (refreshErr) {
        console.error("Failed to refresh output data after generation", refreshErr)
      }
    } catch (e) {
      alert(`Generation failed: ${e instanceof Error ? e.message : "Unknown error"}`)
    } finally {
      setIsGenerating(false)
    }
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background text-foreground">
      <AppHeader
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
        <LeftPanel 
          files={files} 
          outputTree={outputTree} 
          onUpload={handleUpload} 
          onSelectOutput={(node) => setSelectedOutputId(node.id)}
          selectedOutputId={selectedOutputId}
        />

        <main className="flex min-h-0 flex-1 flex-col">
          <CenterPanel
            activeTab={activeTab}
            onTabChange={setActiveTab}
            backendStatus={backendStatus}
            diagrams={diagrams}
            selectedDiagramId={selectedDiagramId}
            onSelectDiagram={setSelectedDiagramId}
            slides={slides}
            logs={logs}
            pdfUrl={pdfUrl}
            onGenerate={handleGenerate}
            isGenerating={isGenerating}
            figures={figures}
          />
        </main>

        <RightPanel
          files={files}
          selectedInputId={selectedInputId}
          onSelectInput={setSelectedInputId}
          selectedApproaches={selectedApproaches}
          onToggleApproach={toggleApproach}
          onGenerate={handleGenerate}
          isGenerating={isGenerating}
        />
      </div>

      <LlmConfigDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        config={config}
        onSave={setConfig}
      />
    </div>
  )
}
