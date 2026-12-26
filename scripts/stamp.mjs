// 올릴 사본(_site)을 만들고, 스크립트 주소에 내용의 지문을 붙입니다. 브라우저에 남은 옛 파일과 새 파일이 섞이지 않게 하려는 것입니다.
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const at = p => new URL('../' + p, import.meta.url);
rmSync(at('_site'), { recursive: true, force: true }); cpSync(at('site'), at('_site'), { recursive: true });
let n = 0; const html = readFileSync(at('site/index.html'), 'utf8').replace(/<script src="([\w.-]+\.js)">/g, (_, f) => { n++; return `<script src="${f}?v=${createHash('sha256').update(readFileSync(at('site/' + f))).digest('hex').slice(0, 10)}">`; });
if (!n) throw new Error('스크립트를 찾지 못했습니다'); writeFileSync(at('_site/index.html'), html); console.log(`스크립트 ${n}개에 지문을 붙임`);
