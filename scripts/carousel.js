// For the recommended reading section
(function () {
    const grid = document.getElementById('reading-list-grid');
    const sortControls = document.querySelector('.sort-controls');
    if (!grid || !sortControls) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // styles
    const styleHeader = document.createElement('style');
    styleHeader.textContent = `
        .view-toggle-btn {
            margin-left: auto;
            background-color: var(--accent-color) !important;
            color: var(--primary-bg) !important;
            font-weight: 600;
        }

        .book-shelf-container {
            position: relative;
            margin: 1.5rem 0 2rem;
            padding: 1.5rem 0.75rem 1.25rem;
            border-radius: 12px;
            border: 1px solid color-mix(in srgb, var(--accent-color), transparent 72%);
            background:
                radial-gradient(
                    ellipse 65% 55% at 50% 40%,
                    color-mix(in srgb, var(--accent-color), transparent 82%),
                    transparent 75%
                ),
                color-mix(in srgb, var(--primary-bg), black 22%);
            overflow: hidden;
            user-select: none;
            -webkit-user-select: none;
            touch-action: pan-y;
        }

        .book-shelf-container:focus-visible {
            outline: 2px solid var(--accent-color);
            outline-offset: 4px;
        }

        .book-shelf-viewport {
            position: relative;
            height: clamp(210px, 34vw, 275px);
            perspective: 1100px;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: grab;
        }

        .book-shelf-viewport.is-dragging {
            cursor: grabbing;
        }

        .book-shelf-stage {
            position: relative;
            width: 100%;
            height: 100%;
            transform-style: preserve-3d;
            display: flex;
            align-items: center;
            justify-content: center;
        }

        .book-shelf-card {
            position: absolute;
            width: clamp(108px, 22vw, 152px);
            aspect-ratio: 2 / 3;
            border-radius: 4px 7px 7px 4px;
            overflow: hidden;
            cursor: pointer;
            will-change: transform, opacity;
            transform-style: preserve-3d;
            box-shadow:
                inset 3px 0 6px rgba(255, 255, 255, 0.16),
                inset -2px 0 5px rgba(0, 0, 0, 0.35),
                0 14px 28px rgba(0, 0, 0, 0.55);
            border: 1px solid color-mix(in srgb, var(--text-color), transparent 85%);
            background: color-mix(in srgb, var(--primary-bg), black 35%);
            transition: box-shadow 0.25s ease, border-color 0.25s ease;
        }

        .book-shelf-card.is-active {
            border-color: color-mix(in srgb, var(--accent-color), white 25%);
            box-shadow:
                inset 3px 0 6px rgba(255, 255, 255, 0.22),
                0 18px 36px rgba(0, 0, 0, 0.72),
                0 0 24px color-mix(in srgb, var(--accent-color), transparent 68%);
        }

        .book-shelf-card img {
            width: 100%;
            height: 100%;
            object-fit: cover;
            display: block;
            pointer-events: none;
        }

        .shelf-nav-btn {
            position: absolute;
            top: 50%;
            transform: translateY(-50%);
            width: 38px;
            height: 38px;
            border-radius: 50%;
            border: 1px solid color-mix(in srgb, var(--accent-color), transparent 35%);
            background: color-mix(in srgb, var(--primary-bg), black 45%);
            color: var(--text-color);
            font-size: 1.1rem;
            line-height: 1;
            cursor: pointer;
            z-index: 30;
            display: flex;
            align-items: center;
            justify-content: center;
            backdrop-filter: blur(6px);
            transition: background-color 0.2s ease, color 0.2s ease, transform 0.2s ease, border-color 0.2s ease;
        }

        .shelf-nav-btn:hover,
        .shelf-nav-btn:focus-visible {
            background: var(--accent-color);
            color: var(--primary-bg);
            border-color: var(--accent-color);
            transform: translateY(-50%) scale(1.08);
        }

        .shelf-nav-btn.prev-btn { left: 10px; }
        .shelf-nav-btn.next-btn { right: 10px; }

        .book-shelf-info {
            max-width: 560px;
            margin: 0.75rem auto 0;
            padding: 0.9rem 1.1rem;
            text-align: center;
            border-top: 1px solid color-mix(in srgb, var(--accent-color), transparent 78%);
            animation: shelfFadeIn 0.2s ease;
        }

        @keyframes shelfFadeIn {
            from { opacity: 0.35; transform: translateY(3px); }
            to { opacity: 1; transform: translateY(0); }
        }

        .book-shelf-info h3 {
            margin: 0 0 0.2rem;
            font-size: 1.15rem;
            line-height: 1.3;
        }

        .book-shelf-info .author {
            margin: 0 0 0.65rem;
            font-size: 0.92rem;
            opacity: 0.82;
        }

        .book-shelf-info .book-card-details {
            display: flex;
            flex-wrap: wrap;
            justify-content: center;
            align-items: center;
            gap: 0.4rem 1rem;
            font-size: 0.85rem;
        }

        .book-shelf-info .book-card-details p {
            margin: 0;
        }

        .book-shelf-footer {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: center;
            gap: 0.65rem;
            margin-top: 0.85rem;
        }

        .book-shelf-dots {
            display: flex;
            flex-wrap: wrap;
            justify-content: center;
            gap: 6px;
            max-width: 380px;
        }

        .book-shelf-dot {
            width: 8px;
            height: 8px;
            padding: 0;
            border: 0;
            border-radius: 999px;
            background: color-mix(in srgb, var(--text-color), transparent 72%);
            cursor: pointer;
            transition: width 0.2s ease, background-color 0.2s ease, transform 0.2s ease;
        }

        .book-shelf-dot:hover {
            background: color-mix(in srgb, var(--accent-color), transparent 30%);
            transform: scale(1.2);
        }

        .book-shelf-dot[aria-current="true"] {
            width: 22px;
            background: var(--accent-color);
        }

        .book-shelf-counter {
            font-size: 0.78rem;
            opacity: 0.75;
            font-variant-numeric: tabular-nums;
        }

        @media (max-width: 520px) {
            .shelf-nav-btn {
                width: 32px;
                height: 32px;
                font-size: 0.95rem;
            }
            .shelf-nav-btn.prev-btn { left: 6px; }
            .shelf-nav-btn.next-btn { right: 6px; }
        }
    `;
    document.head.appendChild(styleHeader);

    // parse cards from the reading list
    const cards = Array.from(grid.querySelectorAll('.book-card'));
    cards.forEach((card, index) => {
        card.style.viewTransitionName = `book-card-${index}`;
    });

    const bookData = cards.map((card) => {
        const titleEl = card.querySelector('h3');
        const imgEl = card.querySelector('img');
        return {
            titleHtml: titleEl ? titleEl.innerHTML : '',
            plainTitle: titleEl ? titleEl.textContent.trim() : 'Book cover',
            author: card.querySelector('.author')?.textContent.trim() || '',
            img: imgEl?.getAttribute('src') || '',
            detailsHtml: card.querySelector('.book-card-details')?.innerHTML || '',
            cardElement: card
        };
    });

    // build shelf DOM
    const container = document.createElement('div');
    container.className = 'book-shelf-container';
    container.setAttribute('tabindex', '0');
    container.setAttribute('role', 'region');
    container.setAttribute('aria-roledescription', 'carousel');
    container.setAttribute('aria-label', 'Recommended reading shelf');
    container.hidden = true;

    const viewport = document.createElement('div');
    viewport.className = 'book-shelf-viewport';

    const stage = document.createElement('div');
    stage.className = 'book-shelf-stage';

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'shelf-nav-btn prev-btn';
    prevBtn.innerHTML = '&#10094;';
    prevBtn.setAttribute('aria-label', 'Previous book');

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'shelf-nav-btn next-btn';
    nextBtn.innerHTML = '&#10095;';
    nextBtn.setAttribute('aria-label', 'Next book');

    viewport.append(prevBtn, stage, nextBtn);

    const infoPanel = document.createElement('div');
    infoPanel.className = 'book-shelf-info';
    infoPanel.setAttribute('aria-live', 'polite');

    const footer = document.createElement('div');
    footer.className = 'book-shelf-footer';

    const dotsWrap = document.createElement('div');
    dotsWrap.className = 'book-shelf-dots';

    const counter = document.createElement('span');
    counter.className = 'book-shelf-counter';

    footer.append(dotsWrap, counter);
    container.append(viewport, infoPanel, footer);
    grid.parentNode.insertBefore(container, grid);

    // toggle button in .sort-controls
    let isGridView = true;
    const viewToggleBtn = document.createElement('button');
    viewToggleBtn.type = 'button';
    viewToggleBtn.className = 'view-toggle-btn';
    viewToggleBtn.textContent = 'Shelf view';
    viewToggleBtn.setAttribute('aria-pressed', 'false');
    sortControls.appendChild(viewToggleBtn);

    // shelf state
    let targetIndex = 0;
    let virtualIndex = 0;
    let rafId = null;
    let cardNodes = [];
    let dotNodes = [];

    // drag state
    let isPointerDown = false;
    let hasDragged = false;
    let blockClick = false;
    let startX = 0;
    let startVirtual = 0;

    function mod(n, m) {
        return ((n % m) + m) % m;
    }

    function shortestDelta(from, to, n) {
        let d = mod(to - from, n);
        if (d > n / 2) d -= n;
        return d;
    }

    function buildShelf() {
        const N = bookData.length;
        stage.innerHTML = '';
        dotsWrap.innerHTML = '';
        cardNodes = [];
        dotNodes = [];

        if (N === 0) return;

        bookData.forEach((book, i) => {
            const item = document.createElement('div');
            item.className = 'book-shelf-card';
            item.dataset.index = i;

            const img = document.createElement('img');
            img.src = book.img;
            img.alt = book.plainTitle;
            img.draggable = false;
            img.loading = 'lazy';
            img.decoding = 'async';
            item.appendChild(img);

            item.addEventListener('click', () => {
                if (blockClick) return;
                if (i === targetIndex) {
                    // clicking the centered book opens its link if present
                    const link = infoPanel.querySelector('a');
                    if (link) link.focus();
                } else {
                    setActiveBook(i);
                }
            });

            stage.appendChild(item);
            cardNodes.push(item);

            const dot = document.createElement('button');
            dot.type = 'button';
            dot.className = 'book-shelf-dot';
            dot.setAttribute('aria-label', `Show ${book.plainTitle}`);
            dot.title = book.plainTitle;
            dot.addEventListener('click', () => setActiveBook(i));
            dotsWrap.appendChild(dot);
            dotNodes.push(dot);
        });

        renderPositions();
        updateInfo();
    }

    function renderPositions() {
        const N = bookData.length;
        if (N === 0) return;

        const stageWidth = stage.clientWidth || 640;
        const primaryStep = Math.min(142, Math.max(88, stageWidth * 0.21));
        const secondaryStep = Math.min(78, Math.max(48, stageWidth * 0.11));

        cardNodes.forEach((node, i) => {
            const offset = shortestDelta(virtualIndex, i, N);
            const abs = Math.abs(offset);

            if (abs > 3.6) {
                node.style.opacity = '0';
                node.style.visibility = 'hidden';
                node.style.pointerEvents = 'none';
                node.classList.remove('is-active');
                return;
            }

            const sign = Math.sign(offset);
            const tx = sign * (Math.min(abs, 1) * primaryStep + Math.max(0, abs - 1) * secondaryStep);
            const tz = abs < 0.5 ? 55 - abs * 60 : -abs * 52;
            const ry = -sign * Math.min(abs * 26, 42);
            const scale = Math.max(0.68, 1.08 - abs * 0.13);
            const opacity = Math.max(0, 1 - abs * 0.23);

            node.style.visibility = 'visible';
            node.style.pointerEvents = 'auto';
            node.style.opacity = opacity.toFixed(3);
            node.style.zIndex = String(Math.round(30 - abs * 6));
            node.style.transform =
                `translate3d(${tx.toFixed(1)}px, 0, ${tz.toFixed(1)}px) ` +
                `rotateY(${ry.toFixed(1)}deg) ` +
                `scale(${scale.toFixed(3)})`;

            node.classList.toggle('is-active', abs < 0.35);
        });
    }

    function updateInfo() {
        const N = bookData.length;
        const activeBook = bookData[targetIndex];
        if (!activeBook) return;

        // re-trigger subtle fade animation
        infoPanel.style.animation = 'none';
        void infoPanel.offsetWidth;
        infoPanel.style.animation = '';

        infoPanel.innerHTML = `
            <h3></h3>
            <p class="author"></p>
            <div class="book-card-details"></div>
        `;
        infoPanel.querySelector('h3').innerHTML = activeBook.titleHtml;
        infoPanel.querySelector('.author').textContent = activeBook.author;
        infoPanel.querySelector('.book-card-details').innerHTML = activeBook.detailsHtml;

        counter.textContent = `${targetIndex + 1} / ${N}`;
        dotNodes.forEach((dot, i) => {
            if (i === targetIndex) {
                dot.setAttribute('aria-current', 'true');
            } else {
                dot.removeAttribute('aria-current');
            }
        });
    }

    function animate() {
        const N = bookData.length;
        if (N === 0) return;

        const delta = shortestDelta(virtualIndex, targetIndex, N);
        if (prefersReducedMotion || Math.abs(delta) < 0.002) {
            virtualIndex = targetIndex;
            renderPositions();
            rafId = null;
            return;
        }

        virtualIndex += delta * 0.2;
        renderPositions();
        rafId = requestAnimationFrame(animate);
    }

    function startAnimation() {
        if (!rafId) {
            rafId = requestAnimationFrame(animate);
        }
    }

    function setActiveBook(index) {
        const N = bookData.length;
        if (N === 0) return;

        targetIndex = mod(index, N);
        updateInfo();
        startAnimation();
    }

    buildShelf();

    // view toggle (grid <-> shelf)
    viewToggleBtn.addEventListener('click', () => {
        const toggle = () => {
            isGridView = !isGridView;
            grid.style.display = isGridView ? '' : 'none';
            container.hidden = isGridView;
            viewToggleBtn.textContent = isGridView ? 'Shelf view' : 'Grid view';
            viewToggleBtn.setAttribute('aria-pressed', String(!isGridView));

            if (!isGridView) {
                virtualIndex = targetIndex;
                renderPositions();
            }
        };

        if (document.startViewTransition && !prefersReducedMotion) {
            document.startViewTransition(toggle);
        } else {
            toggle();
        }
    });

    // buttons & keyboard navigation
    prevBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        setActiveBook(targetIndex - 1);
    });

    nextBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        setActiveBook(targetIndex + 1);
    });

    container.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveBook(targetIndex - 1);
        } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveBook(targetIndex + 1);
        } else if (e.key === 'Home') {
            e.preventDefault();
            setActiveBook(0);
        } else if (e.key === 'End') {
            e.preventDefault();
            setActiveBook(bookData.length - 1);
        }
    });

    // only intercept horizontal wheel/trackpad gestures
    let wheelCooldown = false;
    viewport.addEventListener('wheel', (e) => {
        if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 12) return;
        e.preventDefault();
        if (wheelCooldown) return;
        wheelCooldown = true;
        setActiveBook(targetIndex + (e.deltaX > 0 ? 1 : -1));
        setTimeout(() => { wheelCooldown = false; }, 180);
    }, { passive: false });

    // pointer drag & snap
    viewport.addEventListener('pointerdown', (e) => {
        if (e.target.closest('button, a')) return;
        isPointerDown = true;
        hasDragged = false;
        startX = e.clientX;
        startVirtual = virtualIndex;
        if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = null;
        }
    });

    viewport.addEventListener('pointermove', (e) => {
        if (!isPointerDown) return;
        const dx = e.clientX - startX;

        if (!hasDragged && Math.abs(dx) > 6) {
            hasDragged = true;
            viewport.classList.add('is-dragging');
            try { viewport.setPointerCapture(e.pointerId); } catch (_) {}
        }

        if (hasDragged) {
            const dragStep = Math.max(95, (stage.clientWidth || 640) * 0.2);
            virtualIndex = startVirtual - dx / dragStep;
            renderPositions();
        }
    });

    function endDrag(e) {
        if (!isPointerDown) return;
        isPointerDown = false;
        viewport.classList.remove('is-dragging');

        if (hasDragged) {
            try { viewport.releasePointerCapture(e.pointerId); } catch (_) {}
            blockClick = true;
            requestAnimationFrame(() => { blockClick = false; });

            const N = bookData.length;
            const snapped = mod(Math.round(virtualIndex), N);
            setActiveBook(snapped);
        }
    }

    viewport.addEventListener('pointerup', endDrag);
    viewport.addEventListener('pointercancel', endDrag);
    window.addEventListener('resize', () => {
        if (!isGridView) renderPositions();
    });

    // sort controls + view transitions
    const sortButtons = Array.from(sortControls.querySelectorAll('button[data-sort-by]'));
    sortButtons.forEach((button) => {
        button.addEventListener('click', () => {
            const sortKey = button.dataset.sortBy;
            const sortType = button.dataset.sortType || 'text';
            const currentlyActive = button.classList.contains('active');
            const dir = currentlyActive && button.classList.contains('asc') ? 'desc' : 'asc';

            sortButtons.forEach((btn) => btn.classList.remove('active', 'asc', 'desc'));
            button.classList.add('active', dir);

            const activeBook = bookData[targetIndex];

            cards.sort((a, b) => {
                const valA = a.dataset[sortKey] || '';
                const valB = b.dataset[sortKey] || '';
                let comparison = 0;

                if (sortType === 'date') {
                    const timeA = valA ? Date.parse(valA) : NaN;
                    const timeB = valB ? Date.parse(valB) : NaN;
                    if (Number.isNaN(timeA) && Number.isNaN(timeB)) comparison = 0;
                    else if (Number.isNaN(timeA)) return 1; // push missing dates to end
                    else if (Number.isNaN(timeB)) return -1;
                    else comparison = timeA - timeB;
                } else {
                    comparison = valA.localeCompare(valB, undefined, { sensitivity: 'base' });
                }

                return dir === 'asc' ? comparison : -comparison;
            });

            bookData.sort((a, b) => cards.indexOf(a.cardElement) - cards.indexOf(b.cardElement));

            const updateDOM = () => {
                const frag = document.createDocumentFragment();
                cards.forEach((card) => frag.appendChild(card));
                grid.replaceChildren(frag);
            };

            if (document.startViewTransition && isGridView && !prefersReducedMotion) {
                document.startViewTransition(updateDOM);
            } else {
                updateDOM();
            }

            const newIndex = bookData.indexOf(activeBook);
            targetIndex = newIndex >= 0 ? newIndex : 0;
            virtualIndex = targetIndex;
            buildShelf();
        });
    });
})();