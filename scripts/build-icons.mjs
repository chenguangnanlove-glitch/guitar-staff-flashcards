// CHROME_PATH 指向本机 Chromium。全部图标共享 B 版 SVG 源文件。
import { chromium } from 'playwright-core';
import { readFile, writeFile } from 'node:fs/promises';

const path = name => new URL('../icons/' + name, import.meta.url);
const svg = await readFile(path('icon-b.svg'), 'utf8');
await writeFile(path('icon.svg'), svg);
const square = svg.replace('rx="25"', 'rx="0"');
const maskable = square.replace('<g ', '<g transform="translate(6 6) scale(.88)"><g ').replace('</svg>', '</g></svg>');
const small = svg.replace('stroke-width="3.1"', 'stroke-width="4"');
await writeFile(path('favicon.svg'), small);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  const page = await browser.newPage();
  for (const [file, size, source] of [
    ['icon-b-512',512,svg], ['icon-b-192',192,svg], ['icon-b-maskable-512',512,maskable],
    ['apple-touch-icon',180,square], ['favicon-32',32,small], ['favicon-16',16,small],
  ]) {
    await page.setViewportSize({width:size,height:size});
    await page.setContent('<style>body{margin:0}svg{display:block;width:100%}</style>'+source);
    await page.screenshot({path:path(file+'.png').pathname,omitBackground:true});
  }
} finally { await browser.close(); }

// ICO 目录包含 16 和 32 两档 PNG。
const pngs = await Promise.all([16,32].map(n => readFile(path('favicon-'+n+'.png'))));
const head = Buffer.alloc(38);
head[2] = 1;
head[4] = 2;
let offset = head.length;
pngs.forEach((data,i) => {
  const start = 6 + i*16;
  head[start] = head[start+1] = 16 << i;
  head[start+4] = 1;
  head[start+6] = 32;
  head.writeUInt32LE(data.length, start+8);
  head.writeUInt32LE(offset,start+12);
  offset += data.length;
});
for (const dest of ['favicon.ico','../favicon.ico']) await writeFile(path(dest),Buffer.concat([head,...pngs]));
