// Every request to our own server. Failures are thrown as an Error whose message can be shown to the person.
export async function api(method, path, body, signal) {
  let res
  try {
    res = await fetch('/api' + path, {
      method,
      signal,
      headers: body === undefined ? {} : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.')
  }
  const data = await res.json().catch(() => null)
  if (!res.ok || data === null) throw new Error(data?.error ?? 'Something went wrong. Please try again.')
  return data
}
