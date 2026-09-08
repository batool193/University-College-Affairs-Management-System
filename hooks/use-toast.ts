"use client"

import * as React from "react"

export type ToastVariant = "default" | "destructive" | "success"

export interface ToastItem {
  id: string
  title?: string
  description?: string
  variant?: ToastVariant
}

type Listener = (toasts: ToastItem[]) => void

let toasts: ToastItem[] = []
const listeners: Listener[] = []

function emit() {
  for (const listener of listeners) listener(toasts)
}

export function toast(input: Omit<ToastItem, "id">) {
  const id = crypto.randomUUID()
  toasts = [...toasts, { id, ...input }]
  emit()
  setTimeout(() => dismissToast(id), 5000)
  return id
}

export function dismissToast(id: string) {
  toasts = toasts.filter((t) => t.id !== id)
  emit()
}

export function useToast() {
  const [state, setState] = React.useState<ToastItem[]>(toasts)

  React.useEffect(() => {
    listeners.push(setState)
    return () => {
      const i = listeners.indexOf(setState)
      if (i > -1) listeners.splice(i, 1)
    }
  }, [])

  return { toasts: state, toast, dismiss: dismissToast }
}
