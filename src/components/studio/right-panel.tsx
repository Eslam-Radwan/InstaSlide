"use client"

import * as React from "react"
import {
  FileCodeIcon,
  FileIcon,
  FileImageIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  FileTypeIcon,
  WorkflowIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Separator } from "@/components/ui/separator"
import { DIAGRAM_APPROACHES, type WorkspaceFile } from "@/lib/studio-data"

const FILE_ICONS = {
  pdf: FileTextIcon,
  doc: FileTypeIcon,
  markdown: FileTextIcon,
  code: FileCodeIcon,
  image: FileImageIcon,
  data: FileSpreadsheetIcon,
} as const

type RightPanelProps = {
  files: WorkspaceFile[]
  selectedInputId: string | null
  onSelectInput: (id: string) => void
  selectedApproaches: Set<string>
  onToggleApproach: (value: string) => void
  onGenerate: () => void
  isGenerating: boolean
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
      {children}
    </p>
  )
}

export function RightPanel({
  files,
  selectedInputId,
  onSelectInput,
  selectedApproaches,
  onToggleApproach,
  onGenerate,
  isGenerating,
}: RightPanelProps) {
  const canGenerate = selectedInputId !== null && selectedApproaches.size > 0

  return (
    <aside className="flex w-full shrink-0 flex-col border-t bg-card lg:h-full lg:w-[340px] lg:border-l lg:border-t-0">
      <div className="flex shrink-0 items-center gap-2 px-4 pt-4 pb-3">
        <WorkflowIcon className="size-4 text-primary" />
        <h2 className="font-heading text-sm font-semibold">Diagram Generation</h2>
      </div>

      <Separator />

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4">
        {/* Input file selection (single source) */}
        <SectionLabel>Source Input</SectionLabel>
        <p className="mb-2 text-xs text-muted-foreground">
          Choose the file to generate a diagram from.
        </p>
        <div className="mb-5 flex flex-col gap-1 rounded-lg border bg-background p-1">
          {files.map((file) => {
            const Icon = FILE_ICONS[file.type] ?? FileIcon
            const active = file.id === selectedInputId
            return (
              <button
                type="button"
                key={file.id}
                onClick={() => onSelectInput(file.id)}
                aria-pressed={active}
                className={cn(
                  "flex items-center gap-2.5 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-muted",
                  active && "bg-primary/10 hover:bg-primary/10",
                )}
              >
                <Icon
                  className={cn(
                    "size-4 shrink-0",
                    active ? "text-primary" : "text-muted-foreground",
                  )}
                />
                <span className="min-w-0 flex-1 truncate text-sm">{file.name}</span>
                <span
                  className={cn(
                    "size-3.5 shrink-0 rounded-full border",
                    active ? "border-[4px] border-primary" : "border-border",
                  )}
                  aria-hidden
                />
              </button>
            )
          })}
        </div>

        {/* Approach selection (multiple) */}
        <SectionLabel>Approaches</SectionLabel>
        <p className="mb-2 text-xs text-muted-foreground">
          Select one or more diagram styles to produce.
        </p>
        <div className="flex flex-col gap-1 rounded-lg border bg-background p-1">
          {DIAGRAM_APPROACHES.map((a) => {
            const checked = selectedApproaches.has(a.value)
            return (
              <label
                key={a.value}
                className="flex cursor-pointer items-start gap-2.5 rounded-md px-2 py-1.5 hover:bg-muted"
              >
                <Checkbox
                  className="mt-0.5"
                  checked={checked}
                  onCheckedChange={() => onToggleApproach(a.value)}
                  aria-label={`Use ${a.label} approach`}
                />
                <span className="flex min-w-0 flex-col">
                  <span className="text-sm font-medium">{a.label}</span>
                  <span className="text-xs text-muted-foreground">{a.hint}</span>
                </span>
              </label>
            )
          })}
        </div>
      </div>

      <Separator />

      {/* Generate */}
      <div className="shrink-0 bg-muted/40 p-4">
        <Button className="w-full" size="lg" onClick={onGenerate} disabled={!canGenerate || isGenerating}>
          <WorkflowIcon data-icon="inline-start" />
          {isGenerating ? "Generating…" : "Generate Diagram"}
        </Button>
        <p className="mt-2 text-center text-xs text-muted-foreground">
          {selectedApproaches.size} approach{selectedApproaches.size === 1 ? "" : "es"} ·{" "}
          {selectedInputId ? "1 source" : "no source"}
        </p>
      </div>
    </aside>
  )
}
