const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '../public');
const types = { '.html': 'text/html; charset=utf-8', '.json': 'application/json; charset=utf-8' };
http.createServer((request, response) => {
  const pathname = request.url === '/' ? '/index.html' : request.url.split('?')[0];
  const file = path.resolve(root, `.${pathname}`);
  if (!file.startsWith(root)) { response.writeHead(403).end(); return; }
  fs.readFile(file, (error, content) => {
    if (error) { response.writeHead(error.code === 'ENOENT' ? 404 : 500).end(); return; }
    response.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    response.end(content);
  });
}).listen(4173, '127.0.0.1', () => console.log('Directory preview: http://127.0.0.1:4173'));
