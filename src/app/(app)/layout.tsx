import { Nav } from "@/components/nav";
import { PendingRating } from "@/components/pending-rating";
import { getMe } from "@/lib/supabase";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await getMe();
  return (
    <>
      {children}
      {me && <PendingRating />}
      {me && <Nav fresh={me.new} />}
    </>
  );
}
