import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { scoreColor } from "./score";
import { adminClient } from "./supabase";

const font = (f: string) => readFile(path.join(process.cwd(), "node_modules/@fontsource", f));
const fonts = Promise.all([font("anybody/files/anybody-latin-900-normal.woff"), font("hanken-grotesk/files/hanken-grotesk-latin-600-normal.woff")]);

export type CardData = { username: string; score: number | null; total: number | null; photo: string | null };
export const SIZES = { story: [1080, 1920], square: [1080, 1080], wide: [1200, 630] } as const;

/** The picture people share. Shows totals only, never a vote or a voter. */
export async function cardImage(data: CardData, size: keyof typeof SIZES, headers?: Record<string, string>) {
  const [width, height] = SIZES[size];
  const [display, body] = await fonts;
  const wide = size === "wide";
  const [pw, ph] = wide ? [520, 630] : [width, height];
  const photo = data.photo ? await loadPhoto(data.photo, pw, ph) : null;
  const host = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").host;
  const big = size === "story" ? 460 : wide ? 250 : 320;
  const pad = wide ? 56 : 80;

  return new ImageResponse(
    (
      <div style={{ width, height, display: "flex", flexDirection: wide ? "row-reverse" : "column", background: "#17161b", color: "#f6f4f8", fontFamily: "Hanken" }}>
        {photo && (
          // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- rendered to a PNG
          <img src={photo} width={pw} height={ph} style={wide ? {} : { position: "absolute", top: 0, left: 0 }} />
        )}
        {!wide && <div style={{ position: "absolute", top: 0, left: 0, width, height, display: "flex", background: "linear-gradient(to bottom, rgba(23,22,27,0.55) 0%, rgba(23,22,27,0) 22%, rgba(23,22,27,0) 38%, rgba(23,22,27,0.94) 84%)" }} />}
        <div style={{ position: "relative", flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: pad, paddingTop: size === "story" ? 150 : pad, paddingBottom: size === "story" ? 190 : pad }}>
          <div style={{ display: "flex", fontFamily: "Anybody", fontSize: wide ? 40 : 52, letterSpacing: -1.5 }}>RateMyFit</div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {data.score !== null ? (
              <div style={{ display: "flex", alignItems: "flex-end" }}>
                <div style={{ display: "flex", fontFamily: "Anybody", fontSize: big, lineHeight: 0.78, letterSpacing: -big * 0.06, color: scoreColor(data.score) }}>{data.score.toFixed(1)}</div>
                <div style={{ display: "flex", fontFamily: "Anybody", fontSize: big * 0.24, lineHeight: 0.8, marginLeft: big * 0.12, marginBottom: big * 0.06 }}>/10</div>
              </div>
            ) : (
              <div style={{ display: "flex", fontFamily: "Anybody", fontSize: big * 0.44, lineHeight: 0.95, letterSpacing: -3, maxWidth: wide ? 560 : 900 }}>What would you give me?</div>
            )}
            <div style={{ display: "flex", fontSize: wide ? 38 : 52, marginTop: wide ? 40 : 60 }}>@{data.username}</div>
            <div style={{ display: "flex", fontSize: wide ? 28 : 38, color: "#cfcad8", marginTop: 8 }}>
              {data.score !== null && data.total ? `${data.total.toLocaleString("en")} anonymous ratings` : "Rate me from 1 to 10, anonymously"}
            </div>
            {!wide && <div style={{ display: "flex", alignSelf: "flex-start", marginTop: 48, padding: "20px 38px", borderRadius: 99, background: "#f6f4f8", color: "#17161b", fontSize: 36 }}>{`${host}/u/${data.username}`}</div>}
          </div>
        </div>
      </div>
    ),
    { width, height, headers, fonts: [{ name: "Anybody", data: toBuffer(display), weight: 900, style: "normal" }, { name: "Hanken", data: toBuffer(body), weight: 600, style: "normal" }] },
  );
}

const toBuffer = (b: Buffer) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;

// The card renderer can't read WebP, so the photo is cropped and converted here.
async function loadPhoto(id: string, w: number, h: number) {
  const admin = adminClient();
  const { data } = await admin.rpc("service_photo", { p_photo: id });
  if (!data?.public) return null;
  const file = await admin.storage.from("photos").download(`${data.path}/1080.webp`);
  if (file.error) return null;
  const jpeg = await sharp(Buffer.from(await file.data.arrayBuffer())).resize(w, h, { fit: "cover", position: "top" }).jpeg({ quality: 84 }).toBuffer();
  return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
}
