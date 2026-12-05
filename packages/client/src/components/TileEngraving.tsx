import type { BoardTile } from '@one-monopoly/shared';

const ink = '#164754';
const ivory = '#fffbec';
const turquoise = '#5dbeb9';
const jade = '#247b83';
const fuchsia = '#c52775';
const gold = '#e9b85d';

function FreightLine() {
  return (
    <>
      <path d="m4 20 34 1 6-4-4 9-5 3H12l-5-4Z" fill={jade} />
      <path d="m6 23 35 .2-3 3H10Z" fill={fuchsia} stroke="none" />
      <path d="M10 20v-6h15v6m-13-6v6m5-6v6m5-6v6" fill={turquoise} />
      <path d="M13 13V8h11v5m-7-5v5m4-5v5" fill={gold} />
      <path d="M28 20v-9h7v4h3v5" fill={ivory} />
      <path d="M30 13h3m-3 3h3M6 30q5-2 9 .1t9 0 9 0 8 0" fill="none" />
    </>
  );
}
function Cargo() {
  return (
    <>
      <path d="m5 19 11-5 11 4-11 6Z" fill="#d7edcf" />
      <path d="M5 19v8l11 5v-8Z" fill={jade} />
      <path d="m16 24 11-6v8l-11 6Z" fill={turquoise} />
      <path d="m21 19 11-5 11 4-11 6Z" fill="#f5ccd8" />
      <path d="M21 19v8l11 5v-8Z" fill={fuchsia} />
      <path d="m32 24 11-6v8l-11 6Z" fill="#e783a5" />
      <path d="m13 10 11-5 11 4-11 6Z" fill={ivory} />
      <path d="m13 10 11 5v8l-11-5Z" fill={gold} />
      <path d="m24 15 11-6v8l-11 6Z" fill="#f4d38b" />
      <path d="m16 12 0 5m4-3 0 5m7-4v4m4-6v4M9 22v4m3-3v4m13-5v4m3-3v4" strokeWidth=".85" />
    </>
  );
}
function Market() {
  return (
    <>
      <path d="m8 7 21-4 5 24-21 4Z" fill={turquoise} />
      <path d="m15 6 25 2-2 22-25-2Z" fill={ivory} />
      <path d="m18 10 16 1.2m-16.5 2 7 .6" stroke={jade} strokeWidth="1.1" />
      <path d="m18 23 5-5 4 2 8-7" fill="none" stroke={fuchsia} strokeWidth="2.7" />
      <path d="m30 13 5-.5.5 5" fill="none" stroke={fuchsia} strokeWidth="2" />
      <path d="m17 26 16 1" stroke={jade} strokeWidth=".9" />
    </>
  );
}
function Customs({ transfer }: { transfer: boolean }) {
  return (
    <>
      <path d="m3 27 36-4 6 4-36 4Z" fill={turquoise} />
      <path d="m7 14 7-6 11 4-2 4Z" fill={transfer ? fuchsia : jade} />
      <path d="M9 15v11l12-1V15Z" fill={ivory} />
      <path d="m21 15 3-2v10l-3 2Z" fill="#9bbeb6" />
      <path d="M11.5 17.5h4v4h-4z" fill={turquoise} />
      <path d="M17 25v-8h3v8" fill={jade} />
      <path d="M29 26V13.5h3V26Z" fill={gold} />
      <path d="m27 15 15-4-.5-3-15 4Z" fill={ivory} />
      <path d="m29.2 12 .9 1.8m3.2-3 1 1.9m3-3 .9 1.8" stroke={fuchsia} strokeWidth="2" />
      {transfer && <path d="M3 5h13v-2l7 4-7 4V9H3Z" fill={fuchsia} />}
    </>
  );
}
function Lock() {
  return (
    <>
      <path d="m4 27 15-21 7-1-11 25Z" fill="#b5c3ad" />
      <path d="m31 29-5-24 6 1 11 21Z" fill="#aabdaf" />
      <path d="m15 29 9-23 3 0 4 23Z" fill={turquoise} />
      <path d="m12 23 11 3 14-4v4l-14 4-12-4Z" fill={gold} />
      <path d="M13 21v7m5-5v6m10-5v5m6-7v5" strokeWidth="1" />
      <path d="m11 12 11 2 13-3m-8 7 2-.2m-8 1.9 3 .4M3 30l7 1m28-1 7-1" stroke={jade} />
    </>
  );
}
function Platform({ eco }: { eco: boolean }) {
  return eco ? (
    <>
      <path d="M23 29C8 27 8 13 9 8c11 1 18 8 14 21Z" fill={turquoise} />
      <path d="M21 28C15 13 30 5 40 4c1 12-3 23-19 24Z" fill="#83bc88" />
      <path d="m17 32 16-21m-9 12 1-6m4 0 5-2m-15 7-5-6" stroke={jade} strokeWidth="1.65" fill="none" />
    </>
  ) : (
    <>
      <path d="M6 27h36l-4 3H8Z" fill={turquoise} />
      <path
        d="M20 26 23 10h3l7 16m-12-7 9 3m-8-9 7 4m-3-7 1 16"
        fill="none"
        stroke={ink}
        strokeWidth="1.9"
      />
      <path
        d="M19 7a7 7 0 0 0 0 9m-4-12a12 12 0 0 0 .4 15m16-12a7 7 0 0 1 0 9m4-12a12 12 0 0 1 0 15"
        stroke={jade}
        fill="none"
      />
      <circle cx="25" cy="9" r="3" fill={fuchsia} />
    </>
  );
}
function Carbon() {
  return (
    <>
      <path d="M7 19v6c0 5 19 5 19 0v-6" fill={gold} />
      <ellipse cx="16.5" cy="19" rx="9.5" ry="3.6" fill="#ffe3a4" />
      <path d="M20 17v8c0 5 19 5 19 0v-8" fill={gold} />
      <path d="M20 21c0 5 19 5 19 0" fill="none" />
      <ellipse cx="29.5" cy="17" rx="9.5" ry="3.8" fill="#ffe3a4" />
      <path d="M21 15C15 7 20 3 32 3c-1 8-5 12-11 12Z" fill={turquoise} />
      <path d="m19 18 9-11" stroke={jade} />
    </>
  );
}

export function TileEngraving({ tile }: { tile: BoardTile }) {
  const art = (() => {
    switch (tile.type) {
      case 'SERVICE_LINE':
        return <FreightLine />;
      case 'OPS_CARD':
        return <Cargo />;
      case 'MARKET_CARD':
        return <Market />;
      case 'CUSTOMS_HOLD':
      case 'GO_TO_HOLD':
        return <Customs transfer={tile.type === 'GO_TO_HOLD'} />;
      case 'FREE_ANCHOR':
      case 'CANAL_TRANSIT':
        return <Lock />;
      case 'INFRA':
        return <Platform eco={tile.code === 'ECO-CALC'} />;
      case 'TAX':
        return <Carbon />;
      default:
        return null;
    }
  })();
  return (
    <svg
      className="chart-tile-symbol harbor-engraving"
      viewBox="0 0 48 34"
      role="presentation"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke={ink}
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {art}
    </svg>
  );
}
