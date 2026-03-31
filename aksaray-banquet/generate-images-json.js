/**
 * generate-images-json.js
 * 
 * Генерирует images.json для статического хостинга (Cloudflare Pages, GitHub Pages и т.д.)
 * 
 * Запуск: node generate-images-json.js
 */

const fs = require('fs');
const path = require('path');

const IMAGES_DIR = path.join(__dirname, 'images');
const OUTPUT_FILE = path.join(__dirname, 'images.json');
const IMG_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif', '.jfif']);

// Создать папку /images если нет
if (!fs.existsSync(IMAGES_DIR)) {
    fs.mkdirSync(IMAGES_DIR, { recursive: true });
    console.log('📁 Папка /images создана');
}

// Прочитать список файлов
const entries = fs.readdirSync(IMAGES_DIR);
const images = [];

for (const name of entries) {
    const ext = path.extname(name).toLowerCase();
    if (!IMG_EXTS.has(ext)) continue;
    try {
        const stat = fs.statSync(path.join(IMAGES_DIR, name));
        images.push({ name, mtime: stat.mtimeMs });
    } catch (_) { }
}

// Сортировка: новые сверху
images.sort((a, b) => b.mtime - a.mtime);
const list = images.map(img => img.name);

// Записать файл
fs.writeFileSync(OUTPUT_FILE, JSON.stringify(list, null, 2), 'utf-8');

console.log(`✅ images.json сгенерирован: ${list.length} фотографий`);
if (list.length > 0) {
    console.log(`   Пример: ${list[0]}`);
}
