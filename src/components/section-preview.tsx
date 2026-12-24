import { ChevronDown, LockKeyhole } from "lucide-react";

type PreviewProps = {
  name: string;
  tagline: string;
  theme: "dating" | "events" | "wall" | "profile";
  description?: string;
  note: string;
  questions: [string, string][];
};

export function SectionPreview({ name, theme, description, note, questions }: PreviewProps) {
  return (
    <article data-theme={theme}>
      <header className="hero section-banner">
        <div className="hero-copy">
          <p className="eyebrow">{description ?? "NSUT"} · Preview</p>
          <h1>{name}</h1>
        </div>
      </header>
      <div className="guide">
        <div className="guide-intro">
          <h2>How it will work</h2>
          <p className="flex items-start gap-2">
            <LockKeyhole size={17} className="mt-1 shrink-0" aria-hidden />
            {note}
          </p>
        </div>
        <div className="questions">
          {questions.map(([title, answer]) => (
            <details key={title}>
              <summary>{title}<ChevronDown size={20} aria-hidden /></summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </article>
  );
}
