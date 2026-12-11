import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const markup = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Clipped navigation fixture</title>
  <style>
    body { margin: 0; }
    a, button { display: inline-block; box-sizing: border-box; }
    #frame { overflow: hidden; }
    @media (max-width: 500px) {
      #frame { width: 100px; white-space: nowrap; }
      #contact { width: 140px; }
      #projects { position: absolute; left: -8px; width: 90px; }
    }
  </style>
</head>
<body>
  <header>
    <nav>
      <div id="frame"><button id="contact">Contact</button></div>
      <a id="projects" href="/projects">Projects</a>
      <a href="/about">About</a>
      <div inert style="position:absolute;left:-200px"><a href="/closed">Closed menu</a></div>
      <div style="opacity:0;position:absolute;left:-200px"><button>Transparent menu</button></div>
    </nav>
  </header>
</body>
</html>`;

test('reports clipped controls without horizontal scrolling and passes the same page at desktop width', async t => {
  const server = createServer((_request, response) => {
    response.writeHead(200, { 'Content-Type': 'text/html' });
    response.end(markup);
  });
  server.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');

  const url = `http://127.0.0.1:${server.address().port}/`;
  const script = fileURLToPath(new URL('../cli.js', import.meta.url));
  const child = spawn(process.execPath, [script, url, '--widths', '390,900', '--json']);
  const readOutput = async stream => {
    let value = '';
    for await (const chunk of stream) value += chunk;
    return value;
  };
  const [[exitCode], stdout, stderr] = await Promise.all([
    once(child, 'close'), readOutput(child.stdout), readOutput(child.stderr),
  ]);
  assert.equal(exitCode, 1, stderr || stdout);
  const [mobile, desktop] = JSON.parse(stdout);

  assert.equal(mobile.checked, 3);
  assert.deepEqual(mobile.findings, [
    { label: 'Contact', target: null, clippedBy: '#frame', clippedPixels: 40, elementPixels: 140 },
    { label: 'Projects', target: '/projects', clippedBy: 'viewport', clippedPixels: 8, elementPixels: 90 },
  ]);
  assert.equal(desktop.checked, 3);
  assert.deepEqual(desktop.findings, []);
});
