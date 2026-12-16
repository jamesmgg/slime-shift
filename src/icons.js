const paths = {
  trophy:
    '<path fill="#ffbb21" stroke="#ffdd5a" d="M6 3h12v4c0 6-3 8-6 8S6 13 6 7z"/><path stroke="#ffce33" d="M6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v5m-4 1h8"/><path stroke="white" d="M9 6v3"/>',
  play: '<path fill="currentColor" d="M5 4Q5 1 8 3L21 11Q23 12 21 14L8 22Q5 23 5 20Z"/>',
  expand: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/>',
  shrink: '<path d="M4 9h5V4m6 0v5h5M9 20v-5H4m11 5v-5h5"/>',
  sound: '<path d="M3 9h4l5-5v16l-5-5H3z" fill="currentColor"/><path d="M16 8q4 4 0 8m3-11q6 7 0 14"/>',
  mute: '<path d="M3 9h4l5-5v16l-5-5H3z" fill="currentColor"/><path d="m16 9 6 6m-6 0 6-6"/>',
  help: '<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3.1 3.1 0 1 1 4 2.8q-1 .4-1 1.7M12 17h.01"/>',
  pause: '<path stroke-width="5" d="M8 5v14m8-14v14"/>',
  left: '<path stroke-width="3.8" d="m15 5-7 7 7 7"/>',
  right: '<path stroke-width="3.8" d="m9 5 7 7-7 7"/>',
  map: '<path d="M2 5l7-2 6 3 7-2v15l-7 2-6-3-7 2zm7-1v14m6-12v14" fill="currentColor" fill-opacity=".2"/>',
  heart:
    '<path d="M12 21 3 12C-3 4 7-1 12 6c5-7 15-2 9 6Z" fill="#ff4868" stroke="#ff899a" stroke-width="1.5"/><path stroke="white" d="M5 9q0-2 2-2"/>',
  pulse: '<circle r="6" cx="15" cy="11"/><path d="M2 8h3m-4 4h4m-2 4h3m8-7h.1"/>',
  spray:
    '<path d="M3 12h11M3 12l9-7m-9 7 9 7"/><circle cx="19" cy="12" r="1.8"/><circle cx="16" cy="4" r="1.6"/><circle cx="16" cy="20" r="1.6"/>',
  orbit:
    '<circle cx="12" cy="12" r="6"/><ellipse cx="12" cy="12" rx="11" ry="3.5" transform="rotate(-39 12 12)"/>',
  bounce: '<path d="M2 4h20M3 20 12 8l8 11m-6-1 6 2v-6"/>',
  dash: '<path d="M3 5h6l5 7-5 7H3l5-7zm9 0h4l5 7-5 7h-4l5-7z" fill="currentColor" stroke-width="1"/>',
  speed: '<path d="M3 17a10 10 0 1 1 18 0M12 15l5-6m-4 6a1 1 0 1 1-2 0z"/>',
  power: '<path fill="currentColor" d="M14 2 4 14h7l-1 8L20 9h-7z"/>',
  close: '<path d="M6 6l12 12M6 18 18 6"/>',
  retry: '<path d="M4 5v6h6M4 11a8 8 0 1 1 2 7"/>',
  move: '<path d="M3 12h18M12 3v18M6 9l-3 3 3 3m12-6 3 3-3 3M9 6l3-3 3 3M9 18l3 3 3-3"/>',
}
export function icon(key) {
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    paths[key] +
    '</svg>'
  )
}
