import type { CardId } from "../core/cards.ts";
import {
  checker,
  EBONY_CHECKER,
  edge,
  IVORY_CHECKER,
  land,
  ribbon,
  shadow,
  star,
} from "./artKit.ts";

const glint = (x: number, y: number, r: number) =>
  `<path transform="translate(${x} ${y}) scale(${r})" d="M0-1Q.1-.1.72 0Q.1.1 0 1Q-.1.1-.72 0Q-.1-.1 0-1" fill="#fffbd3"/>`;

const wing = `<g ${edge("#805420")}>
<path d="M41 48C24 51 10 38 7 18C19 29 31 24 43 35L49 43Z" fill="#db9a34"/>
<path d="M42 37C34 29 19 34 7 18Q14 35 31 37L34 39Q21 39 14 33Q19 44 35 44L39 46Q29 48 23 44Q29 54 44 49Z" fill="#ffdb79"/>
<path d="M10 22Q16 29 32 31M18 37L27 40M29 47L34 48" fill="none" stroke="#fff6c4" stroke-width="1.3"/>
</g>`;

const coin = (x: number, y: number, angle: number, size = 1) =>
  `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${size})">
<ellipse cy="1.7" rx="8" ry="4" fill="#b87318" ${edge("#5c3016")}/>
<ellipse rx="8" ry="3.8" fill="#ffce50" ${edge("#804312")}/>
<ellipse rx="5.5" ry="2.4" fill="#da841c" stroke="#fff1a5" stroke-width=".7"/>
<path d="M-3 0L0-1.8 3 0 0 1.8Z" fill="#ffdf70"/>
<path d="M-7-1Q-5-3 0-3.2" stroke="#fffcde" fill="none" stroke-linecap="round"/></g>`;

const sun = `<g fill="#ffdc76">
${Array.from({ length: 12 }, (_, i) => `<path transform="rotate(${i * 30})" d="M-1.4-7L0-11.6 1.4-7Z"/>`).join("")}
<circle r="6" stroke="#ffeaa1" stroke-width="1"/><circle r="4" fill="#eda339"/></g>`;

const moon = `<path d="M4-9A9.5 9.5 0 1 0 8 6A9 9 0 0 1 4-9" fill="#ffe7a5" stroke="#fff3cf" stroke-width=".7"/>${glint(5, -2, 3.5)}`;

/** Hand-printed card backs with a brass corner pin and a sun or moon in the centre. */
function back(x: number, y: number, angle: number, one = false) {
  return `<g transform="translate(${x} ${y}) rotate(${angle})">
<rect x="-14" y="-21" width="32" height="50" rx="3" fill="#041b19" opacity=".5"/>
<rect x="-16" y="-23" width="32" height="50" rx="3" fill="#bd9558" ${edge("#221f19")}/>
<rect x="-16" y="-25" width="32" height="50" rx="3" fill="#fff0c8" ${edge("#503418")}/>
<rect x="-13.7" y="-22.7" width="27.4" height="45.4" rx="1.6" fill="${one ? "#9c3725" : "#28395a"}" stroke="#b48143"/>
<path d="M-12-16Q-7-16-7-21H7Q7-16 12-16V16Q7 16 7 21H-7Q-7 16-12 16Z M0-20L12 0 0 20-12 0Z" fill="none" stroke="#f8c671" stroke-width=".67"/>
<circle r="11.8" fill="${one ? "#bb4d2d" : "#1d2945"}" stroke="#ebba62" stroke-width=".65"/>
${[-10, 10].map((cx) => [-19, 19].map((cy) => glint(cx, cy, 1.7)).join("")).join("")}
${one ? sun : moon}</g>`;
}

export const GAMBIT_ART = {
  // The clasp ties two ivory riders to a single pair of gilded wings.
  tandem: `${land("tandem", ["#326294", "#d9f2e5"], "#5d9399", "#3b7278")}
<circle cx="63" cy="34" r="27" fill="#ffecaa" opacity=".75"/>
<path d="M0 30Q4 25 10 27Q17 16 29 24Q38 24 39 28L53 30ZM76 18Q89 14 91 15Q99 6 109 16L120 16V20Z" fill="#fffae5" opacity=".8"/>
<path d="M0 61L22 46L36 54L59 42L76 55L97 41L120 55V66Q74 58 51 66T0 66Z" fill="#548197"/>
<path d="M13 52L22 46L32 52L23 50ZM86 49L97 41L109 49L97 46L95 49L93 46Z" fill="#bbe4de"/>
${ribbon("M0 71Q22 58 45 69Q59 65 67 72Q91 76 120 65V84H0Z", 0.87, "#cceae4")}
${ribbon("M0 71Q23 63 38 70L25 69Q21 75 0 78ZM62 80Q85 68 94 73Q109 60 120 66L120 84Z", 0.77, "#fff8da")}
<g transform="rotate(-8 60 42)">${wing}<g transform="translate(120 0) scale(-1 1)">${wing}</g>
${checker([43, 41], 18, -12, IVORY_CHECKER)}${checker([77, 41], 18, 12, IVORY_CHECKER)}
<path d="M49 52Q60 58 71 52L69 46Q60 51 51 46Z" fill="#b53224" ${edge("#702b23")}/>
<path d="M51 48Q60 52 69 48" fill="none" stroke="#ff9160"/>
<path d="M54 51L60 44L66 51L60 58Z" fill="#f6bc42" ${edge("#71411a")}/>
<path d="M57 51L60 47L63 51L60 55Z" fill="#42b197" stroke="#28675d"/>
${glint(58, 48, 3)}</g>${glint(88, 26, 5)}${glint(33, 35, 3.8)}`,

  // A velvet purse and a trail of gold lead a black checker off its point.
  bribe: `<defs><radialGradient id="art-bribe-lamp" cx=".38" cy=".6" r=".76"><stop stop-color="#efad4c"/><stop offset="1" stop-color="#352236"/></radialGradient></defs>
<rect width="120" height="84" fill="url(#art-bribe-lamp)"/>
<path d="M0 0H33Q26 22 7 30L20 56H0ZM120 0H90Q96 19 111 27L99 54H120Z" fill="#461c31"/>
<path d="M3 26Q19 14 21 0H27Q22 17 3 26M117 24Q102 14 97 0H103Q105 13 117 24" fill="#7f3441"/>
<path d="M0 50L120 46V84H0Z" fill="#945026" ${edge("#412525")}/>
<path d="M0 61L120 54M0 76L120 65M25 60L17 74M103 48L106 55" stroke="#572c1c" fill="none"/>
<path d="M0 62L120 55M0 77L120 66" stroke="#dd9051" fill="none"/>
${shadow(54, 65, 37, 6, 0.45)}${shadow(91, 68, 23, 4, 0.48)}
<path d="M34 29Q33 24 24 16L35 18L39 12L47 18L56 14L51 29C73 42 69 62 56 65C43 71 16 66 15 57C12 47 21 36 34 29Z" fill="#942337" ${edge("#42172b")}/>
<path d="M21 58Q15 47 36 31Q26 43 26 53ZM29 19L38 24L39 16L43 26L36 27Z" fill="#e45a47"/>
<path d="M34 65Q46 62 44 43Q54 50 48 61Q62 57 52 36Q72 56 56 64Q49 68 34 65M43 27L54 17L50 29Z" fill="#611b32"/>
<path d="M33 28Q41 31 52 27M34 31Q43 34 51 30" stroke="#61301b" stroke-width="3.2" fill="none" stroke-linecap="round"/>
<path d="M33 27Q41 30 52 26M34 30Q43 33 51 29C69 18 72 34 55 30Q67 37 60 46" stroke="#ffcf62" stroke-width="1.7" fill="none" stroke-linecap="round"/>
<circle cx="60" cy="46" r="2.5" fill="#ffdb75" ${edge("#753f19")}/>
<g transform="translate(37 48) scale(.72)">${sun}</g>
${checker([89, 54], 18, -7, EBONY_CHECKER)}
${coin(61, 65, 5)}${coin(60, 61, 1)}${coin(73, 70, -6)}${coin(77, 54, 23, 0.88)}
${coin(84, 29, -49, 1.35)}${glint(87, 20, 6)}${glint(53, 59, 4)}${glint(94, 44, 3)}`,

  // An ebony checker breaks loose on a steep scree slope, throwing a comet's tail.
  runaway: `${land("runaway", ["#231937", "#be5268"], "#622d4c", "#3b2038")}
<path d="M0 19L26 11L33 17L69 7L57 15L85 9L99 14L120 9V0H0Z" fill="#1e1831"/>
<path d="M5 49L28 39L40 47L59 32L80 45L105 24L120 39V69H0Z" fill="#64325a"/>
<path d="M97 29L106 24L116 36L106 30L104 33Z" fill="#be6675"/>
<path d="M0 38L120 72V84H0Z" fill="#27172e" ${edge("#1c1127")}/>
<path d="M0 39L55 54L42 56L24 49ZM63 58L117 72L90 69L80 64L59 63Z" fill="#9c4b56"/>
<path d="M74 62C45 51 30 60 12 33Q24 40 36 38C25 32 19 22 6 13Q40 23 55 35Q51 25 40 17C63 20 80 35 91 47Z" fill="#db3525" ${edge("#7c2532")}/>
<path d="M77 59Q54 47 38 48L45 44Q34 40 25 27L49 38L40 28Q57 34 66 43L61 31Q80 37 84 50Z" fill="#ff9131"/>
<path d="M79 58Q55 52 47 44L61 47L52 38L79 46Z" fill="#ffe788"/>
${shadow(84, 66, 22, 3, 0.5)}
${checker([81, 44], 22, 61, EBONY_CHECKER)}
<ellipse cx="81" cy="44" rx="15" ry="5.8" transform="rotate(61 81 44)" fill="none" stroke="#f99547" stroke-width="1.2"/>
<path d="M75 40L82 42L81 38L89 49L82 46L83 51Z" fill="#ffdb71"/>
<path d="M75 61L55 59M62 65L45 62M97 49L111 54M100 57L116 62M30 20L20 16M63 26L55 20" stroke="#ffad69" stroke-width="1.3" stroke-linecap="round"/>
${glint(88, 63, 5)}${star(40, 58)}${star(48, 16, 1.3)}${star(29, 35)}${star(69, 66, 1.4)}`,

  // Three printed backs. The light falls exactly along the line of the cut.
  theCut: `<defs><radialGradient id="art-theCut-baize" r=".7"><stop stop-color="#357b65"/><stop offset="1" stop-color="#112f30"/></radialGradient></defs>
<rect width="120" height="84" fill="url(#art-theCut-baize)"/>
<g stroke="#9cc3a1" opacity=".48" fill="none" stroke-width=".7"><ellipse cx="61" cy="44" rx="70" ry="32"/><ellipse cx="61" cy="44" rx="66" ry="30" stroke-dasharray="2 3"/></g>
${back(27, 43, -12, true)}${back(73, 40, -7)}${back(92, 45, 12)}
<path d="M57 3L52 43L45 81L49 42Z" fill="#ffdc79"/>
<path d="M57 3L51 43L45 81" fill="none" stroke="#fffbd8" stroke-width=".9"/>
${glint(54, 24, 8)}${glint(47, 66, 4)}${star(57, 34)}${star(43, 70)}`,

  // A lone checker balances above a ravine, a long silk scarf streaming behind.
  daredevil: `${land("daredevil", ["#b9413d", "#ffda7a"], "#df784c", "#a44941")}
<circle cx="67" cy="37" r="28" fill="#ffd46c"/><circle cx="67" cy="37" r="24" fill="#ffea9a"/>
<path d="M0 29L18 34L36 58L42 57L55 79L73 63L80 62L108 30L120 29V84H0Z" fill="#b85446"/>
<path d="M0 39L27 49L35 64L46 71L51 84H0ZM120 34L98 44L89 63L76 73L71 84H120Z" fill="#763640"/>
<path d="M0 30L16 34L23 46L16 51L24 84H0ZM120 26L105 32L98 46L106 51L95 84H120Z" fill="#3f2935" ${edge("#301c31")}/>
<path d="M2 32L14 36L19 45L12 40ZM119 28L107 33L101 45L113 37ZM109 51L101 75L114 55Z" fill="#99503c"/>
<path d="M3 43Q60 74 118 39" stroke="#5a301e" stroke-width="3" fill="none"/>
<path d="M3 42Q60 73 118 38" stroke="#f4ba5e" stroke-dasharray="2.3 1" stroke-width="1.25" fill="none"/>
<path d="M87 18q3-1 5 2q1-4 5-4M94 26q3-1 5 1q1-3 4-3" fill="none" stroke="#702f2e" stroke-linecap="round"/>
<path d="M56 30C38 10 27 29 12 15L16 22L8 23C24 35 40 18 52 36Z" fill="#c12a2a" ${edge("#7c2227")}/>
<path d="M17 19C27 26 40 15 50 26" fill="none" stroke="#ff8b46" stroke-width="1.4"/>
${checker([61, 37], 19, -72, IVORY_CHECKER)}
<path d="M55 31Q62 36 74 34L73 39Q62 42 53 36Z" fill="#cd3425" ${edge("#7b2625")}/>
<path d="M55 32Q62 37 73 35" fill="none" stroke="#ffb04f" stroke-width="1.3"/>
<path d="M34 47Q61 34 90 31" stroke="#6c331a" stroke-width="2" fill="none" stroke-linecap="round"/>
<path d="M34 46Q61 33 90 30" stroke="#ffe68d" fill="none" stroke-linecap="round"/>
${glint(56, 56, 5)}${glint(66, 19, 4)}`,
} satisfies Partial<Record<CardId, string>>;
