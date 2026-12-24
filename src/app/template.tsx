// Each section gets a fresh scroll area while the header and navigation stay in place.
export default function Template({ children }: { children: React.ReactNode }) {
  return <main><div className="content">{children}</div></main>;
}
