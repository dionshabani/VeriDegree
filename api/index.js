export const config = { api: { bodyParser: false } };

export default async function handler(req, res) {
  if (!process.env.BACKEND_ORIGIN) {
    const { default: app } = await import("../server/index.js");
    return app(req, res);
  }
  try {
    const origin = new URL(process.env.BACKEND_ORIGIN);
    const target = new URL(req.url, origin);
    if (target.origin !== origin.origin || !target.pathname.startsWith("/api/"))
      return res.status(400).json({ message: "Invalid API path." });
    const headers = { "x-veridegree-proxy-key": process.env.PROXY_KEY || "" };
    for (const key of ["cookie", "content-type", "origin", "accept"])
      if (req.headers[key]) headers[key] = req.headers[key];
    let body;
    if (!["GET", "HEAD"].includes(req.method)) {
      if (req.body !== undefined)
        body =
          typeof req.body === "object" && !Buffer.isBuffer(req.body)
            ? JSON.stringify(req.body)
            : req.body;
      else {
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          size += Buffer.byteLength(chunk);
          if (size > 2 * 1024 * 1024)
            return res
              .status(413)
              .json({ message: "Request must be smaller than 2 MB." });
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        }
        body = Buffer.concat(chunks);
      }
    }
    const upstream = await fetch(target, {
      method: req.method,
      headers,
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(280000),
    });
    res.statusCode = upstream.status;
    for (const key of [
      "content-type",
      "content-disposition",
      "cache-control",
      "referrer-policy",
      "x-content-type-options",
    ])
      if (upstream.headers.has(key))
        res.setHeader(key, upstream.headers.get(key));
    const cookies = upstream.headers.getSetCookie();
    if (cookies.length) res.setHeader("set-cookie", cookies);
    res.end(Buffer.from(await upstream.arrayBuffer()));
  } catch {
    res
      .status(502)
      .json({
        message:
          "Credential service is temporarily unavailable. Please try again.",
      });
  }
}
