import { format, parse } from 'date-fns';
import { TicketDataKeys, SEAT_TYPES, DW_FLAGS } from './constants.js';

/**
 * 解析票务原始数据
 * @param {string[]} rawData 原始数据数组
 * @returns {object[]} 票务数据数组
 */
export function parseTicketsData(rawData) {
  const result = [];
  for (const item of rawData) {
    const values = item.split('|');
    const entry = {};
    TicketDataKeys.forEach((key, index) => {
      entry[key] = values[index];
    });
    result.push(entry);
  }
  return result;
}

/**
 * 提取价格信息
 * @param {string} yp_info 价格信息字符串
 * @param {string} seat_discount_info 折扣信息字符串
 * @param {object} ticketData 票务数据
 * @returns {object[]} 价格数组
 */
export function extractPrices(yp_info, seat_discount_info, ticketData) {
  const PRICE_STR_LENGTH = 10;
  const DISCOUNT_STR_LENGTH = 5;
  const prices = [];
  const discounts = {};

  for (let i = 0; i < seat_discount_info.length / DISCOUNT_STR_LENGTH; i++) {
    const discount_str = seat_discount_info.slice(
      i * DISCOUNT_STR_LENGTH,
      (i + 1) * DISCOUNT_STR_LENGTH
    );
    discounts[discount_str[0]] = parseInt(discount_str.slice(1), 10);
  }

  for (let i = 0; i < yp_info.length / PRICE_STR_LENGTH; i++) {
    const price_str = yp_info.slice(
      i * PRICE_STR_LENGTH,
      (i + 1) * PRICE_STR_LENGTH
    );
    let seat_type_code;
    if (parseInt(price_str.slice(6, 10), 10) >= 3000) {
      seat_type_code = 'W'; // 无座
    } else if (!Object.keys(SEAT_TYPES).includes(price_str[0])) {
      seat_type_code = 'H'; // 其他坐席
    } else {
      seat_type_code = price_str[0];
    }
    const seat_type = SEAT_TYPES[seat_type_code];
    const price = parseInt(price_str.slice(1, 6), 10) / 10;
    const discount = seat_type_code in discounts ? discounts[seat_type_code] : null;
    prices.push({
      seat_name: seat_type.name,
      short: seat_type.short,
      seat_type_code,
      num: ticketData[`${seat_type.short}_num`],
      price,
      discount,
    });
  }
  return prices;
}

/**
 * 提取特色标签
 * @param {string} dw_flag_str 标签字符串
 * @returns {string[]} 标签数组
 */
export function extractDWFlags(dw_flag_str) {
  const dwFlagList = dw_flag_str.split('#');
  const result = [];
  if ('5' === dwFlagList[0]) {
    result.push(DW_FLAGS[0]);
  }
  if (dwFlagList.length > 1 && '1' === dwFlagList[1]) {
    result.push(DW_FLAGS[1]);
  }
  if (dwFlagList.length > 2) {
    if ('Q' === dwFlagList[2].substring(0, 1)) {
      result.push(DW_FLAGS[2]);
    } else if ('R' === dwFlagList[2].substring(0, 1)) {
      result.push(DW_FLAGS[3]);
    }
  }
  if (dwFlagList.length > 5 && 'D' === dwFlagList[5]) {
    result.push(DW_FLAGS[4]);
  }
  if (dwFlagList.length > 6 && 'z' !== dwFlagList[6]) {
    result.push(DW_FLAGS[5]);
  }
  if (dwFlagList.length > 7 && 'z' !== dwFlagList[7]) {
    result.push(DW_FLAGS[6]);
  }
  return result;
}

/**
 * 格式化历时数据
 * @param {string} all_lishi 历时字符串（如 "H小时M分钟"）
 * @returns {string} 格式化后的历时（hh:mm）
 */
export function extractLishi(all_lishi) {
  const match = all_lishi.match(/(?:(\d+)小时)?(\d+?)分钟/);
  if (!match) {
    throw new Error('extractLishi失败，没有匹配到关键词');
  }
  if (!match[1]) {
    return `00:${match[2].padStart(2, '0')}`;
  }
  return `${match[1].padStart(2, '0')}:${match[2].padStart(2, '0')}`;
}

/**
 * 解析票务信息
 * @param {object[]} ticketsData 票务数据数组
 * @param {Record<string, string>} map 车站代码映射
 * @returns {object[]} 票务信息数组
 */
export function parseTicketsInfo(ticketsData, map) {
  const result = [];
  for (const ticket of ticketsData) {
    const prices = extractPrices(
      ticket.yp_info_new,
      ticket.seat_discount_info,
      ticket
    );
    const dw_flag = extractDWFlags(ticket.dw_flag);
    const startHours = parseInt(ticket.start_time.split(':')[0]);
    const startMinutes = parseInt(ticket.start_time.split(':')[1]);
    const durationHours = parseInt(ticket.lishi.split(':')[0]);
    const durationMinutes = parseInt(ticket.lishi.split(':')[1]);
    const startDate = parse(ticket.start_train_date, 'yyyyMMdd', new Date());
    startDate.setHours(startHours, startMinutes);
    const arriveDate = new Date(startDate);
    arriveDate.setHours(
      startHours + durationHours,
      startMinutes + durationMinutes
    );
    result.push({
      train_no: ticket.train_no,
      start_date: format(startDate, 'yyyy-MM-dd'),
      arrive_date: format(arriveDate, 'yyyy-MM-dd'),
      start_train_code: ticket.station_train_code,
      start_time: ticket.start_time,
      arrive_time: ticket.arrive_time,
      lishi: ticket.lishi,
      from_station: map[ticket.from_station_telecode],
      to_station: map[ticket.to_station_telecode],
      from_station_telecode: ticket.from_station_telecode,
      to_station_telecode: ticket.to_station_telecode,
      prices: prices,
      dw_flag: dw_flag,
    });
  }
  return result;
}

/**
 * 解析经停站原始数据
 * @param {object[]} rawData 原始数据
 * @returns {object[]} 经停站数据
 */
export function parseRouteStationsData(rawData) {
  return rawData.map((item) => item);
}

/**
 * 解析经停站信息
 * @param {object[]} routeStationsData 经停站数据
 * @returns {object[]} 经停站信息
 */
export function parseRouteStationsInfo(routeStationsData) {
  const result = [];
  routeStationsData.forEach((routeStationData, index) => {
    if (index === 0) {
      result.push({
        train_class_name: routeStationData.train_class_name,
        service_type: routeStationData.service_type,
        end_station_name: routeStationData.end_station_name,
        station_name: routeStationData.station_name,
        station_train_code: routeStationData.station_train_code,
        arrive_time: routeStationData.arrive_time,
        start_time: routeStationData.start_time,
        lishi: routeStationData.running_time,
        arrive_day_str: routeStationData.arrive_day_str,
      });
    } else {
      result.push({
        station_name: routeStationData.station_name,
        station_train_code: routeStationData.station_train_code,
        arrive_time: routeStationData.arrive_time,
        start_time: routeStationData.start_time,
        lishi: routeStationData.running_time,
        arrive_day_str: routeStationData.arrive_day_str,
      });
    }
  });
  return result;
}

/**
 * 解析中转票务详情
 * @param {object[]} interlineTicketsData 中转票务数据
 * @returns {object[]} 票务信息数组
 */
export function parseInterlinesTicketInfo(interlineTicketsData) {
  const result = [];
  for (const interlineTicketData of interlineTicketsData) {
    const prices = extractPrices(
      interlineTicketData.yp_info,
      interlineTicketData.seat_discount_info,
      interlineTicketData
    );
    const startHours = parseInt(interlineTicketData.start_time.split(':')[0]);
    const startMinutes = parseInt(interlineTicketData.start_time.split(':')[1]);
    const durationHours = parseInt(interlineTicketData.lishi.split(':')[0]);
    const durationMinutes = parseInt(interlineTicketData.lishi.split(':')[1]);
    const startDate = parse(
      interlineTicketData.start_train_date,
      'yyyyMMdd',
      new Date()
    );
    startDate.setHours(startHours, startMinutes);
    const arriveDate = new Date(startDate);
    arriveDate.setHours(
      startHours + durationHours,
      startMinutes + durationMinutes
    );
    result.push({
      train_no: interlineTicketData.train_no,
      start_train_code: interlineTicketData.station_train_code,
      start_date: format(startDate, 'yyyy-MM-dd'),
      arrive_date: format(arriveDate, 'yyyy-MM-dd'),
      start_time: interlineTicketData.start_time,
      arrive_time: interlineTicketData.arrive_time,
      lishi: interlineTicketData.lishi,
      from_station: interlineTicketData.from_station_name,
      to_station: interlineTicketData.to_station_name,
      from_station_telecode: interlineTicketData.from_station_telecode,
      to_station_telecode: interlineTicketData.to_station_telecode,
      prices: prices,
      dw_flag: extractDWFlags(interlineTicketData.dw_flag),
    });
  }
  return result;
}

/**
 * 解析中转票务信息
 * @param {object[]} interlineData 中转数据
 * @returns {object[]} 中转票务信息
 */
export function parseInterlinesInfo(interlineData) {
  const result = [];
  for (const ticket of interlineData) {
    const interlineTickets = parseInterlinesTicketInfo(ticket.fullList);
    const lishi = extractLishi(ticket.all_lishi);
    result.push({
      lishi: lishi,
      start_time: ticket.start_time,
      start_date: ticket.train_date,
      middle_date: ticket.middle_date,
      arrive_date: ticket.arrive_date,
      arrive_time: ticket.arrive_time,
      from_station_code: ticket.from_station_code,
      from_station_name: ticket.from_station_name,
      middle_station_code: ticket.middle_station_code,
      middle_station_name: ticket.middle_station_name,
      end_station_code: ticket.end_station_code,
      end_station_name: ticket.end_station_name,
      start_train_code: interlineTickets[0].start_train_code,
      first_train_no: ticket.first_train_no,
      second_train_no: ticket.second_train_no,
      train_count: ticket.train_count,
      ticketList: interlineTickets,
      same_station: ticket.same_station === '0',
      same_train: ticket.same_train === 'Y',
      wait_time: ticket.wait_time,
    });
  }
  return result;
}
