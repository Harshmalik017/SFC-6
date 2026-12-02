import Link from "next/link";
export default function NotFound() {
  return <section className="space-y-3"><h1 className="text-2xl font-bold">Page not found</h1><p>The requested location or page is not available.</p><Link prefetch={false} className="underline" href="/">Open the location explorer</Link></section>;
}
