"use client"

import { SettingsIcon, SparklesIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
type AppHeaderProps = {
  onOpenSettings: () => void
  onGenerate?: () => void
  isGenerating?: boolean
}

export function AppHeader({ onOpenSettings, onGenerate, isGenerating }: AppHeaderProps) {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b bg-card px-4">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <SparklesIcon className="size-4.5" />
        </div>
        <div className="min-w-0">
          <h1 className="truncate font-heading text-sm font-semibold leading-tight">Deck &amp; Diagram Studio</h1>
          <p className="truncate text-xs text-muted-foreground">AI presentation &amp; diagram generation</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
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

        <Button variant="outline" size="icon" aria-label="Open LLM configuration" onClick={onOpenSettings}>
          <SettingsIcon />
        </Button>
      </div>
    </header>
  )
}
