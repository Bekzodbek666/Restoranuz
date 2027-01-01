'use strict';
const http = require('node:http');
const {readFile} = require('node:fs/promises');
const {join} = require('node:path');
const {networkInterfaces} = require('node:os');
const {spawn} = require('node:child_process');

let port = Number(process.env.RESTORANUS_PORT || 8181);
const localOnly = process.argv.includes('--local');
const host = localOnly ? '127.0.0.1' : '0.0.0.0';
const mime = {
  html:'text/html; charset=utf-8', css:'text/css; charset=utf-8',
  js:'text/javascript; charset=utf-8', webmanifest:'application/manifest+json',
  png:'image/png', jpg:'image/jpeg'
};
const assets = new Set(['index.html','style.css','app.js','service.js','catalog.js','install.js','offline.js',
  'manifest.webmanifest','icon-192.png','icon-512.png','hero.jpg','plov.jpg','pizza.jpg','sushi.jpg','hummus.jpg','room.jpg','mobile.js','jsQR.js','leaflet.js','leaflet.css',
  'guest-safran.jpg','guest-forno.jpg','feed-evos.jpg','feed-oqtepa.jpg','safran-table.jpg','guest-nori.jpg','forno-oven.jpg','sumac-mezze.jpg','guest-oqtepa.jpg','feedup-counter.jpg',
  'guest-dining-7444736.jpg','guest-dining-8775040.jpg','guest-dining-1267321.jpg','guest-dining-7444129.jpg','guest-dining-16311689.jpg','guest-dining-8921578.jpg']);
const server = http.createServer(async (req,res) => {
  const path = req.url.split('?')[0];
  const file = path === '/' ? 'index.html' : path.slice(1);
  if (!['GET','HEAD'].includes(req.method) || !assets.has(file)) {
    res.writeHead(404).end();
    return;
  }
  try {
    const body = await readFile(join(__dirname,file));
    res.writeHead(200,{'Content-Type':mime[file.split('.').pop()],'Content-Length':body.length,'X-Restoranuz':'1'});
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch {
    res.writeHead(404).end();
  }
});
server.on('error', error => {
  if (error.code === 'EADDRINUSE' && !process.env.RESTORANUS_PORT && port < 8186) {
    console.log('Port ' + port + ' is busy. Trying ' + (port + 1) + '.');
    server.listen(++port,host);
    return;
  }
  console.error(error.code === 'EADDRINUSE'
    ? 'Port ' + port + ' is in use.'
    : error.message);
  process.exitCode = 1;
});
server.on('listening',() => {
  const activePort = server.address().port;
  const localUrl = 'http://127.0.0.1:' + activePort + '/';
  console.log('This PC: ' + localUrl);
  for (const [name, group] of Object.entries(localOnly ? {} : networkInterfaces())) {
    for (const address of group) {
      if (address.family === 'IPv4' && !address.internal) console.log(name + ': http://' + address.address + ':' + activePort);
    }
  }
  if (process.platform === 'win32' && process.argv.includes('--open')) {
    const probe = http.get(localUrl,{timeout:5000},response => {
      response.resume();
      response.on('end', () => {
        if (response.statusCode !== 200 || response.headers['x-restoranuz'] !== '1') {
          console.error('Restoranuz did not return its home page. HTTP status: ' + response.statusCode);
          return;
        }
        const launcher = spawn('cmd.exe',['/d','/c','start','""',localUrl],{windowsHide:true,stdio:'ignore'});
        launcher.on('error', () => console.error('Open this address in your browser: ' + localUrl));
        launcher.on('exit', code => {
          if (code !== 0) console.error('Open this address in your browser: ' + localUrl);
        });
        launcher.unref();
      });
    });
    probe.on('timeout', () => probe.destroy(new Error('No response after 5 seconds')));
    probe.on('error', error => console.error('Restoranuz could not verify ' + localUrl + ' (' + error.message + ')'));
  }
});
server.listen(port,host);
