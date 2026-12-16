import { spawn } from 'node:child_process';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import type { NextFunction, Request, RequestHandler, Response } from 'express';

/**
 * Read-only sharing: a second port, open to the local network, that shows the Dashboard, History and Trophies to
 * someone on the same Wi-Fi. It never reaches the tutor, the Java runner or anything that writes:
 *  - only GET/HEAD, and only the API routes in READ_ONLY_API (pure reads of progress);
 *  - only with the secret link: `?key=<token>` sets a cookie, every later request needs it. A new token is made each
 *    time sharing starts, so stopping revokes old links;
 *  - pages come from a production build of the web app, which switches to its read-only shell when it sees the flag
 *    injected into index.html.
 * The normal port keeps its local-only rules: this is a separate listener with its own policy.
 */

/** API routes a viewer may call: what the read-only pages load. Nothing here writes. */
const READ_ONLY_API = [/^\/api\/dashboard$/, /^\/api\/attempts$/, /^\/api\/attempts\/\d+$/, /^\/api\/game$/, /^\/api\/game\/summary$/, /^\/api\/meta$/];
const COOKIE = 'prep_share';

export interface ShareStatus {
  on: boolean;
  /** Building the web app before the port opens (takes a few seconds). */
  preparing: boolean;
  port: number;
  /** Links to send, one per local network address (the token is in them). */
  links: string[];
  error: string | null;
}

export class ShareService {
  private server: http.Server | null = null;
  private token: string | null = null;
  private preparing = false;
  private error: string | null = null;

  constructor(
    private app: http.RequestListener,
    private port: number,
    private root: string,
  ) {}

  private get dist() {
    return path.join(this.root, 'web', 'dist');
  }

  status(): ShareStatus {
    const on = !!this.server && !!this.token;
    return {
      on,
      preparing: this.preparing,
      port: this.port,
      links: on ? lanAddresses().map((ip) => `http://${ip}:${this.port}/?key=${this.token}`) : [],
      error: this.error,
    };
  }

  /** Builds the web app, then opens the share port with a fresh secret link. */
  async start(): Promise<ShareStatus> {
    if (this.server || this.preparing) return this.status();
    this.preparing = true;
    this.error = null;
    try {
      await buildWeb(this.root);
      const server = http.createServer(this.app);
      await new Promise<void>((resolve, reject) => {
        server.once('error', reject);
        server.listen(this.port, '0.0.0.0', () => resolve());
      });
      server.on('error', (e) => console.error('share server:', e));
      this.token = randomBytes(12).toString('base64url');
      this.server = server;
      console.log(`Read-only sharing on port ${this.port}`);
    } catch (e) {
      const err = e as NodeJS.ErrnoException;
      this.error = err.code === 'EADDRINUSE' ? `Port ${this.port} is already in use (ports.share in prep.config.json)` : err.message;
    } finally {
      this.preparing = false;
    }
    return this.status();
  }

  stop(): ShareStatus {
    this.server?.closeAllConnections();
    this.server?.close();
    this.server = null;
    this.token = null;
    return this.status();
  }

  /** Whether a request came in on the share port (so the share policy, not the local one, applies). */
  isShareRequest(req: Request): boolean {
    return !!this.server && req.socket.localPort === this.port;
  }

  /** The share port's whole policy: link check, read-only API, and the built pages. */
  policy(): RequestHandler {
    return (req: Request, res: Response, next: NextFunction) => {
      res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store' });
      if (req.method !== 'GET' && req.method !== 'HEAD') return res.status(405).json({ error: 'This link is view-only' });
      const token = this.token;
      if (!token) return res.status(503).send('Sharing is off.');

      const key = typeof req.query.key === 'string' ? req.query.key : null;
      if (key !== null) {
        if (!same(key, token)) return deny(res);
        res.setHeader('Set-Cookie', `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict`);
        return res.redirect(302, req.path.startsWith('//') ? '/' : req.path); // drop the key from the address bar
      }
      if (!same(cookie(req, COOKIE) ?? '', token)) return deny(res);

      if (req.path.startsWith('/api/')) {
        return READ_ONLY_API.some((r) => r.test(req.path)) ? next() : res.status(403).json({ error: 'Not available on a view-only link' });
      }
      return this.serveStatic(req, res);
    };
  }

  private serveStatic(req: Request, res: Response) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(req.path);
    } catch {
      return res.status(400).send('Bad path');
    }
    const rel = path.normalize(decoded).replace(/^([/\\])+/, '');
    const file = path.join(this.dist, rel);
    if (rel && file.startsWith(this.dist + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) {
      if (rel.startsWith('assets' + path.sep)) res.set('Cache-Control', 'public, max-age=31536000, immutable');
      return res.sendFile(file);
    }
    // Any page path: the app's index.html, flagged so it starts in its read-only shell.
    const html = fs.readFileSync(path.join(this.dist, 'index.html'), 'utf8');
    res.type('html').send(html.replace('</head>', '<script>window.__PREP_READ_ONLY__ = true</script></head>'));
  }
}

function deny(res: Response) {
  res.status(403).type('html').send('<p style="font-family:sans-serif">This view-only link has expired or is incomplete. Ask for a new one.</p>');
}

function same(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

function cookie(req: Request, name: string): string | null {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return null;
}

const VIRTUAL_ADAPTER = /vEthernet|WSL|Hyper-V|VirtualBox|VMware|docker|^veth|^br-/i;

/** IPv4 addresses of this machine on its local networks (what a friend on the same Wi-Fi can reach). */
function lanAddresses(): string[] {
  const out: string[] = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    if (VIRTUAL_ADAPTER.test(name)) continue; // WSL, Hyper-V, VPN-less VMs: not reachable from a friend's device
    for (const a of list ?? []) if (a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')) out.push(a.address);
  }
  return out;
}

/** `npm run build -w web`: the share port serves the built app (the dev server stays local). */
function buildWeb(root: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const p = spawn('npm', ['run', 'build', '-w', 'web'], { cwd: root, shell: process.platform === 'win32', stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    p.stderr.on('data', (d) => (err += String(d)).length > 4000 && (err = err.slice(-4000)));
    p.on('error', reject);
    p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`Building the pages failed:\n${err.trim().split('\n').slice(-6).join('\n')}`))));
  });
}
