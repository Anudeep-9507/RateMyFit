// Sample people and ratings for the local backend. Never run against a real project.
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { PEOPLE, figurePng } from "./figures.mjs";

const NAMES = [
  ["ironmaya", "Maya", "Six months in. Be honest."], ["quietreps", "Theo", "Desk job by day"],
  ["bigdrew", "Drew", "Leg day is a rumour"], ["saltandsteel", "Noor", "Climber, mostly"],
  ["kitlifts", "Kit", "Off-season and proud"], ["marathonben", "Ben", "I run so I can eat"],
  ["ozzy_presses", "Ozzy", "Garage gym graduate"], ["junoflex", "Juno", "Dancer first"],
  ["tankish", "Sam", "Built like a fridge"], ["riverfit", "River", "Swimmer shoulders"],
];
export const PASSWORD = "ratemyfit-demo";

export async function addVariants(savePhoto, base, png) {
  const img = sharp(png);
  await Promise.all([480, 1080].map(async (w) => savePhoto(`${base}/${w}.webp`, await img.clone().resize({ width: w }).webp({ quality: 80 }).toBuffer())));
  return `data:image/webp;base64,${(await img.clone().resize(16).webp({ quality: 40 }).toBuffer()).toString("base64")}`;
}

export async function seed({ db, hash, savePhoto }) {
  // Hashing is slow by design, so every sample account shares one hash.
  const password = hash(PASSWORD);
  const account = async (email, username, name = "", bio = "") => {
    const id = randomUUID();
    await db.query("insert into auth.users (id, email, password) values ($1, $2, $3)", [id, email, password]);
    await db.query("insert into public.profiles (user_id, username, display_name, bio) values ($1, $2, $3, $4)", [id, username, name, bio]);
    await db.query("insert into private.accounts (user_id, birthdate) values ($1, '1995-01-01')", [id]);
    return id;
  };
  const photo = async (user, person, view, position, status = "approved") => {
    const id = randomUUID(), base = `${user}/${id}`;
    const blur = await addVariants(savePhoto, base, await figurePng(person, view));
    await db.query("insert into public.photos (id, user_id, path, width, height, blur, position, status, consent_at) values ($1,$2,$3,1080,1440,$4,$5,$6,now())", [id, user, base, blur, position, status]);
  };

  const people = [];
  for (const [i, [username, name, bio]] of NAMES.entries()) {
    const id = await account(`${username}@sample.test`, username, name, bio);
    for (let v = 0; v < 1 + (i % 3); v++) await photo(id, PEOPLE[i], v, v);
    people.push(id);
  }
  const demo = await account("demo@ratemyfit.test", "demo", "Alex", "Here for the numbers");
  await photo(demo, { ...PEOPLE[4], bg: ["#6f7cf0", "#1c1f52"], hair: "crop", top: false, s: 176, a: 20 }, 0, 0);
  const mod = await account("mod@ratemyfit.test", "modteam", "Mod");
  await db.query("update private.accounts set is_moderator = true where user_id = $1", [mod]);
  await photo(people[1], PEOPLE[1], 2, 3, "pending");

  const crowd = [];
  for (let i = 0; i < 48; i++) crowd.push(await account(`crowd${i}@sample.test`, `crowd_${i}`));
  const rate = async (target, count, mean) => {
    for (let i = 0; i < count; i++) {
      const score = Math.min(10, Math.max(1, Math.round(mean + (Math.random() + Math.random() + Math.random() - 1.5) * 3)));
      await db.query("insert into public.ratings (rater_id, target_id, score, created_at) values ($1, $2, $3, now() - random() * interval '12 days')", [crowd[i], target, score]);
      await db.query("insert into public.impressions (viewer_id, target_id) values ($1, $2)", [crowd[i], target]);
    }
  };
  for (const [i, id] of people.entries()) await rate(id, [31, 12, 44, 3, 22, 9, 38, 17, 27, 0][i], 5.5 + (i % 4));
  await rate(demo, 37, 7.6);
  await db.query("update private.accounts set ratings_seen = 34 where user_id = $1", [demo]);
  await db.query("update private.link_visits set visits = 19 where user_id = $1", [demo]);
}
