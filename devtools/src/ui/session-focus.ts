import { createContext, type RefObject } from 'react'

// Session panels remount on a switch. Only a switch from the list should focus its new row.
export const SessionFocus = createContext<RefObject<string | null> | null>(null)
