/**
 * 格式化票量状态
 * @param {string} num 票量数字或状态字符串
 * @returns {string} 格式化后的票量描述
 */
export function formatTicketStatus(num) {
  if (num.match(/^\d+$/)) {
    const count = parseInt(num);
    if (count === 0) {
      return '无票';
    } else {
      return `剩余${count}张票`;
    }
  }

  switch (num) {
    case '有':
    case '充足':
      return '有票';
    case '无':
    case '--':
    case '':
      return '无票';
    case '候补':
      return '无票需候补';
    default:
      return `${num}票`;
  }
}

/**
 * 格式化票务信息为文本
 * @param {object[]} ticketsInfo 票务信息数组
 * @returns {string} 格式化后的文本
 */
export function formatTicketsInfo(ticketsInfo) {
  if (ticketsInfo.length === 0) {
    return '没有查询到相关车次信息';
  }
  let result = '车次|出发站 -> 到达站|出发时间 -> 到达时间|历时\n';
  ticketsInfo.forEach((ticketInfo) => {
    let infoStr = '';
    infoStr += `${ticketInfo.start_train_code} ${ticketInfo.from_station}(telecode:${ticketInfo.from_station_telecode}) -> ${ticketInfo.to_station}(telecode:${ticketInfo.to_station_telecode}) ${ticketInfo.start_time} -> ${ticketInfo.arrive_time} 历时：${ticketInfo.lishi}`;
    ticketInfo.prices.forEach((price) => {
      const ticketStatus = formatTicketStatus(price.num);
      infoStr += `\n- ${price.seat_name}: ${ticketStatus} ${price.price}元`;
    });
    result += `${infoStr}\n`;
  });
  return result;
}

/**
 * 格式化票务信息为 CSV
 * @param {object[]} ticketsInfo 票务信息数组
 * @returns {string} CSV 格式文本
 */
export function formatTicketsInfoCSV(ticketsInfo) {
  if (ticketsInfo.length === 0) {
    return '没有查询到相关车次信息';
  }
  let result = '车次,出发站,到达站,出发时间,到达时间,历时,票价,特色标签\n';
  ticketsInfo.forEach((ticketInfo) => {
    let infoStr = '';
    infoStr += `${ticketInfo.start_train_code},${ticketInfo.from_station}(telecode:${ticketInfo.from_station_telecode}),${ticketInfo.to_station}(telecode:${ticketInfo.to_station_telecode}),${ticketInfo.start_time},${ticketInfo.arrive_time},${ticketInfo.lishi},[`;
    ticketInfo.prices.forEach((price) => {
      const ticketStatus = formatTicketStatus(price.num);
      infoStr += `${price.seat_name}: ${ticketStatus}${price.price}元,`;
    });
    infoStr += `],${
      ticketInfo.dw_flag.length === 0 ? '/' : ticketInfo.dw_flag.join('&')
    }`;
    result += `${infoStr}\n`;
  });
  return result;
}

/**
 * 格式化经停站信息
 * @param {object[]} routeStationsInfo 经停站信息数组
 * @returns {string} 格式化后的文本
 */
export function formatRouteStationsInfo(routeStationsInfo) {
  let result = `${routeStationsInfo[0].station_train_code}次列车（${
    routeStationsInfo[0].train_class_name
  } ${
    routeStationsInfo[0].service_type === '0' ? '无空调' : '有空调'
  }）\n站序|车站|车次|到达时间|出发时间|历时(hh:mm)\n`;
  routeStationsInfo.forEach((routeStationInfo, index) => {
    result += `${index + 1}|${routeStationInfo.station_name}|${
      routeStationInfo.station_train_code
    }|${routeStationInfo.arrive_time}|${routeStationInfo.start_time}|${
      routeStationInfo.arrive_day_str
    } ${routeStationInfo.lishi}\n`;
  });
  return result;
}

/**
 * 格式化中转票务信息
 * @param {object[]} interlinesInfo 中转票务信息数组
 * @returns {string} 格式化后的文本
 */
export function formatInterlinesInfo(interlinesInfo) {
  let result =
    '出发时间 -> 到达时间 | 出发车站 -> 中转车站 -> 到达车站 | 换乘标志 |换乘等待时间| 总历时\n\n';
  interlinesInfo.forEach((interlineInfo) => {
    result += `${interlineInfo.start_date} ${interlineInfo.start_time} -> ${interlineInfo.arrive_date} ${interlineInfo.arrive_time} | `;
    result += `${interlineInfo.from_station_name} -> ${interlineInfo.middle_station_name} -> ${interlineInfo.end_station_name} | `;
    result += `${
      interlineInfo.same_train
        ? '同车换乘'
        : interlineInfo.same_station
        ? '同站换乘'
        : '换站换乘'
    } | ${interlineInfo.wait_time} | ${interlineInfo.lishi}\n\n`;
    result +=
      '\t' +
      formatTicketsInfo(interlineInfo.ticketList).replace(/\n/g, '\n\t');
    result += '\n';
  });
  return result;
}
