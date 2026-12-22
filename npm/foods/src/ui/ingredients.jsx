import React, { useId } from "react";

// "Сонгино, үхрийн мах" → ["Сонгино", "Үхрийн мах"]
export function parseIngredients(description) {
  if (typeof description !== "string") return [];
  const names = description.split(/[,;\n]/).map((part) => part.trim()).filter(Boolean)
    .map((name) => name[0].toUpperCase() + name.slice(1));
  return [...new Set(names)];
}

function Onion({ id }) {
  return <>
    <defs>
      <radialGradient id={id} cx="42%" cy="38%"><stop offset="0" stopColor="#FFFDF8" /><stop offset=".72" stopColor="#F0DCEB" /><stop offset="1" stopColor="#B765A0" /></radialGradient>
    </defs>
    <path d="M60 14c3 9 10 14 22 20 15 8 24 20 24 36 0 22-20 36-46 36S14 92 14 70c0-16 9-28 24-36 12-6 19-11 22-20Z" fill="#7C2F68" />
    <path d="M60 24c4 8 11 12 20 17 13 7 20 17 20 30 0 18-17 29-40 29S20 89 20 71c0-13 7-23 20-30 9-5 16-9 20-17Z" fill={`url(#${id})`} />
    <g fill="none" stroke="#A9508F" strokeLinecap="round">
      <path d="M60 36c4 6 9 9 16 13 9 5 14 13 14 22 0 13-13 21-30 21s-30-8-30-21c0-9 5-17 14-22 7-4 12-7 16-13Z" strokeWidth="2.4" />
      <path d="M60 49c3 4 7 6 11 9 6 4 9 8 9 14 0 8-9 13-20 13s-20-5-20-13c0-6 3-10 9-14 4-3 8-5 11-9Z" strokeWidth="2" />
      <path d="M60 62c5 4 9 6 9 11 0 4-4 6-9 6s-9-2-9-6c0-5 4-7 9-11Z" strokeWidth="1.8" />
    </g>
    <path d="M55 106c1 5-2 7-4 9M60 106v10M65 106c-1 5 2 7 4 9" stroke="#D9C2A0" strokeWidth="1.8" fill="none" strokeLinecap="round" />
  </>;
}

function Meat({ id }) {
  return <>
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#D9534A" /><stop offset="1" stopColor="#8E1F23" /></linearGradient>
    </defs>
    <path d="M13 63c0-24 22-42 48-42 27 0 47 14 47 35 0 15-10 21-20 27-9 6-14 19-34 19C30 102 13 86 13 63Z" fill="#5E1216" />
    <path d="M13 56c0-24 22-40 48-40 27 0 47 13 47 33 0 15-10 21-20 27-9 6-14 19-34 19C30 95 13 79 13 56Z" fill="#F3DCC6" />
    <path d="M21 56c0-19 18-32 40-32 23 0 39 10 39 25 0 11-8 15-17 21-10 6-14 17-29 17-19 0-33-13-33-31Z" fill={`url(#${id})`} />
    <g fill="none" stroke="#F3CDB9" strokeLinecap="round" opacity=".85">
      <path d="M31 48c8-2 11-9 19-10M36 62c10 0 12-9 23-9 8 0 10-6 17-7M45 76c5-1 8-7 16-7 7 0 9-6 15-8M66 34c4 3 10 2 14 5" strokeWidth="2.6" />
      <path d="M53 46c4 0 6-3 10-3M50 64c3 2 6 0 8-1M84 50c3 0 5-2 8-1" strokeWidth="1.6" />
    </g>
    <ellipse cx="36" cy="74" rx="7" ry="6" fill="#F7EBDC" /><ellipse cx="36" cy="74" rx="3.4" ry="2.8" fill="#C98E77" />
  </>;
}

function Chili({ id }) {
  return <>
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FF6A4D" /><stop offset="1" stopColor="#A81717" /></linearGradient>
      <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#A8D25E" /><stop offset="1" stopColor="#3D7427" /></linearGradient>
    </defs>
    <path d="M84 27c10 5 13 17 8 31-7 21-27 37-55 42-4 1-5-3-2-5 18-10 27-21 31-38 3-15 7-26 18-30Z" fill={`url(#${id}g)`} />
    <path d="M83 36c5 8 0 25-13 38" fill="none" stroke="#DDF0B4" strokeWidth="3" strokeLinecap="round" opacity=".7" />
    <path d="M85 29c0-8 4-12 10-15" fill="none" stroke="#5E8B3A" strokeWidth="5" strokeLinecap="round" />
    <path d="M45 26c12-2 21 7 24 21 4 20-3 41-25 60-3 3-7 0-5-4 7-17 6-29-1-43-7-15-6-31 7-34Z" fill={`url(#${id})`} />
    <path d="M52 34c8 7 11 22 6 39" fill="none" stroke="#FFC2AE" strokeWidth="3.4" strokeLinecap="round" opacity=".8" />
    <path d="M34 33c1-9 8-12 15-10 7 1 10 6 11 11-7-4-10-2-13 1-4-4-8-5-13-2Z" fill="#5E8B3A" />
    <path d="M46 24c-2-7-6-10-11-12" fill="none" stroke="#5E8B3A" strokeWidth="5" strokeLinecap="round" />
  </>;
}

function Carrot({ id }) {
  return <>
    <defs><radialGradient id={id}><stop offset="0" stopColor="#FFC46B" /><stop offset="1" stopColor="#E97B22" /></radialGradient></defs>
    {[[42, 44, 27], [80, 58, 24], [50, 86, 22]].map(([x, y, r]) => <g key={x}>
      <circle cx={x} cy={y + 4} r={r} fill="#A84E10" /><circle cx={x} cy={y} r={r} fill={`url(#${id})`} />
      <circle cx={x} cy={y} r={r * 0.5} fill="none" stroke="#FFE0A6" strokeWidth="2.2" strokeDasharray="5 4" />
    </g>)}
  </>;
}

function Egg({ id }) {
  return <>
    <defs><radialGradient id={id} cx="38%" cy="32%"><stop offset="0" stopColor="#FFE27A" /><stop offset=".6" stopColor="#FFB31F" /><stop offset="1" stopColor="#E88A0C" /></radialGradient></defs>
    <path d="M58 20c20-5 33 8 37 21 4 12 15 18 12 33-3 17-20 16-31 23-13 8-31 11-44 0-11-9-7-20-14-31-9-15 0-29 13-33 11-3 15-10 27-13Z" fill="#CFC9B8" />
    <path d="M58 15c20-5 33 8 37 21 4 12 15 18 12 33-3 17-20 16-31 23-13 8-31 11-44 0-11-9-7-20-14-31-9-15 0-29 13-33 11-3 15-10 27-13Z" fill="#FFFDF6" />
    <circle cx="60" cy="56" r="23" fill={`url(#${id})`} /><ellipse cx="51" cy="46" rx="7" ry="4" fill="#FFF6CF" opacity=".85" transform="rotate(-32 51 46)" />
  </>;
}

function Cheese({ id }) {
  return <>
    <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFD65C" /><stop offset="1" stopColor="#EFA91F" /></linearGradient></defs>
    <path d="M12 60 78 24c16 4 28 16 30 34Z" fill="#FFE896" /><path d="M12 60l96-2v34l-96 6Z" fill={`url(#${id})`} />
    <g fill="#CF8A10"><ellipse cx="38" cy="78" rx="9" ry="8" /><ellipse cx="72" cy="70" rx="6" ry="5" /><ellipse cx="86" cy="85" rx="8" ry="6" /></g>
    <ellipse cx="74" cy="44" rx="8" ry="4" fill="#E9BB47" />
  </>;
}

function Rice() {
  const grains = [[38, 78, 20], [54, 82, -30], [70, 80, 40], [86, 78, -12], [30, 88, -40], [46, 92, 10], [62, 94, -8], [78, 92, 28], [94, 88, -34], [46, 68, -18], [62, 68, 32], [77, 67, -40], [55, 55, 12], [69, 55, -24], [61, 43, 38]];
  return <>
    <path d="M14 92c10-30 28-56 47-56s36 26 46 56c-24 16-70 16-93 0Z" fill="#D8D0BC" />
    {grains.map(([x, y, turn]) => <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="10" ry="4.6" fill="#FFFEF8" stroke="#C9BFA6" strokeWidth=".9" transform={`rotate(${turn} ${x} ${y})`} />)}
  </>;
}

function Dumpling({ id }) {
  return <>
    <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFF8E8" /><stop offset="1" stopColor="#D9BE92" /></linearGradient></defs>
    <path d="M10 76c4-28 24-47 50-47s46 19 50 47c1 12-22 20-50 20S9 88 10 76Z" fill={`url(#${id})`} />
    <path d="M12 70c5-10 8-8 10-16 6-1 6-8 13-11 6 1 8-6 15-7 5 3 9-2 15 0 6-1 9 4 14 5 6 1 7 7 12 10 5 3 4 10 9 13" fill="none" stroke="#B99565" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M30 60c2 7 3 12 2 18M46 50c1 8 1 14 0 21M62 48c0 8 0 14 1 21M78 52c-2 7-2 13-1 19M91 61c-2 6-3 10-2 15" fill="none" stroke="#C7A677" strokeWidth="2" strokeLinecap="round" />
  </>;
}

function Noodles() {
  return <>
    <ellipse cx="60" cy="74" rx="48" ry="29" fill="#B9832F" />
    <g fill="none" stroke="#F6D58C" strokeWidth="6" strokeLinecap="round">
      <path d="M18 72c12-26 70-34 84-4M20 82c18-34 64-30 78-2M30 90c10-28 48-30 60-4M42 94c6-18 28-20 36-2" />
      <path d="M24 62c22 22 54 24 74 2M34 52c16 16 38 16 54 0" stroke="#FFE9B8" />
    </g>
  </>;
}

function Milk() {
  return <>
    <path d="M32 24h56l-7 78c-1 5-41 5-42 0Z" fill="#DDEBE6" opacity=".45" /><path d="M34 42h52l-5 58c-1 5-41 5-42 0Z" fill="#FFFDF7" />
    <ellipse cx="60" cy="42" rx="26" ry="6" fill="#F1E8D6" /><ellipse cx="60" cy="24" rx="28" ry="6" fill="none" stroke="#EDF5F1" strokeWidth="2.4" />
    <path d="M41 52l4 40" stroke="#FFF" strokeWidth="4" strokeLinecap="round" />
  </>;
}

// Танихгүй орцод навч зурна: өөр орц мэт төөрөгдүүлэхгүй.
function Leaf({ id }) {
  return <>
    <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#B9DD84" /><stop offset="1" stopColor="#47793A" /></linearGradient></defs>
    <path d="M100 16c6 46-14 78-58 76C14 90 20 34 100 16Z" fill={`url(#${id})`} />
    <path d="M20 106C36 76 58 50 88 30M44 76l-3-22M44 76l24 2M62 56l-1-18M62 56l22-1" fill="none" stroke="#E3F2C4" strokeWidth="3" strokeLinecap="round" />
  </>;
}

// Дараалал чухал: эхний таарсан нь сонгогдоно.
const ART = [
  [/сонгино/i, Onion],
  [/банш|бууз/i, Dumpling],
  [/өндөг/i, Egg],
  [/бяслаг/i, Cheese],
  [/будаа/i, Rice],
  [/лууван/i, Carrot],
  [/гоймон|гурил/i, Noodles],
  [/сүү/i, Milk],
  [/халуун ногоо|чинжүү/i, Chili],
  [/(^|\s)мах|үхэр|хонь/i, Meat],
];

export function IngredientArt({ name }) {
  const id = `art${useId().replace(/:/g, "")}`;
  const Art = (ART.find(([pattern]) => pattern.test(name)) || [null, Leaf])[1];
  return <svg viewBox="0 0 120 120" width="100%" height="100%" aria-hidden="true" focusable="false"><Art id={id} /></svg>;
}
