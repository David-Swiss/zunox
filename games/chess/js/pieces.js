// Eigenständige Staunton-inspirierte SVG-Schachfiguren mit konsistenter Silhouette.
const SHAPES = {
  p: '<path d="M31 77 Q35 67 40 59 Q35 53 35 46 Q35 31 50 31 Q65 31 65 46 Q65 53 60 59 Q65 67 69 77 Z"/><circle cx="50" cy="22" r="12"/><path d="M24 80 Q50 74 76 80 L82 88 Q50 94 18 88 Z"/>',
  r: '<path d="M24 17 H38 V29 H44 V17 H56 V29 H62 V17 H76 V43 L69 48 L73 78 H27 L31 48 L24 43 Z"/><path d="M20 80 Q50 75 80 80 L84 89 Q50 95 16 89 Z"/>',
  n: '<path d="M25 78 Q27 65 37 57 Q29 49 30 39 Q31 25 47 17 L43 34 Q53 28 61 34 Q72 42 67 55 L78 72 L83 82 H20 Z"/><path d="M37 58 Q50 52 61 57 L70 76 H31 Z"/><path d="M43 17 L47 7 L57 26 L49 32 Z"/>',
  b: '<path d="M50 13 C38 13 32 23 35 35 C37 43 44 48 46 53 Q35 61 32 77 H68 Q65 61 54 53 C56 48 63 43 65 35 C68 23 62 13 50 13 Z"/><path d="M24 80 Q50 75 76 80 L82 89 Q50 95 18 89 Z"/>',
  q: '<path d="M25 34 L32 45 L39 34 L50 45 L61 34 L68 45 L75 34 L70 70 Q50 78 30 70 Z"/><path d="M21 80 Q50 75 79 80 L84 89 Q50 95 16 89 Z"/><circle cx="25" cy="26" r="6"/><circle cx="39" cy="24" r="6"/><circle cx="50" cy="18" r="7"/><circle cx="61" cy="24" r="6"/><circle cx="75" cy="26" r="6"/>',
  k: '<path d="M45 9 H55 V22 H68 V31 H55 V43 Q66 52 68 76 H32 Q34 52 45 43 V31 H32 V22 H45 Z"/><path d="M24 80 Q50 75 76 80 L82 89 Q50 95 18 89 Z"/>'
};
const DETAILS = {
  p: '<path d="M39 63 Q50 67 61 63 M34 80 Q50 84 66 80"/>',
  r: '<path d="M31 45 H69 M36 52 L34 73 M64 52 L66 73 M27 83 H73"/>',
  n: '<path d="M40 39 Q48 34 57 39 M42 44 L47 46" /><circle cx="53" cy="36" r="2.2" fill="currentColor" stroke="none"/>',
  b: '<path d="M45 19 L56 39 M50 56 Q50 65 50 73 M36 80 H64"/>',
  q: '<path d="M31 49 Q50 55 69 49 M34 64 Q50 69 66 64"/>',
  k: '<path d="M50 4 V20 M42 12 H58 M39 55 Q50 61 61 55 M36 80 H64"/>'
};
export function pieceSVG(piece) {
  const white = piece.color === "w";
  const type = piece.type;
  const label = {k:"König",q:"Dame",r:"Turm",b:"Läufer",n:"Springer",p:"Bauer"}[type] || "Schachfigur";
  const fill = white ? "#fffdf4" : "#202a38";
  const stroke = white ? "#64756d" : "#0b111b";
  const detail = white ? "#718078" : "#aab7c5";
  return '<svg class="piece basic-piece '+(white?"white":"black")+'" data-piece-color="'+(white?"white":"black")+'" viewBox="0 0 100 100" role="img" aria-label="'+label+'" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="piece-'+type+'-'+(white?'w':'b')+'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="'+(white?'#ffffff':'#536174')+'"/><stop offset="1" stop-color="'+fill+'"/></linearGradient></defs><g fill="url(#piece-'+type+'-'+(white?'w':'b')+')" stroke="'+stroke+'" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">'+(SHAPES[type]||"")+'</g><g fill="none" stroke="'+detail+'" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(DETAILS[type]||"")+'</g></svg>';
}
