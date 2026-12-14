import { Readable } from 'node:stream';
import { handleMusicRequest } from '../../music-api.mjs';

// Vercel Node Function adapter for the shared Web Request/Response music API.
export default async function handler(req, res) {
  try {
    const protocol = req.headers['x-forwarded-proto'] || 'https';
    const host = req.headers.host || 'localhost';
    const url = new URL(req.url, `${protocol}://${host}`);
    const headers = new Headers();
    for (const [name, value] of Object.entries(req.headers)) {
      if (typeof value === 'string') headers.set(name, value);
      else if (Array.isArray(value)) headers.set(name, value.join(', '));
    }
    const controller = new AbortController();
    req.on('close', () => controller.abort());
    const request = new Request(url, {
      method: req.method,
      headers,
      signal: controller.signal
    });
    const response = await handleMusicRequest(request);
    res.statusCode = response.status;
    response.headers.forEach((value, name) => res.setHeader(name, value));
    if (!response.body || req.method === 'HEAD') {
      res.end();
      return;
    }
    Readable.fromWeb(response.body)
      .on('error', () => res.destroy())
      .pipe(res);
  } catch (error) {
    if (res.headersSent) {
      res.destroy();
      return;
    }
    res.statusCode = 502;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify({ code: 'SERVICE_ERROR', message: '音乐服务暂时不可用' }));
  }
}

export const config = { maxDuration: 60 };
