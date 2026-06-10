import { memo } from 'react'

const BLOCK_LOGO = [
  '██████╗  █████╗ ██████╗ ███████╗',
  '██╔══██╗██╔══██╗██╔══██╗██╔════╝',
  '██████╔╝███████║██████╔╝█████╗',
  '██╔═══╝ ██╔══██║██╔══██╗██╔══╝',
  '██║     ██║  ██║██║  ██║███████╗',
  '╚═╝     ╚═╝  ╚═╝╚═╝  ╚═╝╚══════╝',
]

export const PareWallpaperLogo = memo(function PareWallpaperLogo() {
  return (
    <pre
      className="m-0 font-mono whitespace-pre leading-[1.1] select-none text-[clamp(12px,2.8vw,24px)] text-[#1e40af] opacity-[0.38]"
      aria-hidden
    >
      {BLOCK_LOGO.join('\n')}
    </pre>
  )
})
