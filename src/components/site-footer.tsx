import { DISCLAIMER } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="border-t">
      <p className="mx-auto w-full max-w-3xl px-6 py-6 text-sm text-muted-foreground">{DISCLAIMER}</p>
    </footer>
  );
}
