import { createContext, type RefObject } from 'react'

// Panels stay mounted. Only the selected panel attaches its filter to this ref.
export const PanelSearch = createContext<RefObject<HTMLInputElement | null> | null>(null)
