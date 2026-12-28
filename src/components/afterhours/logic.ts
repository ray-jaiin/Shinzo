// No network or storage. These checks help the UI. The server stays authoritative.
export const feeds = ['Trending', 'New', 'Polls'] as const
export type FeedName = typeof feeds[number]
export const suffix = '@nsut.ac.in'

export function splitAddress(value: string): string {
  const trimmed = value.trim()
  const parts = trimmed.split('@')
  return parts.length === 2 && parts[0] && parts[1].toLowerCase() === 'nsut.ac.in'
    ? parts[0] : value
}
export function address(value: string) {
  const s = splitAddress(value).trim().toLowerCase()
  return /^[a-z0-9][a-z0-9._+-]{0,63}$/.test(s) && !s.endsWith('.') && !s.includes('..')
    ? s + suffix : null
}
export function cleanCode(raw: string) {
  // Never crop an eight-digit paste into a six-digit verification attempt.
  return raw.replace(/[\s-]+/g, '')
}
export function validLength(n?: number): n is number {
  return Number.isInteger(n) && n !== undefined && n >= 6 && n <= 10
}
export function validCode(code: string, n?: number) {
  return /^\d{6,10}$/.test(code) && (!validLength(n) || code.length === n)
}
export function swipeTo(from: FeedName, dx: number, dy: number, ms: number) {
  if (ms > 720 || Math.abs(dx) < 52 || Math.abs(dx) < 1.6 * Math.abs(dy)) return from
  return feeds[feeds.indexOf(from) + (dx < 0 ? 1 : -1)] ?? from
}
export function nextOffset(offset: number, previous: number, current: number, height = 52) {
  const top = Math.max(0, current)
  return Math.min(height, top, Math.max(0, offset + top - Math.max(0, previous)))
}
export type Place = { y: number; hidden: number }
export type WallMemory = { current: FeedName; positions: Map<FeedName, Place> }
export function createWallMemory(): WallMemory {
  return {current: 'Trending', positions: new Map()}
}
