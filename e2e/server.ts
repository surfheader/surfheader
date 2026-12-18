import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

export interface TestServer {
  /** Same-origin base URL, e.g. `http://127.0.0.1:1234`. */
  origin: string;
  /** The same server under another hostname, so requests to it are cross-origin. */
  crossOrigin: string;
  close: () => Promise<void>;
}

type Handler = (req: IncomingMessage, res: ServerResponse) => void;

const routes: Record<string, Handler> = {
  // Returns the request headers the server received, as JSON.
  '/echo': (req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(req.headers));
  },
  // A page whose CSP blocks its own inline script; `window.ran` shows whether it ran.
  '/csp': (_req, res) => {
    res.writeHead(200, {
      'Content-Type': 'text/html',
      'Content-Security-Policy': "script-src 'none'",
    });
    res.end('<!doctype html><script>window.ran = true</script>');
  },
  // JSON with no CORS headers, so cross-origin reads fail unless they're added.
  '/data': (_req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end('{"ok":true}');
  },
  // A page that sets its own cookie.
  '/set-cookie': (_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html', 'Set-Cookie': 'site=1; Path=/' });
    res.end('<!doctype html><title>cookie</title>');
  },
  '/blank': (_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end('<!doctype html><title>blank</title>');
  },
};

export async function startServer(): Promise<TestServer> {
  const server = createServer((req, res) => {
    const path = new URL(req.url ?? '/', 'http://x').pathname;
    // `/echo/anything` echoes too, so redirect targets can keep the rest of the path.
    const handler = routes[path] ?? (path.startsWith('/echo/') ? routes['/echo'] : undefined);
    if (handler) handler(req, res);
    else res.writeHead(404).end();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    origin: `http://127.0.0.1:${port}`,
    crossOrigin: `http://localhost:${port}`,
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
}
