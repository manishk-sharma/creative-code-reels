const paths = {
  pause: 'M8 5v14M16 5v14',
  play: 'M7 5l12 7-12 7z',
  growth: 'M12 21V10M12 13c0-4 3-6 7-6 0 4-3 6-7 6zM12 16c0-3-2.500-5-6-5 0 3 2.500 5 6 5z',
  rotate: 'M4 12a8 8 0 0 1 14-5.300L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.300L4 15M4 20v-5h5',
  soundOn: 'M4 10v4h4l5 4V6L8 10zM16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11',
  soundOff: 'M4 10v4h4l5 4V6L8 10zM17 10l4 4M21 10l-4 4',
  reset: 'M4 11l8-7 8 7M6 9.500V20h12V9.500',
  fullscreen: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 5v4M8 15v4',
  wind: 'M3 9h11a2.500 2.500 0 1 0-2.500-2.500M3 13h15a2.500 2.500 0 1 1-2.500 2.500M3 17h7',
  close: 'M6 6l12 12M18 6L6 18',
}

export function Icon({ name }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  )
}

export function BodhiMark({ size = 26 }) {
  return (
    <svg
      viewBox="0 0 64 68"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M32 14C26 4 8 7 8 25c0 17 20 19 24 41 4-22 24-24 24-41C56 7 38 4 32 14z" />
      <path
        d="M32 2v54M32 24l-13-6M32 24l13-6M32 34l-14-5M32 34l14-5M32 43l-8-4M32 43l8-4"
        strokeWidth="1.200"
      />
    </svg>
  )
}
