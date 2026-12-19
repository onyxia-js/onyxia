import type { OctaneNode } from 'octane'

export type Params = Readonly<Record<string, string | string[] | undefined>>
export interface Router {
  navigate(href: string, options?: { replace?: boolean }): Promise<void>
  canGoBack(): boolean
  back(): void
}

export interface Navigation {
  readonly href: string
  readonly params: Params
  readonly status: 'pending' | 'ready' | 'error' | 'not-found' | 'handoff'
  readonly error?: { kind: 'loader' | 'transition'; routeId?: string; cause: unknown }
}

export function useRouter(): Router
export function useNavigation(): Navigation
export function useParams(): Params
export function useSearchParams(): URLSearchParams
export function useLoader<T>(loader: (...args: never[]) => T): Awaited<T>
export function useLoader<T = unknown>(): T
export function Slot(): OctaneNode
export function Link(props: { href: string; className?: string; children?: OctaneNode }): OctaneNode
