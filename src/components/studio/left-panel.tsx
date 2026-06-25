"use client"

import * as React from "react"
import {
  FileCodeIcon,
  FileIcon,
  FileImageIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  FileTypeIcon,
  PresentationIcon,
  UploadCloudIcon,
  WorkflowIcon,
  CheckIcon,
  SparklesIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { Separator } from "@/components/ui/separator"
import { Button } from "@/components/ui/button"
import { type WorkspaceFile } from "@/lib/studio-data"

const FILE_ICONS = {
  pdf: FileTextIcon,
  doc: FileTypeIcon,
  markdown: FileTextIcon,
  code: FileCodeIcon,
  image: FileImageIcon,
  data: FileSpreadsheetIcon,
} as const

type LeftPanelProps = {
  files: WorkspaceFile[]
  selectedFileId: string | null
  onSelectFile: (id: string) => void
  onUpload: () => void
  selectedPresentation: "kctv" | "autoslides"
  onSelectPresentation: (method: "kctv" | "autoslides") => void
  runDiagram: boolean
  onToggleDiagram: (checked: boolean) => void
  onGenerate: () => void
  isGenerating: boolean
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="px-4 pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
      {children}
    </h2>
  )
}

export function LeftPanel({
  files,
  selectedFileId,
  onSelectFile,
  onUpload,
  selectedPresentation,
  onSelectPresentation,
  runDiagram,
  onToggleDiagram,
  onGenerate,
  isGenerating,
}: LeftPanelProps) {
  const canGenerate = selectedFileId !== null

  return (
    <aside className="flex w-full shrink-0 flex-col border-b bg-card lg:h-full lg:w-80 lg:border-b-0 lg:border-r">
      {/* Uploaded files / Source inputs */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:max-h-[40%]">
        <div className="flex items-center justify-between px-4 pt-4 pb-2">
          <h2 className="font-heading text-sm font-semibold">Source Documents</h2>
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
            {files.length}
          </span>
        </div>

        <div className="px-4 pb-3">
          <button
            type="button"
            onClick={onUpload}
            className="flex w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border bg-background px-4 py-3 text-center transition-colors hover:border-primary/50 hover:bg-muted"
          >
            <UploadCloudIcon className="size-4.5 text-muted-foreground" />
            <span className="text-xs font-medium">Click to browse file</span>
          </button>
        </div>

        <div className="px-2 overflow-y-auto max-h-36 scrollbar-hide">
          <ul className="flex flex-col gap-1 pb-2">
            {files.map((file) => {
              const Icon = FILE_ICONS[file.type] ?? FileIcon
              const isSelected = file.id === selectedFileId
              return (
                <li key={file.id}>
                  <button
                    type="button"
                    onClick={() => onSelectFile(file.id)}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-sm text-left transition-colors hover:bg-muted/80",
                      isSelected
                        ? "bg-primary/10 font-medium text-primary ring-1 ring-primary/20"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <Icon className={cn("size-4 shrink-0", isSelected ? "text-primary" : "text-muted-foreground")} />
                    <span className="min-w-0 flex-1 truncate text-xs">{file.name}</span>
                    <span className="shrink-0 text-[10px] text-muted-foreground">{file.size}</span>
                  </button>
                </li>
              )
            })}
            {files.length === 0 && (
              <li className="px-4 py-2 text-center text-xs text-muted-foreground">
                No files uploaded yet.
              </li>
            )}
          </ul>
        </div>
      </div>

      <Separator />

      {/* Presentation Method selection */}
      <div className="flex shrink-0 flex-col p-4 gap-2">
        <SectionTitle>Presentation Method</SectionTitle>
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => onSelectPresentation("kctv")}
            className={cn(
              "flex items-start gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-muted/50 w-full",
              selectedPresentation === "kctv" ? "border-primary bg-primary/5 ring-1 ring-primary/20" : "border-border"
            )}
          >
            <PresentationIcon className={cn("size-4.5 mt-0.5", selectedPresentation === "kctv" ? "text-primary" : "text-muted-foreground")} />
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold text-foreground">KCTV Beamer</div>
              <div className="text-[10px] text-muted-foreground mt-0.5">LaTeX slide deck generation</div>
            </div>
            {selectedPresentation === "kctv" && <CheckIcon className="size-4 text-primary shrink-0" />}
          </button>

          <button
            type="button"
            onClick={() => onSelectPresentation("autoslides")}
            className={cn(
              "flex items-start gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-muted/50 w-full",
              selectedPresentation === "autoslides" ? "border-primary bg-primary/5 ring-1 ring-primary/20" : "border-border"
            )}
          >
            <PresentationIcon className={cn("size-4.5 mt-0.5", selectedPresentation === "autoslides" ? "text-primary" : "text-muted-foreground")} />
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold text-foreground">Auto-Slides</div>
              <div className="text-[10px] text-muted-foreground mt-0.5">Vibrant Metropolis theme Beamer</div>
            </div>
            {selectedPresentation === "autoslides" && <CheckIcon className="size-4 text-primary shrink-0" />}
          </button>
        </div>
      </div>

      <Separator />

      {/* Diagram Options */}
      <div className="flex shrink-0 flex-col p-4 gap-2">
        <SectionTitle>Diagram Options</SectionTitle>
        <button
          type="button"
          onClick={() => onToggleDiagram(!runDiagram)}
          className={cn(
            "flex items-start gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-muted/50 w-full",
            runDiagram ? "border-primary bg-primary/5 ring-1 ring-primary/20" : "border-border"
          )}
        >
          <WorkflowIcon className={cn("size-4.5 mt-0.5", runDiagram ? "text-primary" : "text-muted-foreground")} />
          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold text-foreground">Run Diagram Agent</div>
            <div className="text-[10px] text-muted-foreground mt-0.5">Generate structure diagram (Placeholder)</div>
          </div>
          <span
            className={cn(
              "size-4.5 shrink-0 rounded border flex items-center justify-center transition-colors",
              runDiagram ? "border-primary bg-primary text-primary-foreground" : "border-border"
            )}
          >
            {runDiagram && <CheckIcon className="size-3" />}
          </span>
        </button>
      </div>

      <div className="mt-auto p-4 bg-muted/20 border-t">
        <Button
          onClick={onGenerate}
          disabled={!canGenerate || isGenerating}
          className="w-full gap-1.5"
          size="lg"
        >
          <SparklesIcon className="size-4" />
          {isGenerating ? "Generating..." : "Generate Output"}
        </Button>
        <p className="mt-2 text-center text-[10px] text-muted-foreground">
          {!selectedFileId
            ? "Please select a source document"
            : `Selected file ready for generation`}
        </p>
      </div>
    </aside>
  )
}


