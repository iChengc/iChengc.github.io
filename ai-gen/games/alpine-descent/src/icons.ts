const paths={
  volume:'<path d="M11 4 5.8 8H2.5v8H6l5 4zM15 8q4 4 0 8m3-11q7 7 0 14"/>',
  muted:'<path d="M11 4 5.8 8H2.5v8H6l5 4zM16 9l6 6m0-6-6 6"/>',
  expand:'<path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4"/>',
  contract:'<path d="M4 8h4V4m12 4h-4V4M4 16h4v4m12-4h-4v4"/>',
  keys:'<rect x="1.5" y="5" width="21" height="14" rx="2"/><path d="M5.5 9h.15m4.1 0h.15M14 9h.15m4.1 0h.15M5.5 12h.15m4.1 0h.15M14 12h.15m4.1 0h.15M9 15.3h6"/>',
  mountain:'<path d="M1 20 10 4l5 9 3-5 5 12ZM6.1 11.2 9 13l2-2 3 1"/>',
  path:'<circle cx="6" cy="18" r="2.6"/><circle cx="18" cy="5.8" r="2.6"/><path d="M9 18h7.6a3 3 0 1 0 0-6H7a3 3 0 1 1 0-6h8"/>',
  clock:'<circle cx="12" cy="13.6" r="8"/><path d="M10 2h4m-2 0v3m0 8.5 3-3m3.5-2.5 2-2"/>',
  flag:'<path d="M5 22V3m0 1c7-4 9 4 16 0v10c-7 4-9-4-16 0"/>',
  boost:'<path stroke="none" fill="currentColor" d="M14 1 4 14h7l-1 9 10-14h-7z"/>',
  pause:'<path stroke-width="4" stroke-linecap="butt" d="M8.5 5v14m7-14v14"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  next:'<path stroke-width="3" stroke-linecap="square" d="m5 5 7 7-7 7m9-14 7 7-7 7"/>',
  pin:'<path d="M12 22S4.7 14 4.7 9a7.3 7.3 0 0 1 14.6 0C19.3 14 12 22 12 22Z"/><circle cx="12" cy="9" r="2.6"/>',
  camera:'<rect x="2" y="7" width="20" height="14" rx="2"/><circle cx="12" cy="14" r="4"/><path d="m7 7 2-4h6l2 4"/>',
}
export function icon(type:keyof typeof paths){
  return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round">'+paths[type]+'</svg>'
}

export const logo='<svg class="logo" viewBox="0 0 64 32" aria-hidden="true" fill="currentColor"><path d="m0 30 27-28 8 14-5 5-5-8-15 17Zm19 0L45 2l17 28H49l-7-16-13 16Z"/></svg>'
