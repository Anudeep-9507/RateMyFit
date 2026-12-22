// Regenerates the drawings on the landing page: node scripts/landing-art.mjs
import sharp from "sharp";
import { PEOPLE, figurePng } from "./figures.mjs";
await Promise.all([[4, "a"], [3, "b"], [8, "c"]].map(async ([i, name]) =>
  sharp(await figurePng(PEOPLE[i], 0)).resize(840).webp({ quality: 78 }).toFile(`public/sample/${name}.webp`)));
