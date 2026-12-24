import type { ReactNode } from 'react'

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export const TurnLeftIcon = () => (
  <Icon>
    <path d="M20 9c0 3.3-4.5 6-10 6H4.5" />
    <path d="m8.5 10.5-4.5 4.5 4.5 4.5" />
  </Icon>
)
export const TurnRightIcon = () => (
  <Icon>
    <path d="M4 9c0 3.3 4.5 6 10 6h5.5" />
    <path d="m15.5 10.5 4.5 4.5-4.5 4.5" />
  </Icon>
)
export const ZoomInIcon = () => (
  <Icon>
    <path d="M12 5.5v13M5.5 12h13" />
  </Icon>
)
export const ZoomOutIcon = () => (
  <Icon>
    <path d="M5.5 12h13" />
  </Icon>
)
export const PlayIcon = () => (
  <Icon>
    <path d="M8 5.5v13l10.5-6.5z" />
  </Icon>
)
export const PauseIcon = () => (
  <Icon>
    <path d="M8.5 6v12M15.5 6v12" />
  </Icon>
)
export const ResetIcon = () => (
  <Icon>
    <path d="M5 12a7 7 0 1 0 2.3-5.2" />
    <path d="M7.5 3v4h4" />
  </Icon>
)
