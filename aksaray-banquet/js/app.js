/* ═══════════════════════════════════════════════════════════════
   AKSARAY BANQUET — Gallery JavaScript
   ═══════════════════════════════════════════════════════════════
   
   📁 КАК ДОБАВИТЬ ФОТО:
      Положите файлы в папку /images
      Обновите страницу (F5) — фото появятся автоматически!
   
   🚀 КАК ЗАПУСТИТЬ:
      Дважды кликните "ЗАПУСТИТЬ САЙТ.bat"
      Откройте http://localhost:3000
   ═══════════════════════════════════════════════════════════════ */

'use strict';

// ─── Конфигурация ─────────────────────────────────────────────────────────────
const CONFIG = {
    BATCH_SIZE: 40,        // фото за один рендер
    ROOT_MARGIN: '400px',   // предзагрузка (насколько заранее)
    API_URL: '/api/images',
    FALLBACK_JSON: 'images.json',
    SUPPORTED_EXT: /\.(jpe?g|png|webp|gif|avif)$/i,
};

// ─── Состояние приложения ─────────────────────────────────────────────────────
const state = {
    photos: [],   // все фото [{src, name, index}]
    rendered: 0,    // уже отрисовано
    lbIndex: 0,    // текущее фото в lightbox
    lbOpen: false,
    loading: false,
    observer: null, // IntersectionObserver для infinite scroll
    touchStartX: 0,
};

// ─── DOM shortcuts ────────────────────────────────────────────────────────────
const $ = id => document.getElementById(id);
const el = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };

// ─── Entry point ─────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    initNavbar();
    initHeroCanvas();
    initScrollReveal();
    initSmoothScroll();
    initLightbox();
    initRefreshBtn();
    initDownloadAll();
    loadGallery();
});

/* ════════════════════════════════════════════════════════════════
   GALLERY LOADING
════════════════════════════════════════════════════════════════ */
async function loadGallery() {
    setLoaderVisible(true);
    resetGallery();

    const files = await fetchImages();

    setLoaderVisible(false);

    if (!files || files.length === 0) {
        showEmpty();
        return;
    }

    // Нормализуем список
    state.photos = files.map((name, i) => ({
        src: `images/${encodeFilename(name)}`,
        name: name,
        index: i,
    }));

    $('photoCount').textContent = state.photos.length;

    // Рендерим первую порцию
    renderBatch();

    // Запускаем infinite scroll
    initInfiniteScroll();
}

async function fetchImages() {
    // 1) Пробуем серверный API
    try {
        const res = await fetch(CONFIG.API_URL + '?t=' + Date.now(), {
            cache: 'no-store',
        });
        if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data)) {
                console.info(`✅ API: ${data.length} фото`);
                return data;
            }
        }
    } catch (e) {
        console.warn('⚠️ API недоступен, пробую images.json…');
    }

    // 2) Fallback: images.json
    try {
        const res = await fetch(CONFIG.FALLBACK_JSON + '?t=' + Date.now(), { cache: 'no-store' });
        if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data)) {
                console.info(`✅ Fallback JSON: ${data.length} фото`);
                return data;
            }
        }
    } catch (_) { }

    // 3) Нет данных
    if (location.protocol === 'file:') {
        showFileProtocolError();
    }
    return [];
}

// ─── Кодирование имени файла для URL (пробелы, кириллица, скобки) ─────────────
function encodeFilename(name) {
    // encodeURIComponent кодирует всё кроме: A-Z a-z 0-9 - _ . ! ~ * ' ( )
    // Это покрывает пробелы, кириллицу, квадратные скобки и прочее
    return encodeURIComponent(name);
}

/* ════════════════════════════════════════════════════════════════
   GALLERY RENDER (infinite scroll / pagination)
════════════════════════════════════════════════════════════════ */
function renderBatch() {
    if (state.loading) return;
    if (state.rendered >= state.photos.length) {
        showAllLoaded();
        return;
    }

    state.loading = true;

    const grid = $('galleryGrid');
    const batch = state.photos.slice(state.rendered, state.rendered + CONFIG.BATCH_SIZE);

    const fragment = document.createDocumentFragment();

    batch.forEach((photo, i) => {
        const item = createGalleryItem(photo, i);
        fragment.appendChild(item);
    });

    grid.appendChild(fragment);

    state.rendered += batch.length;
    state.loading = false;

    // Если всё загружено — показываем финальную плашку
    if (state.rendered >= state.photos.length) {
        showAllLoaded();
    }
}

function createGalleryItem(photo, batchIndex) {
    const item = el('div', 'gallery-item loading');
    item.setAttribute('role', 'listitem');
    item.style.animationDelay = `${batchIndex * 0.035}s`;

    const img = el('img');
    img.src = photo.src;
    img.alt = `Банкет Aksaray — фото ${photo.index + 1}`;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.draggable = false;

    // Убрать skeleton после загрузки
    img.onload = () => item.classList.remove('loading');

    // Обработка ошибки изображения
    img.onerror = () => {
        item.style.display = 'none';
        console.warn(`⚠️ Не удалось загрузить: ${photo.src}`);
    };

    const overlay = el('div', 'item-overlay');
    const viewBtn = el('button', 'overlay-view-btn');
    viewBtn.setAttribute('aria-label', `Открыть фото ${photo.index + 1}`);
    viewBtn.innerHTML = `
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
        </svg>
        Просмотр
    `;

    overlay.appendChild(viewBtn);
    item.appendChild(img);
    item.appendChild(overlay);

    // Открыть lightbox
    const openLB = () => openLightbox(photo.index);
    item.addEventListener('click', openLB);
    viewBtn.addEventListener('click', e => { e.stopPropagation(); openLB(); });

    return item;
}

/* ════════════════════════════════════════════════════════════════
   INFINITE SCROLL (IntersectionObserver)
════════════════════════════════════════════════════════════════ */
function initInfiniteScroll() {
    // Отключить предыдущий observer если есть
    if (state.observer) state.observer.disconnect();

    // Используем отдельный невидимый sentinel (display:none ломает IntersectionObserver!)
    let sentinel = $('scrollSentinel');
    if (!sentinel) {
        sentinel = document.createElement('div');
        sentinel.id = 'scrollSentinel';
        sentinel.style.cssText = 'height:1px; width:100%; pointer-events:none;';
        // Вставляем ПОСЛЕ сетки, перед лоадером
        const grid = $('galleryGrid');
        grid.parentNode.insertBefore(sentinel, $('galleryLoader'));
    }

    state.observer = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting && !state.loading) {
            if (state.rendered < state.photos.length) {
                showBatchLoader(true);
                // Небольшая задержка для плавности
                setTimeout(() => {
                    renderBatch();
                    showBatchLoader(false);
                }, 120);
            }
        }
    }, {
        root: null,
        rootMargin: CONFIG.ROOT_MARGIN,
        threshold: 0,
    });

    state.observer.observe(sentinel);
}

/* ════════════════════════════════════════════════════════════════
   LIGHTBOX
════════════════════════════════════════════════════════════════ */
function initLightbox() {
    const lb = $('lightbox');

    $('lbClose').addEventListener('click', closeLightbox);
    $('lbBackdrop').addEventListener('click', closeLightbox);
    $('lbPrev').addEventListener('click', e => { e.stopPropagation(); navLightbox(-1); });
    $('lbNext').addEventListener('click', e => { e.stopPropagation(); navLightbox(1); });

    // Keyboard
    document.addEventListener('keydown', e => {
        if (!state.lbOpen) return;
        if (e.key === 'Escape') closeLightbox();
        if (e.key === 'ArrowLeft') navLightbox(-1);
        if (e.key === 'ArrowRight') navLightbox(1);
    });

    // Touch swipe
    lb.addEventListener('touchstart', e => {
        state.touchStartX = e.changedTouches[0].clientX;
    }, { passive: true });

    lb.addEventListener('touchend', e => {
        const dx = state.touchStartX - e.changedTouches[0].clientX;
        if (Math.abs(dx) > 50) navLightbox(dx > 0 ? 1 : -1);
    }, { passive: true });
}

function openLightbox(index) {
    const lb = $('lightbox');
    lb.style.display = 'flex';
    // Небольшая задержка для применения display перед анимацией
    requestAnimationFrame(() => {
        lb.style.opacity = '0';
        requestAnimationFrame(() => {
            lb.style.transition = 'opacity .3s';
            lb.style.opacity = '1';
        });
    });

    state.lbIndex = index;
    state.lbOpen = true;
    document.body.style.overflow = 'hidden';
    updateLightbox();
}

function closeLightbox() {
    const lb = $('lightbox');
    lb.style.transition = 'opacity .25s';
    lb.style.opacity = '0';
    setTimeout(() => {
        lb.style.display = 'none';
        lb.style.opacity = '';
        lb.style.transition = '';
    }, 260);

    state.lbOpen = false;
    document.body.style.overflow = '';
}

function navLightbox(dir) {
    const total = state.photos.length;
    if (total <= 1) return;
    state.lbIndex = (state.lbIndex + dir + total) % total;
    updateLightbox();
}

function updateLightbox() {
    const photo = state.photos[state.lbIndex];
    if (!photo) return;

    const img = $('lbImage');
    const skeleton = $('lbSkeleton');
    const progress = $('lbProgress');

    // Show skeleton
    skeleton.classList.add('visible');
    img.style.opacity = '0';

    // Сброс и загрузка нового изображения
    const newImg = new Image();
    newImg.src = photo.src;
    newImg.onload = () => {
        img.src = photo.src;
        img.style.transition = 'opacity .35s';
        img.style.opacity = '1';
        skeleton.classList.remove('visible');
    };
    newImg.onerror = () => {
        skeleton.classList.remove('visible');
        img.alt = 'Не удалось загрузить фото';
    };

    // Counter
    $('lbCurrent').textContent = state.lbIndex + 1;
    $('lbTotal').textContent = state.photos.length;

    // Download
    const dl = $('lbDownload');
    dl.href = photo.src;
    dl.download = photo.name;

    // Progress bar
    const pct = (state.lbIndex + 1) / state.photos.length;
    progress.style.width = '100%';
    progress.style.transform = `scaleX(${pct})`;

    // Show/hide arrows
    const many = state.photos.length > 1;
    $('lbPrev').style.display = many ? '' : 'none';
    $('lbNext').style.display = many ? '' : 'none';
}

/* ════════════════════════════════════════════════════════════════
   TOOLBAR ACTIONS
════════════════════════════════════════════════════════════════ */
function initRefreshBtn() {
    $('refreshBtn').addEventListener('click', () => {
        loadGallery();
    });
}

function initDownloadAll() {
    $('downloadAllBtn').addEventListener('click', () => {
        if (!state.photos.length) return;
        if (!confirm(`Скачать все ${state.photos.length} фотографий?\n\nБраузер скачает их по одной с небольшой задержкой.`)) return;

        state.photos.forEach((photo, i) => {
            setTimeout(() => {
                const a = el('a');
                a.href = photo.src;
                a.download = photo.name;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
            }, i * 350);
        });
    });
}

/* ════════════════════════════════════════════════════════════════
   UI HELPERS
════════════════════════════════════════════════════════════════ */
function resetGallery() {
    $('galleryGrid').innerHTML = '';
    $('galleryEnd').style.display = 'none';
    $('galleryEmpty').style.display = 'none';
    $('photoCount').textContent = '—';
    state.photos = [];
    state.rendered = 0;
    state.loading = false;
    if (state.observer) { state.observer.disconnect(); state.observer = null; }
}

function setLoaderVisible(visible) {
    const loader = $('galleryLoader');
    loader.style.display = visible ? 'flex' : 'none';
}

// Маленький спиннер при подгрузке батча (не прячет sentinel)
function showBatchLoader(visible) {
    let mini = $('miniBatchLoader');
    if (!mini) {
        mini = document.createElement('div');
        mini.id = 'miniBatchLoader';
        mini.style.cssText = 'display:none; justify-content:center; padding:20px 0;';
        mini.innerHTML = '<div class="loader-ring" style="width:32px;height:32px;border-width:2px;"></div>';
        $('gallerySection') || $('gallery') || document.querySelector('.gallery-section .container')?.appendChild(mini);
    }
    mini.style.display = visible ? 'flex' : 'none';
}

function showEmpty() {
    $('galleryEmpty').style.display = 'block';
    setLoaderVisible(false);
}

function showAllLoaded() {
    setLoaderVisible(false);
    const end = $('galleryEnd');
    end.style.display = 'flex';
    if (state.observer) state.observer.disconnect();
}

function showFileProtocolError() {
    const end = $('galleryEmpty');
    end.style.display = 'block';
    end.innerHTML = `
        <div class="empty-icon">⚠️</div>
        <h3>Сайт открыт через file://</h3>
        <p>Чтобы фотографии загружались, запустите сервер:<br>
        Дважды кликните <strong>«ЗАПУСТИТЬ САЙТ.bat»</strong><br>
        и откройте <code>http://localhost:3000</code></p>
    `;
}

/* ════════════════════════════════════════════════════════════════
   NAVBAR
════════════════════════════════════════════════════════════════ */
function initNavbar() {
    const navbar = $('navbar');
    const hamburger = $('hamburger');
    const navLinks = $('navLinks');
    const allLinks = document.querySelectorAll('.nav-link');

    // Scroll — добавить класс .scrolled
    window.addEventListener('scroll', () => {
        navbar.classList.toggle('scrolled', window.scrollY > 70);
    }, { passive: true });

    // Hamburger
    hamburger.addEventListener('click', () => {
        const isOpen = hamburger.classList.toggle('open');
        navLinks.classList.toggle('open', isOpen);
        hamburger.setAttribute('aria-expanded', isOpen);
        document.body.style.overflow = isOpen ? 'hidden' : '';
    });

    // Close menu on link click
    allLinks.forEach(link => {
        link.addEventListener('click', () => {
            hamburger.classList.remove('open');
            navLinks.classList.remove('open');
            hamburger.setAttribute('aria-expanded', 'false');
            document.body.style.overflow = '';
        });
    });

    // Active link on scroll (IntersectionObserver)
    const sections = document.querySelectorAll('section[id], footer[id]');
    const linkMap = {};
    allLinks.forEach(l => {
        const href = l.getAttribute('href');
        if (href) linkMap[href.slice(1)] = l;
    });

    const io = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                allLinks.forEach(l => l.classList.remove('active'));
                const a = linkMap[entry.target.id];
                if (a) a.classList.add('active');
            }
        });
    }, { threshold: 0.3 });

    sections.forEach(s => io.observe(s));
}

/* ════════════════════════════════════════════════════════════════
   HERO CANVAS — Floating Gold Particles
════════════════════════════════════════════════════════════════ */
function initHeroCanvas() {
    const canvas = $('heroCanvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    let W, H, particles, raf;

    const PARTICLE_COUNT = window.innerWidth < 768 ? 30 : 65;

    function resize() {
        W = canvas.width = canvas.offsetWidth;
        H = canvas.height = canvas.offsetHeight;
    }

    function createParticle() {
        return {
            x: Math.random() * W,
            y: H + Math.random() * H * .3,
            r: .5 + Math.random() * 1.8,
            vx: (Math.random() - .5) * .4,
            vy: -(0.3 + Math.random() * 0.7),
            life: 0,
            maxLife: 0.5 + Math.random() * 0.5, // 0–1 alpha scale
        };
    }

    function init() {
        resize();
        particles = Array.from({ length: PARTICLE_COUNT }, createParticle);
        // Randomize starting positions
        particles.forEach(p => { p.y = Math.random() * H; });
    }

    function draw() {
        ctx.clearRect(0, 0, W, H);

        for (const p of particles) {
            p.x += p.vx;
            p.y += p.vy;
            p.life = Math.min(p.life + .003, 1);

            // Fade in / out
            const t = p.life < .3
                ? p.life / .3
                : p.life > .7
                    ? (1 - p.life) / .3
                    : 1;

            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(201,168,76,${t * p.maxLife * .65})`;
            ctx.fill();

            // Recycle if off-screen
            if (p.y < -20 || p.x < -20 || p.x > W + 20) {
                Object.assign(p, createParticle());
                p.life = 0;
            }
        }

        raf = requestAnimationFrame(draw);
    }

    init();
    draw();

    window.addEventListener('resize', () => {
        resize();
        particles.forEach(p => { if (p.x > W) p.x = Math.random() * W; });
    }, { passive: true });
}

/* ════════════════════════════════════════════════════════════════
   SCROLL REVEAL
════════════════════════════════════════════════════════════════ */
function initScrollReveal() {
    const io = new IntersectionObserver(
        entries => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const delay = parseInt(entry.target.dataset.delay || '0', 10);
                    setTimeout(() => entry.target.classList.add('is-visible'), delay);
                    io.unobserve(entry.target);
                }
            });
        },
        { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );

    document.querySelectorAll('[data-anim]').forEach(el => io.observe(el));
}

/* ════════════════════════════════════════════════════════════════
   SMOOTH SCROLL BATCH_SIZE
════════════════════════════════════════════════════════════════ */
function initSmoothScroll() {
    document.querySelectorAll('a[href^="#"]').forEach(a => {
        a.addEventListener('click', e => {
            e.preventDefault();
            const target = document.querySelector(a.getAttribute('href'));
            if (target) {
                // Учесть высоту navbar
                const offset = 70;
                const top = target.getBoundingClientRect().top + window.scrollY - offset;
                window.scrollTo({ top, behavior: 'smooth' });
            }
        });
    });
}
