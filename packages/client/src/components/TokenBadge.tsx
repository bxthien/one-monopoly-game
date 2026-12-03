import React from 'react';
import { VesselToken } from '@one-monopoly/shared';
import { useI18n } from '../i18n/I18nContext.js';
import { getLocale, type Language } from '../i18n/locales/index.js';

export const TOKEN_CONFIG: Record<
  VesselToken,
  {
    label: string;
    labelVi: string;
    labelKo: string;
    labelZh: string;
    shortName: string;
    shortNameVi: string;
    shortNameKo: string;
    shortNameZh: string;
    emoji: string;
    color: string;
    desc: string;
    descVi: string;
    descKo: string;
    descZh: string;
  }
> = {
  ONE_APUS: {
    label: 'ONE Apus Vessel',
    labelVi: 'Tàu ONE Apus',
    labelKo: 'ONE Apus 컨테이너선',
    labelZh: 'ONE Apus 巨轮',
    shortName: 'APUS',
    shortNameVi: 'APUS',
    shortNameKo: 'APUS',
    shortNameZh: 'APUS',
    emoji: '🚢',
    color: '#1E3A8A',
    desc: 'Ultra Large Container Vessel (ONE Magenta)',
    descVi: 'Siêu tàu container tải trọng lớn (Hồng cánh sen ONE)',
    descKo: '초대형 컨테이너 선박 (ONE 마젠타)',
    descZh: '超大型集装箱船（ONE 品红）',
  },
  ONE_MAGENTA: {
    label: 'ONE Magenta Vessel',
    labelVi: 'Tàu ONE Magenta',
    labelKo: 'ONE 마젠타 기함',
    labelZh: 'ONE 品红旗舰船',
    shortName: 'MAGENTA',
    shortNameVi: 'MAGENTA',
    shortNameKo: '마젠타',
    shortNameZh: '品红号',
    emoji: '🛳️',
    color: '#E1007A',
    desc: 'ONE Flagship Container Vessel (ONE Magenta)',
    descVi: 'Tàu container flagship ONE (Hồng sen ONE)',
    descKo: 'ONE 대표 기함 컨테이너선 (마젠타)',
    descZh: 'ONE 旗舰集装箱船（品红涂装）',
  },
  GANTRY_CRANE: {
    label: 'Port Gantry Crane',
    labelVi: 'Cầu Giàn Cảng Biển',
    labelKo: '항만 갠트리 크레인',
    labelZh: '港口岸桥起重机',
    shortName: 'CRANE',
    shortNameVi: 'CẨU GIÀN',
    shortNameKo: '크레인',
    shortNameZh: '岸桥',
    emoji: '🏗️',
    color: '#D97706',
    desc: 'Quayside container gantry crane (Amber Gold)',
    descVi: 'Cầu giàn bốc dỡ container cảng biển (Cam vàng)',
    descKo: '부두 컨테이너 하역 크레인 (앰버 골드)',
    descZh: '码头集装箱装卸岸桥（琥珀金）',
  },
  CONTAINER_TRUCK: {
    label: 'ONE Container Truck',
    labelVi: 'Xe Container ONE',
    labelKo: 'ONE 컨테이너 트럭',
    labelZh: 'ONE 集装箱卡车',
    shortName: 'TRUCK',
    shortNameVi: 'XE TẢI',
    shortNameKo: '트럭',
    shortNameZh: '集卡',
    emoji: '🚛',
    color: '#2563EB',
    desc: 'Intermodal highway tractor (Maritime Blue)',
    descVi: 'Xe đầu kéo container đường bộ (Xanh dương)',
    descKo: '복합 운송 컨테이너 트랙터 (마린 블루)',
    descZh: '公路多式联运拖头（海运蓝）',
  },
  FREIGHT_TRAIN: {
    label: 'Intermodal Freight Train',
    labelVi: 'Đầu Tàu Lửa Liên Vận',
    labelKo: '복합 화물 열차',
    labelZh: '多式联运货运列车',
    shortName: 'TRAIN',
    shortNameVi: 'TÀU HỎA',
    shortNameKo: '화물열차',
    shortNameZh: '货运列车',
    emoji: '🚂',
    color: '#059669',
    desc: 'Rail freight locomotive (Emerald Green)',
    descVi: 'Đầu máy xe lửa kéo container liên vận (Xanh lục)',
    descKo: '철도 컨테이너 화물 기관차 (에메랄드 그린)',
    descZh: '铁路集装箱货运机车（翡翠绿）',
  },
  REEFER_TRUCK: {
    label: 'Reefer Cold Chain Truck',
    labelVi: 'Xe Reefer Hàng Lạnh',
    labelKo: '냉동 콜드체인 트럭',
    labelZh: '冷链冷藏集装箱车',
    shortName: 'REEFER',
    shortNameVi: 'REEFER',
    shortNameKo: '냉동차',
    shortNameZh: '冷链车',
    emoji: '❄️',
    color: '#06B6D4',
    desc: 'Temperature-controlled reefer hauler (Arctic Cyan)',
    descVi: 'Xe container chuyên dụng hàng lạnh (Arctic Cyan)',
    descKo: '온도 제어 냉동 컨테이너 운송 차량 (아틱 시안)',
    descZh: '温控冷链专用运输车（极地青）',
  },
  PILOT_BOAT: {
    label: 'Harbor Pilot Boat',
    labelVi: 'Tàu Hoa Tiêu Dẫn Đường',
    labelKo: '항만 도선선',
    labelZh: '港口引航艇',
    shortName: 'PILOT',
    shortNameVi: 'PILOT',
    shortNameKo: '도선선',
    shortNameZh: '引航艇',
    emoji: '🚤',
    color: '#DC2626',
    desc: 'Navigation channel escort pilot boat (Maritime Red)',
    descVi: 'Tàu hoa tiêu dẫn đường luồng lạch (Đỏ hàng hải)',
    descKo: '항로 안내 호위 도선선 (마린 레드)',
    descZh: '航道护航引航艇（海运红）',
  },
  BUNKER_BARGE: {
    label: 'LNG Bunkering Barge',
    labelVi: 'Xà Lan Nhiên Liệu LNG',
    labelKo: 'LNG 벙커링 바지선',
    labelZh: 'LNG 燃料加注船',
    shortName: 'BUNKER',
    shortNameVi: 'BUNKER',
    shortNameKo: '벙커선',
    shortNameZh: '加注船',
    emoji: '⚓',
    color: '#7C3AED',
    desc: 'Green LNG maritime refueling barge (Violet)',
    descVi: 'Xà lan tiếp nhiên liệu xanh LNG (Tím thạch anh)',
    descKo: '친환경 LNG 해상 급유 바지선 (바이올렛)',
    descZh: '绿色 LNG 船用燃料加注驳船（紫罗兰）',
  },
  WOODLAND_SPRITE: {
    label: 'Woodland Sprite',
    labelVi: 'Tinh Linh Rừng',
    labelKo: '숲의 정령',
    labelZh: '森林精灵',
    shortName: 'SPRITE',
    shortNameVi: 'TINH LINH',
    shortNameKo: '정령',
    shortNameZh: '精灵',
    emoji: '🧚',
    color: '#2E9E5B',
    desc: 'Custom Forest Spirit character (Preview)',
    descVi: 'Nhân vật Tinh Linh Rừng xanh (Hằng Nguyễn)',
    descKo: '커스텀 숲의 정령 캐릭터 (미리보기)',
    descZh: '自定义森林精灵角色（预览版）',
  },
};

export function getTokenLocalized(token: VesselToken, lang: Language) {
  const entry = getLocale(lang).tokens[token];
  if (entry) return entry;
  const cfg = TOKEN_CONFIG[token] || TOKEN_CONFIG.ONE_APUS;
  return { label: cfg.label, shortName: cfg.shortName, desc: cfg.desc };
}

interface Props {
  token: VesselToken;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
}

export const TokenBadge: React.FC<Props> = ({ token, size = 'md', showLabel = false }) => {
  const { lang } = useI18n();
  const cfg = TOKEN_CONFIG[token] || TOKEN_CONFIG.ONE_APUS;
  const { label, desc } = getTokenLocalized(token, lang);

  const sizeClasses = {
    sm: 'w-6 h-6 text-xs',
    md: 'w-9 h-9 text-base',
    lg: 'w-12 h-12 text-2xl',
  };

  return (
    <div className="flex items-center gap-2">
      <div
        className={`${sizeClasses[size]} rounded-full flex items-center justify-center shadow-md font-bold text-white border-2 border-white`}
        style={{ backgroundColor: cfg.color }}
        title={`${label} - ${desc}`}
      >
        <span>{cfg.emoji}</span>
      </div>
      {showLabel && (
        <span className="font-semibold text-gray-800 text-sm tracking-wide">
          {label}
        </span>
      )}
    </div>
  );
};
