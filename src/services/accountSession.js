export const ACCOUNT_KEY = 'form-account-session-v1'
export const AUTH_KEY = 'form-google-authorization-v1'
export const REMEMBERED_ACCOUNT_KEY = 'form-remembered-account-v1'

function account(value) {
  if (
    !value ||
    typeof value.sub !== 'string' ||
    !/^[a-zA-Z0-9_-]{1,256}$/.test(value.sub) ||
    typeof value.name !== 'string' ||
    value.name.length > 320
  )
    return null
  const email = typeof value.email === 'string' && value.email.length <= 320 ? value.email : ''
  return { sub: value.sub, name: value.name, email }
}

export function createAccountSession(
  getSessionStorage = () => globalThis.sessionStorage,
  getRememberedStorage = () => globalThis.localStorage,
) {
  function remove(getStorage, key) {
    try {
      getStorage()?.removeItem(key)
    } catch {}
  }
  function read(getStorage, key) {
    try {
      const raw = getStorage()?.getItem(key)
      return raw == null ? undefined : JSON.parse(raw)
    } catch {
      remove(getStorage, key)
      return undefined
    }
  }
  function write(getStorage, key, value) {
    try {
      getStorage()?.setItem(key, JSON.stringify(value))
    } catch {}
  }
  function refreshAccount(person) {
    const selection = account(person)
    if (selection) write(getSessionStorage, ACCOUNT_KEY, selection)
  }
  function writeRemembered({ sub, name }) {
    // Durable selection stores only the account ID and display name.
    write(getRememberedStorage, REMEMBERED_ACCOUNT_KEY, { sub, name })
  }
  function readAccount() {
    const remembered = read(getRememberedStorage, REMEMBERED_ACCOUNT_KEY)
    if (remembered === null) {
      // Explicit sign-out also prevents an older tab from restoring its account on reload.
      remove(getSessionStorage, ACCOUNT_KEY)
      remove(getSessionStorage, AUTH_KEY)
      return null
    }
    const tabAccount = account(read(getSessionStorage, ACCOUNT_KEY))
    if (tabAccount) {
      if (remembered === undefined) writeRemembered(tabAccount)
      return tabAccount
    }
    remove(getSessionStorage, ACCOUNT_KEY)
    const person = account(remembered)
    if (person) refreshAccount(person)
    return person
  }
  function rememberAccount(person) {
    const selection =
      person && account({ sub: person.sub, name: person.name || '', email: person.email || '' })
    if (selection) {
      refreshAccount(selection)
      writeRemembered(selection)
    } else {
      remove(getSessionStorage, ACCOUNT_KEY)
      remove(getSessionStorage, AUTH_KEY)
      write(getRememberedStorage, REMEMBERED_ACCOUNT_KEY, null)
    }
  }
  function readAuthorization(now) {
    const value = read(getSessionStorage, AUTH_KEY)
    if (
      !value ||
      typeof value.token !== 'string' ||
      !value.token ||
      value.token.length > 8192 ||
      typeof value.sub !== 'string' ||
      !/^[a-zA-Z0-9_-]{1,256}$/.test(value.sub) ||
      typeof value.drive !== 'boolean' ||
      !Number.isFinite(value.expiresAt) ||
      value.expiresAt - now < 30000 ||
      value.expiresAt - now > 86400000
    ) {
      remove(getSessionStorage, AUTH_KEY)
      return null
    }
    return value
  }
  return {
    readAccount,
    rememberAccount,
    refreshAccount,
    readAuthorization,
    cacheAuthorization: (value) => write(getSessionStorage, AUTH_KEY, value),
    clearAuthorization: () => remove(getSessionStorage, AUTH_KEY),
  }
}

export const accountSession = createAccountSession()
