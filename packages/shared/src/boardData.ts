import { BoardTile, GameCard, LoopGroup, SecretMissionCard } from './types.js';

export const AUCTION_INCREMENT = 10;
export const AUCTION_BID_SECONDS = 20;
export const STARTING_BALANCE = 1500;
export const GO_REWARD = 200;
export const HOLD_TILE_INDEX = 8;
export const CANAL_TILE_INDEX = 16;
export const GO_TO_HOLD_TILE_INDEX = 24;
export const STORM_TUG_FEE = 25;
export const CANAL_TRANSIT_FEE = 50;
export const STORM_DRIFT_STEPS = -3;
export const HOLD_FINE_AMOUNT = 50;
export const MAX_HOLD_TURNS = 3;
export const GREEN_FLEET_COST = 150;
export const GREEN_FLEET_ESG_BONUS = 300;
export const PORT_TAKEOVER_MULTIPLIER = 1.3;

export const LOOP_GROUPS_CONFIG: Record<
  LoopGroup,
  { name: string; nameVi?: string; color: string; tileIds: number[]; buildCost: number }
> = {
  INTRA_ASIA: {
    name: 'Intra-Asia Route',
    nameVi: 'Tuyến Nội Á',
    color: '#8D5B4C', // Warm Brown
    tileIds: [1, 3],
    buildCost: 50,
  },
  MIDDLE_EAST: {
    name: 'Asia – Middle East Route',
    nameVi: 'Tuyến Á – Trung Đông',
    color: '#70C1B3', // Light Sea Blue
    tileIds: [5, 7],
    buildCost: 50,
  },
  MEDITERRANEAN: {
    name: 'Mediterranean Route',
    nameVi: 'Tuyến Địa Trung Hải',
    color: '#C379B4', // Purple Pink
    tileIds: [9, 11, 12],
    buildCost: 100,
  },
  NORTH_EUROPE: {
    name: 'North Europe Route',
    nameVi: 'Tuyến Bắc Âu',
    color: '#F9844A', // Bright Orange
    tileIds: [14, 15],
    buildCost: 100,
  },
  TRANS_PACIFIC_WEST: {
    name: 'Trans-Pacific West',
    nameVi: 'Tuyến Bờ Tây Thái Bình Dương',
    color: '#E63946', // Crimson Red
    tileIds: [17, 19],
    buildCost: 150,
  },
  TRANS_PACIFIC_EAST: {
    name: 'Trans-Pacific East',
    nameVi: 'Tuyến Bờ Đông Thái Bình Dương',
    color: '#F4A261', // Amber Orange
    tileIds: [21, 23],
    buildCost: 150,
  },
  LATIN_AMERICA: {
    name: 'Americas Route (US East & LatAm)',
    nameVi: 'Tuyến Châu Mỹ (Bờ Đông Mỹ & Nam Mỹ)',
    color: '#2A9D8F', // Emerald Green
    tileIds: [25, 27],
    buildCost: 200,
  },
  GLOBAL_HUB: {
    name: 'Global Flagship Hub',
    nameVi: 'Tuyến Cảng Trung Chuyển Toàn Cầu',
    color: '#1D3557', // Navy Blue
    tileIds: [30, 31],
    buildCost: 200,
  },
};

// 4 Global Lifeline Service Lines of ONE
export const SERVICE_LINES = [4, 13, 20, 28]; // VSS, MD2, FE2, PS3

// 2 Digital Platforms of ONE
export const INFRA_TILES = [10, 22]; // ONE QUOTE, ONE Eco Calculator

// 4 Sides of the 32-tile Board (ownable tiles along each edge for Full-Line Monopoly Win)
export const BOARD_SIDES: readonly {
  id: number;
  name: string;
  nameVi: string;
  tileIds: readonly number[];
}[] = [
  { id: 1, name: 'Side 1 (Asia – Middle East)', nameVi: 'Dãy 1 (Châu Á – Trung Đông)', tileIds: [1, 3, 4, 5, 7] },
  { id: 2, name: 'Side 2 (Mediterranean – North Europe)', nameVi: 'Dãy 2 (Địa Trung Hải – Bắc Âu)', tileIds: [9, 10, 11, 12, 13, 14, 15] },
  { id: 3, name: 'Side 3 (Trans-Pacific)', nameVi: 'Dãy 3 (Xuyên Thái Bình Dương)', tileIds: [17, 19, 20, 21, 22, 23] },
  { id: 4, name: 'Side 4 (Americas – Global Hub)', nameVi: 'Dãy 4 (Châu Mỹ – Trung Chuyển Toàn Cầu)', tileIds: [25, 27, 28, 30, 31] },
];

export const MONOPOLY_COLOR_SETS_TARGET = 3;

export const BOARD_TILES: BoardTile[] = [
  // --- BOTTOM CORNER (USER FRONT FACING) ---
  {
    id: 0,
    code: 'SGSIN',
    name: 'Singapore Global Hub',
    nameVi: 'Cảng Singapore Global Hub',
    type: 'GO',
  },
  // --- BOTTOM-LEFT EDGE (Tiles 1-7) ---
  {
    id: 1,
    code: 'VNSGN',
    name: 'Cat Lai Port (Saigon)',
    nameVi: 'Cảng Cát Lái (Sài Gòn)',
    type: 'PORT',
    group: 'INTRA_ASIA',
    price: 60,
    rentTiers: [2, 10, 30, 90, 160, 250],
    buildCost: 50,
    mortgageValue: 30,
  },
  {
    id: 2,
    code: 'MARKET-1',
    name: 'Market Fluctuations',
    nameVi: 'Biến Động Thị Trường',
    type: 'MARKET_CARD',
  },
  {
    id: 3,
    code: 'VNCMP',
    name: 'Cai Mep Port (Vung Tau)',
    nameVi: 'Cảng Cái Mép (Vũng Tàu)',
    type: 'PORT',
    group: 'INTRA_ASIA',
    price: 60,
    rentTiers: [4, 20, 60, 180, 320, 450],
    buildCost: 50,
    mortgageValue: 30,
  },
  {
    id: 4,
    code: 'VSS',
    name: 'Vietnam Straits Service (VSS)',
    nameVi: 'Tuyến Vietnam Straits Service (VSS)',
    type: 'SERVICE_LINE',
    price: 200,
    mortgageValue: 100,
  },
  {
    id: 5,
    code: 'THLCH',
    name: 'Laem Chabang Port',
    nameVi: 'Cảng Laem Chabang',
    type: 'PORT',
    group: 'MIDDLE_EAST',
    price: 100,
    rentTiers: [6, 30, 90, 270, 400, 550],
    buildCost: 50,
    mortgageValue: 50,
  },
  {
    id: 6,
    code: 'OPS-1',
    name: 'Operations & Incidents',
    nameVi: 'Sự Cố & Vận Hành',
    type: 'OPS_CARD',
  },
  {
    id: 7,
    code: 'AEJEA',
    name: 'Jebel Ali Port (Dubai)',
    nameVi: 'Cảng Jebel Ali (Dubai)',
    type: 'PORT',
    group: 'MIDDLE_EAST',
    price: 120,
    rentTiers: [8, 40, 100, 300, 450, 600],
    buildCost: 50,
    mortgageValue: 60,
  },
  // --- LEFT CORNER (Tile 8) ---
  {
    id: 8,
    code: 'CUSTOMS_HOLD',
    name: 'Customs Inspection Hold',
    nameVi: 'Khu Neo Chờ Thông Quan',
    type: 'CUSTOMS_HOLD',
  },
  // --- TOP-LEFT EDGE (Tiles 9-15) ---
  {
    id: 9,
    code: 'GRPIR',
    name: 'Piraeus Port',
    nameVi: 'Cảng Piraeus',
    type: 'PORT',
    group: 'MEDITERRANEAN',
    price: 140,
    rentTiers: [10, 50, 150, 450, 625, 750],
    buildCost: 100,
    mortgageValue: 70,
  },
  {
    id: 10,
    code: 'ONE-QUOTE',
    name: 'ONE QUOTE Freight Platform',
    nameVi: 'Nền Tảng Đặt Cước ONE QUOTE',
    type: 'INFRA',
    price: 150,
    mortgageValue: 75,
  },
  {
    id: 11,
    code: 'ITGOA',
    name: 'Genoa Port',
    nameVi: 'Cảng Genoa',
    type: 'PORT',
    group: 'MEDITERRANEAN',
    price: 140,
    rentTiers: [10, 50, 150, 450, 625, 750],
    buildCost: 100,
    mortgageValue: 70,
  },
  {
    id: 12,
    code: 'ESVLC',
    name: 'Valencia Port',
    nameVi: 'Cảng Valencia',
    type: 'PORT',
    group: 'MEDITERRANEAN',
    price: 160,
    rentTiers: [12, 60, 180, 500, 700, 900],
    buildCost: 100,
    mortgageValue: 80,
  },
  {
    id: 13,
    code: 'MD2',
    name: 'Mediterranean 2 Route (MD2)',
    nameVi: 'Tuyến Mediterranean 2 (MD2)',
    type: 'SERVICE_LINE',
    price: 200,
    mortgageValue: 100,
  },
  {
    id: 14,
    code: 'DEHAM',
    name: 'Hamburg Port',
    nameVi: 'Cảng Hamburg',
    type: 'PORT',
    group: 'NORTH_EUROPE',
    price: 180,
    rentTiers: [14, 70, 200, 550, 750, 950],
    buildCost: 100,
    mortgageValue: 90,
  },
  {
    id: 15,
    code: 'NLRTM',
    name: 'Rotterdam Port',
    nameVi: 'Cảng Rotterdam',
    type: 'PORT',
    group: 'NORTH_EUROPE',
    price: 200,
    rentTiers: [16, 80, 220, 600, 800, 1000],
    buildCost: 100,
    mortgageValue: 100,
  },
  // --- TOP CORNER (Tile 16) ---
  {
    id: 16,
    code: 'CANAL',
    name: 'Suez & Panama Canal Transit',
    nameVi: 'Kênh Đào Hàng Hải Quốc Tế (Suez · Panama)',
    type: 'CANAL_TRANSIT',
  },
  // --- TOP-RIGHT EDGE (Tiles 17-23) ---
  {
    id: 17,
    code: 'KRPUS',
    name: 'Busan Port',
    nameVi: 'Cảng Busan',
    type: 'PORT',
    group: 'TRANS_PACIFIC_WEST',
    price: 220,
    rentTiers: [18, 90, 250, 700, 875, 1050],
    buildCost: 150,
    mortgageValue: 110,
  },
  {
    id: 18,
    code: 'OPS-2',
    name: 'Operations & Incidents',
    nameVi: 'Sự Cố & Vận Hành',
    type: 'OPS_CARD',
  },
  {
    id: 19,
    code: 'CNYTN',
    name: 'Yantian Port (Shenzhen)',
    nameVi: 'Cảng Yantian (Thâm Quyến)',
    type: 'PORT',
    group: 'TRANS_PACIFIC_WEST',
    price: 240,
    rentTiers: [20, 100, 300, 750, 925, 1100],
    buildCost: 150,
    mortgageValue: 120,
  },
  {
    id: 20,
    code: 'FE2',
    name: 'Far East Europe 2 Route (FE2)',
    nameVi: 'Tuyến Far East Europe 2 (FE2)',
    type: 'SERVICE_LINE',
    price: 200,
    mortgageValue: 100,
  },
  {
    id: 21,
    code: 'USOAK',
    name: 'Oakland Port',
    nameVi: 'Cảng Oakland',
    type: 'PORT',
    group: 'TRANS_PACIFIC_EAST',
    price: 260,
    rentTiers: [22, 110, 330, 800, 975, 1150],
    buildCost: 150,
    mortgageValue: 130,
  },
  {
    id: 22,
    code: 'ECO-CALC',
    name: 'ONE Eco Calculator Platform',
    nameVi: 'Nền Tảng ONE Eco Calculator',
    type: 'INFRA',
    price: 150,
    mortgageValue: 75,
  },
  {
    id: 23,
    code: 'USLAX',
    name: 'Los Angeles Port',
    nameVi: 'Cảng Los Angeles',
    type: 'PORT',
    group: 'TRANS_PACIFIC_EAST',
    price: 280,
    rentTiers: [24, 120, 360, 850, 1025, 1200],
    buildCost: 150,
    mortgageValue: 140,
  },
  // --- RIGHT CORNER (Tile 24) ---
  {
    id: 24,
    code: 'GO_TO_HOLD',
    name: 'Go to Customs Hold',
    nameVi: 'Lệnh Giữ Tàu Kiểm Hóa',
    type: 'GO_TO_HOLD',
  },
  // --- BOTTOM-RIGHT EDGE (Tiles 25-31) ---
  {
    id: 25,
    code: 'USSAV',
    name: 'Savannah Port',
    nameVi: 'Cảng Savannah',
    type: 'PORT',
    group: 'LATIN_AMERICA',
    price: 300,
    rentTiers: [26, 130, 390, 900, 1100, 1275],
    buildCost: 200,
    mortgageValue: 150,
  },
  {
    id: 26,
    code: 'MARKET-2',
    name: 'Market Fluctuations',
    nameVi: 'Biến Động Thị Trường',
    type: 'MARKET_CARD',
  },
  {
    id: 27,
    code: 'BRSSZ',
    name: 'Santos Port (Brazil)',
    nameVi: 'Cảng Santos (Brazil)',
    type: 'PORT',
    group: 'LATIN_AMERICA',
    price: 320,
    rentTiers: [28, 150, 450, 1000, 1200, 1400],
    buildCost: 200,
    mortgageValue: 160,
  },
  {
    id: 28,
    code: 'PS3',
    name: 'Pacific South 3 Route (PS3)',
    nameVi: 'Tuyến Pacific South 3 (PS3)',
    type: 'SERVICE_LINE',
    price: 200,
    mortgageValue: 100,
  },
  {
    id: 29,
    code: 'CARBON-TAX',
    name: 'Carbon Tax & Emissions Penalty',
    nameVi: 'Thuế Carbon & Phạt Phát Thải',
    type: 'TAX',
    taxAmount: 100,
  },
  {
    id: 30,
    code: 'HKHKG',
    name: 'Hong Kong Flagship Hub',
    nameVi: 'Cảng Hong Kong Flagship Hub',
    type: 'PORT',
    group: 'GLOBAL_HUB',
    price: 350,
    rentTiers: [35, 175, 500, 1100, 1300, 1500],
    buildCost: 200,
    mortgageValue: 175,
  },
  {
    id: 31,
    code: 'JPTYO',
    name: 'Tokyo Flagship Hub',
    nameVi: 'Cảng Tokyo Flagship Hub',
    type: 'PORT',
    group: 'GLOBAL_HUB',
    price: 400,
    rentTiers: [50, 200, 600, 1400, 1700, 2000],
    buildCost: 200,
    mortgageValue: 200,
  },
];

export const GAME_CARDS: GameCard[] = [
  // 10 MARKET DYNAMICS CARDS (MARKET)
  {
    id: 'MKT-01',
    type: 'MARKET',
    title: 'Global Freight Rate Spike (GRI Peak)',
    titleVi: 'Giá Cước Tăng Đột Biến (GRI Peak)',
    description: 'Global container freight index hits record high. Receive $200M additional freight revenue.',
    descriptionVi: 'Chỉ số cước container toàn cầu tăng kỷ lục. Nhận ngay $200M tiền cước bổ sung.',
    effect: { type: 'CASH', amount: 200 },
  },
  {
    id: 'MKT-02',
    type: 'MARKET',
    title: 'Year-End Dividend from ONE Corp',
    titleVi: 'Cổ Tức Cuối Năm Từ ONE Corp',
    description: 'ONE announces business profits exceeding target. Receive $100M dividend.',
    descriptionVi: 'ONE công bố lợi nhuận kinh doanh vượt mục tiêu. Nhận $100M cổ tức.',
    effect: { type: 'CASH', amount: 100 },
  },
  {
    id: 'MKT-03',
    type: 'MARKET',
    title: 'USD/JPY Exchange Rate Fluctuation',
    titleVi: 'Biến Động Tỷ Giá USD/JPY',
    description: 'Favorable foreign exchange rate for chartering contracts. Receive $50M.',
    descriptionVi: 'Tỷ giá hối đoái có lợi cho hợp đồng thuê tàu. Nhận $50M.',
    effect: { type: 'CASH', amount: 50 },
  },
  {
    id: 'MKT-04',
    type: 'MARKET',
    title: 'Express Voyage to Singapore',
    titleVi: 'Chuyến Tàu Tốc Hành Đi Singapore',
    description: 'Urgent deployment to Singapore Global Hub. Advance directly to GO and collect $200M.',
    descriptionVi: 'Điều động tàu khẩn cấp về Singapore Global Hub. Đi thẳng đến ô xuất phát và nhận $200M.',
    effect: { type: 'MOVE_TO', targetTile: 0 },
  },
  {
    id: 'MKT-05',
    type: 'MARKET',
    title: 'Asia-Europe Route Survey',
    titleVi: 'Khảo Sát Tuyến Á - Âu',
    description: 'Advance directly to Rotterdam Port (NLRTM - Tile 15). If passing GO, collect $200M.',
    descriptionVi: 'Di chuyển thẳng đến Cảng Rotterdam (NLRTM - Ô 15). Nếu qua ô xuất phát, nhận $200M.',
    effect: { type: 'MOVE_TO', targetTile: 15 },
  },
  {
    id: 'MKT-06',
    type: 'MARKET',
    title: 'Empty Container Repositioning Costs',
    titleVi: 'Chi Phí Thu Hồi Vỏ Container Rỗng',
    description: 'Container deficit at inland depots requires repositioning. Pay $150M logistics fee.',
    descriptionVi: 'Tình trạng thiếu vỏ container tại các cảng nội địa. Nộp $150M chi phí logistics.',
    effect: { type: 'CASH', amount: -150 },
  },
  {
    id: 'MKT-07',
    type: 'MARKET',
    title: 'Green Maritime Fund Contribution',
    titleVi: 'Quyên Góp Quỹ Hàng Hải Xanh',
    description: 'Contribute $50M to ONE carbon reduction and decarbonization programs.',
    descriptionVi: 'Đóng góp $50M vào chương trình giảm thải phát xạ Carbon của ONE.',
    effect: { type: 'CASH', amount: -50 },
  },
  {
    id: 'MKT-08',
    type: 'MARKET',
    title: 'Green Port Standards Assessment Fee',
    titleVi: 'Phí Thẩm Định Tiêu Chuẩn Xanh Cảng Biển',
    description: 'Terminal maintenance: Pay $25M per container lot and $100M per ONE Innovation Mega-Vessel.',
    descriptionVi: 'Bảo trì hệ thống bến bãi: Nộp $25M cho mỗi Lô Container và $100M cho mỗi Siêu tàu ONE Innovation.',
    effect: { type: 'PAY_PER_CONTAINER', perContainerAmount: 25, perMegaTerminalAmount: 100 },
  },
  {
    id: 'MKT-09',
    type: 'MARKET',
    title: 'THE Alliance Partnership Agreement',
    titleVi: 'Hợp Đồng Hợp Tác Liên Minh THE Alliance',
    description: 'Alliance partners settle shared terminal dues. Collect $50M from every player.',
    descriptionVi: 'Các đối tác hãng tàu thanh toán phí sử dụng bãi chung. Thu từ mỗi người chơi $50M.',
    effect: { type: 'COLLECT_FROM_PLAYERS', amount: 50 },
  },
  {
    id: 'MKT-10',
    type: 'MARKET',
    title: 'Authorized Economic Operator (AEO) Pass',
    titleVi: 'Giấy Chứng Nhận Hải Quan Ưu Tiên (AEO)',
    description: 'Priority customs clearance pass. Keep this pass to exit Customs Hold free of charge or trade later.',
    descriptionVi: 'Thẻ miễn phí thông quan hải quan. Giữ lại để sử dụng khi bị giữ tàu hoặc bán lại.',
    effect: { type: 'GET_PASS' },
  },

  // 10 OPERATIONS & INCIDENTS CARDS (OPS)
  {
    id: 'OPS-01',
    type: 'OPS',
    title: 'Suez Canal Emergency Congestion',
    titleVi: 'Kênh Đào Suez Ùn Tắc Khẩn Cấp',
    description: 'Maritime authority reports blockage. Reroute directly to Suez & Panama Canal Transit (Tile 16).',
    descriptionVi: 'Hải quân thông báo phong tỏa hải trình. Tàu của bạn phải chuyển hướng đến Kênh Đào Hàng Hải Quốc Tế (Ô 16).',
    effect: { type: 'MOVE_TO', targetTile: 16 },
  },
  {
    id: 'OPS-02',
    type: 'OPS',
    title: 'Sudden Offshore Sea Storm',
    titleVi: 'Bão Biển Bất Ngờ Ngoài Khơi',
    description: `Hire tugboats for $${STORM_TUG_FEE}M to maintain position, or drift back ${Math.abs(STORM_DRIFT_STEPS)} tiles and resolve destination.`,
    descriptionVi: `Thuê tàu kéo với giá $${STORM_TUG_FEE}M để giữ nguyên vị trí, hoặc để tàu trôi lùi ${Math.abs(STORM_DRIFT_STEPS)} ô và xử lý ô cập bến.`,
    effect: { type: 'STORM_CHOICE' },
  },
  {
    id: 'OPS-03',
    type: 'OPS',
    title: 'Suspected VGM Weight Discrepancy',
    titleVi: 'Nghi Vấn Vi Phạm Quy Định Tải Trọng (VGM)',
    description: 'Port authority orders vessel detention for inspection. Go directly to Customs Hold (Tile 8). Do not pass GO.',
    descriptionVi: 'Cơ quan kiểm định cảng yêu cầu giữ tàu. Đi thẳng vào Khu Neo Chờ Thông Quan (Ô 8). Không nhận tiền xuất phát.',
    effect: { type: 'GO_TO_HOLD' },
  },
  {
    id: 'OPS-04',
    type: 'OPS',
    title: 'Green Lane Customs Clearance Pass',
    titleVi: 'Thẻ Thông Quan Xanh Đặc Cách (Green Lane)',
    description: 'Exempt from customs inspection. Keep this card to exit Customs Hold at any time without fees.',
    descriptionVi: 'Được miễn kiểm hóa hải quan. Giữ lại thẻ này để thoát khỏi Khu Neo Đậu bất cứ lúc nào.',
    effect: { type: 'GET_PASS' },
  },
  {
    id: 'OPS-05',
    type: 'OPS',
    title: 'Maritime Search and Rescue Subsidy',
    titleVi: 'Trợ Cấp Cứu Hộ Hàng Hải',
    description: 'Completed emergency tug assistance at open sea. Receive $100M maritime subsidy.',
    descriptionVi: 'Hoàn thành nhiệm vụ cứu hộ một tàu lai dắt trên biển. Nhận thưởng $100M.',
    effect: { type: 'CASH', amount: 100 },
  },
  {
    id: 'OPS-06',
    type: 'OPS',
    title: 'Flagship Main Engine Overhaul',
    titleVi: 'Chi Phí Đại Tu Động Cơ Siêu Tàu',
    description: 'Scheduled propulsion shaft and main turbocharger maintenance. Pay $100M.',
    descriptionVi: 'Bảo dưỡng định kỳ trục chân vịt và hệ thống máy chính. Nộp $100M.',
    effect: { type: 'CASH', amount: -100 },
  },
  {
    id: 'OPS-07',
    type: 'OPS',
    title: 'Stevedore Dock Labor Strike',
    titleVi: 'Đình Công Tại Cảng Bốc Dỡ',
    description: 'Emergency overtime and terminal storage compensation: Pay $50M to each rival player.',
    descriptionVi: 'Hỗ trợ chi phí lưu kho bãi và bốc xếp ngoài giờ cho công nhân: Trả cho mỗi người chơi $50M.',
    effect: { type: 'PAY_PLAYERS', amount: 50 },
  },
  {
    id: 'OPS-08',
    type: 'OPS',
    title: 'Quayside Gantry Crane Upgrade',
    titleVi: 'Nâng Cấp Hệ Thống Cẩu Bờ Cảng Biển',
    description: 'Periodic equipment upgrade: Pay $40M per container lot and $115M per ONE Innovation Mega-Vessel.',
    descriptionVi: 'Bảo dưỡng định kỳ: Nộp $40M cho mỗi Lô Container và $115M cho mỗi Siêu tàu ONE Innovation bạn sở hữu.',
    effect: { type: 'PAY_PER_CONTAINER', perContainerAmount: 40, perMegaTerminalAmount: 115 },
  },
  {
    id: 'OPS-09',
    type: 'OPS',
    title: 'Marine Cargo Insurance Settlement',
    titleVi: 'Bảo Hiểm Hàng Hải Bồi Thường Rủi Ro',
    description: 'Insurance claims settled for reefer refrigeration equipment damages. Collect $150M.',
    descriptionVi: 'Công ty bảo hiểm bồi thường thiệt hại hỏng hóc container hàng lạnh. Nhận $150M.',
    effect: { type: 'CASH', amount: 150 },
  },
  {
    id: 'OPS-10',
    type: 'OPS',
    title: 'On-Time Delivery Performance Bonus',
    titleVi: 'Thưởng Dịch Vụ Vận Chuyển Đúng Giờ (On-Time Delivery)',
    description: 'Quarterly operational schedule reliability ranks #1 globally. Collect $50M award.',
    descriptionVi: 'Chỉ số KPI vận hành quý đạt hạng 1 thế giới. Nhận thưởng $50M.',
    effect: { type: 'CASH', amount: 50 },
  },
];

// Strategic Alliance Contracts (Secret Mission Cards)
export const SECRET_MISSIONS: SecretMissionCard[] = [
  {
    id: 'MISSION-1',
    title: 'Contract 1: Vietnam – Americas Bridge',
    titleVi: 'Hợp Đồng 1: Cầu Nối Việt Nam – Mỹ',
    description: 'Simultaneously own Cai Mep Port (VNCMP), Los Angeles Port (USLAX), and PS3 Route.',
    descriptionVi: 'Sở hữu đồng thời Cảng Cái Mép (VNCMP), Cảng Los Angeles (USLAX) và Tuyến PS3.',
    reward: 400,
    isCompleted: false,
  },
  {
    id: 'MISSION-2',
    title: 'Contract 2: Japan – Singapore Heritage',
    titleVi: 'Hợp Đồng 2: Di Sản Nhật – Singapore',
    description: 'Own Tokyo Flagship Hub (JPTYO), Busan Port (KRPUS), and 1 ONE Innovation Mega-Vessel (Level 5).',
    descriptionVi: 'Sở hữu Tokyo Flagship Hub (JPTYO), Cảng Busan (KRPUS) và 1 Siêu tàu ONE Innovation (Mức 5).',
    reward: 500,
    isCompleted: false,
  },
  {
    id: 'MISSION-3',
    title: 'Contract 3: Digital & Green Pioneer',
    titleVi: 'Hợp Đồng 3: Tiên Phong Số & Xanh',
    description: 'Own both ONE QUOTE, ONE Eco Calculator, and at least 1 Green Fuel Ready badge.',
    descriptionVi: 'Sở hữu cả ONE QUOTE, ONE Eco Calculator và có ít nhất 1 Huy hiệu Tàu Nhiên Liệu Xanh.',
    reward: 350,
    isCompleted: false,
  },
  {
    id: 'MISSION-4',
    title: 'Contract 4: Global Lifeline Emperor',
    titleVi: 'Hợp Đồng 4: Vua Tuyến Dịch Vụ Huyết Mạch',
    description: 'Own at least 3 of the 4 Global Service Lines (VSS, MD2, FE2, PS3).',
    descriptionVi: 'Sở hữu ít nhất 3 trong 4 Tuyến Dịch Vụ Toàn Cầu (VSS, MD2, FE2, PS3).',
    reward: 450,
    isCompleted: false,
  },
  {
    id: 'MISSION-5',
    title: 'Contract 5: Express Asian Corridor',
    titleVi: 'Hợp Đồng 5: Trục Vận Tải Châu Á Thần Tốc',
    description: 'Own the complete Intra-Asia Route (Cat Lai, Cai Mep) and VSS Service Line.',
    descriptionVi: 'Sở hữu trọn bộ Tuyến Intra-Asia (Cát Lái, Cái Mép) và Tuyến VSS.',
    reward: 350,
    isCompleted: false,
  },
];
