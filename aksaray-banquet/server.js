/**
 * ╔══════════════════════════════════════════════════════════╗
 * ║          AKSARAY BANQUET — Node.js Server                ║
 * ╠══════════════════════════════════════════════════════════╣
 * ║  Запуск:  node server.js                                 ║
 * ║  Сайт:    http://localhost:3000                          ║
 * ║                                                          ║
 * ║  Просто добавьте фото в папку /images —                  ║
 * ║  они появятся на сайте после обновления страницы!        ║
 * ╚══════════════════════════════════════════════════════════╝
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3000;
const PUBLIC_DIR = path.resolve(__dirname);
const IMAGES_DIR = path.join(__dirname, 'images');

// ─── MIME types ────────────────────────────────────────────────────────────────
const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.avif': 'image/avif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.woff2': 'font/woff2',
    '.woff': 'font/woff',
    '.jfif': 'image/jpeg',
};

// Поддерживаемые форматы изображений
const IMG_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif', '.jfif']);

// ─── Создать папку /images если её нет ────────────────────────────────────────
if (!fs.existsSync(IMAGES_DIR)) {
    fs.mkdirSync(IMAGES_DIR, { recursive: true });
    console.log('📁 Создана папка /images');
}

// ─── Вспомогательная функция: получить список фото ────────────────────────────
function getImageList() {
    try {
        const entries = fs.readdirSync(IMAGES_DIR);
        const images = [];

        for (const name of entries) {
            const ext = path.extname(name).toLowerCase();
            if (!IMG_EXTS.has(ext)) continue;

            try {
                const stat = fs.statSync(path.join(IMAGES_DIR, name));
                images.push({
                    name,
                    mtime: stat.mtimeMs,  // время изменения для сортировки
                    size: stat.size,
                });
            } catch (_) {
                // пропустить файл, если не удалось получить stat
            }
        }

        // Сортировка: новые сверху (по дате изменения файла)
        images.sort((a, b) => b.mtime - a.mtime);

        return images.map(img => img.name);
    } catch (e) {
        console.error('❌ Ошибка чтения папки /images:', e.message);
        return [];
    }
}

// ─── Основной обработчик запросов ─────────────────────────────────────────────
const server = http.createServer((req, res) => {

    // Убрать query string и декодировать URL (для файлов с пробелами, кириллицей и скобками)
    let url;
    try {
        url = decodeURIComponent(req.url.split('?')[0]);
    } catch (_) {
        url = req.url.split('?')[0];
    }

    // CORS (нужен для fetch в некоторых средах)
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');

    if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
    }

    // ── API: список изображений ──────────────────────────────────────────────
    if (url === '/api/images') {
        const files = getImageList();

        // Без кэширования — всегда свежий список
        res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            'Pragma': 'no-cache',
            'Expires': '0',
        });
        res.end(JSON.stringify(files));
        return;
    }

    // ── Статические файлы ────────────────────────────────────────────────────
    let filePath = path.join(PUBLIC_DIR, url === '/' ? 'index.html' : url);  // url уже декодирован выше

    // Защита от path traversal
    const resolvedPath = path.resolve(filePath);
    if (!resolvedPath.startsWith(PUBLIC_DIR)) {
        res.writeHead(403, { 'Content-Type': 'text/plain' });
        res.end('403 Forbidden');
        return;
    }

    fs.readFile(resolvedPath, (err, data) => {
        if (err) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('404 — файл не найден');
            return;
        }

        const ext = path.extname(resolvedPath).toLowerCase();
        const mime = MIME[ext] || 'application/octet-stream';

        // Изображения — долгий кэш, статика — короткий
        const cacheHeader = IMG_EXTS.has(ext)
            ? 'public, max-age=86400'   // 1 день для изображений
            : 'no-cache';               // без кэша для HTML/CSS/JS

        res.writeHead(200, {
            'Content-Type': mime,
            'Cache-Control': cacheHeader,
        });
        res.end(data);
    });
});

// ─── Запуск ───────────────────────────────────────────────────────────────────
server.listen(PORT, () => {
    const border = '─'.repeat(44);
    console.log('');
    console.log(`┌${border}┐`);
    console.log(`│        AKSARAY — Сервер запущен              │`);
    console.log(`├${border}┤`);
    console.log(`│  🌐  Сайт:   http://localhost:${PORT}               │`);
    console.log(`│  📁  Фото:   папка /images                   │`);
    console.log(`│                                              │`);
    console.log(`│  Добавьте фото в /images и обновите (F5)    │`);
    console.log(`│  Остановить: Ctrl + C                        │`);
    console.log(`└${border}┘`);
    console.log('');

    const count = getImageList().length;
    console.log(`📸 Найдено фотографий: ${count}`);
    console.log('');
});

server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.error(`\n❌ Порт ${PORT} уже занят!`);
        console.error(`   Закройте другую программу, использующую порт ${PORT}, и попробуйте снова.\n`);
    } else {
        console.error('❌ Ошибка сервера:', err.message);
    }
    process.exit(1);
});
