/* ============================================
   ElGusto — интерактив
   Бургер, sticky-header, lightbox, lazy-video
   ============================================ */

(function () {
  'use strict';

  // ===== Sticky-header с фоном при скролле =====
  const header = document.getElementById('header');
  const SCROLL_THRESHOLD = 60;

  function onScroll() {
    if (window.scrollY > SCROLL_THRESHOLD) {
      header.classList.add('is-scrolled');
    } else {
      header.classList.remove('is-scrolled');
    }
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ===== Бургер-меню =====
  const burger = document.getElementById('burger');
  const nav = document.getElementById('nav');

  function closeMenu() {
    burger.classList.remove('is-active');
    nav.classList.remove('is-open');
    burger.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }

  function openMenu() {
    burger.classList.add('is-active');
    nav.classList.add('is-open');
    burger.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
  }

  burger.addEventListener('click', function () {
    if (nav.classList.contains('is-open')) {
      closeMenu();
    } else {
      openMenu();
    }
  });

  // Закрыть меню при клике на ссылку
  nav.querySelectorAll('.nav__link').forEach(function (link) {
    link.addEventListener('click', function () {
      if (nav.classList.contains('is-open')) {
        closeMenu();
      }
    });
  });

  // Закрыть меню по Escape
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) {
      closeMenu();
    }
  });

  // Закрыть меню при клике вне (на оверлей)
  document.addEventListener('click', function (e) {
    if (
      nav.classList.contains('is-open') &&
      !nav.contains(e.target) &&
      !burger.contains(e.target)
    ) {
      closeMenu();
    }
  });

  // ===== Lightbox =====
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightboxImg');
  const lightboxClose = document.getElementById('lightboxClose');
  const lightboxPrev = document.getElementById('lightboxPrev');
  const lightboxNext = document.getElementById('lightboxNext');

  let galleryItems = [];
  let currentIndex = 0;

  function openLightbox(group, index) {
    galleryItems = Array.from(
      document.querySelectorAll('[data-lightbox="' + group + '"]')
    );
    currentIndex = index;
    updateLightboxImage();
    lightbox.classList.add('is-active');
    lightbox.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    lightbox.classList.remove('is-active');
    lightbox.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  function updateLightboxImage() {
    if (galleryItems.length === 0) return;
    const item = galleryItems[currentIndex];
    const href = item.getAttribute('href');
    if (href) {
      lightboxImg.src = href;
      lightboxImg.alt = item.querySelector('img')?.alt || '';
    }
  }

  function nextImage() {
    currentIndex = (currentIndex + 1) % galleryItems.length;
    updateLightboxImage();
  }

  function prevImage() {
    currentIndex = (currentIndex - 1 + galleryItems.length) % galleryItems.length;
    updateLightboxImage();
  }

  // Обработка кликов по элементам галереи
  document.querySelectorAll('[data-lightbox]').forEach(function (el) {
    el.addEventListener('click', function (e) {
      e.preventDefault();
      const group = el.getAttribute('data-lightbox');
      const items = Array.from(
        document.querySelectorAll('[data-lightbox="' + group + '"]')
      );
      const index = items.indexOf(el);
      openLightbox(group, index);
    });
  });

  lightboxClose.addEventListener('click', closeLightbox);
  lightboxNext.addEventListener('click', nextImage);
  lightboxPrev.addEventListener('click', prevImage);

  // Закрыть lightbox по клику на фон
  lightbox.addEventListener('click', function (e) {
    if (e.target === lightbox) {
      closeLightbox();
    }
  });

  // Управление с клавиатуры
  document.addEventListener('keydown', function (e) {
    if (!lightbox.classList.contains('is-active')) return;

    if (e.key === 'Escape') {
      closeLightbox();
    } else if (e.key === 'ArrowRight') {
      nextImage();
    } else if (e.key === 'ArrowLeft') {
      prevImage();
    }
  });

  // ===== Lazy-load для видео через IntersectionObserver =====
  // Видео с preload="metadata" и без autoplay — отложенная загрузка
  const videoObserver = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          const video = entry.target;
          // Загружаем постер, остальное браузер догрузит при play
          if (video.poster) {
            video.load();
          }
          videoObserver.unobserve(video);
        }
      });
    },
    { rootMargin: '200px 0px' }
  );

  document.querySelectorAll('video[preload="metadata"]').forEach(function (v) {
    videoObserver.observe(v);
  });

  // ===== Плавный скролл к якорям с учётом высоты хедера =====
  document.querySelectorAll('a[href^="#"]').forEach(function (anchor) {
    anchor.addEventListener('click', function (e) {
      const targetId = this.getAttribute('href');
      if (targetId === '#' || targetId.length < 2) return;

      const target = document.querySelector(targetId);
      if (!target) return;

      e.preventDefault();
      const headerHeight = header.offsetHeight;
      const targetPosition =
        target.getBoundingClientRect().top + window.pageYOffset - headerHeight - 20;

      window.scrollTo({
        top: targetPosition,
        behavior: 'smooth',
      });
    });
  });

  // ===== Видео в hero: пауза при потере видимости =====
  const heroVideo = document.querySelector('.hero__video');
  if (heroVideo) {
    const heroObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            const playPromise = heroVideo.play();
            if (playPromise !== undefined) {
              playPromise.catch(function () {
                /* автозапуск заблокирован — игнорируем */
              });
            }
          } else {
            heroVideo.pause();
          }
        });
      },
      { threshold: 0.1 }
    );
    heroObserver.observe(heroVideo);
  }
})();
