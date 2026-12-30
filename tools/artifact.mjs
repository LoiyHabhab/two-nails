// Pack the built site into one self-contained HTML file: node tools/artifact.mjs out.html
import fs from 'fs'; import path from 'path';
const d = 'dist', b64 = (f) => fs.readFileSync(f).toString('base64');
let h = fs.readFileSync(d + '/index.html', 'utf8'); const css = fs.readdirSync(d + '/assets').find((f) => f.endsWith('.css')), js = fs.readdirSync(d + '/assets').find((f) => f.endsWith('.js'));
let style = fs.readFileSync(`${d}/assets/${css}`, 'utf8');
style = style.replace(/@font-face\s*{[^}]*}/g, (r) => /U\+0000-00FF/i.test(r) === false || /italic/.test(r) ? '' : r).replace(/,\s*url\([^)]*\.woff\)\s*format\([^)]*\)/g, '').replace(/url\(([^)]+\.woff2)\)/g, (_, u) => `url(data:font/woff2;base64,${b64(path.join(d, 'assets', path.basename(u)))})`);
const tex = Object.fromEntries(fs.readdirSync(d + '/tex').map((f) => [f.replace('.webp', ''), `data:image/webp;base64,${b64(`${d}/tex/${f}`)}`]));
const code = fs.readFileSync(`${d}/assets/${js}`, 'utf8').replace(/<\/script/g, '<\\/script');
h = h.replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${style}</style>`).replace(/<script type="module"[^>]*><\/script>/, '').replace('</body>', () => `<script>${process.argv[3] ? `window.__designs=${JSON.stringify(process.argv[3].split(','))};` : ''}window.__assets=${JSON.stringify(tex)}</script>\n<script type="module">${code}</script>\n</body>`);
fs.writeFileSync(process.argv[2], h); console.log((h.length / 1e6).toFixed(2), 'MB');
