export function BootAnimation() {
  const logo = [
    '██████╗  █████╗ ██████╗ ███████╗',
    '██╔══██╗██╔══██╗██╔══██╗██╔════╝',
    '██████╔╝███████║██████╔╝█████╗',
    '██╔═══╝ ██╔══██║██╔══██╗██╔══╝',
    '██║     ██║  ██║██║  ██║███████╗',
    '╚═╝     ╚═╝  ╚═╝╚═╝  ╚═╝╚══════╝',
  ]

  return (
    <div className="h-full w-full bg-bg text-fg font-mono flex items-center justify-center pare-boot">
      <div className="text-left">
        <div className="pare-crt-lines" />
        <pre className="m-0 whitespace-pre leading-tight text-amber pare-glitch">
          {logo.join('\n')}
        </pre>
        <div className="mt-3 text-muted text-xs tracking-wide pare-fade-in">booting pare...</div>
      </div>
    </div>
  )
}
