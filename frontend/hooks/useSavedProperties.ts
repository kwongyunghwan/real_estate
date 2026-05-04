'use client'

import { useState, useEffect, useCallback } from 'react'
import type { Property } from '@/lib/types'

const STORAGE_KEY = 'saved_properties'

export function useSavedProperties() {
  const [saved, setSaved] = useState<Property[]>([])

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) setSaved(JSON.parse(raw))
    } catch {}
  }, [])

  const persist = (next: Property[]) => {
    setSaved(next)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {}
  }

  const toggle = useCallback((property: Property) => {
    setSaved((prev) => {
      const exists = prev.some((p) => p.id === property.id)
      const next = exists ? prev.filter((p) => p.id !== property.id) : [property, ...prev]
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      } catch {}
      return next
    })
  }, [])

  const isSaved = useCallback(
    (id: string) => saved.some((p) => p.id === id),
    [saved]
  )

  const clear = useCallback(() => {
    persist([])
  }, [])

  return { saved, toggle, isSaved, clear }
}
