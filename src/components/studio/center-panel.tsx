"use client"

import {
  PresentationIcon,
  SparklesIcon,
  TerminalIcon,
  FileTextIcon,
  Download,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { Button, buttonVariants } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import * as React from "react"
import { type LogLine } from "@/lib/api"

type CenterPanelProps = {
  activeTab: string
  onTabChange: (value: string) => void
  backendStatus: "checking" | "online" | "offline"
  logs: LogLine[]
  pdfUrl: string | null
  onGenerate?: () => void
  isGenerating?: boolean
  mobileLeftPanel?: React.ReactNode
}

const LEVEL_STYLES: Record<LogLine["level"], string> = {
  info: "text-sky-400",
  ok: "text-emerald-400",
  warn: "text-amber-400",
  cmd: "text-foreground",
}

export function CenterPanel({
  activeTab,
  onTabChange,
  backendStatus,
  logs,
  pdfUrl,
  onGenerate,
  isGenerating,
  mobileLeftPanel,
}: CenterPanelProps) {
  return (
    <Tabs
      value={activeTab}
      onValueChange={(v) => onTabChange(v as string)}
      className="flex min-h-0 flex-1 flex-col gap-0 animate-in fade-in"
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b bg-card px-4 py-2.5">
        <TabsList>
          <TabsTrigger value="setup" className="lg:hidden">
            <FileTextIcon data-icon="inline-start" className="size-4 mr-1.5" />
            Setup
          </TabsTrigger>
          <TabsTrigger value="presentation">
            <PresentationIcon data-icon="inline-start" />
            Presentation
          </TabsTrigger>
          <TabsTrigger value="output">
            <TerminalIcon data-icon="inline-start" />
            Output Log
          </TabsTrigger>
        </TabsList>
        <div className="flex items-center gap-3">
          {onGenerate && (
            <Button
              onClick={onGenerate}
              disabled={isGenerating}
              className="gap-1.5"
              size="sm"
            >
              <SparklesIcon className="size-3.5" />
              {isGenerating ? "Generating..." : "Generate Output"}
            </Button>
          )}
          <span className="hidden text-xs text-muted-foreground sm:inline">
            Backend:{" "}
            {backendStatus === "online" ? (
              <span className="inline-flex items-center gap-1 font-medium text-emerald-500">
                <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live
              </span>
            ) : backendStatus === "offline" ? (
              <span className="inline-flex items-center gap-1 font-medium text-destructive">
                <span className="size-1.5 rounded-full bg-destructive" />
                Offline
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-medium text-amber-500">
                <span className="size-1.5 rounded-full bg-amber-500 animate-pulse" />
                Checking...
              </span>
            )}
          </span>
        </div>
      </div>

      {/* Setup Tab Content (Mobile Only) */}
      {mobileLeftPanel && (
        <TabsContent value="setup" className="min-h-0 overflow-y-auto bg-card flex-1 flex flex-col h-full lg:hidden">
          {mobileLeftPanel}
        </TabsContent>
      )}

      {/* Presentation Preview */}
      <TabsContent value="presentation" className="min-h-0 overflow-hidden bg-muted/30 flex-1 flex flex-col h-full">
        {pdfUrl ? (
          <div className="flex h-full w-full flex-col p-4 gap-3 flex-1">
            {/* Desktop-only Header Bar */}
            <div className="hidden lg:flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-xs font-medium text-foreground">Generated Presentation PDF</span>
              </div>
              <a
                href={pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                download="presentation.pdf"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-8 gap-1.5 cursor-pointer")}
              >
                <Download className="size-3.5" />
                Open / Download PDF
              </a>
            </div>

            {/* Desktop Live Preview */}
            <iframe
              src={pdfUrl}
              className="hidden lg:block h-full w-full flex-1 rounded-lg border bg-card shadow-sm"
              title="Presentation View"
            />

            {/* Mobile Fallback Card */}
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center bg-card rounded-lg border shadow-sm lg:hidden h-full">
              <PresentationIcon className="size-12 text-primary mb-3" />
              <h3 className="font-heading text-base font-semibold">Mobile PDF Preview</h3>
              <p className="mt-1 mb-5 text-xs text-muted-foreground max-w-[280px]">
                Mobile browsers do not support embedding PDF previews. Tap below to view your presentation natively.
              </p>
              <a
                href={pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                download="presentation.pdf"
                className={cn(buttonVariants({ variant: "default", size: "default" }), "w-full sm:w-auto gap-1.5 cursor-pointer")}
              >
                <Download className="size-4" />
                Open Presentation PDF
              </a>
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center h-full">
            <PresentationIcon className="size-12 text-muted-foreground/40 mb-3" />
            <h2 className="text-pretty font-heading text-lg font-semibold">No presentation generated yet</h2>
            <p className="mt-1 mb-4 text-sm text-muted-foreground">Select a document in the left panel and click Generate Output.</p>
            {onGenerate && (
              <Button 
                onClick={onGenerate} 
                disabled={isGenerating} 
                className="gap-1.5"
              >
                <SparklesIcon className="size-4" />
                {isGenerating ? "Generating..." : "Generate Output"}
              </Button>
            )}
          </div>
        )}
      </TabsContent>

      {/* Output Log (terminal) */}
      <TabsContent value="output" className="min-h-0 overflow-hidden bg-neutral-950 flex-1 flex flex-col h-full">
        <div className="flex h-full flex-col flex-1">
          <div className="flex shrink-0 items-center gap-2 border-b border-white/10 px-4 py-2.5">
            <TerminalIcon className="size-4 text-neutral-400" />
            <span className="font-mono text-xs text-neutral-300">generation.log</span>
            {logs.length > 0 && !isGenerating && (
              <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-emerald-400">
                <span className="size-1.5 rounded-full bg-emerald-400" />
                idle
              </span>
            )}
            {isGenerating && (
              <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-amber-400">
                <span className="size-1.5 rounded-full bg-amber-400 animate-pulse" />
                running
              </span>
            )}
          </div>
          <ScrollArea className="min-h-0 flex-1">
            <div className="flex flex-col gap-0.5 p-4 font-mono text-xs leading-relaxed">
              {logs.length > 0 ? (
                logs.map((line, i) => (
                  <div key={i} className="flex gap-3">
                    <span className="shrink-0 text-neutral-600 select-none">{line.time}</span>
                    <span className={cn("whitespace-pre-wrap", LEVEL_STYLES[line.level])}>
                      {line.text}
                    </span>
                  </div>
                ))
              ) : (
                <div className="text-neutral-500 py-8 text-center font-sans">
                  No generation logs available.
                </div>
              )}
            </div>
          </ScrollArea>
        </div>
      </TabsContent>
    </Tabs>
  )
}

