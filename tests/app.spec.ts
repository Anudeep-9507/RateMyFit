import { randomInt } from "node:crypto";
import { expect, test as base, type Page } from "@playwright/test";
import sharp from "sharp";
import { PEOPLE, figurePng } from "../scripts/figures.mjs";

// Each test looks like a different visitor, and any browser error fails it.
const test = base.extend<{ page: Page }>({
  page: async ({ page }, provide) => {
    await page.setExtraHTTPHeaders({ "x-forwarded-for": `10.${randomInt(255)}.${randomInt(255)}.${randomInt(255)}` });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => { if (m.type() === "error" && !m.text().includes("Failed to load resource")) errors.push(m.text()); });
    await provide(page);
    expect(errors).toEqual([]);
  },
});

const PASSWORD = "ratemyfit-demo";
async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.locator("[name=password]").fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL("**/discover");
}
const newName = () => `new_${randomInt(1e9)}`;
async function join(page: Page, name = newName()) {
  await page.getByLabel("Email").fill(`${name}@join.test`);
  await page.locator("[name=password]").fill("a-long-password");
  await page.getByRole("button", { name: "Join", exact: true }).click();
  await page.waitForURL("**/welcome**");
  await onboard(page, name);
  return name;
}
async function onboard(page: Page, name: string, year = "1994") {
  await page.getByLabel("Username").fill(name);
  await page.getByLabel("Day").fill("3");
  await page.getByLabel("Month").fill("11");
  await page.getByLabel("Year").fill(year);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Start rating" }).click();
}
const rail = (page: Page) => page.getByRole("group", { name: "Rate from 1 to 10" });
async function slide(page: Page, from: number, to: number, release = true) {
  const box = (await rail(page).boundingBox())!;
  const x = (n: number) => box.x + (box.width * (n - 0.5)) / 10;
  await page.mouse.move(x(from), box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(x(to), box.y + box.height / 2, { steps: 6 });
  if (release) await page.mouse.up();
}
// The front card is the one that accepts input.
const front = (page: Page) => page.locator("article:not([inert] article)").first();
const noSideScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

test("landing explains itself and the demo works @desktop", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Post\. Swipe\. Rate\. Repeat\./);
  await slide(page, 2, 8, false);
  await expect(page.locator(".numeral", { hasText: "8" })).toBeVisible();
  await page.mouse.up();
  await expect(page.getByRole("link", { name: "Start rating" })).toBeInViewport({ ratio: 1 });
  await noSideScroll(page);
});

test("visitor previews, rates, joins, and that rating counts", async ({ page }) => {
  await page.goto("/u/ironmaya");
  await expect(page.locator("img")).toHaveCount(0); // no photos before the age check
  await page.getByRole("button", { name: "I’m 18 or over" }).click();
  await expect(page.getByRole("img", { name: /ironmaya/ })).toBeVisible();
  await slide(page, 4, 9);
  await page.getByRole("link", { name: "Join to count it" }).click();
  await page.waitForURL("**/join**");
  await join(page);
  await page.waitForURL("**/u/ironmaya");
  await expect(page.getByText("Your 9 for @ironmaya counted.")).toBeVisible();
  await expect(page.getByRole("button", { name: "You gave 9" })).toBeVisible();
  await page.reload();
  await expect(rail(page)).toHaveCount(0); // no second vote
});

test("wrong age, taken names and bad logins are explained", async ({ page }) => {
  await page.goto("/join");
  const name = newName();
  await page.getByLabel("Email").fill(`${name}@join.test`);
  await page.locator("[name=password]").fill("a-long-password");
  await page.getByRole("button", { name: "Join", exact: true }).click();
  await page.waitForURL("**/welcome**");
  await onboard(page, name, String(new Date().getFullYear() - 16));
  await expect(page.getByText("only for people aged 18 and over")).toBeVisible();
  await onboard(page, "ironmaya");
  await expect(page.getByText("That username is taken")).toBeVisible();
  await page.context().clearCookies();
  await page.goto("/login?next=//evil.example");
  await page.getByLabel("Email").fill("demo@ratemyfit.test");
  await page.locator("[name=password]").fill("wrong-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("don’t match")).toBeVisible();
  await page.getByLabel("Email").fill("demo@ratemyfit.test");
  await page.locator("[name=password]").fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL("http://localhost:3217/discover");
});

test("discover: slide, reveal, move on, cancel, skip, keyboard, run out @desktop", async ({ page }) => {
  await page.goto("/join");
  await join(page);
  await page.waitForURL("**/discover");
  const name = () => front(page).getAttribute("aria-label");
  const first = await name();

  // Sliding away from the rail cancels.
  await slide(page, 5, 6, false);
  const box = (await rail(page).boundingBox())!;
  await page.mouse.move(box.x + 100, box.y - 200);
  await page.mouse.up();
  await page.waitForTimeout(300);
  expect(await name()).toBe(first);

  const saved = page.waitForResponse("**/api/rate");
  await slide(page, 3, 7);
  expect((await saved).status()).toBe(200);
  await expect(page.getByText("You", { exact: true }).first()).toBeVisible();
  await expect.poll(name, { timeout: 5000 }).not.toBe(first);

  // Swipe to skip.
  const second = await name();
  await page.waitForTimeout(400);
  const card = (await front(page).boundingBox())!;
  await page.mouse.move(card.x + card.width / 2, card.y + card.height / 2);
  await page.mouse.down();
  await page.mouse.move(card.x + card.width / 2 - 180, card.y + card.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect.poll(name).not.toBe(second);

  // Keyboard all the way to the end of the deck, with no repeats.
  const seen = [first, second];
  const card$ = page.locator("article");
  const end = page.getByRole("heading", { name: "You’ve seen everyone" });
  for (let i = 0; i < 25; i++) {
    await expect(card$.or(end).first()).toBeVisible();
    if (await end.isVisible()) break;
    const now = await name();
    expect(seen).not.toContain(now);
    seen.push(now);
    await page.keyboard.press("ArrowRight");
    await expect.poll(async () => ((await card$.count()) ? name() : "none")).not.toBe(now);
  }
  await expect(page.getByRole("heading", { name: "You’ve seen everyone" })).toBeVisible();
  await noSideScroll(page);
});

test("offline: the card stays put and says why", async ({ page }) => {
  await page.goto("/join");
  await join(page);
  await page.waitForURL("**/discover");
  const before = await front(page).getAttribute("aria-label");
  await page.route("**/api/rate", (r) => r.abort());
  await slide(page, 3, 7);
  await expect(page.getByText("Check your connection")).toBeVisible();
  expect(await front(page).getAttribute("aria-label")).toBe(before);
});

test("upload, wait for review, get approved, share, delete the account", async ({ page, browser }) => {
  await page.goto("/join");
  const name = await join(page);
  await page.waitForURL("**/discover");
  await page.goto("/score");
  await expect(page.getByRole("heading", { name: "No score yet" })).toBeVisible();
  await page.goto("/share");
  await expect(page.getByRole("heading", { name: "Not ready to share" })).toBeVisible();
  await page.goto("/me");
  const input = page.getByLabel("Choose a photo");

  await input.setInputFiles({ name: "x.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not an image") });
  await page.getByRole("checkbox", { name: /This is me/ }).check();
  await page.getByRole("button", { name: "Post photo" }).click();
  await expect(page.getByText("can’t be read")).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();

  // A photo carrying metadata, to check that it is stripped.
  const buffer = await sharp(await figurePng(PEOPLE[2], 0)).withExif({ IFD0: { Copyright: "SECRET-LOCATION" } }).jpeg().toBuffer();
  await input.setInputFiles({ name: "me.jpg", mimeType: "image/jpeg", buffer });
  await expect(page.getByRole("button", { name: "Post photo" })).toBeDisabled(); // needs consent
  await page.getByRole("checkbox", { name: /This is me/ }).check();
  await page.getByRole("button", { name: "Post photo" }).click();
  await expect(page.getByText("Being checked")).toBeVisible();
  const src = (await page.locator("img[src^='/photo/']").first().getAttribute("src"))!;

  const other = await browser.newPage({ baseURL: "http://localhost:3217" });
  expect((await other.request.get(src)).status()).toBe(404); // private until approved
  expect((await other.goto(`/u/${name}`))!.status()).toBe(404);

  await login(other, "mod@ratemyfit.test");
  await other.goto("/mod");
  const item = other.getByRole("listitem").filter({ hasText: `@${name}` });
  await item.getByRole("button", { name: "Approve" }).click();
  await expect(item).toHaveCount(0);

  const photo = await page.request.get(src);
  expect(photo.status()).toBe(200);
  expect((await photo.body()).includes("SECRET-LOCATION")).toBe(false);
  expect((await sharp(await photo.body()).metadata()).exif).toBeUndefined();

  await page.goto("/share");
  const card = await page.request.get("/card?size=story");
  expect(card.headers()["content-type"]).toBe("image/png");
  expect(await sharp(await card.body()).metadata()).toMatchObject({ width: 1080, height: 1920 });

  await page.goto("/me");
  await page.getByRole("button", { name: "Delete account" }).click();
  await page.getByLabel(/to confirm/).fill(name);
  await page.getByRole("button", { name: "Delete everything" }).click();
  await expect(page.getByText("Your account, photos and ratings are deleted.")).toBeVisible();
  expect((await page.request.get(src, { headers: { "cache-control": "no-cache" } })).status()).toBe(404);
  await other.close();
});

test("score page and share cards @desktop", async ({ page }) => {
  await login(page, "demo@ratemyfit.test");
  await page.goto("/score");
  await expect(page.getByText(/out of 10, from \d+ ratings/)).toBeVisible();
  await expect(page.getByRole("list", { name: "How many people gave each score" }).getByRole("listitem")).toHaveCount(10);
  await noSideScroll(page);
  await page.goto("/share");
  await expect(page.getByRole("img", { name: "Your share card" })).toHaveJSProperty("naturalHeight", 1920);
  await noSideScroll(page);
});

test("link previews work and respect a private score", async ({ page }) => {
  await login(page, "tankish@sample.test");
  const preview = async () => {
    const html = await (await page.request.get("/u/tankish")).text();
    const url = new URL(html.match(/property="og:image" content="([^"]+)"/)![1].replaceAll("&amp;", "&"));
    const res = await page.request.get(url.pathname + url.search);
    expect(res.headers()["content-type"]).toBe("image/png");
    return res.body();
  };
  const open = await preview();
  expect(await sharp(open).metadata()).toMatchObject({ width: 1200, height: 630 });
  await page.goto("/me");
  await page.getByRole("checkbox", { name: /Let people see my score/ }).uncheck();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /Let people see my score/ })).not.toBeChecked();
  expect((await preview()).equals(open)).toBe(false);
});

test("report and block", async ({ page }) => {
  await page.goto("/join");
  await join(page);
  await page.waitForURL("**/discover");
  await page.goto("/u/kitlifts");
  await page.getByRole("button", { name: "Options for @kitlifts" }).click();
  await page.getByRole("button", { name: "Report" }).click();
  await page.getByLabel("Spam or a fake profile").check();
  await page.getByRole("button", { name: "Send report" }).click();
  await expect(page.getByText("Report sent.")).toBeVisible();
  await page.goto("/u/quietreps");
  await page.getByRole("button", { name: "Options for @quietreps" }).click();
  await page.getByRole("button", { name: "Block" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Block" }).click();
  await page.waitForURL("**/discover");
  expect((await page.goto("/u/quietreps"))!.status()).toBe(404);
  await page.goto("/me");
  await page.getByText("Blocked people (1)").click();
  await page.getByRole("button", { name: "Unblock" }).click();
  await expect(page.getByText("Unblocked.")).toBeVisible();
  expect((await page.goto("/u/quietreps"))!.status()).toBe(200);
});

test("writes from other sites and strangers are refused", async ({ page }) => {
  const rate = { data: { id: "00000000-0000-0000-0000-000000000000", score: 5 } };
  expect((await page.request.post("/api/rate", rate)).status()).toBe(401);
  await login(page, "junoflex@sample.test");
  expect((await page.request.post("/api/rate", { ...rate, headers: { origin: "https://evil.example" } })).status()).toBe(403);
  expect((await page.request.post("/api/rate", rate)).status()).toBe(404);
  expect((await page.goto("/mod"))!.status()).toBe(404);
  for (const path of ["/me", "/score", "/share"]) {
    await page.context().clearCookies();
    await page.goto(path);
    await expect(page).toHaveURL(/\/login/);
  }
});
