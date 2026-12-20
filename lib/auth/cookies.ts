export const ACCESS_TOKEN_COOKIE = 'fn_admin_access_token'
export const REFRESH_TOKEN_COOKIE = 'fn_admin_refresh_token'
// Set when the admin unticked "Məni xatırla": tokens then live only until the browser closes.
export const SESSION_ONLY_COOKIE = 'fn_admin_session_only'

// Same lifetimes as the tokens themselves (identity-backend jwt.access/refresh-ttl-seconds).
export const ACCESS_MAX_AGE_SEC = 60 * 60
export const REFRESH_MAX_AGE_SEC = 7 * 24 * 60 * 60
