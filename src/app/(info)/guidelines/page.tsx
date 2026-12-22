import type { Metadata } from "next";
export const metadata: Metadata = { title: "Guidelines" };
export default function Guidelines() {
  return (
    <>
      <h1>Guidelines</h1>
      <p>RateMyFit is a bit of fun between adults. A score is a stranger’s snap opinion, nothing more.</p>
      <h2>Post</h2>
      <ul><li>Photos of yourself, or of someone who said yes to being here.</li><li>People who are 18 or over. No exceptions.</li><li>Gym clothes, sportswear and swimwear are fine.</li></ul>
      <h2>Don’t post</h2>
      <ul><li>Nudity, sexual poses or see-through clothing.</li><li>Anyone else’s photo without their permission.</li><li>Anything meant to embarrass or target a person.</li><li>Children, even in the background.</li></ul>
      <h2>What happens if you do</h2>
      <p>We check every photo before it goes live. Reported profiles can be hidden while we look. Breaking these rules gets an account suspended, and its ratings stop counting.</p>
    </>
  );
}
