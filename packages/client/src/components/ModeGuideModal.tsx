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
  const { lang } = useI18n();
  const isVi = lang === 'vi';
  const titleId = useId();
  const isClassic = mode === 'classic';

  return (
    <BoardDialog labelledBy={titleId} onClose={onClose}>
      <div className="chart-dialog-sheet chart-manifest" style={{ maxWidth: '34rem' }}>
        <button
          type="button"
          aria-label={isVi ? 'Đóng hướng dẫn' : 'Close guide'}
          onClick={onClose}
          className="chart-dialog-close"
        >
          <X aria-hidden="true" />
        </button>

        <header className="chart-manifest-heading">
          <div className="chart-dialog-kicker">
            <BookOpen size={14} aria-hidden="true" />
            <span>{isVi ? 'Hướng dẫn & Luật chơi' : 'Gameplay Guide & Rules'}</span>
          </div>
          <h3 id={titleId} className="chart-dialog-title">
            {isClassic
              ? (isVi ? '🎲 Cờ Tỷ Phú Cổ Điển (Classic Monopoly)' : '🎲 Classic Monopoly')
              : (isVi ? '🚢 Vận Tải Toàn Cầu (Global Logistics)' : '🚢 Global Logistics')}
          </h3>
        </header>

        <div className="space-y-3 text-[13px] leading-relaxed text-slate-700">
          {isClassic ? (
            <>
              <div className="p-2.5 rounded-md bg-pink-50/80 border border-pink-200/80">
                <div className="font-bold text-[#a30058] flex items-center gap-1.5 mb-1">
                  <Target size={15} />
                  <span>{isVi ? 'Mục tiêu chiến thắng' : 'Win Condition'}</span>
                </div>
                <p className="m-0">
                  {isVi
                    ? 'Quản lý dòng tiền, thâu tóm cảng biển và hạ tầng chiến lược để đẩy đối thủ vào phá sản. Thuyền trưởng trụ lại cuối cùng (hoặc có tổng tài sản cao nhất) sẽ giành chiến thắng.'
                    : 'Manage cash flow, acquire strategic ports & infrastructure, and bankrupt rival captains. The last solvent captain wins the voyage.'}
                </p>
              </div>

              <ul className="space-y-2.5 list-none p-0 m-0">
                <li className="flex gap-2">
                  <Dices size={16} className="shrink-0 mt-0.5 text-[#153e43]" />
                  <div>
                    <strong>{isVi ? 'Di chuyển & Mua cảng: ' : 'Movement & Buying: '}</strong>
                    {isVi
                      ? 'Lắc 2 xúc xắc để di chuyển (đổ đôi được đi thêm lượt; 3 lần đôi liên tiếp sẽ vào Khu Hải Quan). Khi ghé cảng chưa có chủ, bạn có thể Mua ngay hoặc Mở đấu giá công khai.'
                      : 'Roll 2 dice to sail (doubles grant an extra roll; 3 consecutive doubles send you to Customs Hold). On an unowned port, Buy Now or Pass to Public Auction.'}
                  </div>
                </li>
                <li className="flex gap-2">
                  <Container size={16} className="shrink-0 mt-0.5 text-[#E1007A]" />
                  <div>
                    <strong>{isVi ? 'Nâng cấp Tháp Container (Cấp 1–5) & Green Fleet: ' : '3D Container Towers (Lvl 1–5) & Green Fleet: '}</strong>
                    {isVi
                      ? 'Lần đầu ghé chỉ được mua cảng; mỗi lần ghé lại cảng của mình được nâng tối đa 1 cấp (Cấp 1–4: tháp container hồng; Cấp 5: Siêu Cảng 24K TEU + Cần cẩu bờ 3D). Đủ trọn tuyến cùng màu nhân đôi (×2) cước gốc. Gắn Green Fleet 🌱 tại Cấp 5 để miễn thuế Carbon.'
                      : 'Build up to 1 level per return visit to your port (Lvl 1–4: stacked ONE Magenta containers; Lvl 5: 24K TEU Mega Terminal + 3D Gantry Crane). Complete a color group for 2× base rent. Upgrade to Green Fleet 🌱 at Lvl 5 for Carbon Tax exemption.'}
                  </div>
                </li>
                <li className="flex gap-2">
                  <Anchor size={16} className="shrink-0 mt-0.5 text-teal-700" />
                  <div>
                    <strong>{isVi ? 'Kênh đào, Giao dịch & Hợp đồng bí mật: ' : 'Canal Transit, Trading & Secret Missions: '}</strong>
                    {isVi
                      ? 'Ghé ô Kênh đào trả $50M để quá cảnh nhanh hoặc lắc thêm. Mở Giao dịch bất kỳ lúc nào để mua bán tài sản. Hoàn thành Hợp đồng bí mật để nhận thưởng tiền mặt lớn.'
                      : 'At Canal Transit, pay $50M to cruise to a chosen port or roll again. Use Trade anytime to negotiate assets, and complete your Secret Mission for a large cash bonus.'}
                  </div>
                </li>
                <li className="flex gap-2">
                  <Keyboard size={16} className="shrink-0 mt-0.5 text-slate-600" />
                  <div>
                    <strong>{isVi ? 'Phím tắt nhanh: ' : 'Keyboard Shortcuts: '}</strong>
                    {isVi
                      ? 'Space (Lắc xúc xắc / Kết thúc lượt), F (Tua nhanh tàu), 2 / 3 (Chuyển 2D / 3D), + / - / 0 (Zoom bàn cờ), M (Tắt/Bật âm thanh), Esc (Đóng hộp thoại).'
                      : 'Space (Roll / End Turn), F (Fast-forward ship), 2 / 3 (2D / 3D view), + / - / 0 (Zoom board), M (Mute SFX), Esc (Close modal).'}
                  </div>
                </li>
              </ul>
            </>
          ) : (
            <>
              <div className="p-2.5 rounded-md bg-teal-50/90 border border-teal-200">
                <div className="font-bold text-[#153e43] flex items-center gap-1.5 mb-1">
                  <Target size={15} />
                  <span>{isVi ? 'Mục tiêu chiến thắng' : 'Win Condition'}</span>
                </div>
                <p className="m-0">
                  {isVi
                    ? `Không dùng xúc xắc hay phá sản — đây là cuộc đua điều độ vận tải! Giao đủ ${LOGISTICS_DELIVERY_TARGET} chuyến container để kích hoạt Vòng cuối (tối đa ${LOGISTICS_ROUND_LIMIT} vòng). Đội giao nhiều chuyến nhất thắng; nếu hòa số chuyến, tổng tiền cước ($M) cao hơn thắng.`
                    : `No dice or bankruptcy — pure maritime logistics strategy! Deliver ${LOGISTICS_DELIVERY_TARGET} shipments to trigger the Final Round (max ${LOGISTICS_ROUND_LIMIT} rounds). Most deliveries wins; ties are broken by highest total freight earnings ($M).`}
                </p>
              </div>

              <ul className="space-y-2.5 list-none p-0 m-0">
                <li className="flex gap-2">
                  <Ship size={16} className="shrink-0 mt-0.5 text-[#153e43]" />
                  <div>
                    <strong>{isVi ? 'Xếp hàng & Khởi hành (1 chuyến/lượt): ' : 'Load & Sail (1 voyage/turn): '}</strong>
                    {isVi
                      ? 'Tại bến hiện tại, chọn xếp Hàng xuất (Laden), Hàng lạnh (Reefer — thưởng lớn nếu giao đúng hạn vòng), hoặc Điều chuyển vỏ rỗng (Empty) tới cảng đang thiếu vỏ, rồi chọn cảng đích để tàu chạy thẳng.'
                      : 'At your berth, book Laden Export, Reefer (big bonus if delivered by deadline round), or Empty Repositioning to a deficit port, then sail directly to your chosen destination.'}
                  </div>
                </li>
                <li className="flex gap-2">
                  <Truck size={16} className="shrink-0 mt-0.5 text-emerald-700" />
                  <div>
                    <strong>{isVi ? 'Xe nhận hàng, Gọi xe sớm & Street Turn: ' : 'Import Trucks, Early Call & Street Turn: '}</strong>
                    {isVi
                      ? 'Cảng đích cần có xe chờ nhận (↓) để dỡ hàng. Bạn có thể gọi sớm xe từ vòng sau, đổi cảng đích (COD), hoặc dùng Street Turn để chuyển thẳng vỏ rỗng thành 1 lô hàng xuất mới ngay tại bến.'
                      : 'Destination ports need available receiver trucks (↓) to discharge. Use Early Truck Calls, Change of Destination (COD), or Street Turn to convert an unloaded dry box directly into a new export.'}
                  </div>
                </li>
                <li className="flex gap-2">
                  <Gavel size={16} className="shrink-0 mt-0.5 text-[#E1007A]" />
                  <div>
                    <strong>{isVi ? 'Đấu thầu kín (Tenders), Backhaul & Feeder: ' : 'Sealed Tenders, Backhaul & Feeder: '}</strong>
                    {isVi
                      ? 'Gửi báo giá kín cho gói thầu chủ hàng (giá thấp nhất thắng) để nhận phụ phí khi giao ĐÚNG vòng hợp đồng. Tận dụng Chuyến về (Backhaul) và Tuyến gom Feeder để tối ưu doanh thu.'
                      : 'Submit sealed bids on shipper tenders (lowest surcharge wins) for contract bonuses when delivered in the EXACT contract round. Combine Backhaul offers & Feeder routes to maximize earnings.'}
                  </div>
                </li>
              </ul>
            </>
          )}
        </div>

        <div className="chart-manifest-actions">
          <button type="button" onClick={onClose} className="chart-button chart-button-primary">
            {isVi ? 'Đã hiểu, đóng hướng dẫn' : 'Got it, close guide'}
          </button>
        </div>
      </div>
    </BoardDialog>
  );
};
