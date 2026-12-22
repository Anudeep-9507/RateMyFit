import type { Metadata } from "next";
export const metadata: Metadata = { title: "Terms" };
export default function Terms() {
  return (
    <>
      <h1>Terms</h1>
      <h2>Who can use it</h2>
      <p>You must be 18 or over and give your real date of birth. One account per person.</p>
      <h2>Your photos</h2>
      <p>They stay yours. By posting one you confirm you own it or have permission, that everyone in it is an adult who agreed, and you allow us to show it on RateMyFit and in your share cards until you delete it.</p>
      <h2>Ratings</h2>
      <p>Ratings are opinions from other users. Don’t use several accounts, bots or paid votes to change anyone’s score. We may remove ratings that look manipulated.</p>
      <h2>Fair use</h2>
      <p>Follow the guidelines. Don’t copy, scrape or reuse other people’s photos. We can remove content or suspend accounts that break these rules.</p>
      <h2>No guarantees</h2>
      <p>RateMyFit is entertainment. It isn’t health, fitness or medical advice, and it comes as is.</p>
    </>
  );
}
