import React, { useId } from 'react';
import { Anchor, BookOpen, Container, Dices, Gavel, Keyboard, Ship, Target, Truck, X } from 'lucide-react';
import { LOGISTICS_DELIVERY_TARGET, LOGISTICS_ROUND_LIMIT } from '@one-monopoly/shared';
import { BoardDialog } from './BoardDialog.js';
import { useI18n } from '../i18n/I18nContext.js';

interface Props {
  mode: 'classic' | 'logistics';
  onClose: () => void;
}

export const ModeGuideModal: React.FC<Props> = ({ mode, onClose }) => {
  const { pick } = useI18n();
  const titleId = useId();
  const isClassic = mode === 'classic';

  return (
    <BoardDialog labelledBy={titleId} onClose={onClose}>
      <div className="chart-dialog-sheet chart-manifest" style={{ maxWidth: '34rem' }}>
        <button
          type="button"
          aria-label={pick({ en: 'Close guide', vi: 'Đóng hướng dẫn', ko: '가이드 닫기', zh: '关闭指南' })}
          onClick={onClose}
          className="chart-dialog-close"
        >
          <X aria-hidden="true" />
        </button>

        <header className="chart-manifest-heading">
          <div className="chart-dialog-kicker">
            <BookOpen size={14} aria-hidden="true" />
            <span>{pick({ en: 'Gameplay Guide & Rules', vi: 'Hướng dẫn & Luật chơi', ko: '게임 가이드 및 규칙', zh: '玩法指南与规则' })}</span>
          </div>
          <h3 id={titleId} className="chart-dialog-title">
            {isClassic
              ? pick({
                  en: '🎲 Classic Monopoly',
                  vi: '🎲 Cờ Tỷ Phú Cổ Điển (Classic Monopoly)',
                  ko: '🎲 클래식 모노폴리',
                  zh: '🎲 经典大富翁',
                })
              : pick({
                  en: '🚢 Global Logistics',
                  vi: '🚢 Vận Tải Toàn Cầu (Global Logistics)',
                  ko: '🚢 글로벌 물류',
                  zh: '🚢 全球物流模式',
                })}
          </h3>
        </header>

        <div className="space-y-3 text-[13px] leading-relaxed text-slate-700">
          {isClassic ? (
            <>
              <div className="p-2.5 rounded-md bg-pink-50/80 border border-pink-200/80">
                <div className="font-bold text-[#a30058] flex items-center gap-1.5 mb-1">
                  <Target size={15} />
                  <span>{pick({ en: 'Win Condition', vi: 'Mục tiêu chiến thắng', ko: '승리 조건', zh: '获胜条件' })}</span>
                </div>
                <p className="m-0">
                  {pick({
                    en: 'Manage cash flow, acquire strategic ports & infrastructure, and bankrupt rival captains. The last solvent captain (or first to achieve a Monopoly Victory) wins the voyage.',
                    vi: 'Quản lý dòng tiền, thâu tóm cảng biển và hạ tầng chiến lược để đẩy đối thủ vào phá sản. Thuyền trưởng trụ lại cuối cùng (hoặc đạt Thắng Độc Quyền) sẽ giành chiến thắng.',
                    ko: '자금 흐름을 관리하고 전략 항만과 인프라를 확보해 경쟁 선대를 파산시키세요. 마지막까지 생존하거나 독점 승리를 달성한 선장이 우승합니다.',
                    zh: '管理现金流，收购战略港口与基础设施，让对手破产。最后存活（或率先达成垄断胜利）的船长获胜。',
                  })}
                </p>
              </div>

              <ul className="space-y-2.5 list-none p-0 m-0">
                <li className="flex gap-2">
                  <Dices size={16} className="shrink-0 mt-0.5 text-[#153e43]" />
                  <div>
                    <strong>{pick({ en: 'Movement & Buying: ', vi: 'Di chuyển & Mua cảng: ', ko: '이동 및 매입: ', zh: '移动与购港：' })}</strong>
                    {pick({
                      en: 'Roll 2 dice to sail (doubles grant an extra roll; 3 consecutive doubles send you to Customs Hold). On an unowned port, Buy Now or Pass to Public Auction.',
                      vi: 'Lắc 2 xúc xắc để di chuyển (đổ đôi được đi thêm lượt; 3 lần đôi liên tiếp sẽ vào Khu Hải Quan). Khi ghé cảng chưa có chủ, bạn có thể Mua ngay hoặc Mở đấu giá công khai.',
                      ko: '주사위 2개를 굴려 항해합니다(더블 시 추가 턴, 3연속 더블 시 세관 억류). 미소유 항만에 도착하면 즉시 매입하거나 공개 경매로 넘길 수 있습니다.',
                      zh: '掷 2 颗骰子航行（掷出双子获额外回合，连续 3 次双子进入海关暂扣）。抵达无主港口时可立即购买或跳过拍卖。',
                    })}
                  </div>
                </li>
                <li className="flex gap-2">
                  <Container size={16} className="shrink-0 mt-0.5 text-[#E1007A]" />
                  <div>
                    <strong>{pick({ en: '3D Container Towers (Lv.1–5) & Green Fleet: ', vi: 'Nâng cấp Tháp Container (Cấp 1–5) & Green Fleet: ', ko: '3D 컨테이너 타워 (Lv.1–5) & 친환경 선대: ', zh: '3D 集装箱塔（1–5 级）与绿色船队：' })}</strong>
                    {pick({
                      en: 'Build up to 1 level per return visit to your port (Lv.1–4: stacked ONE Magenta containers; Lv.5: 24K TEU Mega Terminal + 3D Gantry Crane). Complete a color group for 2× base rent. Upgrade to Green Fleet 🌱 at Lv.5 for Carbon Tax exemption.',
                      vi: 'Lần đầu ghé chỉ được mua cảng; mỗi lần ghé lại cảng của mình được nâng tối đa 1 cấp (Cấp 1–4: tháp container hồng; Cấp 5: Siêu Cảng 24K TEU + Cần cẩu bờ 3D). Đủ trọn tuyến cùng màu nhân đôi (×2) cước gốc. Gắn Green Fleet 🌱 tại Cấp 5 để miễn thuế Carbon.',
                      ko: '보유 항만에 재방문할 때마다 1단계씩 업그레이드할 수 있습니다(Lv.1–4 마젠타 컨테이너, Lv.5 24K TEU 메가 터미널). 동일 색상 세트를 완성하면 기본 통행료가 2배가 되며, Lv.5에서 친환경 선대 🌱를 장착하면 탄소세가 면제됩니다.',
                      zh: '首次抵达仅可购港，之后每次回到己方港口可升 1 级（1–4 级洋红集装箱塔，5 级 24K TEU 超级巨轮与岸桥）。集齐同色组基础通行费翻倍，5 级装备绿色船队 🌱 可免征碳税。',
                    })}
                  </div>
                </li>
                <li className="flex gap-2">
                  <Anchor size={16} className="shrink-0 mt-0.5 text-teal-700" />
                  <div>
                    <strong>{pick({ en: 'Canal Transit, Trading & Secret Missions: ', vi: 'Kênh đào, Giao dịch & Hợp đồng bí mật: ', ko: '운하 통항, 거래 및 비밀 계약: ', zh: '运河过境、交易与秘密合同：' })}</strong>
                    {pick({
                      en: 'At Canal Transit, pay $50M to cruise to a chosen port or roll again. Use Trade anytime to negotiate assets, and complete your Secret Mission for a large cash bonus.',
                      vi: 'Ghé ô Kênh đào trả $50M để quá cảnh nhanh hoặc lắc thêm. Mở Giao dịch bất kỳ lúc nào để mua bán tài sản. Hoàn thành Hợp đồng bí mật để nhận thưởng tiền mặt lớn.',
                      ko: '운하 칸에서는 $50M을 내고 원하는 항구로 급행하거나 다시 굴릴 수 있습니다. 언제든 거래소에서 자산을 협상하고 비밀 계약을 완료해 보너스를 받으세요.',
                      zh: '抵达运河格可支付 $50M 快速过境至指定港口或再掷一次。随时通过交易台协商资产，完成秘密合同可赢取高额奖金。',
                    })}
                  </div>
                </li>
                <li className="flex gap-2">
                  <Keyboard size={16} className="shrink-0 mt-0.5 text-slate-600" />
                  <div>
                    <strong>{pick({ en: 'Keyboard Shortcuts: ', vi: 'Phím tắt nhanh: ', ko: '단축키: ', zh: '快捷键：' })}</strong>
                    {pick({
                      en: 'Space (Roll / End Turn), F (Fast-forward ship), 2 / 3 (2D / 3D view), + / - / 0 (Zoom board), M (Mute SFX), Esc (Close modal).',
                      vi: 'Space (Lắc xúc xắc / Kết thúc lượt), F (Tua nhanh tàu), 2 / 3 (Chuyển 2D / 3D), + / - / 0 (Zoom bàn cờ), M (Tắt/Bật âm thanh), Esc (Đóng hộp thoại).',
                      ko: 'Space (주사위/턴 종료), F (선박 빨리감기), 2 / 3 (2D/3D 전환), + / - / 0 (확대/축소), M (음소거), Esc (창 닫기).',
                      zh: 'Space（掷骰/结束回合）、F（快进船只）、2 / 3（切换 2D/3D）、+ / - / 0（缩放棋盘）、M（静音）、Esc（关闭弹窗）。',
                    })}
                  </div>
                </li>
              </ul>
            </>
          ) : (
            <>
              <div className="p-2.5 rounded-md bg-teal-50/90 border border-teal-200">
                <div className="font-bold text-[#153e43] flex items-center gap-1.5 mb-1">
                  <Target size={15} />
                  <span>{pick({ en: 'Win Condition', vi: 'Mục tiêu chiến thắng', ko: '승리 조건', zh: '获胜条件' })}</span>
                </div>
                <p className="m-0">
                  {pick({
                    en: `No dice or bankruptcy — pure maritime logistics strategy! Deliver ${LOGISTICS_DELIVERY_TARGET} shipments to trigger the Final Round (max ${LOGISTICS_ROUND_LIMIT} rounds). Most deliveries wins; ties are broken by highest total freight earnings ($M).`,
                    vi: `Không dùng xúc xắc hay phá sản — đây là cuộc đua điều độ vận tải! Giao đủ ${LOGISTICS_DELIVERY_TARGET} chuyến container để kích hoạt Vòng cuối (tối đa ${LOGISTICS_ROUND_LIMIT} vòng). Đội giao nhiều chuyến nhất thắng; nếu hòa số chuyến, tổng tiền cước ($M) cao hơn thắng.`,
                    ko: `주사위나 파산 없이 순수 해운 물류 전략 승부! ${LOGISTICS_DELIVERY_TARGET}건의 화물을 배송하면 최종 라운드가 시작됩니다(최대 ${LOGISTICS_ROUND_LIMIT}라운드). 최다 배송 선대가 우승하며 동률 시 총 운임 수익($M)으로 결정됩니다.`,
                    zh: `无骰子无破产，纯粹海运物流策略对决！率先交付 ${LOGISTICS_DELIVERY_TARGET} 票货物将触发最终回合（最多 ${LOGISTICS_ROUND_LIMIT} 回合）。交付最多者获胜，平局则比较总运费收入（$M）。`,
                  })}
                </p>
              </div>

              <ul className="space-y-2.5 list-none p-0 m-0">
                <li className="flex gap-2">
                  <Ship size={16} className="shrink-0 mt-0.5 text-[#153e43]" />
                  <div>
                    <strong>{pick({ en: 'Load & Sail (1 voyage/turn): ', vi: 'Xếp hàng & Khởi hành (1 chuyến/lượt): ', ko: '선적 및 출항 (턴당 1항차): ', zh: '装货与起航（每回合 1 航次）：' })}</strong>
                    {pick({
                      en: 'At your berth, book Laden Export, Reefer (big bonus if delivered by deadline round), or Empty Repositioning to a deficit port, then sail directly to your chosen destination.',
                      vi: 'Tại bến hiện tại, chọn xếp Hàng xuất (Laden), Hàng lạnh (Reefer — thưởng lớn nếu giao đúng hạn vòng), hoặc Điều chuyển vỏ rỗng (Empty) tới cảng đang thiếu vỏ, rồi chọn cảng đích để tàu chạy thẳng.',
                      ko: '현재 정박지에서 적재 수출 화물, 냉동 화물(기한 내 배송 시 대형 보너스), 또는 공컨테이너 부족 항만으로의 공컨 재배치를 예약하고 목적항으로 직항하세요.',
                      zh: '在当前泊位选择装载出口重箱、冷箱（按截止回合送达获高额奖励）或调拨空箱至缺箱港，然后直航目的港。',
                    })}
                  </div>
                </li>
                <li className="flex gap-2">
                  <Truck size={16} className="shrink-0 mt-0.5 text-emerald-700" />
                  <div>
                    <strong>{pick({ en: 'Import Trucks, Early Call & Street Turn: ', vi: 'Xe nhận hàng, Gọi xe sớm & Street Turn: ', ko: '수입 트럭, 조기 호출 및 스트리트 턴: ', zh: '提货卡车、提前调车与原地回用：' })}</strong>
                    {pick({
                      en: 'Destination ports need available receiver trucks (↓) to discharge. Use Early Truck Calls, Change of Destination (COD), or Street Turn to convert an unloaded dry box directly into a new export.',
                      vi: 'Cảng đích cần có xe chờ nhận (↓) để dỡ hàng. Bạn có thể gọi sớm xe từ vòng sau, đổi cảng đích (COD), hoặc dùng Street Turn để chuyển thẳng vỏ rỗng thành 1 lô hàng xuất mới ngay tại bến.',
                      ko: '목적항에서 하역하려면 대기 중인 수입 트럭(↓)이 필요합니다. 조기 트럭 호출, 목적항 변경(COD), 또는 하역 직후 공컨테이너를 수출 화물로 전환하는 스트리트 턴을 활용하세요.',
                      zh: '目的港需要空闲提货卡车（↓）方可卸货。可使用提前调车、改港（COD）或 Street Turn 将卸下的干箱直接转为新出口货。',
                    })}
                  </div>
                </li>
                <li className="flex gap-2">
                  <Gavel size={16} className="shrink-0 mt-0.5 text-[#E1007A]" />
                  <div>
                    <strong>{pick({ en: 'Sealed Tenders, Backhaul & Feeder: ', vi: 'Đấu thầu kín (Tenders), Backhaul & Feeder: ', ko: '비공개 입찰, 복화물(Backhaul) 및 피더: ', zh: '密封投标、回程货与支线驳船：' })}</strong>
                    {pick({
                      en: 'Submit sealed bids on shipper tenders (lowest surcharge wins) for contract bonuses when delivered in the EXACT contract round. Combine Backhaul offers & Feeder routes to maximize earnings.',
                      vi: 'Gửi báo giá kín cho gói thầu chủ hàng (giá thấp nhất thắng) để nhận phụ phí khi giao ĐÚNG vòng hợp đồng. Tận dụng Chuyến về (Backhaul) và Tuyến gom Feeder để tối ưu doanh thu.',
                      ko: '화주 비공개 입찰에 참여(최저 할증 낙찰)해 정확한 계약 라운드에 배송하면 계약 보너스를 받습니다. 복화물과 피더 항로를 조합해 수익을 극대화하세요.',
                      zh: '参与货主密封投标（最低附加费中标），在约定回合准时送达可获合同奖金。结合回程货与支线航线最大化收益。',
                    })}
                  </div>
                </li>
              </ul>
            </>
          )}
        </div>

        <div className="chart-manifest-actions">
          <button type="button" onClick={onClose} className="chart-button chart-button-primary">
            {pick({ en: 'Got it, close guide', vi: 'Đã hiểu, đóng hướng dẫn', ko: '확인, 가이드 닫기', zh: '明白了，关闭指南' })}
          </button>
        </div>
      </div>
    </BoardDialog>
  );
};
