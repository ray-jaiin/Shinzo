// All icons are drawn at the same 24-unit scale as the approved Wall.
const paths = {
  search: 'M3 10a7.6 7.6 0 1 0 15.2 0A7.6 7.6 0 1 0 3 10M16 16l6 6',
  bell: 'M3 18q3-5 2-8a7 7 0 0 1 14 0q-1 3 2 8ZM9.2 21q2.8 4 5.6 0',
  trend: 'M3 17l6-6 4 4 8-8m-6 0h6v6',
  filter: 'M3 8h3m6 0h9M3 17h10m6 0h2M6.6 8a2.4 2.4 0 1 0 4.8 0A2.4 2.4 0 1 0 6.6 8M13.6 17a2.4 2.4 0 1 0 4.8 0A2.4 2.4 0 1 0 13.6 17',
  heart: 'M12 22C-5 11 5 -3 12 6C19 -3 29 11 12 22Z',
  calendar: 'M6 4h12q3 0 3 3v11q0 3-3 3H6q-3 0-3-3V7q0-3 3-3ZM7 2v4m10-4v4M3 10h18M8 14h1m5 0h1',
  plus:'M12 3v18M3 12h18',
  home:'M2 11L12 2l10 9v9q0 2-2 2h-5v-7H9v7H4q-2 0-2-2Z',
  profile:'M4 21c0-10 16-10 16 0M12 12a5 5 0 1 1 .01 0',
  up:'M6.5 14.5 12 9l5.5 5.5',down:'M6.5 9.5 12 15l5.5-5.5',
  reply:'M5 17a9 8.5 0 1 1 4 3l-6 2Z',
  share:'M3 12 22 3l-7 19-4-7ZM11 15 22 3',
  save:'M5 3h14v18l-7-5-7 5Z',
  tick:'M5 12l5 5 9-10'
}
export type IconName = keyof typeof paths | 'more'
export function Icon({name,filled=false,size=24}:{name:IconName;filled?:boolean;size?:number}) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill={filled?'currentColor':'none'}
    stroke="currentColor" strokeWidth={name==='plus'?2.3:1.85} strokeLinecap="round" strokeLinejoin="round">
    {name==='more'?[6,12,18].map(x=><circle key={x} cx={x} cy="12" r="1.55" fill="currentColor" stroke="none"/>):<path d={paths[name]}/>}
  </svg>
}
