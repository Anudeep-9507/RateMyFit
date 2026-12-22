// Draws the illustrated people used as sample data and on the landing page.
// They are drawings on purpose: no real person's photo ships with this project.
import sharp from "sharp";

const W = 1080, H = 1440;

// Right half of each body, mirrored around x = 0. Units are roughly pixels.
const TORSO = (s, w) => `M0,-250 C34,-250 46,-232 50,-196 C96,-176 ${s - 34},-176 ${s},-128 C${s + 8},-60 ${s - 26},10 ${w + 28},120 C${w + 6},200 ${w},250 ${w + 18},340 L${w + 34},760 L0,760 Z`;
const ARMS = {
  relaxed: (s, a) => `M${s - 46},-150 C${s + 30},-166 ${s + 62},-96 ${s + 60},-20 C${s + 64 + a},60 ${s + 60 + a},110 ${s + 56},160 C${s + 74},240 ${s + 60},330 ${s + 38},420 C${s + 34},470 ${s - 6},476 ${s - 4},424 C${s - 8},330 ${s - 14},250 ${s - 16},170 C${s - 34},90 ${s - 36},10 ${s - 46},-150 Z`,
  flex: (s, a) => `M${s - 50},-140 C${s + 10},-180 ${s + 66},-150 ${s + 100},-${128 + a} C${s + 150},-${158 + a} ${s + 196},-${150 + a} ${s + 214},-104 C${s + 236},-90 ${s + 238},-60 ${s + 214},-48 C${s + 150},-12 ${s + 70},10 ${s - 30},40 Z M${s + 142},-70 C${s + 150},-180 ${s + 120},-250 ${s + 96},-330 C${s + 74},-376 ${s + 128},-404 ${s + 150},-360 C${s + 196},-290 ${s + 236},-190 ${s + 232},-86 C${s + 220},-40 ${s + 160},-36 ${s + 142},-70 Z`,
  hips: (s, a) => `M${s - 46},-150 C${s + 34},-164 ${s + 66},-96 ${s + 74},-20 C${s + 100 + a},50 ${s + 128},100 ${s + 140},160 C${s + 146},196 ${s + 120},214 ${s + 92},206 C${s + 40},250 ${s - 20},290 ${s - 74},306 C${s - 100},300 ${s - 100},262 ${s - 76},250 C${s - 26},216 ${s + 20},180 ${s + 56},140 C${s + 10},80 ${s - 26},20 ${s - 46},-150 Z`,
};
const HAIR = {
  crop: "M-70,-392 C-78,-470 -36,-498 2,-498 C46,-498 80,-468 70,-390 C64,-428 40,-440 0,-440 C-40,-440 -62,-428 -70,-392 Z",
  bun: "M-70,-380 C-84,-470 -40,-500 0,-500 C42,-500 84,-470 70,-380 C62,-432 36,-446 0,-446 C-38,-446 -62,-430 -70,-380 Z M-34,-512 a34,34 0 1 0 68,0 a34,34 0 1 0 -68,0 Z",
  long: "M-76,-360 C-92,-470 -44,-502 0,-502 C46,-502 92,-470 76,-360 C84,-290 92,-230 78,-180 C60,-200 58,-300 60,-390 C40,-436 -40,-436 -60,-390 C-58,-300 -60,-200 -78,-180 C-92,-230 -84,-290 -76,-360 Z",
  cap: "M-76,-404 C-80,-476 -40,-504 0,-504 C42,-504 82,-476 76,-404 L112,-392 C112,-380 60,-388 0,-388 C-40,-388 -70,-392 -76,-404 Z",
  none: "",
};

export const PEOPLE = [
  { bg: ["#3b4fd8", "#141a4a"], rim: "#b9c6ff", skin: "#7a4a35", kit: "#f3f1f7", pose: "flex", s: 178, w: 104, a: 26, hair: "crop", top: false },
  { bg: ["#e0567f", "#4a1231"], rim: "#ffd2c2", skin: "#b9775a", kit: "#23202b", pose: "hips", s: 138, w: 84, a: 4, hair: "bun", top: true },
  { bg: ["#e58a3c", "#5a2412"], rim: "#ffe3b0", skin: "#5c3626", kit: "#2f55d4", pose: "relaxed", s: 188, w: 116, a: 22, hair: "none", top: false },
  { bg: ["#2fa39a", "#0d3a42"], rim: "#c6fff0", skin: "#c98e6d", kit: "#f07a4c", pose: "flex", s: 140, w: 86, a: 10, hair: "long", top: true },
  { bg: ["#8a5be0", "#2a1258"], rim: "#ecd3ff", skin: "#8f5a40", kit: "#f6c04e", pose: "hips", s: 172, w: 106, a: 16, hair: "cap", top: true },
  { bg: ["#c9b8a2", "#54443a"], rim: "#fff3df", skin: "#a8694c", kit: "#1f2430", pose: "relaxed", s: 170, w: 108, a: 12, hair: "crop", top: true },
  { bg: ["#d4483f", "#4a0f16"], rim: "#ffc9b3", skin: "#6b4030", kit: "#f3f1f7", pose: "hips", s: 184, w: 112, a: 24, hair: "crop", top: false },
  { bg: ["#4f9be8", "#143257"], rim: "#dff1ff", skin: "#d29a7a", kit: "#d8437a", pose: "relaxed", s: 136, w: 84, a: 4, hair: "bun", top: true },
  { bg: ["#5a6472", "#191d24"], rim: "#f0f4ff", skin: "#94603f", kit: "#e5583a", pose: "flex", s: 192, w: 118, a: 34, hair: "none", top: false },
  { bg: ["#d9a13b", "#4b2f0a"], rim: "#fff0c0", skin: "#7d4b34", kit: "#1d6f66", pose: "hips", s: 142, w: 88, a: 6, hair: "long", top: true },
];

export function figureSvg(p, view = 0) {
  const zoom = [1.42, 1.72, 1.2][view], cy = [760, 900, 700][view];
  const pose = view === 2 ? "relaxed" : p.pose;
  const half = `${TORSO(p.s, p.w)} ${ARMS[pose](p.s, p.a)}`;
  const body = `<path d="${half}"/><path d="${half}" transform="scale(-1,1)"/><g transform="translate(0,40)"><path d="M-60,-392 C-62,-470 62,-470 60,-392 C62,-330 34,-284 0,-284 C-34,-284 -62,-330 -60,-392 Z"/><rect x="-42" y="-320" width="84" height="110" rx="30"/></g>`;
  const kitTop = `M-${p.w - 4},-176 L-${p.w - 34},-176 C-40,-110 40,-110 ${p.w - 34},-176 L${p.w - 4},-176 C${p.w},-110 ${p.w + 20},-60 ${p.w + 60},-20 L${p.w + 20},${96} L-${p.w + 20},${96} L-${p.w + 60},-20 C-${p.w + 20},-60 -${p.w},-110 -${p.w - 4},-176 Z`;
  const m = (d) => `<path d="${d}"/><path d="${d}" transform="scale(-1,1)"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <radialGradient id="bg" cx="${view === 1 ? 0.3 : 0.62}" cy="0.32" r="0.95"><stop offset="0" stop-color="${p.bg[0]}"/><stop offset="1" stop-color="${p.bg[1]}"/></radialGradient>
    <linearGradient id="skin" x1="0" y1="0" x2="1" y2="0.25"><stop offset="0" stop-color="#000" stop-opacity=".5"/><stop offset=".55" stop-color="#000" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity=".12"/></linearGradient>
    <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient>
    <filter id="b10" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter>
    <filter id="b22" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="20"/></filter>
    <filter id="b60" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="60"/></filter>
    <filter id="rim" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur in="SourceAlpha" stdDeviation="11" result="soft"/><feOffset in="soft" dx="-9" dy="7" result="moved"/><feFlood flood-color="${p.rim}"/><feComposite operator="in" in2="SourceAlpha"/><feComposite operator="out" in2="moved"/></filter>
    <mask id="c" maskUnits="userSpaceOnUse" x="-600" y="-600" width="1200" height="1500"><g fill="#fff">${body}</g></mask>
    <mask id="t" maskUnits="userSpaceOnUse" x="-600" y="-600" width="1200" height="1500"><g fill="#fff"><path d="${TORSO(p.s, p.w)}"/><path d="${TORSO(p.s, p.w)}" transform="scale(-1,1)"/></g></mask>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <circle cx="${view === 1 ? 300 : 700}" cy="430" r="330" fill="${p.bg[0]}" opacity=".9"/>
  <g transform="translate(540,${cy}) scale(${zoom})">
    <g fill="#000" opacity=".35" filter="url(#b60)" transform="translate(-30,30)">${body}</g>
    <g fill="${p.skin}">${body}</g>
    <g mask="url(#c)">
      <g filter="url(#b10)" fill="none" stroke="#000" stroke-opacity=".34" stroke-width="13" stroke-linecap="round">
        ${m(`M8,-30 C50,-2 ${p.s - 60},-6 ${p.s - 44},-70`)}
        ${m(`M${p.s - 44},-70 C${p.s - 40},-110 ${p.s - 30},-140 ${p.s - 4},-150`)}
        ${m("M14,-176 C40,-160 70,-160 96,-168")}
        ${p.top ? "" : `<path d="M0,-130 L0,280"/>` + m(`M6,70 C30,78 50,76 62,66`) + m(`M6,140 C30,148 50,146 60,136`) + m(`M6,210 C26,218 46,214 56,206`)}
        ${m(`M${p.w - 6},60 C${p.w - 22},140 ${p.w - 30},220 10,330`)}
      </g>
      <g filter="url(#b22)" fill="${p.rim}" opacity=".2">
        ${m(`M20,-120 C60,-140 ${p.s - 60},-130 ${p.s - 60},-80 C${p.s - 70},-40 40,-40 20,-60 Z`)}
        <ellipse cx="${p.s + 10}" cy="-110" rx="40" ry="46"/><ellipse cx="18" cy="-400" rx="24" ry="40"/>
      </g>
      <g mask="url(#t)">${p.top ? `<path d="${kitTop}" fill="${p.kit}"/>` : ""}
      <path d="M-300,300 L300,300 L300,800 L-300,800 Z" fill="${p.kit}"/>
      <path d="M-300,300 L300,300 L300,326 L-300,326 Z" fill="#000" opacity=".22"/></g>
      <rect x="-460" y="-520" width="920" height="1300" fill="url(#skin)"/>
      </g>
    <g filter="url(#rim)" opacity=".9">${body}</g>
    <path transform="translate(0,40)" d="${HAIR[p.hair]}" fill="#17131a"/>
  </g>
  <rect width="${W}" height="${H}" fill="url(#floor)"/>
</svg>`;
}

export const figurePng = (p, view) => sharp(Buffer.from(figureSvg(p, view))).png().toBuffer();
