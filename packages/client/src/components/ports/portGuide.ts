import { PORT_COORDINATES } from '@one-monopoly/shared';

export interface PortGuide {
  code: string;
  name: string;
  nameEn: string;
  country: string;
  countryEn: string;
  latitude: number;
  longitude: number;
  fact: string;
  factEn: string;
}

export interface PortArrival {
  id: number;
  playerId?: string;
  playerName?: string;
  port: PortGuide;
  origin?: PortGuide;
}

// Coordinates mark a representative waterfront for each playable port, in decimal degrees.
function port(
  code: string,
  name: string,
  nameEn: string,
  country: string,
  countryEn: string,
  fact: string,
  factEn: string,
): PortGuide {
  return { code, name, nameEn, country, countryEn, ...PORT_COORDINATES[code], fact, factEn };
}

const harbors = [
  port('SGSIN', 'Singapore', 'Singapore', 'Singapore', 'Singapore',
    'Eo biển Singapore nối eo biển Malacca với Biển Đông, trên tuyến tàu giữa Ấn Độ Dương và Thái Bình Dương.',
    'The Singapore Strait links the Strait of Malacca to the South China Sea along the main Indian–Pacific shipping lane.'),
  port('VNSGN', 'Cát Lái', 'Cat Lai', 'Việt Nam', 'Vietnam',
    'Cát Lái nằm bên sông Đồng Nai. Các sà lan đưa container từ nhiều bến sông đến cảng.',
    'Cat Lai sits along the Dong Nai River, where barges shuttle containers from inland river terminals.'),
  port('VNVUT', 'Cái Mép', 'Cai Mep', 'Việt Nam', 'Vietnam',
    'Cụm cảng nước sâu Cái Mép – Thị Vải đón tàu container lớn đi thẳng từ Việt Nam sang các châu lục khác.',
    'The Cai Mep – Thi Vai deep-water complex accommodates ultra-large vessels sailing direct to Europe and the Americas.'),
  port('THLCH', 'Laem Chabang', 'Laem Chabang', 'Thái Lan', 'Thailand',
    'Laem Chabang nằm bên vịnh Thái Lan. Ô tô xuất khẩu có thể chạy thẳng lên tàu qua cầu dẫn.',
    'Laem Chabang sits on the Gulf of Thailand and serves as Thailand’s main deep-sea container and Ro-Ro gateway.'),
  port('AEJEA', 'Jebel Ali', 'Jebel Ali', 'UAE', 'UAE',
    'Jebel Ali là cảng nhân tạo ở phía tây nam Dubai, bên bờ vịnh Ba Tư.',
    'Jebel Ali is the largest man-made harbor in the Middle East, southwest of Dubai on the Persian Gulf.'),
  port('GRPIR', 'Piraeus', 'Piraeus', 'Hy Lạp', 'Greece',
    'Piraeus là cửa ngõ đường biển của Athens. Từ đây, phà đưa hành khách đến nhiều đảo trên biển Aegea.',
    'Piraeus is the maritime gateway of Athens, connecting Mediterranean container trades and Aegean ferries.'),
  port('ITGOA', 'Genoa', 'Genoa', 'Ý', 'Italy',
    'Ngọn hải đăng Lanterna đánh dấu lối vào cảng Genoa trên bờ biển Liguria.',
    'The historic Lanterna lighthouse marks the entrance to the Port of Genoa on Italy’s Ligurian coast.'),
  port('ESVLC', 'Valencia', 'Valencia', 'Tây Ban Nha', 'Spain',
    'Valencia nhìn ra Địa Trung Hải. Bến du thuyền nằm cạnh khu cảng thương mại của thành phố.',
    'Valencia faces the Mediterranean and is Spain’s busiest container port for Iberian and West Med trade.'),
  port('DEHAM', 'Hamburg', 'Hamburg', 'Đức', 'Germany',
    'Hamburg nằm sâu trong đất liền. Tàu biển đi theo sông Elbe để đến thành phố từ Biển Bắc.',
    'Hamburg is an inland tidal port reached by ocean vessels sailing up the Elbe River from the North Sea.'),
  port('NLRTM', 'Rotterdam', 'Rotterdam', 'Hà Lan', 'Netherlands',
    'Rotterdam nằm ở vùng châu thổ Rhine – Meuse, nơi hàng hóa chuyển từ tàu biển sang sà lan đi sâu vào châu Âu.',
    'Rotterdam sits on the Rhine–Meuse delta, transferring ocean cargo onto barges bound deep into Europe.'),
  port('KRPUS', 'Busan', 'Busan', 'Hàn Quốc', 'South Korea',
    'Busan nằm ở góc đông nam bán đảo Triều Tiên, bên eo biển ngăn cách Hàn Quốc với Nhật Bản.',
    'Busan sits at the southeastern tip of the Korean Peninsula, a premier Northeast Asian transshipment hub.'),
  port('CNYTN', 'Yantian', 'Yantian', 'Trung Quốc', 'China',
    'Yantian là cảng nước sâu ở phía đông Thâm Quyến, bên vịnh Đại Bằng và dưới chân những sườn núi ven biển.',
    'Yantian is a deep-water port east of Shenzhen on Dapeng Bay, backed by coastal mountains.'),
  port('USOAK', 'Oakland', 'Oakland', 'Hoa Kỳ', 'USA',
    'Oakland nằm ở bờ đông vịnh San Francisco. Tàu đi dưới cầu Cổng Vàng để ra Thái Bình Dương.',
    'Oakland sits on the eastern shore of San Francisco Bay; vessels sail beneath the Golden Gate to the Pacific.'),
  port('USLAX', 'Los Angeles', 'Los Angeles', 'Hoa Kỳ', 'USA',
    'Cảng nằm ở vịnh San Pedro. Hải đăng Angels Gate ở cuối đê chắn sóng dẫn tàu vào cảng.',
    'Located in San Pedro Bay, the Port of Los Angeles is guided by the Angels Gate Lighthouse at the breakwater.'),
  port('USSAV', 'Savannah', 'Savannah', 'Hoa Kỳ', 'USA',
    'Các bến cảng Savannah nằm dọc dòng sông cùng tên. Tàu xuôi sông để ra Đại Tây Dương.',
    'Savannah’s container terminals line the Savannah River, linking the US Southeast to the Atlantic Ocean.'),
  port('BRSSZ', 'Santos', 'Santos', 'Brazil', 'Brazil',
    'Santos nằm trên bờ Đại Tây Dương. Cảng từng là cửa ngõ xuất khẩu cà phê từ vùng trồng trọt của São Paulo.',
    'Santos sits on Brazil’s Atlantic coast and is Latin America’s busiest container port, gateway to São Paulo.'),
  port('HKHKG', 'Hồng Kông', 'Hong Kong', 'Trung Quốc', 'China',
    'Các bến container Kwai Tsing nằm ở phía tây cảng Victoria, trên đường ra Biển Đông.',
    'The Kwai Tsing container terminals sit west of Victoria Harbour on the approach to the South China Sea.'),
  port('JPTYO', 'Tokyo', 'Tokyo', 'Nhật Bản', 'Japan',
    'Cảng Tokyo nằm ở đầu phía bắc vịnh Tokyo. Tàu xuôi vịnh rồi đi qua thủy đạo Uraga để ra Thái Bình Dương.',
    'The Port of Tokyo sits at the northern head of Tokyo Bay, opening to the Pacific via the Uraga Channel.'),
];

export const portGuide: Readonly<Record<string, PortGuide>> = Object.fromEntries(harbors.map(entry => [entry.code, entry]));
