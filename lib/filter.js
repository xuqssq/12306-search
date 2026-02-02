import { toZonedTime } from 'date-fns-tz';

/**
 * 车次类型过滤器
 */
export const TRAIN_FILTERS = {
  G: (ticketInfo) => {
    return (
      ticketInfo.start_train_code.startsWith('G') ||
      ticketInfo.start_train_code.startsWith('C')
    );
  },
  D: (ticketInfo) => {
    return ticketInfo.start_train_code.startsWith('D');
  },
  Z: (ticketInfo) => {
    return ticketInfo.start_train_code.startsWith('Z');
  },
  T: (ticketInfo) => {
    return ticketInfo.start_train_code.startsWith('T');
  },
  K: (ticketInfo) => {
    return ticketInfo.start_train_code.startsWith('K');
  },
  O: (ticketInfo) => {
    return !(
      TRAIN_FILTERS.G(ticketInfo) ||
      TRAIN_FILTERS.D(ticketInfo) ||
      TRAIN_FILTERS.Z(ticketInfo) ||
      TRAIN_FILTERS.T(ticketInfo) ||
      TRAIN_FILTERS.K(ticketInfo)
    );
  },
  F: (ticketInfo) => {
    if ('dw_flag' in ticketInfo) {
      return ticketInfo.dw_flag.includes('复兴号');
    }
    return ticketInfo.ticketList[0].dw_flag.includes('复兴号');
  },
  S: (ticketInfo) => {
    if ('dw_flag' in ticketInfo) {
      return ticketInfo.dw_flag.includes('智能动车组');
    }
    return ticketInfo.ticketList[0].dw_flag.includes('智能动车组');
  },
};

/**
 * 时间比较器
 */
export const TIME_COMPARATOR = {
  startTime: (ticketInfoA, ticketInfoB) => {
    const timeA = new Date(ticketInfoA.start_date);
    const timeB = new Date(ticketInfoB.start_date);
    if (timeA.getTime() !== timeB.getTime()) {
      return timeA.getTime() - timeB.getTime();
    }
    const startTimeA = ticketInfoA.start_time.split(':');
    const startTimeB = ticketInfoB.start_time.split(':');
    const hourA = parseInt(startTimeA[0]);
    const hourB = parseInt(startTimeB[0]);
    if (hourA !== hourB) {
      return hourA - hourB;
    }
    const minuteA = parseInt(startTimeA[1]);
    const minuteB = parseInt(startTimeB[1]);
    return minuteA - minuteB;
  },
  arriveTime: (ticketInfoA, ticketInfoB) => {
    const timeA = new Date(ticketInfoA.arrive_date);
    const timeB = new Date(ticketInfoB.arrive_date);
    if (timeA.getTime() !== timeB.getTime()) {
      return timeA.getTime() - timeB.getTime();
    }
    const arriveTimeA = ticketInfoA.arrive_time.split(':');
    const arriveTimeB = ticketInfoB.arrive_time.split(':');
    const hourA = parseInt(arriveTimeA[0]);
    const hourB = parseInt(arriveTimeB[0]);
    if (hourA !== hourB) {
      return hourA - hourB;
    }
    const minuteA = parseInt(arriveTimeA[1]);
    const minuteB = parseInt(arriveTimeB[1]);
    return minuteA - minuteB;
  },
  duration: (ticketInfoA, ticketInfoB) => {
    const lishiTimeA = ticketInfoA.lishi.split(':');
    const lishiTimeB = ticketInfoB.lishi.split(':');
    const hourA = parseInt(lishiTimeA[0]);
    const hourB = parseInt(lishiTimeB[0]);
    if (hourA !== hourB) {
      return hourA - hourB;
    }
    const minuteA = parseInt(lishiTimeA[1]);
    const minuteB = parseInt(lishiTimeB[1]);
    return minuteA - minuteB;
  },
};

/**
 * 检查日期是否有效（不早于今天）
 * @param {string} date 日期字符串
 * @returns {boolean} 是否有效
 */
export function checkDate(date) {
  const timeZone = 'Asia/Shanghai';
  const nowInShanghai = toZonedTime(new Date(), timeZone);
  nowInShanghai.setHours(0, 0, 0, 0);
  const inputInShanghai = toZonedTime(new Date(date), timeZone);
  inputInShanghai.setHours(0, 0, 0, 0);
  return inputInShanghai >= nowInShanghai;
}

/**
 * 过滤和排序票务信息
 * @param {object[]} ticketsInfo 票务信息数组
 * @param {string} trainFilterFlags 车次过滤标志
 * @param {number} earliestStartTime 最早出发时间
 * @param {number} latestStartTime 最晚出发时间
 * @param {string} sortFlag 排序标志
 * @param {boolean} sortReverse 是否逆序
 * @param {number} limitedNum 限制数量
 * @returns {object[]} 过滤后的票务信息
 */
export function filterTicketsInfo(
  ticketsInfo,
  trainFilterFlags = '',
  earliestStartTime = 0,
  latestStartTime = 24,
  sortFlag = '',
  sortReverse = false,
  limitedNum = 0
) {
  let result;

  // FilterFlags 过滤
  if (trainFilterFlags.length === 0) {
    result = ticketsInfo;
  } else {
    result = [];
    for (const ticketInfo of ticketsInfo) {
      for (const filter of trainFilterFlags) {
        if (TRAIN_FILTERS[filter]?.(ticketInfo)) {
          result.push(ticketInfo);
          break;
        }
      }
    }
  }

  // startTime 过滤
  result = result.filter((ticketInfo) => {
    const startTimeHour = parseInt(ticketInfo.start_time.split(':')[0], 10);
    return startTimeHour >= earliestStartTime && startTimeHour < latestStartTime;
  });

  // sort 排序
  if (Object.keys(TIME_COMPARATOR).includes(sortFlag)) {
    result.sort(TIME_COMPARATOR[sortFlag]);
    if (sortReverse) {
      result.reverse();
    }
  }

  if (limitedNum === 0) {
    return result;
  }
  return result.slice(0, limitedNum);
}
