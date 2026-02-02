#!/usr/bin/env node

import { program } from 'commander';
import { startSseAndStreamableHttpMcpServer } from 'mcp-http-server';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { format } from 'date-fns';
import { toZonedTime } from 'date-fns-tz';

// 本地模块
import { VERSION, API_BASE, SEARCH_API_BASE } from './lib/constants.js';
import {
  make12306Request,
  getCookie,
  formatCookies,
  getStations,
  getLCQueryPath,
} from './lib/api.js';
import {
  initStations,
  getStationsData,
  getStationByCode,
  getStationsByCity,
  getCityCode,
  getStationByName,
  hasStation,
  hasCity,
  hasCityCode,
  hasStationName,
} from './lib/stations.js';
import {
  parseTicketsData,
  parseTicketsInfo,
  parseRouteStationsInfo,
  parseInterlinesInfo,
} from './lib/parser.js';
import {
  formatTicketsInfo,
  formatTicketsInfoCSV,
  formatRouteStationsInfo,
  formatInterlinesInfo,
} from './lib/formatter.js';
import { filterTicketsInfo, checkDate } from './lib/filter.js';

// 全局变量
let LCQUERY_PATH;

/**
 * 初始化函数
 */
async function init() {
  const stationsData = await getStations();
  initStations(stationsData);
  LCQUERY_PATH = await getLCQueryPath();
}

// 创建 MCP 服务器实例
export const server = new McpServer({
  name: '12306-mcp',
  version: VERSION,
  capabilities: {
    resources: {},
    tools: {},
  },
  instructions:
    '该服务主要用于帮助用户查询火车票信息、特定列车的经停站信息以及相关的车站信息。请仔细理解用户的意图，并按以下指引选择合适的接口：\n\n' +
    '**原则：**\n' +
    '*   **必要时追问**：如果用户信息不足以调用接口，请向用户追问缺失的信息。\n' +
    '*   **清晰呈现结果**：将接口返回的信息以用户易于理解的方式进行呈现。\n\n' +
    '*   **尽量精确需求**：尽量利用筛选功能筛选用户需要的车票信息，从而简短上下文长度。\n\n' +
    '请根据上述指引选择接口。',
});

// 资源定义：所有车站数据
server.resource('stations', 'data://all-stations', async (uri) => ({
  contents: [{ uri: uri.href, text: JSON.stringify(getStationsData()) }],
}));

// 工具：获取当前日期
server.tool(
  'get-current-date',
  '获取当前日期，以上海时区（Asia/Shanghai, UTC+8）为准，返回格式为 "yyyy-MM-dd"。主要用于解析用户提到的相对日期（如"明天"、"下周三"），提供准确的日期输入。',
  {},
  async () => {
    try {
      const timeZone = 'Asia/Shanghai';
      const nowInShanghai = toZonedTime(new Date(), timeZone);
      const formattedDate = format(nowInShanghai, 'yyyy-MM-dd');
      return {
        content: [{ type: 'text', text: formattedDate }],
      };
    } catch (error) {
      console.error('Error getting current date:', error);
      return {
        content: [
          {
            type: 'text',
            text: 'Error: Failed to get current date.',
          },
        ],
      };
    }
  }
);

// 工具：查询城市所有车站
server.tool(
  'get-stations-code-in-city',
  '通过中文城市名查询该城市 **所有** 火车站的名称及其对应的 `station_code`，结果是一个包含多个车站信息的列表。',
  {
    city: z.string().describe('中文城市名称，例如："北京", "上海"'),
  },
  async ({ city }) => {
    if (!hasCity(city)) {
      return {
        content: [{ type: 'text', text: 'Error: City not found. ' }],
      };
    }
    return {
      content: [{ type: 'text', text: JSON.stringify(getStationsByCity(city)) }],
    };
  }
);

// 工具：查询城市代表车站
server.tool(
  'get-station-code-of-citys',
  '通过中文城市名查询代表该城市的 `station_code`。此接口主要用于在用户提供**城市名**作为出发地或到达地时，为接口准备 `station_code` 参数。',
  {
    citys: z
      .string()
      .describe(
        '要查询的城市，比如"北京"。若要查询多个城市，请用|分割，比如"北京|上海"。'
      ),
  },
  async ({ citys }) => {
    const result = {};
    for (const city of citys.split('|')) {
      if (!hasCityCode(city)) {
        result[city] = { error: '未检索到城市。' };
      } else {
        result[city] = getCityCode(city);
      }
    }
    return {
      content: [{ type: 'text', text: JSON.stringify(result) }],
    };
  }
);

// 工具：按名称查询车站
server.tool(
  'get-station-code-by-names',
  '通过具体的中文车站名查询其 `station_code` 和车站名。此接口主要用于在用户提供**具体车站名**作为出发地或到达地时，为接口准备 `station_code` 参数。',
  {
    stationNames: z
      .string()
      .describe(
        '具体的中文车站名称，例如："北京南", "上海虹桥"。若要查询多个站点，请用|分割，比如"北京南|上海虹桥"。'
      ),
  },
  async ({ stationNames }) => {
    const result = {};
    for (let stationName of stationNames.split('|')) {
      stationName = stationName.endsWith('站')
        ? stationName.slice(0, -1)
        : stationName;
      if (!hasStationName(stationName)) {
        result[stationName] = { error: '未检索到车站。' };
      } else {
        result[stationName] = getStationByName(stationName);
      }
    }
    return {
      content: [{ type: 'text', text: JSON.stringify(result) }],
    };
  }
);

// 工具：按代码查询车站
server.tool(
  'get-station-by-telecode',
  '通过车站的 `station_telecode` 查询车站的详细信息，包括名称、拼音、所属城市等。此接口主要用于在已知 `telecode` 的情况下获取更完整的车站数据，或用于特殊查询及调试目的。一般用户对话流程中较少直接触发。',
  {
    stationTelecode: z
      .string()
      .describe('车站的 `station_telecode` (3位字母编码)'),
  },
  async ({ stationTelecode }) => {
    if (!hasStation(stationTelecode)) {
      return {
        content: [{ type: 'text', text: 'Error: Station not found. ' }],
      };
    }
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(getStationByCode(stationTelecode)),
        },
      ],
    };
  }
);

// 工具：查询余票
server.tool(
  'get-tickets',
  '查询12306余票信息。',
  {
    date: z
      .string()
      .length(10)
      .describe(
        '查询日期，格式为 "yyyy-MM-dd"。如果用户提供的是相对日期（如"明天"），请务必先调用 `get-current-date` 接口获取当前日期，并计算出目标日期。'
      ),
    fromStation: z
      .string()
      .describe(
        '出发地的 `station_code` 。必须是通过 `get-station-code-by-names` 或 `get-station-code-of-citys` 接口查询得到的编码，严禁直接使用中文地名。'
      ),
    toStation: z
      .string()
      .describe(
        '到达地的 `station_code` 。必须是通过 `get-station-code-by-names` 或 `get-station-code-of-citys` 接口查询得到的编码，严禁直接使用中文地名。'
      ),
    trainFilterFlags: z
      .string()
      .regex(/^[GDZTKOFS]*$/)
      .max(8)
      .optional()
      .default('')
      .describe(
        '车次筛选条件，默认为空，即不筛选。支持多个标志同时筛选。例如用户说"高铁票"，则应使用 "G"。可选标志：[G(高铁/城际),D(动车),Z(直达特快),T(特快),K(快速),O(其他),F(复兴号),S(智能动车组)]'
      ),
    earliestStartTime: z
      .number()
      .min(0)
      .max(24)
      .optional()
      .default(0)
      .describe('最早出发时间（0-24），默认为0。'),
    latestStartTime: z
      .number()
      .min(0)
      .max(24)
      .optional()
      .default(24)
      .describe('最迟出发时间（0-24），默认为24。'),
    sortFlag: z
      .string()
      .optional()
      .default('')
      .describe(
        '排序方式，默认为空，即不排序。仅支持单一标识。可选标志：[startTime(出发时间从早到晚), arriveTime(抵达时间从早到晚), duration(历时从短到长)]'
      ),
    sortReverse: z
      .boolean()
      .optional()
      .default(false)
      .describe('是否逆向排序结果，默认为false。仅在设置了sortFlag时生效。'),
    limitedNum: z
      .number()
      .min(0)
      .optional()
      .default(0)
      .describe('返回的余票数量限制，默认为0，即不限制。'),
    format: z
      .string()
      .regex(/^(text|csv|json)$/i)
      .default('text')
      .optional()
      .describe(
        '返回结果格式，默认为text，建议使用text与csv。可选标志：[text, csv, json]'
      ),
  },
  async ({
    date,
    fromStation,
    toStation,
    trainFilterFlags,
    earliestStartTime,
    latestStartTime,
    sortFlag,
    sortReverse,
    limitedNum,
    format: outputFormat,
  }) => {
    // 检查日期是否早于当前日期
    if (!checkDate(date)) {
      return {
        content: [
          {
            type: 'text',
            text: 'Error: The date cannot be earlier than today.',
          },
        ],
      };
    }
    if (!hasStation(fromStation) || !hasStation(toStation)) {
      return {
        content: [{ type: 'text', text: 'Error: Station not found. ' }],
      };
    }
    const queryParams = new URLSearchParams({
      'leftTicketDTO.train_date': date,
      'leftTicketDTO.from_station': fromStation,
      'leftTicketDTO.to_station': toStation,
      purpose_codes: 'ADULT',
    });
    const queryUrl = `${API_BASE}/otn/leftTicket/query`;
    const cookies = await getCookie();
    if (cookies == null || Object.entries(cookies).length === 0) {
      return {
        content: [
          {
            type: 'text',
            text: 'Error: get cookie failed. Check your network.',
          },
        ],
      };
    }
    const queryResponse = await make12306Request(queryUrl, queryParams, {
      Cookie: formatCookies(cookies),
    });
    if (queryResponse === null || queryResponse === undefined) {
      return {
        content: [{ type: 'text', text: 'Error: get tickets data failed. ' }],
      };
    }
    const ticketsData = parseTicketsData(queryResponse.data.result);
    let ticketsInfo;
    try {
      ticketsInfo = parseTicketsInfo(ticketsData, queryResponse.data.map);
    } catch (error) {
      console.error('Error: parse tickets info failed. ', error);
      return {
        content: [
          {
            type: 'text',
            text: 'Error: parse tickets info failed. ',
          },
        ],
      };
    }
    const filteredTicketsInfo = filterTicketsInfo(
      ticketsInfo,
      trainFilterFlags,
      earliestStartTime,
      latestStartTime,
      sortFlag,
      sortReverse,
      limitedNum
    );
    let formatedResult;
    switch (outputFormat) {
      case 'csv':
        formatedResult = formatTicketsInfoCSV(filteredTicketsInfo);
        break;
      case 'json':
        formatedResult = JSON.stringify(filteredTicketsInfo);
        break;
      default:
        formatedResult = formatTicketsInfo(filteredTicketsInfo);
        break;
    }
    return {
      content: [
        {
          type: 'text',
          text: formatedResult,
        },
      ],
    };
  }
);

// 工具：查询中转票
server.tool(
  'get-interline-tickets',
  '查询12306中转余票信息。尚且只支持查询前十条。',
  {
    date: z
      .string()
      .length(10)
      .describe(
        '查询日期，格式为 "yyyy-MM-dd"。如果用户提供的是相对日期（如"明天"），请务必先调用 `get-current-date` 接口获取当前日期，并计算出目标日期。'
      ),
    fromStation: z
      .string()
      .describe(
        '出发地的 `station_code` 。必须是通过 `get-station-code-by-names` 或 `get-station-code-of-citys` 接口查询得到的编码，严禁直接使用中文地名。'
      ),
    toStation: z
      .string()
      .describe(
        '出发地的 `station_code` 。必须是通过 `get-station-code-by-names` 或 `get-station-code-of-citys` 接口查询得到的编码，严禁直接使用中文地名。'
      ),
    middleStation: z
      .string()
      .optional()
      .default('')
      .describe(
        '中转地的 `station_code` ，可选。必须是通过 `get-station-code-by-names` 或 `get-station-code-of-citys` 接口查询得到的编码，严禁直接使用中文地名。'
      ),
    showWZ: z
      .boolean()
      .optional()
      .default(false)
      .describe('是否显示无座车，默认不显示无座车。'),
    trainFilterFlags: z
      .string()
      .regex(/^[GDZTKOFS]*$/)
      .max(8)
      .optional()
      .default('')
      .describe(
        '车次筛选条件，默认为空。从以下标志中选取多个条件组合[G(高铁/城际),D(动车),Z(直达特快),T(特快),K(快速),O(其他),F(复兴号),S(智能动车组)]'
      ),
    earliestStartTime: z
      .number()
      .min(0)
      .max(24)
      .optional()
      .default(0)
      .describe('最早出发时间（0-24），默认为0。'),
    latestStartTime: z
      .number()
      .min(0)
      .max(24)
      .optional()
      .default(24)
      .describe('最迟出发时间（0-24），默认为24。'),
    sortFlag: z
      .string()
      .optional()
      .default('')
      .describe(
        '排序方式，默认为空，即不排序。仅支持单一标识。可选标志：[startTime(出发时间从早到晚), arriveTime(抵达时间从早到晚), duration(历时从短到长)]'
      ),
    sortReverse: z
      .boolean()
      .optional()
      .default(false)
      .describe('是否逆向排序结果，默认为false。仅在设置了sortFlag时生效。'),
    limitedNum: z
      .number()
      .min(1)
      .optional()
      .default(10)
      .describe('返回的中转余票数量限制，默认为10。'),
    format: z
      .string()
      .regex(/^(text|json)$/i)
      .default('text')
      .optional()
      .describe(
        '返回结果格式，默认为text，建议使用text。可选标志：[text, json]'
      ),
  },
  async ({
    date,
    fromStation,
    toStation,
    middleStation,
    showWZ,
    trainFilterFlags,
    earliestStartTime,
    latestStartTime,
    sortFlag,
    sortReverse,
    limitedNum,
    format: outputFormat,
  }) => {
    // 检查日期是否早于当前日期
    if (!checkDate(date)) {
      return {
        content: [
          {
            type: 'text',
            text: 'Error: The date cannot be earlier than today.',
          },
        ],
      };
    }
    if (!hasStation(fromStation) || !hasStation(toStation)) {
      return {
        content: [{ type: 'text', text: 'Error: Station not found. ' }],
      };
    }
    const queryUrl = `${API_BASE}${LCQUERY_PATH}`;
    const cookies = await getCookie();
    if (cookies == null || Object.entries(cookies).length === 0) {
      return {
        content: [
          {
            type: 'text',
            text: 'Error: get cookie failed. Check your network.',
          },
        ],
      };
    }

    let interlineData = [];
    const queryParams = new URLSearchParams({
      train_date: date,
      from_station_telecode: fromStation,
      to_station_telecode: toStation,
      middle_station: middleStation,
      result_index: '0',
      can_query: 'Y',
      isShowWZ: showWZ ? 'Y' : 'N',
      purpose_codes: '00',
      channel: 'E',
    });
    while (interlineData.length < limitedNum) {
      const queryResponse = await make12306Request(queryUrl, queryParams, {
        Cookie: formatCookies(cookies),
      });
      // 处理请求错误
      if (queryResponse === null || queryResponse === undefined) {
        return {
          content: [
            {
              type: 'text',
              text: 'Error: request interline tickets data failed. ',
            },
          ],
        };
      }
      // 请求成功，但查询有误
      if (typeof queryResponse.data === 'string') {
        return {
          content: [
            {
              type: 'text',
              text: `很抱歉，未查到相关的列车余票。(${queryResponse.errorMsg})`,
            },
          ],
        };
      }
      interlineData = interlineData.concat(queryResponse.data.middleList);
      if (queryResponse.data.can_query === 'N') {
        break;
      }
      queryParams.set('result_index', queryResponse.data.result_index.toString());
    }
    // 请求和查询都没问题
    let interlineTicketsInfo;
    try {
      interlineTicketsInfo = parseInterlinesInfo(interlineData);
    } catch (error) {
      return {
        content: [
          {
            type: 'text',
            text: `Error: parse tickets info failed. ${error}`,
          },
        ],
      };
    }
    const filteredInterlineTicketsInfo = filterTicketsInfo(
      interlineTicketsInfo,
      trainFilterFlags,
      earliestStartTime,
      latestStartTime,
      sortFlag,
      sortReverse,
      limitedNum
    );
    let formatedResult;
    switch (outputFormat) {
      case 'json':
        formatedResult = JSON.stringify(filteredInterlineTicketsInfo);
        break;
      default:
        formatedResult = formatInterlinesInfo(filteredInterlineTicketsInfo);
        break;
    }
    return {
      content: [
        {
          type: 'text',
          text: formatedResult,
        },
      ],
    };
  }
);

// 工具：查询经停站
server.tool(
  'get-train-route-stations',
  '查询特定列车车次在指定区间内的途径车站、到站时间、出发时间及停留时间等详细经停信息。当用户询问某趟具体列车的经停站时使用此接口。',
  {
    trainCode: z
      .string()
      .describe('要查询的车次 `train_code`，例如"G1033"。'),
    departDate: z
      .string()
      .length(10)
      .describe(
        '列车出发的日期 (格式: yyyy-MM-dd)。如果用户提供的是相对日期，请务必先调用 `get-current-date` 解析。'
      ),
    format: z
      .string()
      .regex(/^(text|json)$/i)
      .default('text')
      .optional()
      .describe(
        '返回结果格式，默认为text，建议使用text。可选标志：[text, json]'
      ),
  },
  async ({ trainCode, departDate, format: outputFormat }) => {
    const searchParams = new URLSearchParams({
      keyword: trainCode,
      date: departDate.replaceAll('-', ''),
    });
    const searchUrl = `${SEARCH_API_BASE}/search/v1/train/search`;
    const searchResponse = await make12306Request(searchUrl, searchParams);
    if (
      searchResponse == null ||
      searchResponse.data.length === 0 ||
      searchResponse.data === undefined
    ) {
      return {
        content: [
          {
            type: 'text',
            text: '很抱歉，未查询到对应车次。',
          },
        ],
      };
    }

    const searchData = searchResponse.data[0];
    const queryParams = new URLSearchParams({
      'leftTicketDTO.train_no': searchData.train_no,
      'leftTicketDTO.train_date': departDate,
      rand_code: '',
    });
    const queryUrl = `${API_BASE}/otn/queryTrainInfo/query`;
    const cookies = await getCookie();
    if (cookies == null || Object.entries(cookies).length === 0) {
      return {
        content: [
          {
            type: 'text',
            text: 'Error: get cookie failed. Check your network.',
          },
        ],
      };
    }
    const queryResponse = await make12306Request(queryUrl, queryParams, {
      Cookie: formatCookies(cookies),
    });
    if (queryResponse == null || queryResponse.data === undefined) {
      return {
        content: [
          {
            type: 'text',
            text: 'Error: get train route stations failed. ',
          },
        ],
      };
    }
    const routeStationsInfo = parseRouteStationsInfo(queryResponse.data.data);
    if (routeStationsInfo.length === 0) {
      return {
        content: [{ type: 'text', text: '未查询到相关车次信息。' }],
      };
    }
    let formatedResult;
    switch (outputFormat) {
      case 'json':
        formatedResult = JSON.stringify(routeStationsInfo);
        break;
      default:
        formatedResult = formatRouteStationsInfo(routeStationsInfo);
        break;
    }
    return {
      content: [{ type: 'text', text: formatedResult }],
    };
  }
);

// CLI 配置
program
  .name('mcp-server-12306')
  .description('MCP server for 12306')
  .version(VERSION)
  .option(
    '--host <host>',
    'host to bind server to. Default is localhost. Use 0.0.0.0 to bind to all interfaces.'
  )
  .option('--port <port>', 'port to listen on for SSE and HTTP transport.')
  .action(async (options) => {
    try {
      await init();
      if (options.port || options.host) {
        await startSseAndStreamableHttpMcpServer({
          host: options.host,
          port: options.port,
          createMcpServer: async () => {
            return server;
          },
        });
      } else {
        const transport = new StdioServerTransport();
        await server.connect(transport);
        console.error('12306 MCP Server running on stdio @xuqssq');
      }
    } catch (error) {
      console.error('Fatal error in main():', error);
      process.exit(1);
    }
  });

program.parse();
