import { memo, useId, type CSSProperties } from "react";

// Hand-drawn outlines: the wordmark does not depend on a downloaded font.
const LETTERS = [
  { fruit: "kiwi", color: "#98c945", dark: "#53762d", angle: -6, y: 9, d: "M20 0H78V94Q78 143 37 143Q-3 143-3 103V88H26V105Q26 117 37 117Q49 117 49 101V27H20Z" },
  { fruit: "orange", color: "#ffaf32", dark: "#dc6c22", angle: -3, y: 2, d: "M0 0H29V96Q29 116 44 116Q60 116 60 96V0H89V98Q89 143 44 143Q0 143 0 98Z" },
  { fruit: "melon", color: "#ffbf83", dark: "#d78349", angle: 2, y: 5, d: "M0 0H36V140H0Z", width: 40 },
  { fruit: "pineapple", color: "#ffce4c", dark: "#cf8e24", angle: -3, y: -3, d: "M0 0H86V27L36 111H88V140H-2V113L48 28H0Z" },
  { fruit: "watermelon", color: "#f76b68", dark: "#d44150", angle: 3, y: 2, d: "M0 0H86V27L36 111H88V140H-2V113L48 28H0Z" },
  { fruit: "lemon", color: "#ffe25c", dark: "#d5ac2e", angle: -2, y: -5, d: "M-5 0H91V29H58V140H28V29H-5Z" },
  { fruit: "dragon", color: "#ffedf0", dark: "#e45d9b", angle: 4, y: 0, d: "M0 0H43Q89 0 89 43Q89 68 66 78L95 140H61L38 86H29V140H0ZM29 27V60H42Q59 60 59 43Q59 27 42 27Z" },
  { fruit: "lime", color: "#c8e865", dark: "#77a637", angle: -4, y: 4, d: "M0 0H36V140H0Z", width: 40 },
  { fruit: "strawberry", color: "#f45f5e", dark: "#bc344d", angle: 4, y: 2, d: "M-2 0H32L47 42L64 0H97L65 68L99 140H65L47 96L28 140H-6L29 68Z" },
  { fruit: "splash", color: "#52d7c8", dark: "#2692a3", angle: 9, y: -8, d: "M0 0H35L30 97H5ZM5 112H31V140H5Z", width: 48 },
] as const;
const INK = "#24313c";
const PAPER = "#fff8dc";

function FruitTexture({ fruit }: { fruit: string }) {
  if (fruit === "kiwi") return <>
    <ellipse cx="38" cy="72" rx="47" ry="63" fill="#d9eb94" />
    <ellipse cx="38" cy="72" rx="12" ry="24" fill={PAPER} />
    {Array.from({ length: 16 }, (_, i) => {
      const a = i * Math.PI / 8;
      const x = 38 + Math.cos(a) * 28, y = 72 + Math.sin(a) * 44;
      return <g key={i} transform={`rotate(${i * 22.5} ${x} ${y})`}>
        <path d={`M${x} ${y}l-7 -7`} stroke="#719b39" strokeWidth="2" />
        <ellipse cx={x} cy={y} rx="2.8" ry="5" fill={INK} />
      </g>;
    })}
  </>;
  if (fruit === "orange" || fruit === "lemon" || fruit === "lime") return <>
    <ellipse cx="43" cy="73" rx="49" ry="65" fill="none" stroke={PAPER} strokeWidth="6" />
    {Array.from({ length: 9 }, (_, i) => <path key={i}
      d={`M43 73L${43 + Math.cos(i * Math.PI * 2 / 9) * 57} ${73 + Math.sin(i * Math.PI * 2 / 9) * 78}`}
      stroke={PAPER} strokeWidth="3.5" opacity=".85" />)}
    <circle cx="43" cy="73" r="7" fill={PAPER} />
    <path d="M17 36l4 11M68 31l-5 12M16 110l6-10M70 116l-5-13" stroke={PAPER} strokeWidth="3" strokeLinecap="round" />
  </>;
  if (fruit === "pineapple") return <>
    {Array.from({ length: 9 }, (_, i) => <g key={i} stroke="#ac7829" strokeWidth="2.5" opacity=".7">
      <path d={`M-20 ${i * 25 - 60}l140 140M-20 ${i * 25 - 60}l140 -140`} />
    </g>)}
    <path d="M12 13H67M19 127h54" stroke={PAPER} strokeWidth="6" strokeLinecap="round" />
  </>;
  if (fruit === "watermelon") return <>
    <path d="M-8 125Q42 113 95 127V149H-8Z" fill="#70ae63" stroke={PAPER} strokeWidth="5" />
    {[[14, 17], [56, 16], [69, 43], [42, 70], [23, 101], [69, 103]].map(([x, y], i) =>
      <path key={i} d="M0-5Q7 3 0 6Q-7 3 0-5Z" transform={`translate(${x} ${y}) rotate(${i % 2 ? -20 : 20})`} fill={INK} />)}
  </>;
  if (fruit === "melon") return <>
    <path d="M-3 134h43" stroke="#96b768" strokeWidth="12" />
    <ellipse cx="29" cy="68" rx="17" ry="49" fill="#ffe4aa" />
    {Array.from({ length: 8 }, (_, i) => <ellipse key={i} cx={i % 2 ? 30 : 23} cy={30 + i * 10} rx="2.5" ry="4.5" fill="#b27641" transform={`rotate(25 27 ${30 + i * 10})`} />)}
  </>;
  if (fruit === "dragon") return <>
    <path d="M0 0H95V148H0Z" fill="none" stroke="#f276b4" strokeWidth="11" />
    {Array.from({ length: 30 }, (_, i) => <ellipse key={i} cx={8 + (i % 6) * 15} cy={12 + Math.floor(i / 6) * 28} rx="1.8" ry="3.3" fill={INK} transform={`rotate(${i % 2 ? 20 : -25} ${8 + (i % 6) * 15} ${12 + Math.floor(i / 6) * 28})`} />)}
  </>;
  if (fruit === "strawberry") return <>
    {Array.from({ length: 28 }, (_, i) => <path key={i} d="M0-3Q4 1 0 5Q-4 1 0-3Z" fill="#ffe7a3" stroke="#a93643" strokeWidth="1" transform={`translate(${7 + (i % 5) * 19} ${14 + Math.floor(i / 5) * 23}) rotate(-15)`} />)}
  </>;
  return <>
    <path d="M-5 47L45 0M-5 97L45 47M-5 147L45 97" stroke={PAPER} strokeWidth="10" />
    <circle cx="13" cy="124" r="4" fill={PAPER} />
  </>;
}

/** Transparent, font-independent fruit lettering, shared by welcome and menu. */
export default memo(function JuizzTrixLogo({ className, style }: { className?: string; style?: CSSProperties }) {
  const id = useId().replace(/:/g, "");
  let cursor = 44;
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -30 1040 330" width="1040" height="330"
    className={className} style={style} role="img" aria-label="JuizzTrix!" focusable="false">
    <title>JuizzTrix! · Sunshine Grunge</title>
    <defs>
      <pattern id={`${id}-dots`} width="9" height="9" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r="1.5" fill={INK} />
      </pattern>
      <pattern id={`${id}-hatch`} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(-25)">
        <path d="M0 0V9" stroke={INK} strokeWidth="2" />
      </pattern>
    </defs>
    {/* Surf-shop stamp: transparent outside the sun and ocean brushstroke. */}
    <g stroke={INK} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
      <path d="M407 101a109 109 0 0 1 218 0" fill="#ffce4c" />
      <path d="M410 91a106 106 0 0 1 211 0" fill={`url(#${id}-dots)`} opacity=".17" stroke="none" />
      <path d="M516 8V1M460 17l-8-15M572 17l8-15M409 43l-14-10M623 43l14-10" />
      <path d="M56 244Q264 213 488 237T972 233L952 254Q754 285 520 261T69 264Z" fill="#64d5cb" />
      <path d="M100 255Q267 231 461 254T930 248" fill="none" stroke={PAPER} strokeWidth="5" />
      <path d="M59 265l21 7M941 272l20-6" fill="none" />
      <path d="M105 115Q99 68 119 30M119 30Q82 13 61 45Q91 27 119 30ZM119 30Q123-2 155 7Q139 10 119 30ZM119 30Q161 22 176 55Q150 34 119 30ZM119 30Q81 42 80 65Q96 47 119 30Z" fill="#60a776" />
      <path d="M917 112Q926 68 910 38M910 38Q936 8 971 31Q939 24 910 38ZM910 38Q869 19 852 49Q878 36 910 38ZM910 38Q885 8 909 3Q902 18 910 38Z" fill="#60a776" />
    </g>
    {LETTERS.map((letter, index) => {
      const x = cursor;
      cursor += ("width" in letter ? letter.width : 96) + 7;
      const clip = `${id}-letter-${index}`;
      return <g key={letter.fruit} transform={`translate(${x} ${91 + letter.y}) rotate(${letter.angle} 43 70)`} strokeLinejoin="round" strokeLinecap="round">
        <defs><clipPath id={clip}><path d={letter.d} /></clipPath></defs>
        <path d={letter.d} transform="translate(5 10)" fill={INK} stroke={INK} strokeWidth="17" />
        <path d={letter.d} fill={PAPER} stroke={PAPER} strokeWidth="17" />
        <path d={letter.d} fill={letter.color} stroke={INK} strokeWidth="7" fillRule="evenodd" />
        <g clipPath={`url(#${clip})`}>
          <FruitTexture fruit={letter.fruit} />
          <path d="M-10 90Q50 68 110 93V155H-10Z" fill={`url(#${id}-dots)`} opacity=".24" />
          <path d="M-10 122L105 105V155H-10Z" fill={`url(#${id}-hatch)`} opacity=".2" />
          <path d="M5 10h65M7 15v29" fill="none" stroke={PAPER} strokeWidth="4" opacity=".8" />
          <path d={letter.d} fill="none" stroke={letter.dark} strokeWidth="5" />
        </g>
        <path d={letter.d} fill="none" stroke={INK} strokeWidth="4" />
        {letter.fruit === "strawberry" && <path d="M16 1L8-17L28-10L40-26L47-9L67-18L62 3L45 10Z" fill="#70b773" stroke={INK} strokeWidth="3" />}
        {letter.fruit === "pineapple" && <path d="M25 2L13-15L35-9L45-24L53-8L72-13L64 3Z" fill="#70b773" stroke={INK} strokeWidth="3" />}
        {letter.fruit === "dragon" && <path d="M45-3L52-20L62-4M80 117l17 15-14 1" fill="#70b773" stroke={INK} strokeWidth="3" />}
      </g>;
    })}
    <g fill={PAPER} stroke={INK} strokeWidth="3" strokeLinejoin="round">
      <path d="M33 163l5 10 11 3-10 5-3 11-5-10-11-3 10-5Z" />
      <path d="M1001 59l4 11 12 4-11 4-4 12-4-11-12-4 11-4Z" />
      <path d="M970 210l3 8 9 3-8 3-3 9-3-8-9-3 8-3Z" />
    </g>
  </svg>;
});