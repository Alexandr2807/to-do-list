// Optional standalone copy for opening without an HTTP server.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';

const js = await build({ entryPoints: ['js/main.js'], bundle: true, write: false, format: 'iife' });
const read = file => readFileSync(file, 'utf8');
function asData(file) {
  const mime = file.endsWith('.woff2') ? 'font/woff2' : 'image/svg+xml';
  return 'data:' + mime + ';base64,' + readFileSync(file).toString('base64');
}

const html = read('index.html')
  .replace(/<link rel="stylesheet" href="\.\/([^"]+)">/g, (_, path) => {
    const css = read(path).replace(/url\(\.\.\/([^)]+)\)/g, (_, src) => 'url(' + asData(src) + ')');
    return '<style>\n' + css + '</style>';
  })
  .replaceAll('./images/plane.svg', asData('images/plane.svg'))
  .replace('<script type="module" src="./js/main.js"></script>', '')
  .replace('</body>', () => '<script>\n' + js.outputFiles[0].text + '\n</script>\n</body>')
  .replace('</html>', () => '<!-- Onest\n' + read('fonts/OFL.txt') + '\n-->\n</html>');

mkdirSync('dist', { recursive: true });
writeFileSync('dist/planer.html', html);
console.log('Готово: dist/planer.html');
