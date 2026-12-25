import { memo } from 'react';
import { seeded } from '../format.js';

// Each scene is drawn from x = -200 to 500 so one drawing works both as a
// portrait poster (middle slice) and as a wide backdrop.
const L = -200;
const R = 500;
const range = (n) => Array.from({ length: n }, (_, i) => i);

function hills(rand, base, height, step) {
  let d = `M${L} 300`;
  for (let x = L; x <= R; x += step) d += ` L${x} ${base - rand() * height}`;
  return `${d} L${R} 300Z`;
}
function swell(y, amp, shift) {
  let d = `M${L - 80 + shift} ${y}`;
  for (let x = L - 80; x < R + 80; x += 80) d += ` q20 ${-amp} 40 0 t40 0`;
  return `${d} V300 H${L - 80}Z`;
}

const scenes = {
  ridge: (r, a, b) => (
    <>
      <circle cx={60 + r() * 80} cy={95 + r() * 30} r={38 + r() * 22} fill={b} />
      <path d={hills(r, 190, 70, 58)} fill={a} opacity=".55" />
      <path d={hills(r, 235, 60, 44)} fill={a} />
      <path d={hills(r, 290, 45, 50)} fill="#000" opacity=".45" />
    </>
  ),
  city: (r, a, b) => (
    <>
      <circle cx={40 + r() * 120} cy="105" r="46" fill={a} />
      {range(20).map((i) => {
        const h = 60 + r() * 120;
        const x = L + i * 36;
        return (
          <g key={i}>
            <rect x={x} y={300 - h} width="33" height={h} fill="#000" opacity={0.35 + r() * 0.35} />
            {range(8).map((w) => r() > 0.45 && (
              <rect key={w} x={x + 6 + (w % 2) * 13} y={312 - h + Math.floor(w / 2) * 16} width="7" height="8" fill={b} />
            ))}
          </g>
        );
      })}
    </>
  ),
  waves: (r, a, b) => (
    <>
      <circle cx={70 + r() * 60} cy="110" r="44" fill={b} />
      {range(6).map((i) => (
        <path key={i} d={swell(150 + i * 27, 12 + r() * 14, r() * 60)} fill={i % 2 ? '#000' : a} opacity={i % 2 ? 0.3 : 0.75} />
      ))}
    </>
  ),
  orbit: (r, a, b) => {
    const tilt = -35 + r() * 70;
    return (
      <>
        {range(46).map((i) => <circle key={i} cx={L + r() * 700} cy={r() * 300} r={0.6 + r() * 1.4} fill={b} />)}
        <g transform={`rotate(${tilt} 100 135)`} fill="none" stroke={b}>
          <circle cx="100" cy="135" r="46" fill={a} stroke="none" />
          {range(4).map((i) => <ellipse key={i} cx="100" cy="135" rx={72 + i * 26} ry={16 + i * 9} strokeWidth={i === 1 ? 5 : 1.2} />)}
          <path d="M54 135a46 46 0 0 1 92 0" fill={a} stroke="none" />
          <circle cx={172 + r() * 20} cy="135" r="8" fill={b} stroke="none" />
        </g>
      </>
    );
  },
  window: (r, a, b) => {
    const lit = Math.floor(r() * 6);
    return (
      <>
        {range(5).map((row) => range(10).map((col) => {
          const n = row * 3 + (col - 3);
          const on = (col === 3 || col === 4 || col === 5) && n === lit;
          return (
            <g key={`${row}-${col}`}>
              <rect x={L + 8 + col * 70} y={14 + row * 66} width="50" height="52" fill={on ? b : a} opacity={on ? 1 : 0.16 + r() * 0.3} />
              <path d={`M${L + 33 + col * 70} ${14 + row * 66}v52`} stroke="#000" strokeOpacity=".35" strokeWidth="3" />
            </g>
          );
        }))}
        <circle cx="100" cy="292" r="26" fill="#000" /><path d="M50 340q50-60 100 0z" fill="#000" />
      </>
    );
  },
  road: (r, a, b) => (
    <>
      <circle cx="100" cy="150" r={50 + r() * 16} fill={a} />
      <path d={hills(r, 168, 26, 40)} fill="#000" opacity=".5" />
      <rect x={L} y="160" width="700" height="140" fill="#000" opacity=".72" />
      <path d="M92 160h16l130 140H-38z" fill={a} opacity=".28" />
      {range(5).map((i) => <path key={i} d={`M${99 - i} ${164 + i * i * 7}h${2 + i * 2}l${i} ${6 + i * 5}h${-(2 + i * 4)}z`} fill={b} />)}
    </>
  ),
  forest: (r, a, b) => (
    <>
      <circle cx={50 + r() * 100} cy="100" r="34" fill={b} />
      {range(3).map((layer) => range(17).map((i) => {
        const x = L + i * 44 + r() * 20;
        const top = 90 + layer * 45 + r() * 50;
        return (
          <path key={`${layer}-${i}`} d={`M${x} ${top}l${22 + layer * 7} ${300 - top}h${-(44 + layer * 14)}z`}
            fill={layer === 1 ? '#000' : a} opacity={layer === 1 ? 0.35 : 0.4 + layer * 0.25} />
        );
      }))}
    </>
  ),
  field: (r, a, b) => (
    <>
      <rect x={L} y="0" width="700" height="175" fill={a} opacity=".9" />
      <circle cx={50 + r() * 100} cy="92" r="30" fill={b} />
      {range(19).map((i) => <path key={i} d={`M100 175L${-900 + i * 111} 300h55z`} fill="#000" opacity=".22" />)}
      <path d={`M${120 + r() * 30} 178v-34m-9 9h18`} stroke="#000" strokeWidth="4" />
    </>
  ),
  desert: (r, a, b) => (
    <>
      {range(4).map((i) => <circle key={i} cx={100 + r() * 10} cy="120" r={86 - i * 20} fill={i === 3 ? b : a} opacity={0.25 + i * 0.25} />)}
      <path d={`M${L} 205q180-70 350-8t350-20V300H${L}z`} fill={a} />
      <path d={`M${L} 262q140-70 300-20t400-34V300H${L}z`} fill="#000" opacity=".4" />
    </>
  ),
};

export const Art = memo(function Art({ movie, wide = false }) {
  const [base, main, light] = movie.art.colors;
  return (
    <svg className="art" viewBox={wide ? '-200 0 700 300' : '0 0 200 300'} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect x={L} width="700" height="300" fill={base} />
      {scenes[movie.art.scene](seeded(movie.slug), main, light)}
    </svg>
  );
});
