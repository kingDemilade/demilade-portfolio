// Footer year auto-update
const yearEl = document.getElementById("year");
if (yearEl) {
  yearEl.textContent = new Date().getFullYear();
}

// Toggle Buttons for Dark Mode (with persistence)
const toggleButtons = document.querySelectorAll('.theme-toggle');
const THEME_KEY = 'theme-preference';

function applyTheme(theme) {
  if (theme === 'dark') {
    document.body.classList.add('dark-mode');
    toggleButtons.forEach(btn => btn.setAttribute('aria-pressed', 'true'));
  } else {
    document.body.classList.remove('dark-mode');
    toggleButtons.forEach(btn => btn.setAttribute('aria-pressed', 'false'));
  }
}

// Load saved theme on page load
const savedTheme = localStorage.getItem(THEME_KEY);
if (savedTheme) {
  applyTheme(savedTheme);
}

// Toggle on click (mobile + desktop buttons)
toggleButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    const isDark = document.body.classList.toggle('dark-mode');
    const newTheme = isDark ? 'dark' : 'light';
    localStorage.setItem(THEME_KEY, newTheme);
    toggleButtons.forEach(b => b.setAttribute('aria-pressed', isDark ? 'true' : 'false'));
  });
});

// ---- Tabs: deep-link + remember last tab + ARIA state sync ----
(() => {
  const tabButtons = document.querySelectorAll('#tab-buttons [role="tab"]') // buttons
  const tabPanels  = document.querySelectorAll('.tab-panel[role="tabpanel"]')
  const TAB_KEY = 'activeTab';

  const tablist = document.getElementById('tab-buttons');

  function indexOfButton(btn) {
    return Array.from(tabButtons).indexOf(btn);
  }

  function focusButtonAt(index) {
    const buttons = Array.from(tabButtons);
    const len = buttons.length;
    if (!len) return;
    // wrap index
    const i = ((index % len) + len) % len;
    // update roving tabindex only (do not activate panel here)
    buttons.forEach(b => b.setAttribute('tabindex', '-1'));
    buttons[i].setAttribute('tabindex', '0');
    buttons[i].focus();
  }

  if (!tabButtons.length || !tabPanels.length) return;

  function clearState() {
    tabButtons.forEach(btn => {
      btn.classList.remove('active');
      btn.setAttribute('aria-selected', 'false');
      btn.setAttribute('tabindex', '-1');
    });
    tabPanels.forEach(panel => {
      panel.classList.remove('active');
      panel.setAttribute('hidden', '');
    });
  }

  function setActiveTab(tabName, { updateHash = true, save = true } = {}) {
    if (tabName === 'print') tabName = 'banners';
    const targetButton = document.querySelector(`#tab-buttons [role="tab"][data-tab="${tabName}"]`);
    const targetPanel  = document.querySelector(`.tab-panel[role="tabpanel"][data-content="${tabName}"]`);
    if (!targetButton || !targetPanel) return;

    // Reset
    clearState();

    // Activate target
    targetButton.classList.add('active');
    targetButton.setAttribute('aria-selected', 'true');
    targetButton.setAttribute('tabindex', '0');

    targetPanel.classList.add('active');
    targetPanel.removeAttribute('hidden');

    // Persist + URL (no extra history entries)
    if (save) localStorage.setItem(TAB_KEY, tabName);
    if (updateHash && location.hash !== `#${tabName}`) {
      history.replaceState(null, '', `#${tabName}`);
    }
  }

  // Click handlers
  tabButtons.forEach(button => {
    button.addEventListener('click', () => {
      const tabName = button.getAttribute('data-tab');
      setActiveTab(tabName);
    });
  });

  // Keyboard navigation for tabs (ARIA best practices)
  if (tablist) {
    tablist.addEventListener('keydown', (e) => {
      const current = document.activeElement;
      if (!current || current.getAttribute('role') !== 'tab') return;

      const currentIndex = indexOfButton(current);
      if (currentIndex < 0) return;

      switch (e.key) {
        case 'ArrowRight':
        case 'Right': // legacy
          e.preventDefault();
          focusButtonAt(currentIndex + 1);
          break;
        case 'ArrowLeft':
        case 'Left': // legacy
          e.preventDefault();
          focusButtonAt(currentIndex - 1);
          break;
        case 'Home':
          e.preventDefault();
          focusButtonAt(0);
          break;
        case 'End':
          e.preventDefault();
          focusButtonAt(tabButtons.length - 1);
          break;
        case 'Enter':
        case ' ': // Space
          e.preventDefault();
          const targetName = current.getAttribute('data-tab');
          if (targetName) setActiveTab(targetName);
          break;
        default:
          break;
      }
    });
  }

  // Back/forward or manual hash edits
  window.addEventListener('hashchange', () => {
    const tabFromHash = location.hash.replace('#', '');
    if (!tabFromHash) return;
    setActiveTab(tabFromHash, { updateHash: false });
    if (tabFromHash === 'print') document.getElementById('print')?.scrollIntoView();
  });

  // Initial load: hash > localStorage > Graphic Design
  const initial =
    (location.hash && location.hash.replace('#','')) ||
    localStorage.getItem(TAB_KEY) ||
    'banners';

  const openPrintSection = location.hash === '#print';
  setActiveTab(initial, { updateHash: !openPrintSection });
  if (openPrintSection) {
    requestAnimationFrame(() => document.getElementById('print')?.scrollIntoView());
  }
})();

/*
// ---- Lightbox for project images ----
(() => {
  const overlay = document.createElement('div');
  overlay.className = 'lightbox-overlay';
  overlay.innerHTML = `
    <div class="lightbox-content" role="dialog" aria-modal="true" aria-label="Image viewer">
      <button class="lightbox-close" aria-label="Close">×</button>
      <div class="lightbox-nav">
        <button class="lightbox-btn" data-dir="prev" aria-label="Previous">‹</button>
        <button class="lightbox-btn" data-dir="next" aria-label="Next">›</button>
      </div>
      <img class="lightbox-img" alt="Expanded project image" />
      <div class="lightbox-caption" hidden></div>
    </div>`;
  document.body.appendChild(overlay);

  const imgEl = overlay.querySelector('.lightbox-img');
  const captionEl = overlay.querySelector('.lightbox-caption');
  const closeBtn = overlay.querySelector('.lightbox-close');
  const prevBtn = overlay.querySelector('[data-dir="prev"]');
  const nextBtn = overlay.querySelector('[data-dir="next"]');

  let images = [];
  let index = 0;

  function openAt(i, list) {
    images = list;
    index = i;
    const img = images[index];
    const src = img.dataset.full || img.currentSrc || img.src;
    const cap = img.dataset.caption || img.alt || '';

    imgEl.src = src;
    captionEl.textContent = cap;
    captionEl.toggleAttribute('hidden', !cap);

    overlay.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function close() {
    overlay.classList.remove('open');
    imgEl.removeAttribute('src');
    document.body.style.overflow = '';
  }

  function step(delta) {
    if (!images.length) return;
    index = (index + delta + images.length) % images.length;
    const img = images[index];
    const src = img.dataset.full || img.currentSrc || img.src;
    const cap = img.dataset.caption || img.alt || '';
    imgEl.src = src;
    captionEl.textContent = cap;
    captionEl.toggleAttribute('hidden', !cap);
  }

  // Delegated click from any active tab panel
  document.addEventListener('click', (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    if (target.matches('.tab-panel.active .card-img-top, .tab-panel.active picture img')) {
      const panel = target.closest('.tab-panel');
      const list = Array.from(panel.querySelectorAll('.card-img-top, picture img'));
      const i = list.indexOf(target);
      if (i > -1) openAt(i, list);
    }
  });

  // Controls
  closeBtn.addEventListener('click', close);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  prevBtn.addEventListener('click', () => step(-1));
  nextBtn.addEventListener('click', () => step(1));

  // Keyboard
  window.addEventListener('keydown', (e) => {
    if (!overlay.classList.contains('open')) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });
})(); */


document.addEventListener("DOMContentLoaded", () => {
  const motionVideos = document.querySelectorAll(".motion-video");

  function getPlayButton(video) {
    const mediaWrap = video.closest('.project-media');
    return mediaWrap ? mediaWrap.querySelector('.video-play-btn') : null;
  }

  function loadVideo(video) {
    if (video.dataset.loaded) return;

    const src = video.dataset.src;
    if (!src) return;

    // Ensure poster is respected before loading video
    const poster = video.getAttribute('poster');
    if (poster) video.setAttribute('poster', poster);

    video.preload = "metadata";
    video.src = src;
    video.load();
    video.dataset.loaded = "true";
  }

  function playVideo(video) {
    loadVideo(video);

    video.controls = true;

    if (video.dataset.ready === 'true') {
      video.play().catch(() => {});
      return;
    }

    video.addEventListener(
      "loadeddata",
      () => {
        if (video.currentTime === 0) {
          video.currentTime = 0.01;
        }

        video.dataset.ready = 'true';
        video.classList.add("is-ready");
        video.play().catch(() => {});
      },
      { once: true }
    );
  }

  document.querySelectorAll('.video-play-btn').forEach(button => {
    button.addEventListener('click', () => {
      const mediaWrap = button.closest('.project-media');
      const video = mediaWrap ? mediaWrap.querySelector('.motion-video') : null;
      if (!video) return;

      playVideo(video);
      button.hidden = true;
      mediaWrap.classList.add('is-playing');
    });
  });

  if (!("IntersectionObserver" in window)) {
    // Fallback: load all videos except those with play buttons
    motionVideos.forEach(video => {
      if (getPlayButton(video)) return;
      loadVideo(video);
    });
    return;
  }

  const observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach(entry => {
        const video = entry.target;

        // ⛔ Skip hero video entirely  
        if (video.classList.contains("hero-video")) return;
        // Videos with an overlay play button should not autoplay
        if (getPlayButton(video)) return;
        
        if (entry.isIntersecting) {
          if (!video.dataset.loaded) {
            playVideo(video);
          } else if (video.paused) {
            video.play().catch(() => {});
          }
        } else {
          if (!video.paused) video.pause();
        }
      });
    },
    {
      rootMargin: "0px 0px -20% 0px",
      threshold: 0.25
    }
  );

  motionVideos.forEach(video => observer.observe(video));
});

document.querySelectorAll('#panel-social .social-video-grid, #panel-banners .graphic-design-grid').forEach((grid, index) => {
  const headingRow = grid.previousElementSibling;
  const heading = headingRow.querySelector('h4');
  const isBannerGallery = grid.classList.contains('graphic-design-grid');
  const itemLabel = isBannerGallery ? 'banners' : 'videos';
  grid.id = isBannerGallery ? 'website-banners-grid' : `social-video-grid-${index + 1}`;

  const controls = document.createElement('div');
  controls.className = 'social-video-controls';
  controls.hidden = true;
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', `${heading.textContent.trim()} navigation`);

  const cards = grid.querySelectorAll(':scope > .col, :scope > .social-video-card');
  const position = document.createElement('span');
  if (cards.length) {
    position.className = 'gallery-position';
    controls.append(position);
  }

  const makeArrow = (label, direction) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-controls', grid.id);
    button.addEventListener('click', () => {
      if (button.getAttribute('aria-disabled') === 'true') return;

      const gap = parseFloat(getComputedStyle(grid).columnGap);
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      grid.scrollBy({ left: direction * (grid.clientWidth + gap), behavior: reduceMotion ? 'instant' : 'smooth' });
    });
    controls.append(button);
    return button;
  };

  const previous = makeArrow(`Previous ${itemLabel}`, -1);
  const next = makeArrow(`Next ${itemLabel}`, 1);
  headingRow.append(controls);

  const updateControls = () => {
    const maxScroll = grid.scrollWidth - grid.clientWidth;
    const fits = maxScroll <= 1;
    controls.hidden = fits && !cards.length;
    previous.hidden = fits;
    next.hidden = fits;
    previous.setAttribute('aria-disabled', String(grid.scrollLeft <= 1));
    next.setAttribute('aria-disabled', String(grid.scrollLeft >= maxScroll - 1));

    if (cards.length && grid.clientWidth) {
      const stride = cards[0].getBoundingClientRect().width + parseFloat(getComputedStyle(grid).columnGap);
      const firstVisible = Math.max(1, Math.min(cards.length, Math.round(grid.scrollLeft / stride) + 1));
      position.textContent = `${firstVisible} of ${cards.length}`;
    }
  };

  grid.addEventListener('scroll', updateControls, { passive: true });
  new ResizeObserver(updateControls).observe(grid);
  updateControls();
});

const graphicDesignViewer = document.getElementById('graphic-design-viewer');
if (graphicDesignViewer && window.bootstrap?.Modal) {
  const gallery = document.getElementById('panel-banners');
  const modal = new bootstrap.Modal(graphicDesignViewer);
  const title = document.getElementById('graphic-design-viewer-title');
  const image = graphicDesignViewer.querySelector('.graphic-design-full-image');
  let opener;

  gallery.addEventListener('click', (event) => {
    const link = event.target.closest('.graphic-design-preview');
    if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    event.preventDefault();
    opener = link;
    title.textContent = link.closest('.card').querySelector('.card-title').textContent;
    image.alt = link.querySelector('img').alt;
    image.src = link.href;
    modal.show();
  });

  graphicDesignViewer.addEventListener('shown.bs.modal', () => {
    graphicDesignViewer.querySelector('.btn-close').focus();
  });
  graphicDesignViewer.addEventListener('hidden.bs.modal', () => {
    image.removeAttribute('src');
    opener?.focus();
  });
}
