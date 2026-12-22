import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { errorCode } from "@/lib/errors";
import { fail, sameOrigin } from "@/lib/http";
import { adminClient, getUserId } from "@/lib/supabase";

const MAX_BYTES = 4_200_000; // under Vercel's request limit; the browser shrinks photos first

export async function POST(req: Request) {
  if (!(await sameOrigin())) return fail("not_allowed");
  const user = await getUserId();
  if (!user) return fail("signed_out");
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES + 10_000) return fail("photo_too_big");

  const form = await req.formData().catch(() => null);
  const file = form?.get("photo");
  if (!(file instanceof File)) return fail("photo_unreadable");
  if (form?.get("consent") !== "yes") return fail("consent_required");
  if (file.size > MAX_BYTES) return fail("photo_too_big");

  const admin = adminClient();
  const begin = await admin.rpc("service_begin_upload", { p_user: user });
  if (begin.error) return fail(errorCode(begin.error));

  // Decode it for real rather than trusting the name or type. Re-encoding also
  // drops location and every other piece of metadata.
  let large, small, blur;
  try {
    const img = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 50_000_000, failOn: "error" });
    const meta = await img.metadata();
    if (!["jpeg", "png", "webp"].includes(meta.format ?? "") || (meta.pages ?? 1) > 1) return fail("photo_unreadable");
    const upright = img.rotate();
    const { info, data } = await upright.clone().resize({ width: 1080, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer({ resolveWithObject: true });
    if (info.width < 400 || info.height < 500) return fail("photo_too_small");
    if (info.width / info.height > 1.1) return fail("photo_sideways");
    large = { data, width: info.width, height: info.height };
    small = await upright.clone().resize({ width: 480 }).webp({ quality: 76 }).toBuffer();
    blur = await upright.clone().resize({ width: 16 }).webp({ quality: 40 }).toBuffer();
  } catch {
    return fail("photo_unreadable");
  }

  const id = randomUUID();
  const path = `${user}/${id}`;
  const bucket = admin.storage.from("photos");
  const options = { contentType: "image/webp" };
  const saved = await Promise.all([bucket.upload(`${path}/1080.webp`, large.data, options), bucket.upload(`${path}/480.webp`, small, options)]);
  const added = saved.some((s) => s.error) ? null : await admin.rpc("service_add_photo", {
    p_user: user, p_id: id, p_path: path, p_width: large.width, p_height: large.height,
    p_blur: `data:image/webp;base64,${blur.toString("base64")}`,
  });
  if (!added || added.error) {
    await bucket.remove([`${path}/1080.webp`, `${path}/480.webp`]);
    return fail(added ? errorCode(added.error) : "unknown");
  }
  return Response.json({ id });
}
