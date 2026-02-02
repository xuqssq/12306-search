import { proxyFetch } from './proxy.js';
import {
  API_BASE,
  WEB_URL,
  LCQUERY_INIT_URL,
  MISSING_STATIONS,
  StationDataKeys,
} from './constants.js';

/**
 * 解析 Cookie 字符串数组为键值对对象
 * @param {string[]} cookies Cookie 字符串数组
 * @returns {Record<string, string>} Cookie 键值对
 */
export function parseCookies(cookies) {
  const cookieRecord = {};
  cookies.forEach((cookie) => {
    const keyValuePart = cookie.split(';')[0];
    const [key, value] = keyValuePart.split('=');
    if (key && value) {
      cookieRecord[key.trim()] = value.trim();
    }
  });
  return cookieRecord;
}

/**
 * 格式化 Cookie 对象为请求头字符串
 * @param {Record<string, string>} cookies Cookie 键值对
 * @returns {string} Cookie 字符串
 */
export function formatCookies(cookies) {
  return Object.entries(cookies)
    .map(([key, value]) => `${key}=${value}`)
    .join('; ');
}

/**
 * 获取 12306 Cookie
 * @returns {Promise<Record<string, string>|null>} Cookie 对象或 null
 */
export async function getCookie() {
  const url = `${API_BASE}/otn/leftTicket/init`;
  try {
    const response = await proxyFetch(url);
    const setCookieHeader = response.headers.getSetCookie?.() ||
      response.headers.get('set-cookie');
    if (setCookieHeader) {
      const cookies = Array.isArray(setCookieHeader)
        ? setCookieHeader
        : [setCookieHeader];
      return parseCookies(cookies);
    }
    return null;
  } catch (error) {
    console.error('Error getting cookie:', error);
    return null;
  }
}

/**
 * 通用 12306 请求函数
 * @param {string|URL} url 请求 URL
 * @param {URLSearchParams} params 查询参数
 * @param {Record<string, string>} headers 请求头
 * @returns {Promise<any|null>} 响应数据或 null
 */
export async function make12306Request(url, params = new URLSearchParams(), headers = {}) {
  try {
    const fullUrl = params.toString() ? `${url}?${params.toString()}` : String(url);
    const response = await proxyFetch(fullUrl, { headers });

    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('text/html') || contentType.includes('application/javascript')) {
      return await response.text();
    }

    return await response.json();
  } catch (error) {
    console.error('Error making 12306 request:', error);
    return null;
  }
}

/**
 * 解析车站数据字符串
 * @param {string} rawData 原始车站数据字符串
 * @returns {Record<string, object>} 车站数据记录
 */
function parseStationsData(rawData) {
  const result = {};
  const dataArray = rawData.split('|');
  const dataList = [];
  for (let i = 0; i < Math.floor(dataArray.length / 10); i++) {
    dataList.push(dataArray.slice(i * 10, i * 10 + 10));
  }
  for (const group of dataList) {
    const station = {};
    StationDataKeys.forEach((key, index) => {
      station[key] = group[index];
    });
    if (!station.station_code) {
      continue;
    }
    result[station.station_code] = station;
  }
  return result;
}

/**
 * 获取所有车站数据
 * @returns {Promise<Record<string, object>>} 车站数据记录
 */
export async function getStations() {
  const html = await make12306Request(WEB_URL);
  if (html == null) {
    throw new Error('Error: get 12306 web page failed.');
  }
  const match = html.match('.(/script/core/common/station_name.+?.js)');
  if (match == null) {
    throw new Error('Error: get station name js file failed.');
  }
  const stationNameJSFilePath = match[0];
  const stationNameJS = await make12306Request(new URL(stationNameJSFilePath, WEB_URL));
  if (stationNameJS == null) {
    throw new Error('Error: get station name js file failed.');
  }
  const rawData = eval(stationNameJS.replace('var station_names =', ''));
  const stationsData = parseStationsData(rawData);
  // 加上缺失的车站信息
  for (const station of MISSING_STATIONS) {
    if (!stationsData[station.station_code]) {
      stationsData[station.station_code] = station;
    }
  }
  return stationsData;
}

/**
 * 获取中转查询路径
 * @returns {Promise<string>} 中转查询路径
 */
export async function getLCQueryPath() {
  const html = await make12306Request(LCQUERY_INIT_URL);
  if (html == null) {
    throw new Error('Error: get 12306 web page failed.');
  }
  const match = html.match(/ var lc_search_url = '(.+?)'/);
  if (match == null) {
    throw new Error('Error: get LC query path failed.');
  }
  return match[1];
}
