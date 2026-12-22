import { adminClient, getUserId } from "@/lib/supabase";

const UUID = /^[0-9a-f-]{36}$/;

// Photos sit in a private bucket. This is the only way to one, so hiding,
// deleting or rejecting a photo takes effect here without chasing old links.
export async function GET(_: Request, { params }: RouteContext<"/photo/[id]/[width]">) {
  const { id, width } = await params;
  if (!UUID.test(id) || !["480", "1080"].includes(width)) return new Response(null, { status: 404 });

  const admin = adminClient();
  let { data } = await admin.rpc("service_photo", { p_photo: id });
  if (!data) {
    const viewer = await getUserId();
    if (viewer) ({ data } = await admin.rpc("service_photo", { p_photo: id, p_viewer: viewer }));
  }
  if (!data) return new Response(null, { status: 404 });

  const file = await admin.storage.from("photos").download(`${data.path}/${width}.webp`);
  if (file.error) return new Response(null, { status: 404 });
  return new Response(file.data.stream(), {
    headers: {
      "content-type": "image/webp",
      "cache-control": data.public ? "public, max-age=300, s-maxage=300" : "private, no-store",
    },
  });
}
