import { useCallback, useEffect, useRef, useState } from 'react'
import type { DataRequest, Report, LegalVersion } from '../legal/records'
import type { CrisisResource } from '../legal/market'
import { useDataProvider } from '../data/provider'
import type { CatalogProtocol } from '../data/catalog'
import type { Company, AdminUser, CredentialRequest, AuditEvent } from './types'
import type { PromoCode } from '../data/promo'

interface AsyncState<T> {
  data?: T
  loading: boolean
  error?: Error
  refetch: () => void
}

function useAsync<T>(fn: () => Promise<T>, deps: unknown[]): AsyncState<T> {
  const [state, setState] = useState<{ data?: T; loading: boolean; error?: Error }>({ loading: true })
  const fnRef = useRef(fn)
  fnRef.current = fn

  const load = useCallback(() => {
    let active = true
    setState((s) => ({ ...s, loading: true }))
    fnRef
      .current()
      .then((data) => active && setState({ data, loading: false }))
      .catch((error: Error) => active && setState({ loading: false, error }))
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  useEffect(() => load(), [load])
  return { ...state, refetch: load }
}

/** The catalogue as the APP reads it: names, covers, durations, tags. No
    timelines, no Studio sessions, no parsed documents — see `listProtocols`
    in data/provider.tsx. Rows from here cannot be saved back. */
export function useProtocols() {
  const dp = useDataProvider()
  return useAsync<CatalogProtocol[]>(() => dp.listProtocols(), [dp])
}
/** The catalogue WITH its authoring material, for the console screens whose
    job is that material — the protocol list and the Asset Library. */
export function useProtocolsFull() {
  const dp = useDataProvider()
  return useAsync<CatalogProtocol[]>(() => dp.listProtocolsFull(), [dp])
}
export function useCompanies() {
  const dp = useDataProvider()
  return useAsync<Company[]>(() => dp.listCompanies(), [dp])
}
export function useAdminUsers() {
  const dp = useDataProvider()
  return useAsync<AdminUser[]>(() => dp.listAdminUsers(), [dp])
}
export function useCredentialRequests() {
  const dp = useDataProvider()
  return useAsync<CredentialRequest[]>(() => dp.listCredentialRequests(), [dp])
}
export function useAuditEvents() {
  const dp = useDataProvider()
  return useAsync<AuditEvent[]>(() => dp.listAuditEvents(), [dp])
}
export function usePromoCodes() {
  const dp = useDataProvider()
  return useAsync<PromoCode[]>(() => dp.listPromoCodes(), [dp])
}
export function useDataRequests() {
  const dp = useDataProvider()
  return useAsync<DataRequest[]>(() => dp.listDataRequests(), [dp])
}
export function useReports() {
  const dp = useDataProvider()
  return useAsync<Report[]>(() => dp.listReports(), [dp])
}
export function useLegalVersions() {
  const dp = useDataProvider()
  return useAsync<LegalVersion[]>(() => dp.listLegalVersions(), [dp])
}
export function useCrisisResources() {
  const dp = useDataProvider()
  return useAsync<CrisisResource[]>(() => dp.listCrisisResources(), [dp])
}
