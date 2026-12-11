import Link from "next/link";
import { PageHeader, PageShell } from "@/components/panel";

export default function ShortLinkNotFound() {
  return (
    <PageShell>
      <PageHeader title="Short link not found">
        <p>This short link doesn&apos;t exist. Check that it was copied whole, or ask for the long link.</p>
        <Link href="/plan" className="inline-flex min-h-11 w-fit items-center underline underline-offset-4 sm:min-h-0">
        Open the planner
        </Link>
      </PageHeader>
    </PageShell>
  );
}
