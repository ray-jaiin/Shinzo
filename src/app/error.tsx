"use client";

import { Button } from "@/components/ui/button";

export default function SectionError({ reset }: { reset: () => void }) {
  return (
    <section className="rounded-3xl bg-white p-8">
      <h2 role="alert">This section couldn’t load.</h2>
      <Button className="mt-4" onClick={reset}>Try again</Button>
    </section>
  );
}
