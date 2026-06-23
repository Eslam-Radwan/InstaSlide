"use client"

import * as React from "react"
import {
  FileCodeIcon,
  FileIcon,
  FileImageIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  FileTypeIcon,
  FolderIcon,
  PresentationIcon,
  UploadCloudIcon,
  WorkflowIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { Separator } from "@/components/ui/separator"
import { type OutputNode, type WorkspaceFile } from "@/lib/studio-data"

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
  outputTree: OutputNode[]
  onUpload: () => void
  onSelectOutput?: (node: OutputNode) => void
  selectedOutputId?: string | null
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="px-4 pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
      {children}
    </h2>
  )
}

type OutputTreeProps = {
  nodes: OutputNode[]
  depth?: number
  onSelectNode?: (node: OutputNode) => void
  selectedNodeId?: string | null
}

function OutputTree({ nodes, depth = 0, onSelectNode, selectedNodeId }: OutputTreeProps) {
  return (
    <ul className="flex flex-col gap-0.5">
      {nodes.map((node) => (
        <li key={node.id}>
          <button
            type="button"
            onClick={() => onSelectNode?.(node)}
            className={cn(
              "flex w-full items-center gap-2 rounded-md px-2 py-1 text-sm hover:bg-muted text-left transition-colors",
              node.id === selectedNodeId && "bg-muted font-medium text-primary ring-1 ring-primary/20",
            )}
            style={{ paddingLeft: `${depth * 14 + 8}px` }}
          >
            {node.kind === "folder" ? (
              <FolderIcon className="size-4 shrink-0 text-muted-foreground" />
            ) : node.fileType === "slides" ? (
              <PresentationIcon className="size-4 shrink-0 text-primary" />
            ) : node.fileType === "diagram" ? (
              <WorkflowIcon className="size-4 shrink-0 text-primary" />
            ) : (
              <FileIcon className="size-4 shrink-0 text-muted-foreground" />
            )}
            <span className={cn("truncate", node.kind === "folder" && "font-medium")}>
              {node.name}
            </span>
          </button>
          {node.children && node.children.length > 0 ? (
            <OutputTree 
              nodes={node.children} 
              depth={depth + 1} 
              onSelectNode={onSelectNode}
              selectedNodeId={selectedNodeId}
            />
          ) : null}
        </li>
      ))}
    </ul>
  )
}

export function LeftPanel({ 
  files, 
  outputTree, 
  onUpload, 
  onSelectOutput, 
  selectedOutputId 
}: LeftPanelProps) {
  return (
    <aside className="flex w-full shrink-0 flex-col border-b bg-card lg:h-full lg:w-72 lg:border-b-0 lg:border-r">
      {/* Uploaded files */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:min-h-40">
        <div className="flex items-center justify-between px-4 pt-4 pb-3">
          <h2 className="font-heading text-sm font-semibold">Insta-Slide/input</h2>
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
            {files.length}
          </span>
        </div>

        <div className="px-4 pb-3">
          <button
            type="button"
            onClick={onUpload}
            className="flex w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border bg-background px-4 py-4 text-center transition-colors hover:border-primary/50 hover:bg-muted"
          >
            <UploadCloudIcon className="size-5 text-muted-foreground" />
            <span className="text-sm font-medium">Drag &amp; drop files</span>
            <span className="text-xs text-muted-foreground">or click to browse</span>
          </button>
        </div>

        <div className="px-2">
          <ul className="flex flex-col gap-0.5 pb-2">
            {files.map((file) => {
              const Icon = FILE_ICONS[file.type] ?? FileIcon
              return (
                <li
                  key={file.id}
                  className="flex items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-muted"
                >
                  <Icon className="size-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate text-sm">{file.name}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{file.size}</span>
                </li>
              )
            })}
          </ul>
        </div>
      </div>

      <Separator />

      {/* Final output */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-muted/30 lg:min-h-40">
        <div className="pt-4">
          <SectionTitle>Final Output</SectionTitle>
        </div>
        <div className="px-2 pb-3">
          <OutputTree 
            nodes={outputTree} 
            onSelectNode={onSelectOutput}
            selectedNodeId={selectedOutputId}
          />
        </div>
      </div>
    </aside>
  )
}
