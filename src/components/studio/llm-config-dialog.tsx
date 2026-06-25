"use client"

import * as React from "react"
import { KeyRoundIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldGroup, FieldLabel, FieldDescription } from "@/components/ui/field"
import { Input } from "@/components/ui/input"

export type LlmConfig = {
  baseUrl: string
  apiKey: string
  modelName: string
  studioApiKey: string
}

type LlmConfigDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  config: LlmConfig
  onSave: (config: LlmConfig) => void
}

export function LlmConfigDialog({ open, onOpenChange, config, onSave }: LlmConfigDialogProps) {
  const [draft, setDraft] = React.useState<LlmConfig>(config)

  React.useEffect(() => {
    if (open) setDraft(config)
  }, [open, config])

  function handleSave(event: React.FormEvent) {
    event.preventDefault()
    onSave(draft)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSave}>
          <DialogHeader>
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <KeyRoundIcon className="size-4.5" />
            </div>
            <DialogTitle>LLM Configuration</DialogTitle>
            <DialogDescription>
              Connect a custom OpenAI-compatible endpoint. Credentials are stored in your local session only.
            </DialogDescription>
          </DialogHeader>

          <FieldGroup className="py-4">
            <Field>
              <FieldLabel htmlFor="studio-api-key">Studio API Key</FieldLabel>
              <Input
                id="studio-api-key"
                type="password"
                value={draft.studioApiKey}
                onChange={(e) => setDraft((d) => ({ ...d, studioApiKey: e.target.value }))}
                placeholder="Enter Studio API Key"
                autoComplete="off"
              />
              <FieldDescription>Required key to authenticate and authorize calls to the backend.</FieldDescription>
            </Field>

            <Field>
              <FieldLabel htmlFor="base-url">OpenAI Base URL</FieldLabel>
              <Input
                id="base-url"
                value={draft.baseUrl}
                onChange={(e) => setDraft((d) => ({ ...d, baseUrl: e.target.value }))}
                placeholder="https://api.openai.com/v1"
                autoComplete="off"
              />
              <FieldDescription>The endpoint requests are routed to.</FieldDescription>
            </Field>

            <Field>
              <FieldLabel htmlFor="api-key">API Key</FieldLabel>
              <Input
                id="api-key"
                type="password"
                value={draft.apiKey}
                onChange={(e) => setDraft((d) => ({ ...d, apiKey: e.target.value }))}
                placeholder="sk-••••••••••••••••••••"
                autoComplete="off"
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="model-name">Model Name</FieldLabel>
              <Input
                id="model-name"
                value={draft.modelName}
                onChange={(e) => setDraft((d) => ({ ...d, modelName: e.target.value }))}
                placeholder="gpt-4o"
                autoComplete="off"
              />
              <FieldDescription>Override the default model string.</FieldDescription>
            </Field>
          </FieldGroup>

          <DialogFooter>
            <DialogClose render={<Button variant="outline" type="button" />}>Cancel</DialogClose>
            <Button type="submit">Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
