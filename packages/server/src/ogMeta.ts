export interface ShareMeta {
  title: string;
  description: string;
  imagePath: string;
  imageAlt: string;
  canonicalPath: string;
}

export interface ResolvedShareMeta {
  title: string;
  description: string;
  imageUrl: string;
  imageAlt: string;
  url: string;
}

const SITE_NAME = 'ONE Maritime Games';

const GAME_SHARE_META: Record<string, Omit<ShareMeta, 'canonicalPath'>> = {
  hub: {
    title: 'ONE Maritime Games — Cổng Game Hàng Hải 3D',
    description:
      'Chơi cùng bạn bè hoặc đấu Bot AI: ONE Monopoly, Battleship, Harbor Race, Harbor Stack, Fleet Merge & Cargo Balance 3D.',
    imagePath: '/images/og/hub.jpg',
    imageAlt: 'ONE Maritime Games — 3D Maritime Arcade & Board Games Hub',
  },
  'intermodal-dispatch': {
    title: 'Intermodal Dispatch — Điều độ vận tải',
    description: 'Điều phối container qua đường sắt, sà lan và cảng biển trên bốn khu vực.',
    imagePath: '/images/og/intermodal-dispatch.jpg',
    imageAlt: 'Container ship, gantry crane and railway at an intermodal terminal',
  },
  manifest: {
    title: 'ONE Manifest — Bài Hàng Hải',
    description: 'Chọn hải tuyến, đổi chiều dòng chảy và hô ONE! Đấu bài hàng hải 2–6 người cùng bạn bè hoặc bot.',
    imagePath: '/images/og/manifest.jpg',
    imageAlt: 'ONE Manifest maritime playing cards on a nautical chart table',
  },
  monopoly: {
    title: 'ONE Monopoly — Cờ Tỷ Phú Hàng Hải 3D',
    description:
      'Đầu tư cảng biển toàn cầu, đấu thầu tuyến tàu container & tranh tài 2–4 người Online hoặc đấu Bot AI.',
    imagePath: '/images/og/monopoly.jpg',
    imageAlt: 'ONE Monopoly — 3D Maritime Logistics Tycoon',
  },
  battleship: {
    title: 'ONE Battleship — Hải Chiến Đội Tàu 3D',
    description:
      'Bố trí hạm đội tàu ONE trên mặt biển 3D sống động và truy tìm đánh chìm tàu đối thủ (1v1 Online & AI).',
    imagePath: '/images/og/battleship.jpg',
    imageAlt: 'ONE Battleship — 3D Tactical Fleet Duel',
  },
  'harbor-race': {
    title: 'ONE Harbor Race — Cờ Cá Ngựa Hải Trình 3D',
    description:
      'Đưa đội tàu về hải đăng, tận dụng dòng hải lưu và đá tàu đối thủ về cảng — chơi 2–4 người Online hoặc Solo!',
    imagePath: '/images/og/harbor-race.jpg',
    imageAlt: 'ONE Harbor Race — 3D Maritime Ludo',
  },
  'harbor-stack': {
    title: 'ONE Harbor Stack — Xếp Tháp Container 3D',
    description:
      'Điều khiển cẩu giàn 3D xếp container chuẩn xác và phát triển thành phố cảng biển 6×6 của riêng bạn.',
    imagePath: '/images/og/harbor-stack.jpg',
    imageAlt: 'ONE Harbor Stack — 3D Port City Builder',
  },
  'fleet-merge': {
    title: 'ONE Fleet Merge — 2048 Đội Tàu Hàng Hải',
    description:
      'Ghép nối các tàu từ sà lan nhỏ đến siêu tàu container ONE Magenta trong thử thách giải đố hàng hải gây nghiện.',
    imagePath: '/images/og/fleet-merge.jpg',
    imageAlt: 'ONE Fleet Merge — Maritime 2048 Puzzle',
  },
  'cargo-balance': {
    title: 'ONE Cargo Balance — Xếp Hàng Cân Bằng Tàu 3D',
    description:
      'Vật lý 3D thật! Xếp container lên boong tàu đang chao đảo theo sóng biển mà không để lật tàu (Solo & 2P Jenga).',
    imagePath: '/images/og/cargo-balance.jpg',
    imageAlt: 'ONE Cargo Balance — 3D Maritime Physics Stacking',
  },
  'hall-of-fame': {
    title: 'Bảng Danh Vọng — ONE Maritime Games',
    description:
      'Vinh danh những cao thủ hàng đầu, bậc hạng ELO, kỷ lục điểm số và bộ sưu tập huy hiệu qua từng trò chơi.',
    imagePath: '/images/og/hub.jpg',
    imageAlt: 'ONE Maritime Games — Hall of Fame & Badges',
  },
  profile: {
    title: 'Hồ Sơ Thuyền Trưởng — ONE Maritime Games',
    description:
      'Xem bậc hạng ELO 8 trò chơi, tiến độ huy hiệu và lịch sử đấu của các thuyền trưởng trên ONE Maritime Games.',
    imagePath: '/images/og/hub.jpg',
    imageAlt: 'ONE Maritime Games — Captain Profile',
  },
};

const ROUTE_TO_GAME: Record<string, string> = {
  '/': 'hub',
  '/intermodal-dispatch': 'intermodal-dispatch',
  '/manifest': 'manifest',
  '/hall-of-fame': 'hall-of-fame',
  '/profile': 'profile',
  '/monopoly': 'monopoly',
  '/battleship': 'battleship',
  '/harbor-race': 'harbor-race',
  '/harbor-stack': 'harbor-stack',
  '/fleet-merge': 'fleet-merge',
  '/cargo-balance': 'cargo-balance',
};

function sanitizeRoomCode(raw: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12);
  return cleaned.length > 0 ? cleaned : null;
}

export function resolveRequestOrigin(
  headers: Record<string, string | string[] | undefined>,
  fallbackProtocol = 'http',
): string {
  const rawProto = headers['x-forwarded-proto'];
  const protoStr = Array.isArray(rawProto) ? rawProto[0] : rawProto;
  const proto = (protoStr?.split(',')[0]?.trim() || fallbackProtocol || 'http').replace(/[^a-z]/gi, '');

  const rawHost = headers['x-forwarded-host'] ?? headers.host;
  const hostStr = Array.isArray(rawHost) ? rawHost[0] : rawHost;
  const host = hostStr?.split(',')[0]?.trim() || 'localhost:3000';

  return `${proto}://${host}`;
}

export function resolveShareMeta(rawUrl: string, origin: string): ResolvedShareMeta {
  const baseOrigin = origin.replace(/\/+$/, '');
  const parsed = new URL(rawUrl, `${baseOrigin}/`);
  const normalizedPath = parsed.pathname.replace(/\/+$/, '') || '/';

  const roomCode = sanitizeRoomCode(parsed.searchParams.get('room'));
  const watchCode = sanitizeRoomCode(parsed.searchParams.get('watch'));

  // Root /?room=XXXX redirects to Monopoly in the client
  let gameKey = ROUTE_TO_GAME[normalizedPath] ?? 'hub';
  if (normalizedPath === '/' && (roomCode || watchCode)) {
    gameKey = 'monopoly';
  }

  const base = GAME_SHARE_META[gameKey] ?? GAME_SHARE_META.hub;
  let title = base.title;
  let description = base.description;

  if (roomCode) {
    title = `Mời vào phòng ${roomCode} — ${base.title}`;
    description = `Nhấn vào link để tham gia ngay phòng chơi ${roomCode}! ${base.description}`;
  } else if (watchCode) {
    title = `Xem trực tiếp phòng ${watchCode} — ${base.title}`;
    description = `Theo dõi trận đấu trực tiếp tại phòng ${watchCode}. ${base.description}`;
  }

  const fullUrl = `${baseOrigin}${parsed.pathname}${parsed.search}`;

  return {
    title,
    description,
    imageUrl: `${baseOrigin}${base.imagePath}`,
    imageAlt: base.imageAlt,
    url: fullUrl,
  };
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function injectShareMeta(html: string, meta: ResolvedShareMeta): string {
  const safeTitleText = escapeHtmlText(meta.title);
  const safeTitle = escapeHtmlAttr(meta.title);
  const safeDesc = escapeHtmlAttr(meta.description);
  const safeImg = escapeHtmlAttr(meta.imageUrl);
  const safeAlt = escapeHtmlAttr(meta.imageAlt);
  const safeUrl = escapeHtmlAttr(meta.url);

  const metaBlock = [
    `<meta name="description" content="${safeDesc}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:title" content="${safeTitle}" />`,
    `<meta property="og:description" content="${safeDesc}" />`,
    `<meta property="og:url" content="${safeUrl}" />`,
    `<meta property="og:image" content="${safeImg}" />`,
    `<meta property="og:image:secure_url" content="${safeImg}" />`,
    `<meta property="og:image:type" content="image/jpeg" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${safeAlt}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${safeTitle}" />`,
    `<meta name="twitter:description" content="${safeDesc}" />`,
    `<meta name="twitter:image" content="${safeImg}" />`,
    `<meta name="twitter:image:alt" content="${safeAlt}" />`,
  ].join('\n    ');

  let out = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitleText}</title>`);

  const markerRegex = /<!-- OG_META_START -->[\s\S]*?<!-- OG_META_END -->/;
  if (markerRegex.test(out)) {
    out = out.replace(markerRegex, `<!-- OG_META_START -->\n    ${metaBlock}\n    <!-- OG_META_END -->`);
  } else {
    out = out.replace(/<\/head>/i, `    ${metaBlock}\n  </head>`);
  }
  return out;
}
