import Image from "next/image";
import { StateFactsheet } from "@/features/factsheets/components/state-factsheet";
export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const view = (await searchParams).view === "urban" ? "urban" : "rural";
  return (
    <div className="relative isolate min-h-[calc(100vh-8rem)]">
      <Image
        src="/images/uttar-pradesh-dashboard-hero.png"
        alt=""
        fill
        priority
        sizes="100vw"
        className="absolute inset-0 -z-10 h-full w-full object-cover opacity-30"
      />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-white/45" />
      <StateFactsheet view={view} />
    </div>
  );
}
