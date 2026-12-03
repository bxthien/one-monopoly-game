import { PORT_COORDINATES } from '@one-monopoly/shared';
import { getLocale, type Language, type PortCode } from '../../i18n/locales/index.js';

export interface PortGuide {
  code: string;
  name: string;
  nameEn: string;
  nameKo: string;
  nameZh: string;
  country: string;
  countryEn: string;
  countryKo: string;
  countryZh: string;
  latitude: number;
  longitude: number;
  fact: string;
  factEn: string;
  factKo: string;
  factZh: string;
}

export interface PortArrival {
  id: number;
  playerId?: string;
  playerName?: string;
  port: PortGuide;
  origin?: PortGuide;
}

export function localizePort(guide: PortGuide, lang: Language) {
  const entry = getLocale(lang).ports[guide.code as PortCode];
  if (entry) return entry;
  if (lang === 'vi') return { name: guide.name, country: guide.country, fact: guide.fact };
  if (lang === 'ko') return { name: guide.nameKo, country: guide.countryKo, fact: guide.factKo };
  if (lang === 'zh') return { name: guide.nameZh, country: guide.countryZh, fact: guide.factZh };
  return { name: guide.nameEn, country: guide.countryEn, fact: guide.factEn };
}

// Coordinates mark a representative waterfront for each playable port, in decimal degrees.
function port(
  code: string,
  name: [string, string, string, string],
  country: [string, string, string, string],
  fact: [string, string, string, string],
): PortGuide {
  return {
    code,
    name: name[0], nameEn: name[1], nameKo: name[2], nameZh: name[3],
    country: country[0], countryEn: country[1], countryKo: country[2], countryZh: country[3],
    ...PORT_COORDINATES[code],
    fact: fact[0], factEn: fact[1], factKo: fact[2], factZh: fact[3],
  };
}

const harbors = [
  port('SGSIN', ['Singapore', 'Singapore', '싱가포르', '新加坡'], ['Singapore', 'Singapore', '싱가포르', '新加坡'], [
    'Eo biển Singapore nối eo biển Malacca với Biển Đông, trên tuyến tàu giữa Ấn Độ Dương và Thái Bình Dương.',
    'The Singapore Strait links the Strait of Malacca to the South China Sea along the main Indian–Pacific shipping lane.',
    '싱가포르 해협은 말라카 해협과 남중국해를 잇는 인도양–태평양 핵심 해운 관문입니다.',
    '新加坡海峡连接马六甲海峡与南海，是印度洋与太平洋之间的核心航运枢纽。',
  ]),
  port('VNSGN', ['Cát Lái', 'Cat Lai', '깟라이', '吉莱港'], ['Việt Nam', 'Vietnam', '베트남', '越南'], [
    'Cát Lái nằm bên sông Đồng Nai. Các sà lan đưa container từ nhiều bến sông đến cảng.',
    'Cat Lai sits along the Dong Nai River, where barges shuttle containers from inland river terminals.',
    '깟라이 항은 동나이강 변에 위치하며 내륙 터미널에서 바지선으로 컨테이너가 모입니다.',
    '吉莱港位于同奈河畔，驳船从内河码头将集装箱源源不断地转运至此。',
  ]),
  port('VNVUT', ['Cái Mép', 'Cai Mep', '까이멥', '盖梅港'], ['Việt Nam', 'Vietnam', '베트남', '越南'], [
    'Cụm cảng nước sâu Cái Mép – Thị Vải đón tàu container lớn đi thẳng từ Việt Nam sang các châu lục khác.',
    'The Cai Mep – Thi Vai deep-water complex accommodates ultra-large vessels sailing direct to Europe and the Americas.',
    '까이멥–티바이 심수항은 초대형 컨테이너선이 유럽과 미주로 직항하는 베트남 관문입니다.',
    '盖梅—施威深水港群可接靠超大型集装箱船，直航欧美主要港口。',
  ]),
  port('THLCH', ['Laem Chabang', 'Laem Chabang', '램차방', '林查班港'], ['Thái Lan', 'Thailand', '태국', '泰国'], [
    'Laem Chabang nằm bên vịnh Thái Lan. Ô tô xuất khẩu có thể chạy thẳng lên tàu qua cầu dẫn.',
    'Laem Chabang sits on the Gulf of Thailand and serves as Thailand’s main deep-sea container and Ro-Ro gateway.',
    '램차방 항은 태국만에 위치한 태국 최대의 심해 컨테이너 및 자동차 수출 관문입니다.',
    '林查班港坐落于泰国湾，是泰国最主要的深水集装箱与滚装船出海口。',
  ]),
  port('AEJEA', ['Jebel Ali', 'Jebel Ali', '제벨 알리', '杰贝阿里港'], ['UAE', 'UAE', 'UAE', '阿联酋'], [
    'Jebel Ali là cảng nhân tạo ở phía tây nam Dubai, bên bờ vịnh Ba Tư.',
    'Jebel Ali is the largest man-made harbor in the Middle East, southwest of Dubai on the Persian Gulf.',
    '제벨 알리는 두바이 남서쪽 페르시아만에 건설된 중동 최대의 인공 항만입니다.',
    '杰贝阿里港位于迪拜西南方的波斯湾沿岸，是中东地区最大的人工深水港。',
  ]),
  port('GRPIR', ['Piraeus', 'Piraeus', '피레우스', '比雷埃夫斯港'], ['Hy Lạp', 'Greece', '그리스', '希腊'], [
    'Piraeus là cửa ngõ đường biển của Athens. Từ đây, phà đưa hành khách đến nhiều đảo trên biển Aegea.',
    'Piraeus is the maritime gateway of Athens, connecting Mediterranean container trades and Aegean ferries.',
    '피레우스는 아테네의 해상 관문으로 지중해 컨테이너 항로와 에게해 페리를 연결합니다.',
    '比雷埃夫斯港是雅典的海上门户，连接地中海集装箱干线与爱琴海航线。',
  ]),
  port('ITGOA', ['Genoa', 'Genoa', '제노바', '热那亚港'], ['Ý', 'Italy', '이탈리아', '意大利'], [
    'Ngọn hải đăng Lanterna đánh dấu lối vào cảng Genoa trên bờ biển Liguria.',
    'The historic Lanterna lighthouse marks the entrance to the Port of Genoa on Italy’s Ligurian coast.',
    '역사적인 란테르나 등대가 이탈리아 리구리아 해안의 제노바 항 입구를 밝힙니다.',
    '历史悠久的兰特纳灯塔矗立在利古里亚海岸，指引船只驶入热那亚港。',
  ]),
  port('ESVLC', ['Valencia', 'Valencia', '발렌시아', '瓦伦西亚港'], ['Tây Ban Nha', 'Spain', '스페인', '西班牙'], [
    'Valencia nhìn ra Địa Trung Hải. Bến du thuyền nằm cạnh khu cảng thương mại của thành phố.',
    'Valencia faces the Mediterranean and is Spain’s busiest container port for Iberian and West Med trade.',
    '발렌시아는 지중해를 마주한 스페인 최대의 컨테이너 무역 허브 항만입니다.',
    '瓦伦西亚港面向地中海，是西班牙最繁忙的西地中海集装箱枢纽港。',
  ]),
  port('DEHAM', ['Hamburg', 'Hamburg', '함부르크', '汉堡港'], ['Đức', 'Germany', '독일', '德国'], [
    'Hamburg nằm sâu trong đất liền. Tàu biển đi theo sông Elbe để đến thành phố từ Biển Bắc.',
    'Hamburg is an inland tidal port reached by ocean vessels sailing up the Elbe River from the North Sea.',
    '함부르크는 북해에서 엘베강을 따라 내륙으로 진입하는 독일 대표 관문 항구입니다.',
    '汉堡港位于内陆，远洋货轮需从北海沿易北河逆流而上抵达港区。',
  ]),
  port('NLRTM', ['Rotterdam', 'Rotterdam', '로테르담', '鹿特丹港'], ['Hà Lan', 'Netherlands', '네덜란드', '荷兰'], [
    'Rotterdam nằm ở vùng châu thổ Rhine – Meuse, nơi hàng hóa chuyển từ tàu biển sang sà lan đi sâu vào châu Âu.',
    'Rotterdam sits on the Rhine–Meuse delta, transferring ocean cargo onto barges bound deep into Europe.',
    '로테르담은 라인–뫼즈 삼각주에 위치해 해상 화물을 유럽 내륙 바지선으로 연결합니다.',
    '鹿特丹港坐落于莱茵—马斯河三角洲，将远洋货物转运至欧洲内陆水网。',
  ]),
  port('KRPUS', ['Busan', 'Busan', '부산', '釜山港'], ['Hàn Quốc', 'South Korea', '대한민국', '韩国'], [
    'Busan nằm ở góc đông nam bán đảo Triều Tiên, bên eo biển ngăn cách Hàn Quốc với Nhật Bản.',
    'Busan sits at the southeastern tip of the Korean Peninsula, a premier Northeast Asian transshipment hub.',
    '부산항은 한반도 동남단에 위치한 동북아시아 최고의 환적 허브 항만입니다.',
    '釜山港位于朝鲜半岛东南端，是东北亚最重要的集装箱中转枢纽。',
  ]),
  port('CNYTN', ['Yantian', 'Yantian', '옌톈', '盐田港'], ['Trung Quốc', 'China', '중국', '中国'], [
    'Yantian là cảng nước sâu ở phía đông Thâm Quyến, bên vịnh Đại Bằng và dưới chân những sườn núi ven biển.',
    'Yantian is a deep-water port east of Shenzhen on Dapeng Bay, backed by coastal mountains.',
    '옌톈항은 선전 동쪽 다펑만에 위치한 천연 심수 컨테이너 항만입니다.',
    '盐田港位于深圳东部大鹏湾畔，背靠群山，是华南重要的天然深水良港。',
  ]),
  port('USOAK', ['Oakland', 'Oakland', '오클랜드', '奥克兰港'], ['Hoa Kỳ', 'USA', '미국', '美国'], [
    'Oakland nằm ở bờ đông vịnh San Francisco. Tàu đi dưới cầu Cổng Vàng để ra Thái Bình Dương.',
    'Oakland sits on the eastern shore of San Francisco Bay; vessels sail beneath the Golden Gate to the Pacific.',
    '오클랜드 항은 샌프란시스코만 동쪽에 위치하며 금문교 아래를 지나 태평양으로 출항합니다.',
    '奥克兰港位于旧金山湾东岸，货轮穿过金门大桥即可驶向太平洋。',
  ]),
  port('USLAX', ['Los Angeles', 'Los Angeles', '로스앤젤레스', '洛杉矶港'], ['Hoa Kỳ', 'USA', '미국', '美国'], [
    'Cảng nằm ở vịnh San Pedro. Hải đăng Angels Gate ở cuối đê chắn sóng dẫn tàu vào cảng.',
    'Located in San Pedro Bay, the Port of Los Angeles is guided by the Angels Gate Lighthouse at the breakwater.',
    '산페드로만에 자리한 로스앤젤레스 항은 엔젤스 게이트 등대가 입항을 안내합니다.',
    '洛杉矶港坐落于圣佩德罗湾，防波堤尽头的天使之门灯塔引导船只进港。',
  ]),
  port('USSAV', ['Savannah', 'Savannah', '서배너', '萨凡纳港'], ['Hoa Kỳ', 'USA', '미국', '美国'], [
    'Các bến cảng Savannah nằm dọc dòng sông cùng tên. Tàu xuôi sông để ra Đại Tây Dương.',
    'Savannah’s container terminals line the Savannah River, linking the US Southeast to the Atlantic Ocean.',
    '서배너 터미널은 서배너강을 따라 조성되어 미국 남동부와 대서양을 연결합니다.',
    '萨凡纳港码头沿萨凡纳河分布，将美国东南部与大西洋航线紧密相连。',
  ]),
  port('BRSSZ', ['Santos', 'Santos', '산투스', '桑托斯港'], ['Brazil', 'Brazil', '브라질', '巴西'], [
    'Santos nằm trên bờ Đại Tây Dương. Cảng từng là cửa ngõ xuất khẩu cà phê từ vùng trồng trọt của São Paulo.',
    'Santos sits on Brazil’s Atlantic coast and is Latin America’s busiest container port, gateway to São Paulo.',
    '산투스 항은 브라질 대서양 연안에 위치한 중남미 최대의 컨테이너 항만입니다.',
    '桑托斯港位于巴西大西洋沿岸，是拉丁美洲最繁忙的集装箱港与圣保罗门户。',
  ]),
  port('HKHKG', ['Hồng Kông', 'Hong Kong', '홍콩', '香港'], ['Trung Quốc', 'China', '중국', '中国'], [
    'Các bến container Kwai Tsing nằm ở phía tây cảng Victoria, trên đường ra Biển Đông.',
    'The Kwai Tsing container terminals sit west of Victoria Harbour on the approach to the South China Sea.',
    '콰이칭 컨테이너 터미널은 빅토리아 항 서쪽에 위치해 남중국해 항로로 이어집니다.',
    '葵青货柜码头位于维多利亚港西侧，是通往南海的国际航运枢纽。',
  ]),
  port('JPTYO', ['Tokyo', 'Tokyo', '도쿄', '东京港'], ['Nhật Bản', 'Japan', '일본', '日本'], [
    'Cảng Tokyo nằm ở đầu phía bắc vịnh Tokyo. Tàu xuôi vịnh rồi đi qua thủy đạo Uraga để ra Thái Bình Dương.',
    'The Port of Tokyo sits at the northern head of Tokyo Bay, opening to the Pacific via the Uraga Channel.',
    '도쿄항은 도쿄만 북단에 위치하며 우라가 수로를 거쳐 태평양으로 연결됩니다.',
    '东京港位于东京湾北端，船只经浦贺水道驶出即可进入太平洋。',
  ]),
];

export const portGuide: Readonly<Record<string, PortGuide>> = Object.fromEntries(harbors.map(entry => [entry.code, entry]));
