import { Agent, fetch as undiciFetch } from 'undici';
import { SocksClient } from 'socks';
import { connect as tlsConnect } from 'tls';

// SOCKS5 代理配置
// 格式: socks5h://username:password@host:port
// 可通过环境变量 SOCKS_PROXY_URL 配置，设为空字符串禁用代理
const DEFAULT_PROXY_URL = null;

// 'socks5h://if:xuqssq@127.0.0.1:6666'

/**
 * 解析代理 URL
 * @param {string} proxyUrl 代理 URL
 * @returns {object} 解析后的代理配置
 */
function parseProxyUrl(proxyUrl) {
  const url = new URL(proxyUrl);
  return {
    host: url.hostname,
    port: parseInt(url.port, 10),
    type: 5, // SOCKS5
    userId: url.username || undefined,
    password: url.password || undefined,
  };
}

/**
 * 获取代理 URL
 * @returns {string|null} 代理 URL，如果禁用则返回 null
 */
export const getProxyUrl = () => {
  const proxyUrl = process.env.SOCKS_PROXY_URL ?? DEFAULT_PROXY_URL;
  return proxyUrl || null;
};

/**
 * 创建支持 SOCKS5 代理的 undici Agent
 * @param {string} proxyUrl 代理 URL
 * @returns {Agent} undici Agent
 */
function createSocksDispatcher(proxyUrl) {
  const proxyOptions = parseProxyUrl(proxyUrl);

  return new Agent({
    connect: async (options, callback) => {
      const { hostname, port, protocol } = options;

      try {
        const { socket } = await SocksClient.createConnection({
          proxy: proxyOptions,
          command: 'connect',
          destination: {
            host: hostname,
            port: parseInt(port, 10),
          },
        });

        // 如果是 HTTPS，需要升级到 TLS
        if (protocol === 'https:') {
          const tlsSocket = tlsConnect({
            socket,
            servername: hostname,
            rejectUnauthorized: false, // 12306 可能有证书问题
          });

          tlsSocket.on('secureConnect', () => {
            callback(null, tlsSocket);
          });

          tlsSocket.on('error', (err) => {
            callback(err, null);
          });
        } else {
          callback(null, socket);
        }
      } catch (err) {
        callback(err, null);
      }
    },
  });
}

// 缓存 dispatcher 实例
let cachedDispatcher = null;
let cachedProxyUrl = null;

/**
 * 获取或创建 dispatcher
 * @param {string|null} proxyUrl 代理 URL
 * @returns {Agent|undefined} dispatcher
 */
function getDispatcher(proxyUrl) {
  if (!proxyUrl) {
    return undefined;
  }

  if (cachedDispatcher && cachedProxyUrl === proxyUrl) {
    return cachedDispatcher;
  }

  cachedDispatcher = createSocksDispatcher(proxyUrl);
  cachedProxyUrl = proxyUrl;
  return cachedDispatcher;
}

/**
 * 支持代理的 fetch 函数
 * @param {string} url 请求 URL
 * @param {object} [options] fetch 选项
 * @param {string} [options.proxyUrl] 可选的代理 URL
 * @returns {Promise<Response>} fetch 响应
 */
export const proxyFetch = async (url, options = {}) => {
  const { proxyUrl = getProxyUrl(), ...fetchOptions } = options;

  const dispatcher = getDispatcher(proxyUrl);

  if (dispatcher) {
    return undiciFetch(url, {
      ...fetchOptions,
      dispatcher,
    });
  }

  return undiciFetch(url, fetchOptions);
};
