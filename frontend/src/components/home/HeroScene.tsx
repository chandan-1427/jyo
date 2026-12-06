import { useId } from "react";

// The home hero's picture, drawn in code: a home-cooked meal seen from above
// on a banana leaf, a big bowl of dal and rice, rotis, a steel katori of curry
// and a spoon. There's no photo of it, and an illustration made of the same
// handful of shapes stays sharp at any size and weighs a few kilobytes.
//
// Light comes from the top left, so every shadow falls to the bottom right.
// The picture is its own scene on its own dark ground, so it looks the same in
// the light and dark themes. Everything random (grains, char marks) comes from
// a seeded generator, so the picture is identical on every render.

function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const inDisc = (rand: () => number, radius: number) => {
  const a = rand() * Math.PI * 2;
  const r = Math.sqrt(rand()) * radius;
  return { x: Math.cos(a) * r, y: Math.sin(a) * r };
};

const rand = seeded(11);
const GRAINS = Array.from({ length: 460 }, () => ({
  ...inDisc(rand, 116),
  rot: rand() * 180,
  tone: Math.floor(rand() * 3),
}));
const GRAIN_TONES = ["#FBF6E8", "#F1E8D2", "#E6DBBF"];
const SEEDS = Array.from({ length: 46 }, () => ({ ...inDisc(rand, 196), r: 1.6 + rand() * 2.2 }));
const CHARS = Array.from({ length: 30 }, () => ({
  ...inDisc(rand, 92),
  rx: 3 + rand() * 7,
  ry: 2 + rand() * 5,
  rot: rand() * 180,
  o: 0.28 + rand() * 0.38,
}));
const VEINS = Array.from({ length: 15 }, (_, i) => -230 + i * 33);

// A curry leaf: x, y and angle on the surface.
const LEAVES = [
  { x: 330, y: 105, a: 20 }, { x: 372, y: 150, a: -35 }, { x: 292, y: 168, a: 70 },
  { x: 118, y: 292, a: -20 }, { x: 560, y: 622, a: 40 }, { x: 604, y: 655, a: -60 },
  { x: 700, y: 640, a: 15 }, { x: 760, y: 610, a: 100 }, { x: 352, y: 380, a: -80 },
];
const LEAF_PATH = "M0 0 C6 -9 19 -9 26 0 C19 9 6 9 0 0Z";

export function HeroScene({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  const u = (name: string) => `${id}-${name}`;
  const url = (name: string) => `url(#${u(name)})`;

  return (
    <svg
      viewBox="0 0 900 700"
      aria-hidden="true"
      focusable="false"
      preserveAspectRatio="xMaxYMid slice"
      className={className}
    >
      <defs>
        <radialGradient id={u("glow")} cx="0.72" cy="0.48" r="0.55">
          <stop offset="0" stopColor="#2A6A4E" stopOpacity="0.9" />
          <stop offset="1" stopColor="#2A6A4E" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={u("leaf")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2F8A55" />
          <stop offset="1" stopColor="#1A5A38" />
        </linearGradient>
        <radialGradient id={u("clay")} cx="0.36" cy="0.32" r="0.8">
          <stop offset="0" stopColor="#5A4336" />
          <stop offset="0.55" stopColor="#2C1E16" />
          <stop offset="1" stopColor="#150C08" />
        </radialGradient>
        <linearGradient id={u("rim")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.42" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.08" />
        </linearGradient>
        <radialGradient id={u("cavity")} cx="0.4" cy="0.36" r="0.75">
          <stop offset="0" stopColor="#3B2A20" />
          <stop offset="1" stopColor="#0E0805" />
        </radialGradient>
        <radialGradient id={u("dal")} cx="0.42" cy="0.38" r="0.7">
          <stop offset="0" stopColor="#F2C45A" />
          <stop offset="0.6" stopColor="#D9982F" />
          <stop offset="1" stopColor="#A9691A" />
        </radialGradient>
        <radialGradient id={u("rice")} cx="0.34" cy="0.3" r="0.85">
          <stop offset="0" stopColor="#fff" stopOpacity="0.4" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#4A3300" stopOpacity="0.42" />
        </radialGradient>
        <radialGradient id={u("riceBase")} cx="0.4" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#FFFBEF" />
          <stop offset="1" stopColor="#E3D6B6" />
        </radialGradient>
        <radialGradient id={u("roti")} cx="0.38" cy="0.34" r="0.8">
          <stop offset="0" stopColor="#F0CF92" />
          <stop offset="0.7" stopColor="#D5A858" />
          <stop offset="1" stopColor="#B07F36" />
        </radialGradient>
        <linearGradient id={u("steel")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F2F5F6" />
          <stop offset="0.5" stopColor="#AEB8BC" />
          <stop offset="1" stopColor="#69757A" />
        </linearGradient>
        <radialGradient id={u("curry")} cx="0.4" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#EC8A3A" />
          <stop offset="1" stopColor="#A83C14" />
        </radialGradient>
        <filter id={u("blur-lg")} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="22" />
        </filter>
        <filter id={u("blur-md")} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
        <filter id={u("blur-sm")} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
        {/* Fine grain over the dal, so it reads as a liquid with some body. */}
        <filter id={u("grain")} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" />
          <feColorMatrix values="0 0 0 0 0.35  0 0 0 0 0.2  0 0 0 0 0  0 0 0 0.55 -0.12" />
        </filter>
        <clipPath id={u("food")}>
          <circle cx="640" cy="340" r="207" />
        </clipPath>
      </defs>

      <rect width="900" height="700" fill={url("glow")} />

      {/* Banana leaf */}
      <g transform="translate(250 520) rotate(-16)">
        <path
          d="M-270 0 C-190 -168 160 -176 290 -6 C160 170 -190 158 -270 0Z"
          fill="#000"
          opacity="0.35"
          transform="translate(14 22)"
          filter={url("blur-md")}
        />
        <path d="M-270 0 C-190 -168 160 -176 290 -6 C160 170 -190 158 -270 0Z" fill={url("leaf")} />
        {VEINS.map((x) => {
          const h = 150 * Math.sqrt(Math.max(0, 1 - (x / 275) ** 2));
          return (
            <g key={x} stroke="#6CC48B" strokeOpacity="0.28" strokeWidth="1.6" strokeLinecap="round">
              <line x1={x} y1="0" x2={x + 30} y2={-h * 0.96} />
              <line x1={x} y1="0" x2={x + 30} y2={h * 0.96} />
            </g>
          );
        })}
        <line x1="-262" y1="0" x2="284" y2="-4" stroke="#7BD39B" strokeOpacity="0.5" strokeWidth="3.5" strokeLinecap="round" />
      </g>

      {/* Roti, one under the other */}
      <g transform="translate(268 500)">
        <circle r="106" cx="-22" cy="-14" fill="#000" opacity="0.4" filter={url("blur-md")} transform="translate(12 18)" />
        <circle r="106" cx="-22" cy="-14" fill="#B98A3F" />
        <circle r="106" fill="#000" opacity="0.35" filter={url("blur-md")} transform="translate(10 14)" />
        <circle r="106" fill={url("roti")} />
        <circle r="100" fill="none" stroke="#fff" strokeOpacity="0.16" strokeWidth="2" />
        {CHARS.map((c, i) => (
          <ellipse key={i} cx={c.x} cy={c.y} rx={c.rx} ry={c.ry} transform={`rotate(${c.rot} ${c.x} ${c.y})`} fill="#7A4A1D" opacity={c.o} />
        ))}
        <ellipse cx="-34" cy="-40" rx="46" ry="26" fill="#fff" opacity="0.14" transform="rotate(-30 -34 -40)" filter={url("blur-sm")} />
      </g>

      {/* Katori of curry */}
      <g transform="translate(426 620)">
        <circle r="78" fill="#000" opacity="0.5" filter={url("blur-md")} transform="translate(14 20)" />
        <circle r="78" fill={url("steel")} />
        <circle r="78" fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="2" />
        <circle r="63" fill="#58656A" />
        <circle r="56" fill={url("curry")} />
        <circle r="56" fill="none" stroke="#000" strokeOpacity="0.35" strokeWidth="8" filter={url("blur-sm")} />
        <ellipse cx="-18" cy="-20" rx="22" ry="11" fill="#fff" opacity="0.32" transform="rotate(-35 -18 -20)" />
        {[[8, 4, 22], [-24, 14, -40], [22, -18, 70], [-6, 28, 10]].map(([x, y, a]) => (
          <path key={`${x}${y}`} d={LEAF_PATH} transform={`translate(${x} ${y}) rotate(${a}) scale(0.55)`} fill="#4DA25E" />
        ))}
      </g>

      {/* Spoon */}
      <g transform="translate(84 446) rotate(-32)">
        <g transform="translate(12 18)" opacity="0.45" filter={url("blur-sm")}>
          <ellipse cx="0" cy="-118" rx="32" ry="46" fill="#000" />
          <rect x="-7" y="-80" width="14" height="200" rx="7" fill="#000" />
        </g>
        <rect x="-7" y="-80" width="14" height="200" rx="7" fill={url("steel")} />
        <ellipse cx="0" cy="-118" rx="32" ry="46" fill={url("steel")} />
        <ellipse cx="0" cy="-116" rx="24" ry="37" fill="#7C898E" />
        <ellipse cx="-6" cy="-128" rx="9" ry="18" fill="#fff" opacity="0.4" />
      </g>

      {/* The bowl */}
      <circle cx="640" cy="340" r="268" fill="#000" opacity="0.55" filter={url("blur-lg")} transform="translate(26 34)" />
      <circle cx="640" cy="340" r="270" fill={url("clay")} />
      <circle cx="640" cy="340" r="265" fill="none" stroke={url("rim")} strokeWidth="5" />
      <circle cx="640" cy="340" r="232" fill={url("cavity")} />
      <circle cx="640" cy="340" r="232" fill="none" stroke="#fff" strokeOpacity="0.06" strokeWidth="2" />

      <g clipPath={url("food")}>
        <circle cx="640" cy="340" r="207" fill={url("dal")} />
        <rect x="430" y="130" width="420" height="420" filter={url("grain")} opacity="0.5" />
        <g fill="none" stroke="#FFE08A" strokeLinecap="round" opacity="0.45">
          <path d="M470 300 C 500 230, 580 210, 640 232" strokeWidth="7" />
          <path d="M485 360 C 520 440, 620 470, 700 452" strokeWidth="5" />
          <path d="M760 250 C 800 300, 800 360, 770 410" strokeWidth="6" />
        </g>
        {SEEDS.map((s, i) => (
          <circle key={i} cx={640 + s.x} cy={340 + s.y} r={s.r} fill={i % 4 === 0 ? "#B3281C" : "#4B2A12"} opacity="0.85" />
        ))}
        <circle cx="640" cy="340" r="207" fill="none" stroke="#000" strokeOpacity="0.55" strokeWidth="22" filter={url("blur-md")} />

        {/* Rice, heaped to one side */}
        <g transform="translate(676 332)">
          <circle r="122" fill="#000" opacity="0.45" filter={url("blur-md")} transform="translate(10 14)" />
          <circle r="122" fill={url("riceBase")} />
          {GRAINS.map((g, i) => (
            <ellipse
              key={i}
              cx={g.x}
              cy={g.y}
              rx="7.2"
              ry="2.6"
              transform={`rotate(${g.rot} ${g.x} ${g.y})`}
              fill={GRAIN_TONES[g.tone]}
              stroke="#B8A57A"
              strokeOpacity="0.35"
              strokeWidth="0.6"
            />
          ))}
          <circle r="122" fill={url("rice")} />
          {[[-40, -50, 20], [10, -76, -50], [-72, 8, 80], [30, -20, 140], [58, 38, -10]].map(([x, y, a]) => (
            <path key={`${x}${y}`} d={LEAF_PATH} transform={`translate(${x} ${y}) rotate(${a})`} fill="#3E9A4E" />
          ))}
        </g>

        {/* A green chilli on the dal */}
        <path d="M486 232 C 520 196, 566 192, 598 214" fill="none" stroke="#1E5E2C" strokeWidth="17" strokeLinecap="round" />
        <path d="M486 232 C 520 196, 566 192, 598 214" fill="none" stroke="#4FB35E" strokeWidth="12" strokeLinecap="round" />
        <path d="M494 226 C 524 197, 560 195, 586 210" fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="3" strokeLinecap="round" />
      </g>

      {/* Curry leaves on the surface */}
      {LEAVES.map(({ x, y, a }) => (
        <g key={`${x}${y}`} transform={`translate(${x} ${y}) rotate(${a})`}>
          <path d={LEAF_PATH} transform="translate(4 6)" fill="#000" opacity="0.35" />
          <path d={LEAF_PATH} fill="#3F9450" />
          <line x1="0" y1="0" x2="24" y2="0" stroke="#fff" strokeOpacity="0.25" strokeWidth="1" />
        </g>
      ))}
    </svg>
  );
}
