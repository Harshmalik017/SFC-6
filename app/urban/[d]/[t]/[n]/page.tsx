import { permanentRedirect } from "next/navigation";
export default function Urban({ params: { d, t, n } }: { params: { d: string; t: string; n: string } }) {
  permanentRedirect(`/nagar-nikay/${d}/${t}/${n}`);
}
