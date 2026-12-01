// Fail closed before DNS/connect for all non-local TCP and HTTP requests.
const net = require('node:net');
const local = host => !host || ['localhost', '127.0.0.1', '::1', '[::1]'].includes(host);
const deepseekOnly = process.env.ORBIT_DEMO_JUDGE_DEEPSEEK_ONLY === '1';
const permitted = host => local(host) || (deepseekOnly && host === 'api.deepseek.com');
const connect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  const raw = Array.isArray(args[0]) ? args[0] : args;
  const options = raw[0];
  const host = options && typeof options === 'object' ? options.host ?? options.hostname : typeof raw[1] === 'string' ? raw[1] : undefined;
  if (!permitted(host)) throw Error('DEMO_NONLOCAL_NETWORK_REFUSED');
  return connect.apply(this, args);
};
const originalFetch = globalThis.fetch;
let deepseekCalls = 0;
if (originalFetch) globalThis.fetch = (input, init) => {
  const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
  if (!local(url.hostname)) {
    if (!deepseekOnly || url.href !== 'https://api.deepseek.com/chat/completions') return Promise.reject(Error('DEMO_NONLOCAL_FETCH_REFUSED'));
    if (++deepseekCalls > 3) return Promise.reject(Error('DEMO_DEEPSEEK_CALL_LIMIT'));
  }
  return originalFetch(input, init);
};
