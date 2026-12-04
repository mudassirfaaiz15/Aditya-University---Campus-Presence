import { useEffect, useState } from 'react'
export function useQuery<T>(fetcher: () => Promise<T>, key: string) {
  const [state, setState] = useState<{
    key: string
    data: T | null
    error: string
  }>({ key, data: null, error: '' })
  const [version, setVersion] = useState(0)
  useEffect(() => {
    let active = true
    setState((previous) => ({
      key,
      data: previous.key === key ? previous.data : null,
      error: '',
    }))
    fetcher()
      .then((data) => {
        if (active) setState({ key, data, error: '' })
      })
      .catch((err) => {
        if (active)
          setState((previous) => ({
            key,
            data: previous.key === key ? previous.data : null,
            error: err.message,
          }))
      })
    return () => {
      active = false
    }
  }, [key, version])
  return {
    data: state.key === key ? state.data : null,
    error: state.key === key ? state.error : '',
    refresh: () => setVersion((value) => value + 1),
  }
}
export function useMutation() {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  async function run(action: () => Promise<string>) {
    setBusy(true)
    setMessage('Saving…')
    setFailed(false)
    try {
      setMessage(await action())
    } catch (err) {
      setMessage((err as Error).message)
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }
  return {
    run,
    busy,
    notice: message ? (
      <p role={failed ? 'alert' : 'status'} className={failed ? 'error' : ''}>
        {message}
      </p>
    ) : null,
  }
}
