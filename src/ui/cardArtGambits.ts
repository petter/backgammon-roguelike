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

  // A fur-lined boot caught mid-stride in a fan of blue ice.
  coldFeet: `${land("coldFeet", ["#152659", "#79cedf"], "#648ac3", "#b5ecf4")}
<circle cx="90" cy="23" r="13" fill="#fff6cc"/>
<path d="M0 56L17 36L28 47L53 28L79 50L104 31L120 47V59Q83 52 58 58T0 59Z" fill="#426397"/>
<path d="M7 48L17 36L25 44L17 41L15 45L14 43ZM90 42L104 31L117 44L105 38L102 42L101 38Z" fill="#cbf5ff"/>
${star(10, 29)}${star(31, 10, 1.3)}${star(73, 24)}${star(109, 10)}${glint(19, 19, 4)}
${shadow(65, 68, 45, 5, 0.32)}
<path d="M32 62L23 28L40 44L61 12L67 45L82 28L78 57L94 47L88 65Z" fill="#63bfee" ${edge("#29699f")}/>
<path d="M23 28L34 48L32 62ZM61 12L55 40L45 42ZM82 28L76 49L67 45Z" fill="#c0ffff"/>
<g transform="rotate(-9 60 44)">
<path d="M37 20H63L66 40Q70 48 81 47Q94 46 93 60L83 63H41Q36 56 40 46Z" fill="#ac3030" ${edge("#4e2030")}/>
<path d="M42 24L48 25L48 41L44 45ZM67 47Q77 52 84 49L89 52Q78 55 67 47" fill="#ff8050"/>
<path d="M57 24L63 24L66 42L58 44ZM41 51L55 48L64 56H40Z" fill="#721d37"/>
<path d="M39 43L65 37L68 43L40 49ZM38 57L93 56L95 60Q94 66 60 63L55 61V65H38Z" fill="#482235" ${edge("#31192b")}/>
<rect x="50" y="39" width="11" height="8" rx="1" transform="rotate(-13 55 43)" stroke="#ffce53" stroke-width="2.5" fill="#783522"/>
<path d="M34 20Q31 13 39 13Q42 8 49 12Q55 8 59 12Q69 10 67 18Q71 25 62 26Q58 29 53 26Q47 30 42 26Q32 28 34 20Z" fill="#fff1cf" ${edge("#744553")}/>
<path d="M35 20Q38 23 43 21Q48 25 52 22Q59 25 66 20Q66 27 61 25Q56 28 53 25Q47 29 42 25Q35 27 35 20" fill="#deb994"/>
</g>
<path d="M12 65L32 63L19 47L39 57L41 37L55 58L68 49L64 62L79 55L76 63L106 43L96 66L109 68L82 72L41 70Z" fill="#52b9eb" ${edge("#326497")}/>
<path d="M19 47L40 66L39 57ZM41 37L48 65L55 58ZM68 49L55 58L58 69ZM79 55L68 66L64 62ZM106 43L88 64L76 63Z" fill="#dcffff"/>
<path d="M41 37L39 57L48 65ZM68 49L58 69L64 62ZM106 43L88 64L96 66Z" fill="#85edfd"/>
<path d="M17 68L49 71L27 72ZM52 67L89 65L76 69ZM86 73L115 69L98 73Z" fill="#efffff"/>
${glint(41, 38, 6)}${glint(103, 47, 4)}${glint(69, 67, 3.5)}`,

  // Three printed backs. The light falls exactly along the line of the cut.
  theCut: `<defs><radialGradient id="art-theCut-baize" r=".7"><stop stop-color="#357b65"/><stop offset="1" stop-color="#112f30"/></radialGradient></defs>
<rect width="120" height="84" fill="url(#art-theCut-baize)"/>
<g stroke="#9cc3a1" opacity=".48" fill="none" stroke-width=".7"><ellipse cx="61" cy="44" rx="70" ry="32"/><ellipse cx="61" cy="44" rx="66" ry="30" stroke-dasharray="2 3"/></g>
${back(27, 43, -12, true)}${back(73, 40, -7)}${back(92, 45, 12)}
<path d="M57 3L52 43L45 81L49 42Z" fill="#ffdc79"/>
<path d="M57 3L51 43L45 81" fill="none" stroke="#fffbd8" stroke-width=".9"/>
${glint(54, 24, 8)}${glint(47, 66, 4)}${star(57, 34)}${star(43, 70)}`,
} satisfies Partial<Record<CardId, string>>;
