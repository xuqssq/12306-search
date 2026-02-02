// 版本号
export const VERSION = '0.3.7';

// API 基础 URL
export const API_BASE = 'https://kyfw.12306.cn';
export const SEARCH_API_BASE = 'https://search.12306.cn';
export const WEB_URL = 'https://www.12306.cn/index/';
export const LCQUERY_INIT_URL = 'https://kyfw.12306.cn/otn/lcQuery/init';

// 缺失的车站数据
export const MISSING_STATIONS = [
  {
    station_id: '@cdd',
    station_name: '成  都东',
    station_code: 'WEI',
    station_pinyin: 'chengdudong',
    station_short: 'cdd',
    station_index: '',
    code: '1707',
    city: '成都',
    r1: '',
    r2: '',
  },
];

// 座位类型简称映射
export const SEAT_SHORT_TYPES = {
  swz: '商务座',
  tz: '特等座',
  zy: '一等座',
  ze: '二等座',
  gr: '高软卧',
  srrb: '动卧',
  rw: '软卧',
  yw: '硬卧',
  rz: '软座',
  yz: '硬座',
  wz: '无座',
  qt: '其他',
  gg: '',
  yb: '',
};

// 座位类型详细映射
export const SEAT_TYPES = {
  '9': { name: '商务座', short: 'swz' },
  P: { name: '特等座', short: 'tz' },
  M: { name: '一等座', short: 'zy' },
  D: { name: '优选一等座', short: 'zy' },
  O: { name: '二等座', short: 'ze' },
  S: { name: '二等包座', short: 'ze' },
  '6': { name: '高级软卧', short: 'gr' },
  A: { name: '高级动卧', short: 'gr' },
  '4': { name: '软卧', short: 'rw' },
  I: { name: '一等卧', short: 'rw' },
  F: { name: '动卧', short: 'rw' },
  '3': { name: '硬卧', short: 'yw' },
  J: { name: '二等卧', short: 'yw' },
  '2': { name: '软座', short: 'rz' },
  '1': { name: '硬座', short: 'yz' },
  W: { name: '无座', short: 'wz' },
  WZ: { name: '无座', short: 'wz' },
  H: { name: '其他', short: 'qt' },
};

// 特色标签
export const DW_FLAGS = [
  '智能动车组',
  '复兴号',
  '静音车厢',
  '温馨动卧',
  '动感号',
  '支持选铺',
  '老年优惠',
];

// 票务数据字段键（用于解析管道分隔的字符串）
export const TicketDataKeys = [
  'secret_str',
  'button_text_info',
  'train_no',
  'station_train_code',
  'start_station_telecode',
  'end_station_telecode',
  'from_station_telecode',
  'to_station_telecode',
  'start_time',
  'arrive_time',
  'lishi',
  'can_web_buy',
  'yp_info',
  'start_train_date',
  'train_seat_feature',
  'location_code',
  'from_station_no',
  'to_station_no',
  'is_support_card',
  'controlled_train_flag',
  'gg_num',
  'gr_num',
  'qt_num',
  'rw_num',
  'rz_num',
  'tz_num',
  'wz_num',
  'yb_num',
  'yw_num',
  'yz_num',
  'ze_num',
  'zy_num',
  'swz_num',
  'srrb_num',
  'yp_ex',
  'seat_types',
  'exchange_train_flag',
  'houbu_train_flag',
  'houbu_seat_limit',
  'yp_info_new',
  'dw_flag',
  'stopcheckTime',
  'country_flag',
  'local_arrive_time',
  'local_start_time',
  'bed_level_info',
  'seat_discount_info',
  'sale_time',
];

// 车站数据字段键
export const StationDataKeys = [
  'station_id',
  'station_name',
  'station_code',
  'station_pinyin',
  'station_short',
  'station_index',
  'code',
  'city',
  'r1',
  'r2',
];
