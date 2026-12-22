import type { Metadata } from "next";
export const metadata: Metadata = { title: "Privacy" };
export default function Privacy() {
  return (
    <>
      <h1>Privacy</h1>
      <h2>What other people see</h2>
      <p>Your username, name, one-line bio and approved photos, depending on who you let see you. Your average score and number of ratings, if you leave that switched on.</p>
      <h2>What nobody sees</h2>
      <p>Your email, your date of birth, who you rated and what you gave. People you rate see totals only. Scores update in small groups so a single vote can’t be picked out.</p>
      <h2>What we keep</h2>
      <ul><li>Your account and profile details, photos and ratings, until you delete them.</li><li>Your date of birth, to confirm you’re an adult.</li><li>A scrambled form of your IP address for up to two days, to stop spam and scraping.</li><li>Cookies that keep you logged in and remember your age confirmation and who invited you. No advertising cookies.</li></ul>
      <h2>Photos</h2>
      <p>We remove location and camera details from every photo. A moderator looks at each one before it’s shown.</p>
      <h2>Deleting</h2>
      <p>Delete a photo or your whole account from your profile. It happens right away. Copies already loaded on someone’s phone, or screenshots, are outside our control.</p>
    </>
  );
}
