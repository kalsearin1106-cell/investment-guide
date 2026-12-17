import { createApiRequestQueue } from './api-request-queue.js';
import { configuredRequestBudget } from './request-budget.js';

// Provider quotas are per API group. A full listing must not stall a quote.
export function tossRequestGroup(path) {
  const pathname = path.split('?')[0];
  if (pathname === '/api/v1/stocks/all') return 'stockAll';
  if (pathname === '/api/v1/stocks' || pathname.startsWith('/api/v1/stocks/')) return 'stock';
  if (pathname === '/api/v1/candles') return 'chart';
  if (pathname === '/api/v1/market-indicators/prices') return 'indicatorPrice';
  if (/^\/api\/v1\/market-indicators\/[^/]+\/candles$/.test(pathname)) return 'indicatorChart';
  if (pathname === '/api/v1/exchange-rate' || pathname.startsWith('/api/v1/market-calendar/')) return 'marketInfo';
  if (['/api/v1/prices', '/api/v1/orderbook', '/api/v1/trades', '/api/v1/price-limits'].includes(pathname)) return 'price';
  return 'other';
}

export function createTossRequestQueues({ request = fetch, budget=configuredRequestBudget('MARKET'), ...options } = {}) {
  const limits = {
    stockAll: { gap: 1100, maxConcurrent: 1 },
    stock: { gap: 250, maxConcurrent: 3 },
    price: { gap: 100, maxConcurrent: 4 },
    chart: { gap: 150, maxConcurrent: 4 },
    indicatorPrice: { gap: 150, maxConcurrent: 2 },
    indicatorChart: { gap: 250, maxConcurrent: 2 },
    marketInfo: { gap: 400, maxConcurrent: 2 },
    other: { gap: 500, maxConcurrent: 1 },
  };
  const queues = Object.fromEntries(Object.entries(limits).map(([key, settings]) =>
    [key, createApiRequestQueue({ request: (...args)=>{budget.reserve();return request(...args);}, adaptive: true, ...settings, ...options })]));
  return (path, ...args) => queues[tossRequestGroup(path)](...args);
}
