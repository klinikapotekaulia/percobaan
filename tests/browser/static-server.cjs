const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '../..');
// Keep this calculation in sync with playwright.config.cjs. GitHub Actions
// runs receive a unique port; PW_TEST_PORT remains available for local runs.
const runId = Number(process.env.GITHUB_RUN_ID || 0);
const runAttempt = Number(process.env.GITHUB_RUN_ATTEMPT || 1);
const defaultPort = runId
  ? 40000 + ((runId + runAttempt * 997) % 20000)
  : 43019;
const port = Number(process.env.PW_TEST_PORT || defaultPort);
const mime = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (pathname === '/__shutdown') {
    res.writeHead(204).end();
    server.close();
    return;
  }
  const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\\/+/, '');
  const file = path.resolve(root, relative);
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404).end('Not Found');
    return;
  }
  res.writeHead(200, { 'content-type': mime[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

server.listen(port, '127.0.0.1');
