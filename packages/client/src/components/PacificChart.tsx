import { memo, useId } from 'react';
import { useI18n } from '../i18n/I18nContext.js';
import { ChartTerrainContours } from './ChartTerrainContours.js';
import './pacific-chart.css';

const ports = [
  { name: 'Shanghai', x: 56.5, y: 142.6, dx: -4, dy: 8, end: true },
  { name: 'Yokohama', x: 108.7, y: 126.9, dx: 5, dy: 9 },
  { name: 'Vancouver', x: 385.1, y: 76.6, dx: -6, dy: -4, end: true },
  { name: 'Los Angeles', x: 409.7, y: 133.2, dx: -5, dy: 9, end: true },
  { name: 'Honolulu', x: 289.9, y: 179.2, dx: 5, dy: 8 },
  { name: 'Sydney', x: 148.7, y: 358.8, dx: 5, dy: 5 },
  { name: 'Callao', x: 432.9, y: 290.9, dx: -5, dy: 1, end: true },
];

// The meridians follow the same regional projection as the terrain and bathymetry.
const meridians = [
  'M1.5 0Q8 48 45 110Q52 145 58.5 184Q51 270 47.5 330T38.5 480',
  'M95.8 0Q110 47 142 110Q142 160 140 184T139 257Q149 361 144 385T126 480',
  'M187 0Q201 55 237 110Q235 142 227 184T220 257Q215 335 214 385T209 480',
  'M284 0Q289 58 326 110Q324 134 311 184T296 257Q291 350 287 385T284 480',
  'M390 0Q374 50 410 110Q411 152 395 184T363 257Q354 300 357 330T357 480',
  'M471 0Q458 50 483 110Q482 164 463 184T413 257Q402 298 408 330T412 480',
];

const swells = [
  'M146 60q6-2 11-1m3 0 4-1m-14 4 6-.8 M263 92q4-1 8-1.5m2 0 3-.4 M166 154q8-1 13-3m-8 5 5-1',
  'M309 136q7-1 11-1.8m3 0 3-.3 M125 215q5-.5 10-1.8m-5 4 7-1.2 M356 210q7-1.6 13-1.7m3-.5 4-.6',
  'M67 263q5-1.5 10-1.2m2-.3 3-.6 M295 279q7-1 13-2.1m-9 5 6-1 M175 319q5-1.4 12-1.6',
  'M279 339q4-1 9-1m3 0 5-.8 M215 400q6-1.5 12-1.7m3-.4 4-.3 M381 409q5-1.5 11-1.5',
];
// A few broken highlights share a direction like the short crests in a patch of sunlight.
const glitter = 'M-5-11l2-.6m3 2.2 4-1m-9 2.5 3-.8m1 2.9 5-1m-14 3.1 4-.7m3-.1 5-1.1m5-.5 2-.4'
  + 'm-16 3.8 6-.9m2-.1 4-.8m-13 3.1 4-.7m3 1.9 5-1.1m-9 3.6 3.8-.75m-1 2.5 2.2-.4';

const routes = [
  'M56.5 142.6C65 153 82 154 94 142S108 132 108.7 126.9',
  'M108.7 126.9C124 129 161 88 219 79S332 62 385.1 76.6',
  'M108.7 126.9C134 139 200 124 241 135S280 168 289.9 179.2Q350 174 409.7 133.2',
  'M289.9 179.2Q356 192 395 235T432.9 290.9',
  'M148.7 358.8C159 366 168 347 181 329S257 217 289.9 179.2',
];

export const PacificChart = memo(function PacificChart({ is3D, animate }: { is3D: boolean; animate: boolean }) {
  const { pick } = useI18n();
  const descriptionId = useId();
  const oceanName = pick({ en: 'Pacific Ocean', vi: 'Thái Bình Dương', ko: '태평양', zh: '太平洋' });
  return (
    <svg className="pacific-chart" viewBox="0 0 480 480" preserveAspectRatio="none" role="img"
      aria-label={oceanName} aria-describedby={descriptionId} focusable="false" data-surf={is3D && animate || undefined}>
      <desc id={descriptionId}>{pick({
        en: 'Pacific shipping lanes between East Asia, Australia, Hawaiʻi and the Americas, with mountain and seafloor relief.',
        vi: 'Hải trình xuyên Thái Bình Dương nối Đông Á, Úc, Hawaii và châu Mỹ, với địa hình núi và đáy biển.',
        ko: '동아시아, 호주, 하와이, 아메리카를 잇는 태평양 항로와 산맥 및 해저 지형.',
        zh: '连接东亚、澳大利亚、夏威夷和美洲的太平洋航线，及山脉和海底地形。',
      })}</desc>
      <metadata>
        Seafloor from SRTM15+ V2.7, Tozer et al. 2019, doi:10.1029/2019EA000658, via the GMT Earth Relief archive.
        Shoreline adapted from Natural Earth, 1:50 million.
      </metadata>
      <image href="/images/pacific-relief.webp" width="480" height="480" />
      <g className="chart-graticule">
        {meridians.map(d => <path key={d} d={d} />)}
        {[38, 84, 147, 257, 344, 416].map(y => <path key={y} d={`M0 ${y}h480`} />)}
      </g>
      <g className="chart-surf" aria-hidden="true">
        <path d={swells[0] + ' ' + swells[2]} />
        <path d={swells[1] + ' ' + swells[3]} />
        <g transform="translate(333 118) rotate(5)" opacity=".77"><path d={glitter} /></g>
        <g transform="translate(255 377) scale(.76)" opacity=".6"><path d={glitter} /></g>
      </g>
      {!is3D && <ChartTerrainContours />}
      <g className="chart-ocean-routes">
        {routes.map(d => <path key={d} d={d} />)}
      </g>
      <g className="chart-coastal-ports">
        {ports.map(port => <g key={port.name}>
          <circle cx={port.x} cy={port.y} r="2.05" />
          <text x={port.x + port.dx} y={port.y + port.dy} textAnchor={port.end ? 'end' : 'start'}>{port.name}</text>
        </g>)}
      </g>
      <text className="chart-ocean-title" x="250" y="337" textAnchor="middle">{oceanName}</text>
      <text className="chart-region-name" x="87" y="339" textAnchor="middle">{pick({en:'Australia', vi:'Úc', ko:'호주', zh:'澳大利亚'})}</text>
      <text className="chart-region-name" x="300" y="24" textAnchor="middle">{pick({en:'Alaska', vi:'Alaska', ko:'알래스카', zh:'阿拉斯加'})}</text>
      <g className="chart-rose" transform="translate(349 369)" aria-hidden="true">
        <circle r="18.5" /><circle r="21.4" strokeDasharray=".8 2.56" />
        {[45,135,225,315].map(angle => <path key={angle} d="m0-16 2.2 12-2.2 4-2.2-4z" transform={`rotate(${angle})`} fill="#d5c798" />)}
        {[0,90,180,270].map(angle => <g key={angle} transform={`rotate(${angle})`}>
          <path d="m0-24 4 18-4 6z" fill="#285b5c" />
          <path d="m0-24-4 18 4 6z" fill="#f8eccc" />
        </g>)}
        <circle r="2" fill="#bb714d" />
        <text y="-28" textAnchor="middle">N</text>
      </g>
      <rect className="chart-neatline" x="4" y="4" width="472" height="472" />
    </svg>
  );
});
