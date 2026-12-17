// Keep the deadline active through body consumption, not just response headers.
export async function requestJson(request, args = [], timeoutMs = 30000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const options = args[1] || {};
  const signal = options.signal ? AbortSignal.any([options.signal, controller.signal]) : controller.signal;
  try {
    const response = await request(args[0], { ...options, signal }, ...args.slice(2));
    signal.throwIfAborted();
    const payload = await response.json().catch(error => {
      if (signal.aborted) throw error;
      return {};
    });
    signal.throwIfAborted();
    return { response, payload };
  } catch (error) {
    if (controller.signal.aborted) {
      throw Object.assign(new Error('외부 시세 API의 응답 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요.'), {
        status: 504, code: 'upstream_timeout',
      });
    }
    throw error;
  } finally { clearTimeout(timer); }
}
