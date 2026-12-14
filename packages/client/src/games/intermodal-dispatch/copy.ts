import type { Language } from '../../i18n/locales/index.js';
const labels = {
  namedPort: '{name} port|cảng {name}|{name}항|{name}港',
  namedStation: '{name} station|ga {name}|{name}역|{name}站',
  guided: 'Guided deliveries|Giao hàng từng bước|단계별 배송|轻松送货',
  manual: 'Advanced dispatch|Điều độ nâng cao|고급 배차|高级调度',
  trips: 'Deliveries|Chuyến đã giao|완료 배송|完成单数',
  earned: 'Total earned|Tổng tiền cước|누적 운임|累计收入',
  consignment: 'Cargo|Hàng cần giao|운송 화물|货物',
  payment: 'Trip reward|Cước chuyến này|이번 운임|本单运费',
  tripNo: 'Delivery|Chuyến hàng|배송|运单',
  collectShort: 'Collect|Lấy hàng|픽업|提货',
  moveShort: 'Ship|Chuyển hàng|운송|运输',
  emptyShort: 'Return empty|Trả vỏ|공컨테이너 반납|还空箱',
  firstPoint: 'Shipper|Kho gửi|출발 창고|发货仓',
  loadPoint: 'Transfer|Điểm xếp hàng|환적지|装载点',
  endPoint: 'Customer|Kho nhận|도착 창고|收货仓',
  depotPoint: 'Empty depot|Bãi vỏ|반납 기지|还箱场',
  pickTitle: 'Collect the cargo|Đến kho lấy hàng|화물 픽업|到仓库提货',
  pickNote:
    'The cargo is ready at {origin}. Send a truck to bring it to {terminal}.|Hàng đã sẵn sàng ở {origin}. Hãy cho xe chở hàng đến {terminal}.|{origin}에 화물이 준비됐어요. 트럭으로 {terminal}까지 옮기세요.|货物已在{origin}备好。派车运到{terminal}。',
  pickButton: 'Send the truck|Cho xe lấy hàng|트럭 보내기|派车提货',
  railTitle: 'Load the train|Xếp hàng lên tàu hỏa|열차에 싣기|装上火车',
  seaTitle: 'Load the ship|Xếp hàng lên tàu biển|배에 싣기|装上货船',
  moveNote:
    'Your container is at {terminal}. Load it here and the crew will deliver it to {destination}.|Container đã đến {terminal}. Bạn cho xếp hàng lên tàu, đội vận chuyển sẽ giao đến {destination}.|컨테이너가 {terminal}에 도착했어요. 실어 주면 운송팀이 {destination}까지 배송해요.|箱子已到{terminal}。装载后车队会把它送到{destination}。',
  railButton: 'Send by train|Cho tàu hỏa chở hàng|열차 출발|发车运货',
  seaButton: 'Send by sea|Cho tàu biển chở hàng|선박 출항|开船运货',
  returnTitle:
    'Bring the empty box back|Đưa vỏ rỗng về bãi|빈 컨테이너 반납|送回空箱',
  returnNote:
    'The customer in {destination} has unloaded the cargo. Return the empty container to {depot} to collect your fee.|Khách ở {destination} đã dỡ hàng. Trả container rỗng về bãi {depot} để nhận tiền cước.|{destination} 고객이 화물을 내렸어요. 빈 컨테이너를 {depot}에 반납하고 운임을 받으세요.|{destination}的客户已卸货。把空箱还到{depot}即可收取运费。',
  returnButton:
    'Return box & collect fee|Trả vỏ và nhận tiền|반납하고 운임 받기|还箱并收款',
  finishTitle: 'Delivery complete|Đã giao xong!|배송 완료|运单完成',
  finishNote:
    'The empty is back at {depot}. Choose the next delivery.|Vỏ rỗng đã về bãi {depot}. Bạn muốn chở chuyến nào tiếp theo?|빈 컨테이너가 {depot}에 돌아왔어요. 다음 배송을 선택하세요.|空箱已回到{depot}。请选择下一单。',
  newArea: 'New region|Vừa mở tuyến|새 지역|解锁地区',
  returnBonus: 'Reuse bonus|Thưởng dùng lại vỏ|재사용 보너스|回用奖励',
  stepLabel: 'Step|Bước|단계|步骤',
  guideMap: 'Delivery route|Hành trình của container|배송 경로|货箱行程',
  startEasy:
    'Play at your own pace. The cargo waits for your next move.|Bạn cứ thong thả. Hàng sẽ chờ đến khi bạn bấm bước tiếp theo.|천천히 하세요. 다음 단계를 누를 때까지 화물이 기다려요.|慢慢来，货物会等到你操作才出发。',

  nodes: 'Stations|Điểm mạng|거점|站点',
  stuff: 'Stuffing and sealing|Đóng hàng và niêm phong|적입 및 봉인|装箱封箱',
  strip: 'Destuffing cargo|Rút hàng tại kho|화물 적출|仓库拆箱',
  unload: 'Unloading at terminal|Dỡ hàng tại terminal|터미널 하역|场站卸载',
  awaitDeparture: 'Awaiting departure|Chờ chuyến khởi hành|출발 대기|等待发运',
  handling: 'Yard handling|Tác nghiệp tại bãi|야드 작업|堆场作业',
  suez: 'Suez Canal|Kênh Suez|수에즈 운하|苏伊士运河',
  eurasia: 'Eurasian rail|Đường sắt Á–Âu|유라시아 철도|亚欧铁路',
  pacific: 'Trans-Pacific|Xuyên Thái Bình Dương|태평양 횡단|跨太平洋',
  doubleStack:
    'Double-stack rail|Đường sắt hai tầng|이단적재 철도|双层集装箱铁路',

  funds: 'Operating funds|Quỹ điều độ|운영 자금|运营资金',
  rep: 'Reputation|Uy tín|평판|信誉',
  clock: 'Simulation clock|Giờ mô phỏng|운영 시각|模拟时间',
  pause: 'Pause|Tạm dừng|일시 정지|暂停',
  back: 'Game hub|Trang trò chơi|게임 허브|游戏大厅',
  queue: 'Booking queue|Danh sách đơn|예약 대기열|订单队列',
  all: 'All|Tất cả|전체|全部',
  offer: 'Open|Chờ nhận|접수 전|待接单',
  active: 'In progress|Đang chạy|진행 중|进行中',
  closed: 'Closed|Đã đóng|완료|已结单',
  recovery: 'Recovery|Thu hồi|회수 중|回收中',
  cancelled: 'Cancelled|Đã hủy|취소됨|已取消',
  domestic: 'Domestic|Nội địa|국내|国内',
  intl: 'International|Quốc tế|국제|国际',
  emotion: 'Patience|Kiên nhẫn|인내심|耐心',
  map: 'Network map|Bản đồ mạng lưới|운송 지도|运输网络',
  regions: 'Regions|Khu vực|지역|区域',
  world: 'Overview|Toàn mạng|전체망|全网',
  VN: 'Vietnam|Việt Nam|베트남|越南',
  CN: 'China|Trung Quốc|중국|中国',
  EU: 'Europe|Châu Âu|유럽|欧洲',
  US: 'Americas|Châu Mỹ|아메리카|美洲',
  Depot: 'Empty depot|Bãi vỏ|공컨테이너 기지|空箱堆场',
  Warehouse: 'Warehouse|Kho hàng|창고|仓库',
  RailStation: 'Rail terminal|Ga hàng hóa|철도 터미널|铁路场站',
  Seaport: 'Seaport|Cảng biển|항구|海港',
  BorderGate: 'Border gate|Cửa khẩu|국경 검문소|口岸',
  Truck: 'Truck|Xe đầu kéo|트럭|卡车',
  Rail: 'Rail|Đường sắt|철도|铁路',
  Vessel: 'Vessel|Tàu biển|선박|海运',
  Barge: 'Barge|Sà lan|바지선|驳船',
  detail: 'Dispatch desk|Bàn điều độ|배차 데스크|调度台',
  route: 'Linehaul route|Tuyến vận tải chính|간선 경로|干线方案',
  pickup: 'Empty pickup|Bãi lấy vỏ|공컨테이너 픽업|提空箱',
  drop: 'Empty return depot|Bãi trả vỏ|공컨테이너 반납|还箱堆场',
  eta: 'Delivery ETA|Dự kiến giao|도착 예정|预计交付',
  deadline: 'Customer deadline|Hạn giao hàng|납기|交付期限',
  freight: 'Freight fee|Cước vận chuyển|운임|运费',
  cost: 'Transport cost|Chi phí vận tải|운송비|运输成本',
  fees: 'Penalties|Phí phạt|벌금|罚金',
  paid: 'Freight received|Cước đã thu|수령 운임|实收运费',
  profit: 'Net result|Lãi ròng|손익|净收益',
  accept: 'Accept & dispatch|Nhận đơn và điều xe|접수 및 배차|接单发车',
  terminal: 'Terminal operations|Điều hành terminal|터미널 작업|场站作业',
  lift: 'Queue crane|Gọi cẩu|크레인 요청|预约吊机',
  express: 'Express crane|Cẩu ưu tiên|우선 하역|优先装卸',
  reassure: 'Reassure customer|Trấn an khách|고객 안심|安抚客户',
  return: 'Return empty|Điều xe trả vỏ|공컨테이너 반납|发车还箱',
  charter: 'Extra charter|Thuê chuyến bổ sung|추가 전세편|加订专班',
  reuse: 'Reuse empty from|Ghép vỏ từ đơn|회수 컨테이너 재사용|套用回程空箱',
  returnOffer:
    'Find matching export|Tìm đơn ghép vỏ|연계 수출 예약|查看配对出口单',
  empty:
    'No bookings in this view.|Chưa có đơn trong mục này.|이 항목에 예약이 없습니다.|此处暂无订单。',
  steps: 'Route legs|Các chặng vận chuyển|운송 단계|运输环节',
  chat: 'Customer & operations log|Tin khách và nhật ký|고객 및 작업 기록|客户与作业记录',
  cutoffTime: 'Loading cut-off|Hạn xếp hàng|반입 마감|截载时间',
  departure: 'Departure|Giờ khởi hành|출발|发车时间',
  yard: 'Units in yard|Container trong bãi|야드 컨테이너|在场箱量',
  p0: 'Empty pickup|Lấy vỏ rỗng|공컨테이너 픽업|提取空箱',
  p1: 'Stuffing & drayage|Đóng hàng và kéo vào bãi|적입 및 단거리 운송|装箱与短驳',
  p2: 'Yard & loading|Vào bãi và xếp tàu|야드 및 선적|进场与装载',
  p3: 'Linehaul & transfers|Vận tải chính và chuyển tải|간선 운송 및 환적|干线运输与中转',
  p4: 'Delivery & empty return|Giao hàng và trả vỏ|배송 및 공컨테이너 반납|交付与还箱',
  received:
    'Please arrange transport before our deadline.|Nhờ bạn thu xếp giao lô hàng đúng hạn.|납기 전에 운송해 주세요.|请安排在期限前交付。',
  accepted:
    'Truck assigned to collect the empty.|Đã điều xe nhận vỏ.|공컨테이너 픽업 배차 완료.|已安排拖车提箱。',
  sealed:
    'Cargo stuffed and seal verified.|Đã đóng hàng và kiểm tra niêm phong.|적입 및 봉인 확인 완료.|已装箱并核验封条。',
  inYard:
    'In the yard. Request a crane before cut-off.|Container đã vào bãi. Hãy gọi cẩu trước hạn.|야드 도착. 마감 전 크레인을 요청하세요.|已进场，请在截载前预约吊机。',
  customs:
    'Inspection or gauge transfer in progress.|Đang kiểm hóa hoặc chuyển khổ đường sắt.|통관 또는 궤간 환적 중.|正在查验或换轨。',
  loaded:
    'Loaded and ready for departure.|Đã xếp xong, chờ khởi hành.|적재 완료, 출발 대기.|装载完毕，等待发运。',
  departed:
    'Linehaul service has departed.|Chuyến vận tải chính đã khởi hành.|간선편 출발.|干线已发运。',
  delivered:
    'Cargo received. Please release the empty.|Đã nhận đủ hàng. Nhờ bạn thu xếp trả vỏ.|화물 수령. 빈 컨테이너를 회수해 주세요.|已收货，请安排还箱。',
  returned:
    'Empty checked in. Freight paid.|Bãi đã nhận vỏ. Khách đã trả cước.|반납 확인. 운임 지급 완료.|空箱已归还，运费已付。',
  anxious:
    'Can you confirm our arrival time?|Bạn xác nhận lại giờ giao giúp tôi nhé?|도착 예정 시각을 알려 주시겠어요?|能确认到货时间吗？',
  frustrated:
    'The delay is costing us. Penalties now apply.|Chậm giao đang gây tổn thất. Chúng tôi bắt đầu tính phạt.|지연으로 비용이 발생해 위약금이 적용됩니다.|延误造成损失，开始计罚。',
  critical:
    'Urgent. Customer patience is below 20%.|Khẩn. Kiên nhẫn của khách còn dưới 20%.|긴급. 고객 인내심 20% 미만.|紧急，客户耐心低于20%。',
  furious:
    'We will cancel unless this moves soon.|Nếu hàng còn đứng yên, chúng tôi sẽ hủy đơn.|더 지연되면 예약을 취소하겠습니다.|若再不发运，我们将取消订单。',
  rolled:
    'Missed cut-off. Cargo rolled to the next service.|Trễ cut-off. Hàng bị chuyển sang chuyến sau.|마감 초과. 다음 편으로 이월.|已错过截载，顺延至下一班。',
  cutoff:
    'Cut-off approaching. Check crane loading.|Sắp đến cut-off. Kiểm tra việc xếp cẩu.|마감 임박. 적재 상태를 확인하세요.|即将截载，请检查装载。',
  cancelledMsg:
    'Booking cancelled. Recover the unit at your expense.|Khách đã hủy. Chi phí thu hồi do bạn chịu.|예약 취소. 자비로 회수합니다.|订单已取消，需自费回收。',
  recovered:
    'Unit recovered at the depot.|Vỏ đã được thu hồi về bãi.|기지 회수 완료.|空箱已回场。',
  priority:
    'Priority crane handling confirmed.|Đã xác nhận cẩu ưu tiên.|우선 하역 승인.|已确认优先装卸。',
  charterMsg:
    'Auxiliary departure reserved.|Đã đặt chuyến bổ sung.|추가편 예약 완료.|已预订加班班次。',
  calmed:
    'Thanks for the update. We can wait a little.|Cảm ơn đã báo. Chúng tôi có thể chờ thêm.|알려 주셔서 감사합니다. 좀 더 기다리겠습니다.|感谢告知，我们可以再等一会儿。',
  reused:
    'Empty matched directly to an export.|Đã ghép vỏ trực tiếp với đơn xuất.|다음 수출 화물로 공컨테이너 연결.|空箱已直接套用于出口单。',
  detention:
    'Empty return exceeded free time.|Đã quá thời gian miễn phí trả vỏ.|공컨테이너 무료 사용 기간 초과.|超出免费用箱期。',
  demurrage:
    'Free yard storage has expired.|Đã hết thời gian miễn lưu bãi.|무료 장치 기간 종료.|已超出免费堆存期。',
  queued:
    'Crane request registered.|Đã đăng ký lệnh cẩu.|크레인 요청 접수.|吊机预约已登记。',
  guide: 'Dispatcher handbook|Sổ tay điều độ|배차 가이드|调度指南',
  guide1:
    'Choose a booking, compare routes and assign an empty. Accepting starts the clock.|Chọn đơn, so tuyến và chọn bãi còn vỏ. Đồng hồ chạy khi bạn nhận đơn.|예약과 경로, 공컨테이너를 고르면 시뮬레이션이 시작됩니다.|选订单、路线和空箱，接单后时钟启动。',
  guide2:
    'At every transfer, queue a crane before cut-off. Customs and other bookings share terminal time. Alerts restore 1× speed.|Mỗi lần chuyển tải, hãy gọi cẩu trước cut-off. Kiểm hóa và các đơn khác cũng cần thời gian tại bãi. Cảnh báo đưa tốc độ về 1×.|환적마다 마감 전 크레인을 요청하세요. 통관과 다른 화물도 시간이 필요하며 경보는 1배속으로 전환합니다.|每次中转都需在截载前约吊机，查验和其他订单也占用时间，报警时恢复1倍速。',
  guide3:
    'After delivery, return the empty or match an export. Close 2, 4 and 6 contracts to unlock China, Europe and the Americas.|Giao hàng xong, hãy trả vỏ hoặc ghép với đơn xuất. Hoàn tất 2, 4 và 6 đơn để mở Trung Quốc, châu Âu và châu Mỹ.|배송 후 반납하거나 수출에 재사용하세요. 2·4·6건 완료 시 중국·유럽·아메리카가 열립니다.|交付后还箱或套用于出口。完成2、4、6单依次解锁中国、欧洲和美洲。',
  next: 'Next region|Khu vực kế tiếp|다음 지역|下一区域',
  complete: 'Contracts closed|Đơn hoàn tất|완료 계약|已完成合同',
  ready:
    'Choose an open booking and dispatch an empty container.|Chọn một đơn chờ nhận và điều xe lấy vỏ.|예약을 선택하고 공컨테이너를 배차하세요.|选择待接订单并派车提取空箱。',
  online: 'Dispatch channel|Kênh điều độ|배차 채널|调度频道',
  selected: 'Selected route|Tuyến đã chọn|선택 경로|所选路线',
  close: 'Close|Đóng|닫기|关闭',
  schedule: 'Timing|Lịch giao|일정|时刻',
  waiting: 'Waiting for crane request|Chờ điều cẩu|크레인 요청 대기|待预约吊机',
  lifting: 'Crane loading|Cẩu đang xếp hàng|하역 중|吊装中',
  locked:
    'Closed contracts required|Số đơn cần hoàn tất|필요 완료 계약|所需完成单数',
  stock: 'Available empties|Vỏ khả dụng|가용 공컨테이너|可用空箱',
  Textiles: 'Textiles|Hàng dệt|섬유|纺织品',
  Produce: 'Fresh produce|Nông sản lạnh|냉장 농산물|生鲜农产',
  Machinery: 'Machinery|Máy móc|기계|机械设备',
  Electronics: 'Electronics|Điện tử|전자 제품|电子产品',
  sea: 'South China Sea|Biển Đông|남중국해|南海',
  load: 'Terminal|Terminal|터미널|场站',
  details: 'Booking details|Chi tiết đơn|예약 상세|订单详情',
  emptyLeg: 'Empty reposition|Chuyển vỏ|공컨테이너 이동|空箱调拨',
  customer: 'Customer|Khách hàng|고객|客户',
  ops: 'Operations|Điều hành|운영|调度',
  now: 'Current operation|Tác nghiệp hiện tại|현재 작업|当前作业',
  waitingReturn:
    'Choose a return depot or match an export.|Chọn bãi trả vỏ hoặc ghép với đơn xuất.|반납 기지를 고르거나 수출 예약에 연결하세요.|选择还箱堆场或配对出口单。',
  recoveryNote:
    'Recovering the container via the shipper and pickup depot.|Đang chuyển container về kho chủ hàng rồi trả lại bãi lấy vỏ.|화주 창고를 거쳐 픽업 기지로 회수 중.|正在经发货仓库将箱子退回提箱堆场。',
  progress: 'Stage|Chặng|단계|阶段',
  units: 'units|vỏ|개|箱',
  overview: 'Network overview|Toàn mạng lưới|네트워크 개요|全网总览',
  corridor: 'Transport corridors|Hành lang vận tải|운송 회랑|运输走廊',
  none: 'No open incidents|Chưa có sự cố|경보 없음|暂无警报',
  congestion:
    'Port gate queue is delaying the truck.|Xe phải xếp hàng tại cổng cảng.|항만 게이트 혼잡으로 지연 중.|港口闸口排队，拖车延误。',
};
export type TextKey = keyof typeof labels;
const languages: Language[] = ['en', 'vi', 'ko', 'zh'];
export function translator(lang: Language) {
  const i = languages.indexOf(lang);
  return (key: TextKey) =>
    labels[key].split('|')[i] ?? labels[key].split('|')[0];
}
export type T = ReturnType<typeof translator>;
