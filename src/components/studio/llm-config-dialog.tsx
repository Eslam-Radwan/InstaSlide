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

import { type LlmConfig } from "@/lib/studio-data"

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
            <DialogTitle>Studio Configuration</DialogTitle>
            <DialogDescription>
              Enter your Studio API Key to authenticate with the backend.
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
