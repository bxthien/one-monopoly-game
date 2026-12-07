import { useId, useRef } from 'react';
import { Anchor, BookOpen, ChevronsRight, Star, Tornado, Wind, X } from 'lucide-react';
import type { RaceOptions } from '@one-games/harbor-race-shared';
import { useI18n } from '../../i18n/I18nContext.js';
import './race-guide.css';

const guide = {
  en: {
    rules: 'Rules',
    title: 'How to race',
    close: 'Close rules',
    goal: 'Bring every ship around the ocean ring, up your five colored pier tiles and into the lighthouse. The first fleet home wins.',
    roll: 'Roll and choose a ship',
    single: 'Sail the number shown, or launch a ship when you roll a six.',
    double:
      'Sail the sum of both dice with one ship. If either die shows six, you can launch a ship instead.',
    six: 'A roll containing a six gives you another roll. On your third consecutive six-bearing roll, your turn ends immediately.',
    marks: 'Read the buoys',
    tiles: [
      ['Launch gate', 'Leave dry dock here. All four gates are safe.'],
      ['Safe anchorage', 'Rival ships can share an anchorage safely.'],
      ['Current', 'Follow the current three spaces forward.'],
      ['Whirlpool', 'The storm sweeps your ship back two spaces.'],
      ['Tailwind', 'Gain a shield against one knockout.'],
    ],
    fleet: 'Knockouts and blockades',
    capture:
      'Land on an unprotected rival to send it back to dry dock. Two allied ships on one tile form a blockade. Rivals cannot pass or land there.',
    dock: 'Docking at the lighthouse',
    exactDouble: 'If the total is too high, one die matching the distance can dock the ship.',
    exact: 'Choose a ship that can use the whole roll. You need the exact distance to dock.',
    bounce: 'If your roll overshoots the lighthouse, count the remaining spaces back down your pier.',
  },
  vi: {
    rules: 'Luật chơi',
    title: 'Cách đua tàu',
    close: 'Đóng luật chơi',
    goal: 'Đưa toàn bộ đội tàu đi quanh vòng hải trình, vượt năm ô cầu cảng cùng màu và về hải đăng. Đội về đủ tàu trước sẽ thắng.',
    roll: 'Gieo xúc xắc và chọn tàu',
    single: 'Đi theo số chấm vừa gieo. Nếu được 6, bạn có thể chọn xuất bến một tàu.',
    double:
      'Dùng tổng hai xúc xắc để di chuyển một tàu. Nếu một trong hai viên ra 6, bạn có thể chọn xuất bến.',
    six: 'Ra 6 thì được gieo thêm. Nếu ra 6 ở lần gieo thứ ba liên tiếp, lượt chơi kết thúc ngay.',
    marks: 'Ký hiệu phao',
    tiles: [
      ['Cổng xuất bến', 'Tàu rời ụ từ đây. Cả bốn cổng đều an toàn.'],
      ['Nơi neo an toàn', 'Tàu đối thủ có thể cùng neo mà không bị đá.'],
      ['Hải lưu', 'Tàu theo dòng nước tiến thêm ba ô.'],
      ['Vòng xoáy', 'Bão đẩy tàu lùi hai ô.'],
      ['Gió thuận', 'Nhận lá chắn chống một lần bị đá tàu.'],
    ],
    fleet: 'Đá tàu và chặn đường',
    capture:
      'Dừng trên tàu đối thủ không được bảo vệ để đá tàu đó về ụ. Hai tàu đồng đội trên cùng một ô sẽ chặn đường. Đối thủ không thể đi qua hoặc dừng ở đó.',
    dock: 'Cập bến hải đăng',
    exactDouble: 'Nếu tổng hai viên quá lớn, chỉ cần một viên đúng số ô còn lại để cập bến.',
    exact: 'Chọn tàu có thể đi hết số ô vừa gieo. Muốn cập bến phải gieo đúng số ô còn lại.',
    bounce: 'Nếu vượt quá hải đăng, dùng số bước còn dư để đi ngược xuống cầu cảng.',
  },
  ko: {
    rules: '규칙',
    title: '항구 레이스 방법',
    close: '규칙 닫기',
    goal: '함선 전부를 해상 순환로와 같은 색 부두 다섯 칸을 거쳐 등대까지 보내세요. 먼저 모든 함선을 정박시킨 함대가 승리합니다.',
    roll: '주사위를 굴리고 배 선택',
    single: '나온 눈만큼 항해하세요. 6이 나오면 새 배를 출항시킬 수도 있습니다.',
    double: '두 주사위 눈의 합만큼 배 한 척을 움직입니다. 한쪽이라도 6이 나오면 대신 출항할 수 있습니다.',
    six: '6이 포함되면 한 번 더 굴립니다. 세 번 연속으로 6이 포함되면 즉시 차례가 끝납니다.',
    marks: '부표 읽기',
    tiles: [
      ['출항 게이트', '이곳에서 출항합니다. 네 게이트는 모두 안전합니다.'],
      ['안전 정박지', '상대 배와 같은 칸에 안전하게 머물 수 있습니다.'],
      ['해류', '해류를 따라 세 칸 더 전진합니다.'],
      ['소용돌이', '폭풍에 휘말려 두 칸 후퇴합니다.'],
      ['순풍', '한 번의 격퇴를 막는 방패를 얻습니다.'],
    ],
    fleet: '격퇴와 봉쇄',
    capture:
      '보호받지 않는 상대 배가 있는 칸에 도착하면 상대를 조선소로 돌려보냅니다. 아군 배 두 척이 같은 칸에 있으면 길을 봉쇄해 상대가 지나가거나 멈출 수 없습니다.',
    dock: '등대에 정박하기',
    exactDouble: '합이 너무 커도 주사위 하나의 눈이 남은 거리와 같다면 정박할 수 있습니다.',
    exact: '나온 눈만큼 이동할 수 있는 배를 선택하세요. 남은 거리와 눈이 일치해야 정박합니다.',
    bounce: '등대를 넘어서는 눈이 나오면 남은 칸만큼 부두를 거슬러 돌아갑니다.',
  },
  zh: {
    rules: '规则',
    title: '港湾竞速玩法',
    close: '关闭规则',
    goal: '让所有船只绕行海上环线，穿过五格同色码头，驶入中央灯塔。最先全队到港的玩家获胜。',
    roll: '掷骰并选择船只',
    single: '按点数航行。掷出六点时，也可以让一艘船离港。',
    double: '选一艘船，按两个骰子的点数之和航行。只要有一个六点，也可以改为出港。',
    six: '掷出六点可以再掷一次。连续第三次掷出含六点的结果时，本回合立即结束。',
    marks: '航标图例',
    tiles: [
      ['出港闸门', '船从这里出港。四处闸门都是安全区。'],
      ['安全锚地', '与对手的船同处锚地也不会被撞回。'],
      ['洋流', '乘洋流额外前进三格。'],
      ['漩涡', '风暴会使船后退两格。'],
      ['顺风', '获得可抵挡一次撞击的护盾。'],
    ],
    fleet: '撞船与封锁',
    capture:
      '停在没有保护的对手船只所在格，即可将其送回船坞。两艘己方船同处一格便形成封锁，对手无法经过或停靠。',
    dock: '停靠灯塔',
    exactDouble: '若两枚骰子的总点数过大，只要有一枚骰子的点数恰好等于剩余距离，仍可到港。',
    exact: '选择能走完全部点数的船只。点数与剩余距离完全一致时才能到港。',
    bounce: '若点数超过到灯塔的距离，按多出的步数沿码头折返。',
  },
};
const marks = [Anchor, Star, ChevronsRight, Tornado, Wind];

export function RaceGuide({ options }: { options?: RaceOptions }) {
  const { lang } = useI18n();
  const text = guide[lang];
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        className="race-guide-open"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <BookOpen size={16} aria-hidden="true" />
        <span>{text.rules}</span>
      </button>
      <dialog
        ref={dialog}
        className="race-guide-dialog"
        aria-labelledby={titleId}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        <article>
          <header>
            <h2 id={titleId}>{text.title}</h2>
            <button type="button" aria-label={text.close} onClick={() => dialog.current?.close()}>
              <X size={19} />
            </button>
          </header>
          <p>{text.goal}</p>
          <h3>{text.roll}</h3>
          <p>
            {options?.diceCount === 2 ? text.double : text.single} {text.six}
          </p>
          <h3>{text.marks}</h3>
          <dl>
            {text.tiles.map(([name, hint], index) => {
              const Mark = marks[index];
              return (
                <div key={name}>
                  <dt>
                    <Mark size={19} strokeWidth={1.8} aria-hidden="true" />
                    {name}
                  </dt>
                  <dd>{hint}</dd>
                </div>
              );
            })}
          </dl>
          <h3>{text.fleet}</h3>
          <p>{text.capture}</p>
          <h3>{text.dock}</h3>
          <p>
            {options?.finish === 'bounce' ? text.bounce : text.exact}
            {options?.finish === 'exact' && options.diceCount === 2 && ' ' + text.exactDouble}
          </p>
        </article>
      </dialog>
    </>
  );
}
