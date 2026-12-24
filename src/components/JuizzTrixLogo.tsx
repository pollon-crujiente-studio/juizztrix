import FruitSlice from "./FruitSlice";
import { memo, useId, type CSSProperties } from "react";

// Hand-drawn outlines: the wordmark does not depend on a downloaded font.
const LETTERS = [
  { fruit: "kiwi", color: "#98c945", dark: "#53762d", angle: -6, y: 9, d: "M20 0H78V94Q78 143 37 143Q-3 143-3 103V88H26V105Q26 117 37 117Q49 117 49 101V27H20Z" },
  { fruit: "orange", color: "#ffaf32", dark: "#dc6c22", angle: -3, y: 2, d: "M0 0H29V96Q29 116 44 116Q60 116 60 96V0H89V98Q89 143 44 143Q0 143 0 98Z" },
  { fruit: "melon", color: "#caed9b", dark: "#6ba557", angle: 2, y: 5, d: "M0 0H36V140H0Z", width: 40 },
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
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 250" width="1080" height="250"
    className={className} style={style} role="img" aria-label="JuizzTrix!" focusable="false">
    <title>JuizzTrix! · Costa de cristal</title>
    <defs><linearGradient id={`${id}-shine`} x2="0" y2="1"><stop stopColor="#ffffff" stopOpacity=".85"/><stop offset=".45" stopColor="#ffffff" stopOpacity=".1"/><stop offset="1" stopColor="#0c4655" stopOpacity=".24"/></linearGradient></defs>
    <g opacity=".98"><g transform="translate(0 90) rotate(-18 62 62)"><FruitSlice fruit="orange" size={124}/></g><g transform="translate(964 85) rotate(15 56 56)"><FruitSlice fruit="kiwi" size={112}/></g></g>
    {LETTERS.map((letter,index)=>{
      const x=cursor; cursor+=("width" in letter ? letter.width : 96)+7;
      const clip=`${id}-letter-${index}`;
      return <g key={index} transform={`translate(${x} ${48+letter.y}) rotate(${letter.angle*.4} 43 70)`} strokeLinejoin="round">
        <defs><clipPath id={clip}><path d={letter.d}/></clipPath><linearGradient id={`${clip}-color`} x2=".2" y2="1"><stop stopColor={letter.color}/><stop offset=".6" stopColor={letter.color}/><stop offset="1" stopColor={letter.dark}/></linearGradient></defs>
        <path d={letter.d} transform="translate(1 5)" fill={letter.dark} stroke="#154c58" strokeOpacity=".35" strokeWidth="12"/>
        <path d={letter.d} fill={`url(#${clip}-color)`} stroke="#faffed" strokeWidth="8"/>
        <g clipPath={`url(#${clip})`}><FruitTexture fruit={letter.fruit}/><path d={letter.d} fill={`url(#${id}-shine)`}/><path d="M8 9h61M8 15v20" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity=".8"/></g>
        <path d={letter.d} fill="none" stroke={letter.dark} strokeWidth="1.5"/>
      </g>;
    })}
    <path d="M218 216Q540 241 861 215" fill="none" stroke="#e4ffff" strokeWidth="2" opacity=".7"/>
    <g fill="#ffffff" opacity=".9"><path d="m175 44 3 10 10 3-10 3-3 10-3-10-10-3 10-3Z"/><path d="m908 29 3 10 10 3-10 3-3 10-3-10-10-3 10-3Z"/></g>
  </svg>;
});
