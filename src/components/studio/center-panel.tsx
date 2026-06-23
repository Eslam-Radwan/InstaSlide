"use client"

import {
  CodeIcon,
  MaximizeIcon,
  PresentationIcon,
  SparklesIcon,
  TerminalIcon,
  WorkflowIcon,
  FileImageIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import * as React from "react"
import { type GeneratedDiagram } from "@/lib/studio-data"
import { type SlideData, type LogLine, type FigureData, API_BASE } from "@/lib/api"

type CenterPanelProps = {
  activeTab: string
  onTabChange: (value: string) => void
  backendStatus: "checking" | "online" | "offline"
  diagrams: GeneratedDiagram[]
  selectedDiagramId: string | null
  onSelectDiagram: (id: string) => void
  slides: SlideData[]
  logs: LogLine[]
  pdfUrl: string | null
  onGenerate?: () => void
  isGenerating?: boolean
  figures: FigureData[]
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
  diagrams,
  selectedDiagramId,
  onSelectDiagram,
  slides,
  logs,
  pdfUrl,
  onGenerate,
  isGenerating,
  figures,
}: CenterPanelProps) {
  const [activeSlideIndex, setActiveSlideIndex] = React.useState(0)
  const [activeSubTab, setActiveSubTab] = React.useState<"diagrams" | "figures">("diagrams")
  const [selectedFigureName, setSelectedFigureName] = React.useState<string | null>(null)

  // Reset active slide index when slides list changes (e.g. on new generation)
  React.useEffect(() => {
    setActiveSlideIndex(0)
  }, [slides])

  const selectedDiagram = diagrams.find((d) => d.id === selectedDiagramId) ?? null
  const selectedFigure = figures.find((f) => f.name === selectedFigureName) ?? null

  return (
    <Tabs
      value={activeTab}
      onValueChange={(v) => onTabChange(v as string)}
      className="flex min-h-0 flex-1 flex-col gap-0"
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b bg-card px-4 py-2.5">
        <TabsList>
          <TabsTrigger value="presentation">
            <PresentationIcon data-icon="inline-start" />
            Presentation
          </TabsTrigger>
          <TabsTrigger value="diagram">
            <WorkflowIcon data-icon="inline-start" />
            Diagram and Figures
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
              {isGenerating ? "Generating..." : "Generate Presentation"}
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

      {/* Presentation Preview */}
      <TabsContent value="presentation" className="min-h-0 overflow-hidden bg-muted/30">
        {pdfUrl ? (
          <div className="h-full w-full p-4">
            <iframe
              src={pdfUrl}
              className="h-full w-full rounded-lg border bg-card shadow-sm"
              title="Presentation View"
            />
          </div>
        ) : (
          <ScrollArea className="h-full">
            <div className="mx-auto flex max-w-3xl flex-col gap-4 p-4 md:p-6">
              {slides.length > 0 ? (
                <>
                  <div className="flex aspect-video w-full flex-col items-center justify-center rounded-xl border bg-card p-8 text-center shadow-sm">
                    <span className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                      <PresentationIcon className="size-3.5" />
                      Slide {activeSlideIndex + 1} of {slides.length}
                    </span>
                    <h2 className="text-pretty font-heading text-2xl font-bold md:text-4xl">
                      {slides[activeSlideIndex]?.title}
                    </h2>
                    <p className="mt-4 text-pretty text-sm text-muted-foreground md:text-base max-w-xl line-clamp-6">
                      {slides[activeSlideIndex]?.subtitle}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {slides.map((slide, i) => (
                      <button
                        type="button"
                        key={slide.title + "-" + i}
                        onClick={() => setActiveSlideIndex(i)}
                        className={cn(
                          "flex aspect-video flex-col justify-end rounded-lg border bg-card p-2.5 text-left transition-colors hover:border-primary/50",
                          i === activeSlideIndex && "border-primary ring-1 ring-primary/30",
                        )}
                      >
                        <span className="text-[10px] font-medium text-muted-foreground">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <span className="line-clamp-2 text-xs font-medium leading-tight">
                          {slide.title}
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <div className="flex aspect-video w-full flex-col items-center justify-center rounded-xl border bg-card p-8 text-center shadow-sm">
                  <PresentationIcon className="size-12 text-muted-foreground/40 mb-3" />
                  <h2 className="text-pretty font-heading text-lg font-semibold">No slides generated yet</h2>
                  <p className="mt-1 mb-4 text-sm text-muted-foreground">Upload a document and click generate to build a presentation.</p>
                  {onGenerate && (
                    <Button 
                      onClick={onGenerate} 
                      disabled={isGenerating} 
                      className="gap-1.5"
                    >
                      <SparklesIcon className="size-4" />
                      {isGenerating ? "Generating..." : "Generate Presentation"}
                    </Button>
                  )}
                </div>
              )}
            </div>
          </ScrollArea>
        )}
      </TabsContent>

      {/* Output Log (terminal) */}
      <TabsContent value="output" className="min-h-0 overflow-hidden bg-neutral-950">
        <div className="flex h-full flex-col">
          <div className="flex shrink-0 items-center gap-2 border-b border-white/10 px-4 py-2.5">
            <TerminalIcon className="size-4 text-neutral-400" />
            <span className="font-mono text-xs text-neutral-300">generation.log</span>
            {logs.length > 0 && (
              <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-emerald-400">
                <span className="size-1.5 rounded-full bg-emerald-400" />
                exited 0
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

      {/* Diagram Explorer */}
      <TabsContent value="diagram" className="min-h-0 overflow-hidden">
        <div className="flex h-full flex-col lg:flex-row">
          <div className="flex min-h-0 flex-1 flex-col border-b lg:border-b-0 lg:border-r">
            <div className="flex shrink-0 items-center justify-between border-b px-4 py-2 bg-card">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setActiveSubTab("diagrams")}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-xs font-semibold tracking-wide transition-colors",
                    activeSubTab === "diagrams" ? "bg-primary text-primary-foreground animate-in fade-in" : "text-muted-foreground hover:bg-muted"
                  )}
                >
                  Diagrams
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSubTab("figures")}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-xs font-semibold tracking-wide transition-colors",
                    activeSubTab === "figures" ? "bg-primary text-primary-foreground animate-in fade-in" : "text-muted-foreground hover:bg-muted"
                  )}
                >
                  Figures &amp; Images
                </button>
              </div>
              <span className="text-xs text-muted-foreground">
                {activeSubTab === "diagrams" ? `${diagrams.length} total` : `${figures.length} total`}
              </span>
            </div>

            <ScrollArea className="min-h-0 flex-1 px-4 py-4">
              {activeSubTab === "diagrams" ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {diagrams.map((d) => (
                    <button
                      type="button"
                      key={d.id}
                      onClick={() => onSelectDiagram(d.id)}
                      className={cn(
                        "group flex flex-col overflow-hidden rounded-lg border bg-card text-left transition-colors hover:border-primary/50",
                        d.id === selectedDiagramId && "border-primary ring-1 ring-primary/30",
                      )}
                    >
                      <div className="flex aspect-[4/3] items-center justify-center bg-muted/50">
                        <WorkflowIcon className="size-10 text-muted-foreground/60 transition-colors group-hover:text-primary" />
                      </div>
                      <div className="flex flex-col gap-0.5 p-3">
                        <span className="truncate text-sm font-medium">{d.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {d.approach} · {d.createdAt}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {figures.length > 0 ? (
                    figures.map((fig) => (
                      <button
                        type="button"
                        key={fig.name}
                        onClick={() => setSelectedFigureName(fig.name)}
                        className={cn(
                          "group flex flex-col overflow-hidden rounded-lg border bg-card text-left transition-colors hover:border-primary/50",
                          fig.name === selectedFigureName && "border-primary ring-1 ring-primary/30",
                        )}
                      >
                        <div className="flex aspect-video items-center justify-center bg-muted/30 overflow-hidden relative">
                          <img 
                            src={`${API_BASE}${fig.url}`} 
                            alt={fig.name} 
                            className="h-full w-full object-contain p-1 transition-transform group-hover:scale-105" 
                            onError={(e) => {
                              // Fallback if image fails to load
                              e.currentTarget.src = "";
                              e.currentTarget.className = "hidden";
                            }}
                          />
                          <FileImageIcon className="size-8 absolute text-muted-foreground/30 pointer-events-none group-hover:text-primary/30" style={{ zIndex: -1 }} />
                        </div>
                        <div className="p-2 truncate text-[10px] font-medium border-t">
                          {fig.name}
                        </div>
                      </button>
                    ))
                  ) : (
                    <div className="col-span-full py-8 text-center text-muted-foreground text-sm">
                      No figures available in input folder.
                    </div>
                  )}
                </div>
              )}
            </ScrollArea>
          </div>

          {/* Inspector */}
          <div className="flex w-full shrink-0 flex-col bg-muted/30 lg:w-80">
            {activeSubTab === "diagrams" ? (
              selectedDiagram ? (
                <ScrollArea className="h-full animate-in fade-in duration-200">
                  <div className="flex flex-col gap-4 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate font-heading text-base font-semibold">
                          {selectedDiagram.name}
                        </h3>
                        <p className="text-xs text-muted-foreground">
                          {selectedDiagram.approach}
                        </p>
                      </div>
                      <Button variant="outline" size="icon-sm" aria-label="Expand diagram">
                        <MaximizeIcon />
                      </Button>
                    </div>

                    <div className="flex aspect-square items-center justify-center rounded-lg border bg-card">
                      <WorkflowIcon className="size-16 text-muted-foreground/50" />
                    </div>

                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {selectedDiagram.description}
                    </p>

                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <CodeIcon className="size-3.5" />
                      Generated {selectedDiagram.createdAt}
                    </div>
                  </div>
                </ScrollArea>
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-muted-foreground">
                  <WorkflowIcon className="size-8" />
                  <p className="text-sm">Select a diagram to inspect</p>
                </div>
              )
            ) : (
              selectedFigure ? (
                <ScrollArea className="h-full animate-in fade-in duration-200">
                  <div className="flex flex-col gap-4 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate font-heading text-base font-semibold">
                          {selectedFigure.name}
                        </h3>
                        <p className="text-xs text-muted-foreground">Document Figure</p>
                      </div>
                      <Button 
                        variant="outline" 
                        size="icon-sm" 
                        aria-label="Expand image" 
                        onClick={() => window.open(`${API_BASE}${selectedFigure.url}`, '_blank')}
                      >
                        <MaximizeIcon />
                      </Button>
                    </div>

                    <div className="rounded-lg border bg-card overflow-hidden shadow-sm flex items-center justify-center p-2 min-h-40">
                      <img 
                        src={`${API_BASE}${selectedFigure.url}`} 
                        alt={selectedFigure.name} 
                        className="w-full h-auto object-contain max-h-[300px]"
                      />
                    </div>

                    <div className="text-[10px] text-muted-foreground break-all bg-card border rounded p-2">
                      <div className="font-semibold text-foreground mb-0.5">Static URL:</div>
                      {API_BASE}{selectedFigure.url}
                    </div>
                  </div>
                </ScrollArea>
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-muted-foreground">
                  <FileImageIcon className="size-8 animate-pulse" />
                  <p className="text-sm">Select a figure to inspect</p>
                </div>
              )
            )}
          </div>
        </div>
      </TabsContent>
    </Tabs>
  )
}
