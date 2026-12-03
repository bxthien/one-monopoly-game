import type { LocaleData } from './types.js';

export const ko: LocaleData = {
  "meta": {
    "pageTitle": "ONE 모노폴리 — Ocean Network Express 보드게임",
    "numberLocale": "ko-KR"
  },
  "errors": {
    "cannotCreateRoom": "방을 만들 수 없습니다!",
    "cannotJoinRoom": "방에 참가할 수 없습니다!",
    "notConnected": "게임 방에 연결되지 않았습니다.",
    "startTimeout": "게임 시작 확인을 받지 못했습니다.",
    "actionTimeout": "게임 방에서 응답을 받지 못했습니다.",
    "actionFailed": "작업을 완료하지 못했습니다."
  },
  "reactions": {
    "🚢": "선박",
    "📦": "화물",
    "💸": "지출",
    "👏": "박수",
    "🔥": "불꽃",
    "🛟": "구명부환"
  },
  "compass": {
    "0": "동쪽",
    "90": "남쪽",
    "180": "서쪽",
    "270": "북쪽"
  },
  "bots": {
    "firstMate": "AI 1등 항해사",
    "navigator": "AI 항해사",
    "commodore": "AI 제독",
    "emptyFleet": "공컨 선대",
    "coastalCarrier": "연안 선사"
  },
  "specialTiles": {
    "GO": "싱가포르 허브 (출발)",
    "CUSTOMS_HOLD": "세관 검사소",
    "FREE_ANCHOR": "수에즈 & 파나마 운하",
    "CANAL": "수에즈 & 파나마 운하",
    "GO_TO_HOLD": "세관 억류 이동",
    "MARKET-1": "해운 시장",
    "MARKET-2": "해운 시장",
    "OPS-1": "운항 & 사건",
    "OPS-2": "운항 & 사건",
    "CARBON-TAX": "탄소 배출세",
    "ONE-QUOTE": "ONE QUOTE 플랫폼",
    "ECO-CALC": "ONE Eco Calculator",
    "VSS": "VSS 서비스 노선",
    "MD2": "MD2 서비스 노선",
    "FE2": "FE2 서비스 노선",
    "PS3": "PS3 서비스 노선"
  },
  "cards": {
    "MKT-01": {
      "title": "글로벌 운임 급등 (GRI Peak)",
      "description": "글로벌 컨테이너 운임 지수가 사상 최고치를 기록했습니다. 추가 운임 수익 $200M을 획득합니다."
    },
    "MKT-02": {
      "title": "ONE Corp 연말 배당금",
      "description": "ONE의 영업이익이 목표를 초과 달성했습니다. 배당금 $100M을 수령합니다."
    },
    "MKT-03": {
      "title": "USD/JPY 환율 변동",
      "description": "용선 계약에 유리한 환율이 적용되었습니다. $50M을 획득합니다."
    },
    "MKT-04": {
      "title": "싱가포르 긴급 직항",
      "description": "싱가포르 글로벌 허브로 긴급 배치됩니다. 출발지(GO)로 이동해 $200M을 수령하세요."
    },
    "MKT-05": {
      "title": "아시아–유럽 항로 시찰",
      "description": "로테르담항(NLRTM · 15번 칸)으로 직행합니다. 출발지를 지나면 $200M을 받습니다."
    },
    "MKT-06": {
      "title": "공컨테이너 회수 비용",
      "description": "내륙 기지의 공컨테이너 부족으로 재배치가 필요합니다. 물류비 $150M을 납부하세요."
    },
    "MKT-07": {
      "title": "친환경 해운 기금 기부",
      "description": "ONE 탄소 저감 및 탈탄소 프로그램에 $50M을 기부합니다."
    },
    "MKT-08": {
      "title": "친환경 항만 기준 심사비",
      "description": "터미널 유지보수: 컨테이너 로트당 $25M, ONE Innovation 초대형선당 $100M을 납부하세요."
    },
    "MKT-09": {
      "title": "THE Alliance 협력 협정",
      "description": "얼라이언스 파트너사가 공용 터미널 비용을 정산합니다. 모든 플레이어로부터 $50M씩 수령합니다."
    },
    "MKT-10": {
      "title": "수출입안전관리우수업체(AEO) 패스",
      "description": "우선 통관 패스입니다. 보관했다가 세관 억류 시 무료로 탈출하거나 거래할 수 있습니다."
    },
    "OPS-01": {
      "title": "수에즈 운하 긴급 정체",
      "description": "해사 당국이 항로 정체를 보고했습니다. 수에즈·파나마 운하 통항(16번 칸)으로 우회합니다."
    },
    "OPS-02": {
      "title": "돌발 외해 폭풍",
      "description": "$25M으로 예인선을 호출해 위치를 유지하거나, 3칸 표류 후퇴하여 도착지를 정산하세요."
    },
    "OPS-03": {
      "title": "컨테이너 총중량(VGM) 위반 의심",
      "description": "항만 당국이 검사를 위해 선박 억류를 명령했습니다. 출발지를 거치지 않고 세관 억류(8번 칸)로 이동합니다."
    },
    "OPS-04": {
      "title": "그린 레인 특별 통관 패스",
      "description": "세관 검사가 면제됩니다. 보관했다가 언제든 수수료 없이 세관 억류에서 벗어날 수 있습니다."
    },
    "OPS-05": {
      "title": "해상 수색·구조 보조금",
      "description": "외해 긴급 예인 구조 임무를 완수했습니다. 해상 보조금 $100M을 수령합니다."
    },
    "OPS-06": {
      "title": "기함 주기관 오버홀 비용",
      "description": "추진축과 주 터보차저 정기 정비 비용으로 $100M을 납부합니다."
    },
    "OPS-07": {
      "title": "항만 하역 노조 파업",
      "description": "긴급 야간 작업 및 장치장 보상비: 각 경쟁 플레이어에게 $50M씩 지급합니다."
    },
    "OPS-08": {
      "title": "안벽 갠트리 크레인 업그레이드",
      "description": "정기 장비 개량: 보유 중인 컨테이너 로트당 $40M, ONE Innovation 초대형선당 $115M을 납부하세요."
    },
    "OPS-09": {
      "title": "해상 적하보험 보상금 수령",
      "description": "냉동 컨테이너 장비 손상에 대한 보험금이 정산되었습니다. $150M을 수령합니다."
    },
    "OPS-10": {
      "title": "정시 배송 우수 보너스",
      "description": "분기 운항 정시율 글로벌 1위를 달성했습니다. 포상금 $50M을 수령합니다."
    }
  },
  "missions": {
    "items": {
      "MISSION-1": {
        "title": "베트남–미주 가교",
        "description": "까이멥항(VNCMP), 로스앤젤레스항(USLAX), PS3 노선을 동시에 보유하세요."
      },
      "MISSION-2": {
        "title": "일본–싱가포르 유산",
        "description": "도쿄 기함 허브(JPTYO), 부산항(KRPUS), 그리고 ONE Innovation 초대형선(Lv.5) 1곳을 보유하세요."
      },
      "MISSION-3": {
        "title": "디지털 & 친환경 선구자",
        "description": "ONE QUOTE, ONE Eco Calculator 및 친환경 선대 배지 1개 이상을 보유하세요."
      },
      "MISSION-4": {
        "title": "글로벌 핵심 노선 제왕",
        "description": "4대 글로벌 서비스 노선(VSS, MD2, FE2, PS3) 중 3개 이상을 보유하세요."
      },
      "MISSION-5": {
        "title": "아시아 초고속 물류축",
        "description": "아시아 역내 항로(깟라이, 까이멥) 전체와 VSS 서비스 노선을 보유하세요."
      }
    },
    "objectives": {
      "innovation": "ONE Innovation 초대형선 (Lv.5)",
      "green-fleet": "친환경 선대 배지"
    }
  },
  "tradeRestrictions": {
    "Ván chơi không còn nhận giao dịch.": "이 게임에서는 더 이상 거래할 수 없습니다.",
    "Bạn không thể giao dịch trong ván này.": "현재 게임에서 거래할 수 없습니다.",
    "Bạn cần ít nhất $1M để đề nghị mua.": "제안하려면 최소 $1M이 필요합니다.",
    "Tài sản không hợp lệ.": "유효하지 않은 자산입니다.",
    "Chỉ có thể đề nghị mua tài sản thuộc sở hữu của thuyền trưởng khác.": "다른 선장이 소유한 자산에만 제안할 수 있습니다.",
    "Bạn đang sở hữu tài sản này.": "이미 보유 중인 자산입니다.",
    "Chủ sở hữu không thể giao dịch.": "소유자가 현재 거래할 수 없습니다.",
    "Tài sản đang được thế chấp.": "현재 저당 설정된 자산입니다.",
    "Tài sản đang có thỏa thuận chia sẻ chỗ.": "선복 공유 협정이 활성화된 자산입니다.",
    "Cần bán hết công trình trong nhóm cảng trước khi giao dịch.": "거래 전에 해당 항만 그룹의 컨테이너를 모두 매각해야 합니다."
  },
  "serverReasons": {
    "Thuê tàu kéo trong bão": "폭풍 예인선 호출",
    "Phí hoa tiêu Kênh Đào (Tăng tốc)": "운하 도선료 (전속 재굴림)",
    "Phí hoa tiêu Kênh Đào (Chuyển luồng)": "운하 도선료 (급행 통항)",
    "Đi qua Singapore Global Hub": "싱가포르 글로벌 허브 통과",
    "Sở hữu Huy hiệu Tàu Nhiên Liệu Xanh (Green Fuel Ready)": "친환경 선대 배지 탄소세 면제",
    "Thẻ bài thưởng tiền": "이벤트 카드 보너스",
    "Thẻ bài phạt tiền": "이벤트 카드 벌금",
    "Bảo trì Lô container / Siêu tàu ONE Innovation": "컨테이너 / ONE Innovation 정비비",
    "Thu phí liên minh từ đối thủ": "얼라이언스 공용비 수령",
    "Hỗ trợ đình công cho người chơi khác": "파업 보상금 지급",
    "Nộp phí thông quan tự nguyện": "세관 통관 수수료 납부",
    "Đổ đôi 3 lần liên tiếp": "3연속 더블",
    "Vi phạm quy định kiểm hóa": "세관 검사 억류",
    "Rơi vào ô Giữ tàu kiểm hóa": "세관 억류 칸 도착",
    "Nghi vấn vi phạm VGM": "VGM 총중량 위반 의심",
    "Phí lưu bãi (Demurrage)": "체선료",
    "Thuế phát thải Carbon": "탄소 배출세"
  },
  "continents": [
    [
      "북아메리카",
      -105,
      49
    ],
    [
      "남아메리카",
      -60,
      -15
    ],
    [
      "유럽",
      23,
      54
    ],
    [
      "아프리카",
      18,
      7
    ],
    [
      "아시아",
      85,
      46
    ],
    [
      "오세아니아",
      135,
      -25
    ]
  ],
  "countries": [
    [
      "베트남",
      107.8,
      14.5
    ],
    [
      "태국",
      101,
      16
    ],
    [
      "캄보디아",
      104.7,
      12.6
    ],
    [
      "말레이시아",
      102.6,
      4.3
    ],
    [
      "인도네시아",
      113,
      -7.3
    ],
    [
      "중국",
      111,
      30
    ],
    [
      "일본",
      139.1,
      37.7
    ],
    [
      "대한민국",
      127.8,
      36.5
    ],
    [
      "필리핀",
      122.1,
      12.8
    ],
    [
      "인도",
      77.2,
      22.3
    ],
    [
      "파키스탄",
      68.8,
      28.6
    ],
    [
      "오만",
      56.4,
      20.4
    ],
    [
      "UAE",
      54.1,
      23.8
    ],
    [
      "사우디아라비아",
      44.4,
      24.3
    ],
    [
      "이란",
      53.2,
      32.6
    ],
    [
      "스페인",
      -3.9,
      40.4
    ],
    [
      "프랑스",
      2,
      46.7
    ],
    [
      "이탈리아",
      12.7,
      43
    ],
    [
      "독일",
      10.6,
      51.2
    ],
    [
      "영국",
      -1.8,
      53.1
    ],
    [
      "폴란드",
      19.3,
      52.1
    ],
    [
      "네덜란드",
      5.5,
      52.3
    ],
    [
      "스웨덴",
      15.5,
      60.2
    ],
    [
      "그리스",
      22.1,
      39.8
    ],
    [
      "튀르키예",
      34.5,
      39.1
    ],
    [
      "이집트",
      29.6,
      26.6
    ],
    [
      "알제리",
      3.3,
      28.4
    ],
    [
      "미국",
      -100,
      38.5
    ],
    [
      "캐나다",
      -104,
      55.4
    ],
    [
      "멕시코",
      -103,
      24.2
    ],
    [
      "브라질",
      -51.5,
      -14.3
    ],
    [
      "아르헨티나",
      -64.3,
      -35.7
    ],
    [
      "칠레",
      -71,
      -32.8
    ],
    [
      "페루",
      -74.4,
      -9.2
    ],
    [
      "콜롬비아",
      -73.1,
      5
    ],
    [
      "파나마",
      -80.6,
      8.4
    ],
    [
      "호주",
      134.3,
      -25.5
    ]
  ],
  "common": {
    "appName": "ONE Monopoly",
    "online": "연결됨",
    "connecting": "연결 중...",
    "room": "방",
    "logs": "기록",
    "operationLog": "운항 기록",
    "emptyLog": "새 항해가 시작되었습니다.",
    "leaveRoom": "방 나가기",
    "close": "닫기",
    "you": "나",
    "bankrupt": "파산",
    "turnOf": "의 차례",
    "yourTurn": "내 차례",
    "round": "라운드",
    "weatherClear": "맑음",
    "weatherStorm": "폭풍",
    "view2d": "2D",
    "view3d": "3D",
    "shipPosition": "선박 위치",
    "chartHeading": "해도",
    "fleet": "선단",
    "balance": "잔액",
    "customsPass": "통관 패스",
    "passCount": "{{count}}장",
    "none": "없음",
    "doubleRoll": "더블 {{d1}}–{{d2}}",
    "doubleRollHint": "한 번 더 굴리기",
    "sky_dawn": "새벽",
    "sky_day": "정오",
    "sky_dusk": "황혼",
    "sky_moonrise": "월출",
    "sky_midnight": "자정",
    "sky_moonset": "월몰",
    "stormTag": " · 폭풍"
  },
  "lobby": {
    "title": "Ocean Network Express",
    "subtitle": "글로벌 해상 물류 보드게임",
    "createNew": "새 방 만들기",
    "joinByCode": "코드로 참가",
    "captainName": "선장 이름 (최대 7자)",
    "captainPlaceholder": "선장 이름...",
    "roomCode": "방 코드",
    "roomCodePlaceholder": "예: ONE-8888",
    "selectToken": "선박 말 선택",
    "rotateHint": "드래그하거나 방향키로 회전하세요.",
    "createButton": "방 만들기",
    "joinButton": "방 참가",
    "roomTitle": "선단 대기실",
    "roomCodeLabel": "방 코드:",
    "copyCode": "복사",
    "copied": "복사됨!",
    "vesselsInRoom": "정박 중인 선박",
    "ready": "준비 완료",
    "notReady": "대기 중",
    "readyButton": "준비 완료",
    "unreadyButton": "준비 취소",
    "startButton": "항해 시작",
    "minPlayersHint": "출항하려면 최소 2명이 필요합니다.",
    "leaveButton": "선단 나가기"
  },
  "actions": {
    "rolling": "주사위 굴리는 중...",
    "moving": "목적지 항구로 항해 중...",
    "rollDice": "주사위 굴리기",
    "endTurn": "턴 종료",
    "buyPortTitle": "항구 투자 결정",
    "buyPortPrompt": "주인이 없는 {{name}} 항구에 입항했습니다.",
    "price": "가격:",
    "buyPortButton": "항구 매입 (${{price}}M)",
    "skipBuyButton": "매입 건너뛰기",
    "takeoverTitle": "항구 인수 제안",
    "takeoverPrompt": "{{owner}} 소유의 {{name}} 항구를 인수할 수 있습니다.",
    "takeoverPrice": "인수가 (1.3배):",
    "takeoverButton": "항구 인수 (${{price}}M)",
    "skipTakeoverButton": "인수 거절",
    "upgradeContainer": "컨테이너 증설 (${{cost}}M)",
    "upgradeGreenFleet": "친환경 선단 업그레이드 (${{cost}}M)",
    "inCustomsHold": "세관 검사 구역 억류 중",
    "holdTurnsRemaining": "세관 검사 대기 중. 남은 턴: {{turns}}",
    "payHoldFine": "통관 수수료 납부 ($150M)",
    "useCustomsPass": "통관 패스 사용 (무료)",
    "rollForDoubles": "더블 굴려 탈출",
    "debtTitle": "부채 상환 필요",
    "debtPrompt": "{{creditor}}에게 ${{amount}}M의 부채가 있습니다. 자산을 정리해 상환하세요.",
    "settleDebt": "부채 상환 (${{amount}}M)",
    "declareBankruptcy": "파산 선언",
    "slotCharterTitle": "선복 공유 제안: \"AS ONE, WE CAN\"",
    "slotCharterPrompt": "{{requester}}님이 {{port}}에서 50% 운임(${{rent}}M)으로 선복 공유를 제안했습니다.",
    "acceptCharter": "동맹 수락 (50/50)",
    "declineCharter": "거절 (100% 징수)",
    "awaitingCharterResponse": "항구 소유자의 선복 공유 응답을 기다리는 중..."
  },
  "canal": {
    "title": "수에즈 · 파나마 운하 통과",
    "subtitle": "글로벌 해상 고속 항로",
    "prompt": "국제 운하 구역에 진입했습니다. 항해 경로를 선택하세요:",
    "transitTitle": "핵심 항로 또는 보유 항구로 급행 이동",
    "transitDesc": "도선료 ${{fee}}M를 지불하고 원하는 항로로 직항합니다.",
    "selectDestination": "목적지 항구 선택:",
    "transitButton": "운하 직항 (${{fee}}M)",
    "rollAgainTitle": "전속 전진 (주사위 한 번 더)",
    "rollAgainDesc": "도선료 ${{fee}}M를 지불하고 즉시 주사위를 한 번 더 굴립니다.",
    "rollAgainButton": "전속 전진 (${{fee}}M)",
    "skipTitle": "안전 정박",
    "skipDesc": "운하 항구에 안전하게 정박하고 턴을 마칩니다 (무료).",
    "skipButton": "통과 건너뛰기 ($0M)",
    "waitingOther": "상대 선장이 운하 경로를 선택 중입니다...",
    "serviceLineTag": "핵심 항로",
    "ownedPortTag": "내 항구"
  },
  "storm": {
    "title": "돌발 해상 폭풍",
    "actionTitle": "해상 폭풍 대응",
    "prompt": "강풍이 항로를 덮쳤습니다. 비상 대응을 선택하세요:",
    "hireTug": "예인선 호출 (${{fee}}M)",
    "hireTugDesc": "현재 위치에 안전하게 선박을 고정합니다.",
    "hireTugDescOk": "현재 칸에 선박을 고정합니다.",
    "hireTugDescShort": "잔액 ${{balance}}M, 예인선 비용이 부족합니다.",
    "drift": "폭풍 표류 ({{steps}}칸 후퇴)",
    "driftDesc": "3칸 뒤로 표류한 뒤 도착 칸을 처리합니다.",
    "driftChoice": "표류 · {{steps}}칸 후퇴",
    "driftTimeoutHint": "시간 초과 시 자동으로 후퇴 표류합니다.",
    "waitingOther": "상대 선장이 폭풍 대응을 선택 중입니다...",
    "waitingDrift": "{{name}}님이 폭풍 대응을 선택 중입니다. 표류 시 {{steps}}칸 뒤인 {{dest}}(으)로 이동합니다.",
    "canBuyNotice": "${{price}}M에 매입 가능",
    "cannotBuyNotice": "매입가 ${{price}}M · 잔액 부족",
    "mortgagedArrival": "통행료 $0M · 저당 잡힌 항구",
    "ownPortArrival": "통행료 $0M · 내 항구",
    "ownPortArrivalOther": "통행료 $0M · {{name}} 소유 항구",
    "tariffArrival": "통행료: ${{rent}}M"
  },
  "property": {
    "modalTitle": "항구 및 인프라 정보",
    "closeAria": "항구 상세 닫기",
    "owner": "소유자",
    "unowned": "미소유 항구",
    "unclaimed": "소유자 없음",
    "purchasePrice": "매입가",
    "status": "상태",
    "currentTariff": "현재 통행료",
    "diceTariff": "주사위 운임",
    "listedRent": "현재 통행료",
    "diceRent": "운임 배수",
    "mortgaged": "저당됨",
    "monopolyMultiplier": "노선 독점 완성 — 기본 운임 2배",
    "greenFleetBadge": "친환경 선단 (Green Fuel Ready)",
    "greenFleetNote": "탄소세 면제 + ESG 보너스 ${{bonus}}M",
    "slotCharterBadge": "선복 공유 활성화 (50/50)",
    "slotCharterNote": "다음 입항 시 {{partner}}님과 운임을 절반씩 나눕니다.",
    "slotCharterShareNote": "다음 입항 시 {{owner}}님과 {{partner}}님이 운임을 50/50 분배합니다.",
    "rentSchedule": "운임표",
    "serviceLineSchedule": "핵심 항로 운임표",
    "baseRent": "기본 항만료",
    "fullGroupUnimproved": "노선 독점 (미증설)",
    "activeMonopolyTag": "✨ 적용 중 (x2)",
    "containerLevel1": "마젠타 컨테이너 1단계",
    "containerLevel2": "마젠타 컨테이너 2단계",
    "containerLevel3": "마젠타 컨테이너 3단계",
    "containerLevel4": "마젠타 컨테이너 4단계",
    "megaTerminal": "ONE Innovation 초대형선 (24K TEU)",
    "service1": "1개 항로 보유",
    "service2": "2개 항로 보유",
    "service3": "3개 항로 보유",
    "service4": "4개 글로벌 항로 전체 보유",
    "infra1": "디지털 플랫폼 1개 보유",
    "infra2": "디지털 플랫폼 2개 모두 보유",
    "infraMultiplier1": "주사위 합 × 4",
    "infraMultiplier2": "주사위 합 × 10",
    "buildContainer": "컨테이너 증설 (${{cost}}M)",
    "upgradeTerminal": "ONE Innovation 업그레이드",
    "upgradeLot": "컨테이너 증설 (-${{cost}}M)",
    "sellContainer": "컨테이너 매각 (+${{refund}}M)",
    "sellBtn": "매각 (+${{refund}}M)",
    "mortgagePort": "항구 저당 (+${{val}}M)",
    "mortgageBtn": "저당 (+${{val}}M)",
    "unmortgagePort": "저당 해제 (-${{cost}}M)",
    "unmortgageBtn": "저당 해제 (-${{cost}}M)",
    "upgradeGreen": "친환경 선단 업그레이드 (${{cost}}M)",
    "upgradeGreenBtn": "친환경 배지 장착 (-${{cost}}M)",
    "dockRuleFirstVisit": "첫 입항 시 매입만 가능하며, 이후 재입항마다 최대 1회 업그레이드할 수 있습니다.",
    "dockRuleRevisit": "선박이 이 항구에 다시 입항할 때만 업그레이드(1회)할 수 있습니다.",
    "needDockHint": "⚠️ 컨테이너 증설이나 친환경 업그레이드는 해당 항구에 정박 중일 때만 가능합니다."
  },
  "card": {
    "marketKicker": "시장 변동 카드",
    "opsKicker": "운항 및 사고 카드",
    "continueVoyage": "항해 계속 ➔",
    "understood": "확인"
  },
  "mission": {
    "header": "PREMIER ALLIANCE",
    "subHeader": "비밀 전략 계약",
    "hide": "숨기기",
    "view": "보기",
    "reward": "보상:",
    "targets": "달성 목표:",
    "claimButton": "보상 수령 (+${{reward}}M)",
    "checkingContract": "계약 조건 확인 중...",
    "completedTag": "완료됨",
    "specialAssets": "특수 전략 자산",
    "customsClearance": "세관 통관 패스:",
    "hasPasses": "{{count}}장",
    "noPasses": "없음"
  },
  "gameOver": {
    "title": "항해 종료",
    "winnerBadge": "글로벌 물류 챔피언",
    "victoryMsg": "{{name}}님이 모든 경쟁 선사를 제치고 글로벌 해운 네트워크를 제패했습니다!",
    "standings": "최종 선단 순위",
    "playAgain": "다시 하기",
    "championKicker": "ONE 항해 챔피언",
    "championSub": "글로벌 해운 네트워크를 완벽히 장악했습니다!",
    "finalNetWorth": "최종 자산"
  },
  "logs": {
    "diceRolled": "🎲 주사위 {{d1}} + {{d2}} = {{total}}",
    "stormTug": "⚓ 예인선 호출로 위치 유지 (-${{fee}}M)",
    "stormDrift": "🌊 폭풍에 밀려 {{steps}}칸 후퇴",
    "passedGo": "🏁 싱가포르 허브 통과 (+${{reward}}M)",
    "tilePurchased": "🏗️ #{{tileId}} 매입 (-${{price}}M)",
    "takeover": "⚓ {{buyer}}님이 {{prevOwner}}님으로부터 {{tileName}} 인수 (-${{price}}M)!",
    "demurragePaid": "💸 체선료 ${{amount}}M 납부",
    "sentToHold": "⚓ 세관 검사 구역 억류: {{reason}}",
    "releasedFromHold": "🚢 세관 통관 완료",
    "containerBuilt": "📦 컨테이너 {{level}}단계로 업그레이드",
    "containerSold": "💰 컨테이너 매각 (+${{refund}}M)",
    "greenFleetUpgraded": "🌱 친환경 연료 선단 업그레이드",
    "slotCharterAccepted": "🤝 \"As ONE, We Can\": 선복 공유 성사 (운임 50% 할인)",
    "slotCharterRentSplit": "⚓ 항구 소유자 ${{owner}}M, 파트너 ${{split}}M 수령",
    "missionCompleted": "🎯 {{title}} 완료 (+${{reward}}M)!",
    "carbonTaxExempted": "🌱 친환경 선단으로 탄소세 100% 면제",
    "playerBankrupt": "💥 플레이어가 파산을 선언했습니다!",
    "canalTransit": "🚢 {{player}}님이 도선료 ${{fee}}M를 내고 운하로 {{dest}} 직항",
    "canalRollAgain": "⚡ {{player}}님이 도선료 ${{fee}}M를 내고 추가 주사위 굴림",
    "canalSkip": "⚓ {{player}}님이 운하 항구에 안전 정박",
    "unnamedPlayer": "선장",
    "rivalPlayer": "상대"
  },
  "tile": {
    "hold": "HOLD",
    "anchor": "ANCHOR",
    "canal": "운하",
    "toHold": "세관행",
    "mkt": "시장",
    "ops": "운항",
    "carbon": "탄소세",
    "quote": "QUOTE",
    "eco": "ECO",
    "mortgaged": "저당",
    "customsHold": "세관검사",
    "freeAnchor": "정박지",
    "goToHold": "억류",
    "marketCard": "시장",
    "opsCard": "운항",
    "fullRoute": "✨ 독점"
  },
  "quickChats": {
    "charter": "선복 공유(Slot Charter) 어때요?",
    "trade": "이 항구 거래하실래요?",
    "storm": "폭풍 조심하세요!",
    "hurry": "서둘러 주세요!",
    "nice": "멋진 한 수네요!",
    "gg": "좋은 승부였습니다, GG!"
  },
  "tokens": {
    "ONE_APUS": {
      "label": "ONE Apus 컨테이너선",
      "shortName": "APUS",
      "desc": "초대형 컨테이너 선박 (ONE 마젠타)"
    },
    "ONE_MAGENTA": {
      "label": "ONE 마젠타 기함",
      "shortName": "마젠타",
      "desc": "ONE 대표 기함 컨테이너선 (마젠타)"
    },
    "GANTRY_CRANE": {
      "label": "항만 갠트리 크레인",
      "shortName": "크레인",
      "desc": "부두 컨테이너 하역 크레인 (앰버 골드)"
    },
    "CONTAINER_TRUCK": {
      "label": "ONE 컨테이너 트럭",
      "shortName": "트럭",
      "desc": "복합 운송 컨테이너 트랙터 (마린 블루)"
    },
    "FREIGHT_TRAIN": {
      "label": "복합 화물 열차",
      "shortName": "화물열차",
      "desc": "철도 컨테이너 화물 기관차 (에메랄드 그린)"
    },
    "REEFER_TRUCK": {
      "label": "냉동 콜드체인 트럭",
      "shortName": "냉동차",
      "desc": "온도 제어 냉동 컨테이너 운송 차량 (아틱 시안)"
    },
    "PILOT_BOAT": {
      "label": "항만 도선선",
      "shortName": "도선선",
      "desc": "항로 안내 호위 도선선 (마린 레드)"
    },
    "BUNKER_BARGE": {
      "label": "LNG 벙커링 바지선",
      "shortName": "벙커선",
      "desc": "친환경 LNG 해상 급유 바지선 (바이올렛)"
    },
    "WOODLAND_SPRITE": {
      "label": "숲의 정령",
      "shortName": "정령",
      "desc": "커스텀 숲의 정령 캐릭터 (미리보기)"
    }
  },
  "groups": {
    "INTRA_ASIA": "아시아 역내 항로",
    "MIDDLE_EAST": "아시아–중동 항로",
    "MEDITERRANEAN": "지중해 항로",
    "NORTH_EUROPE": "북유럽 항로",
    "TRANS_PACIFIC_WEST": "태평양 서안 항로",
    "TRANS_PACIFIC_EAST": "태평양 동안 항로",
    "LATIN_AMERICA": "미주 항로 (미국 동부·남미)",
    "GLOBAL_HUB": "글로벌 플래그십 허브"
  },
  "sides": {
    "1": "1번 라인 (아시아–중동)",
    "2": "2번 라인 (지중해–북유럽)",
    "3": "3번 라인 (태평양 횡단)",
    "4": "4번 라인 (미주–글로벌 허브)"
  },
  "rivals": {
    "standard": {
      "name": "AI 일등항해사 (봇)",
      "shortName": "일등항해사",
      "description": "고운임 항차를 노리고 입찰 계약 경쟁에 집중합니다."
    },
    "equipment": {
      "name": "공컨 선대 (봇)",
      "shortName": "공컨 선대",
      "description": "여유 공컨테이너를 부족 항만으로 재배치하는 데 집중합니다."
    },
    "coastal": {
      "name": "연안 선사 (봇)",
      "shortName": "연안 선사",
      "description": "근거리 항만과 피더 노선을 활용해 빠르게 배송합니다."
    }
  },
  "ports": {
    "SGSIN": {
      "name": "싱가포르",
      "country": "싱가포르",
      "fact": "싱가포르 해협은 말라카 해협과 남중국해를 잇는 인도양–태평양 핵심 해운 관문입니다."
    },
    "VNSGN": {
      "name": "깟라이",
      "country": "베트남",
      "fact": "깟라이 항은 동나이강 변에 위치하며 내륙 터미널에서 바지선으로 컨테이너가 모입니다."
    },
    "VNCMP": {
      "name": "까이멥",
      "country": "베트남",
      "fact": "까이멥–티바이 심수항은 초대형 컨테이너선이 유럽과 미주로 직항하는 베트남 관문입니다."
    },
    "THLCH": {
      "name": "램차방",
      "country": "태국",
      "fact": "램차방 항은 태국만에 위치한 태국 최대의 심해 컨테이너 및 자동차 수출 관문입니다."
    },
    "AEJEA": {
      "name": "제벨 알리",
      "country": "UAE",
      "fact": "제벨 알리는 두바이 남서쪽 페르시아만에 건설된 중동 최대의 인공 항만입니다."
    },
    "GRPIR": {
      "name": "피레우스",
      "country": "그리스",
      "fact": "피레우스는 아테네의 해상 관문으로 지중해 컨테이너 항로와 에게해 페리를 연결합니다."
    },
    "ITGOA": {
      "name": "제노바",
      "country": "이탈리아",
      "fact": "역사적인 란테르나 등대가 이탈리아 리구리아 해안의 제노바 항 입구를 밝힙니다."
    },
    "ESVLC": {
      "name": "발렌시아",
      "country": "스페인",
      "fact": "발렌시아는 지중해를 마주한 스페인 최대의 컨테이너 무역 허브 항만입니다."
    },
    "DEHAM": {
      "name": "함부르크",
      "country": "독일",
      "fact": "함부르크는 북해에서 엘베강을 따라 내륙으로 진입하는 독일 대표 관문 항구입니다."
    },
    "NLRTM": {
      "name": "로테르담",
      "country": "네덜란드",
      "fact": "로테르담은 라인–뫼즈 삼각주에 위치해 해상 화물을 유럽 내륙 바지선으로 연결합니다."
    },
    "KRPUS": {
      "name": "부산",
      "country": "대한민국",
      "fact": "부산항은 한반도 동남단에 위치한 동북아시아 최고의 환적 허브 항만입니다."
    },
    "CNYTN": {
      "name": "옌톈",
      "country": "중국",
      "fact": "옌톈항은 선전 동쪽 다펑만에 위치한 천연 심수 컨테이너 항만입니다."
    },
    "USOAK": {
      "name": "오클랜드",
      "country": "미국",
      "fact": "오클랜드 항은 샌프란시스코만 동쪽에 위치하며 금문교 아래를 지나 태평양으로 출항합니다."
    },
    "USLAX": {
      "name": "로스앤젤레스",
      "country": "미국",
      "fact": "산페드로만에 자리한 로스앤젤레스 항은 엔젤스 게이트 등대가 입항을 안내합니다."
    },
    "USSAV": {
      "name": "서배너",
      "country": "미국",
      "fact": "서배너 터미널은 서배너강을 따라 조성되어 미국 남동부와 대서양을 연결합니다."
    },
    "BRSSZ": {
      "name": "산투스",
      "country": "브라질",
      "fact": "산투스 항은 브라질 대서양 연안에 위치한 중남미 최대의 컨테이너 항만입니다."
    },
    "HKHKG": {
      "name": "홍콩",
      "country": "중국",
      "fact": "콰이칭 컨테이너 터미널은 빅토리아 항 서쪽에 위치해 남중국해 항로로 이어집니다."
    },
    "JPTYO": {
      "name": "도쿄",
      "country": "일본",
      "fact": "도쿄항은 도쿄만 북단에 위치하며 우라가 수로를 거쳐 태평양으로 연결됩니다."
    }
  }
} as const;
