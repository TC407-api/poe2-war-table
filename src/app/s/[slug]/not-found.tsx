import Link from "next/link";

export default function ShortLinkNotFound() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-heading text-3xl font-semibold">Short link not found</h1>
      <p>This short link doesn&apos;t exist. Check that it was copied whole, or ask for the long link.</p>
      <Link href="/plan" className="inline-flex min-h-11 w-fit items-center underline underline-offset-4 sm:min-h-0">
        Open the planner
      </Link>
    </div>
  );
}
