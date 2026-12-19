import type { IconSvgElement } from '@hugeicons/react'

const SIZE = 96 // px; inside the backend's 24–1024 px icon limits
const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)

/** Draws a built-in (Hugeicons) icon into a PNG file, for endpoints that only accept an uploaded image. */
export async function iconToPngFile(icon: IconSvgElement, color = '#00a3b8', name = 'icon.png'): Promise<File> {
  const shapes = icon
    .map(([tag, attrs]) => {
      const props = Object.entries(attrs)
        .filter(([k]) => k !== 'key')
        .map(([k, v]) => `${kebab(k)}="${String(v).replace('currentColor', color)}"`)
        .join(' ')
      return `<${tag} ${props}/>`
    })
    .join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 24 24" fill="none">${shapes}</svg>`
  const image = new Image()
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  canvas.getContext('2d')!.drawImage(image, 0, 0, SIZE, SIZE)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('İkon hazırlanmadı')
  return new File([blob], name, { type: 'image/png' })
}
