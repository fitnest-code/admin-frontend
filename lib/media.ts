/** A stored image as a src: full and root-relative URLs as they are, a media key through the media stream. */
export function mediaSrc(stored: string | null | undefined): string | undefined {
  if (!stored?.trim()) return undefined
  return /^(https?:|blob:|data:|\/)/.test(stored) ? stored : `/api/v1/media/stream/${stored}`
}
