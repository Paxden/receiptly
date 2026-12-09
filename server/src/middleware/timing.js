// Poor man's tracing: log any request slower than SLOW_REQUEST_MS (default 800) with its route and status.
// Plenty for one server; reach for OpenTelemetry once there are several services to follow a request across.
export function slowRequestLog(req, res, next) {
  const limit = Number(process.env.SLOW_REQUEST_MS || 800);
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    if (ms > limit) {
      const route = req.route?.path ? `${req.baseUrl}${req.route.path}` : req.path;
      console.warn(`[slow] ${req.method} ${route} ${res.statusCode} ${Math.round(ms)}ms`);
    }
  });
  next();
}
