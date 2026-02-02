// 车站数据存储
let STATIONS = {};
let CITY_STATIONS = {};
let CITY_CODES = {};
let NAME_STATIONS = {};

/**
 * 初始化车站数据结构
 * @param {Record<string, object>} stationsData 车站数据
 */
export function initStations(stationsData) {
  STATIONS = stationsData;

  // 构建 CITY_STATIONS - 以城市名为键的车站列表
  CITY_STATIONS = {};
  for (const station of Object.values(STATIONS)) {
    const city = station.city;
    if (!CITY_STATIONS[city]) {
      CITY_STATIONS[city] = [];
    }
    CITY_STATIONS[city].push({
      station_code: station.station_code,
      station_name: station.station_name,
    });
  }

  // 构建 CITY_CODES - 以城市名为键的代表车站
  CITY_CODES = {};
  for (const [city, stations] of Object.entries(CITY_STATIONS)) {
    for (const station of stations) {
      if (station.station_name === city) {
        CITY_CODES[city] = station;
        break;
      }
    }
  }

  // 构建 NAME_STATIONS - 以车站名为键的车站记录
  NAME_STATIONS = {};
  for (const station of Object.values(STATIONS)) {
    const stationName = station.station_name;
    NAME_STATIONS[stationName] = {
      station_code: station.station_code,
      station_name: station.station_name,
    };
  }
}

/**
 * 获取所有车站数据
 * @returns {Record<string, object>} 车站数据
 */
export function getStationsData() {
  return STATIONS;
}

/**
 * 按代码获取车站
 * @param {string} code 车站代码
 * @returns {object|undefined} 车站数据
 */
export function getStationByCode(code) {
  return STATIONS[code];
}

/**
 * 获取城市所有车站
 * @param {string} city 城市名
 * @returns {Array|undefined} 车站列表
 */
export function getStationsByCity(city) {
  return CITY_STATIONS[city];
}

/**
 * 获取城市代表车站
 * @param {string} city 城市名
 * @returns {object|undefined} 车站数据
 */
export function getCityCode(city) {
  return CITY_CODES[city];
}

/**
 * 按名称获取车站
 * @param {string} name 车站名
 * @returns {object|undefined} 车站数据
 */
export function getStationByName(name) {
  return NAME_STATIONS[name];
}

/**
 * 检查车站代码是否存在
 * @param {string} code 车站代码
 * @returns {boolean} 是否存在
 */
export function hasStation(code) {
  return code in STATIONS;
}

/**
 * 检查城市是否存在
 * @param {string} city 城市名
 * @returns {boolean} 是否存在
 */
export function hasCity(city) {
  return city in CITY_STATIONS;
}

/**
 * 检查城市代码是否存在
 * @param {string} city 城市名
 * @returns {boolean} 是否存在
 */
export function hasCityCode(city) {
  return city in CITY_CODES;
}

/**
 * 检查车站名是否存在
 * @param {string} name 车站名
 * @returns {boolean} 是否存在
 */
export function hasStationName(name) {
  return name in NAME_STATIONS;
}
