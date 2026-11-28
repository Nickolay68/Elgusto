/* ============================================
   ElGusto — интерактив
   Бургер, sticky-header, lightbox, lazy-video,
   плавная навигация, отправка заявок в Telegram
   ============================================ */

(function () {
  'use strict';

  // ===== Sticky-header с фоном при скролле =====
  const header = document.getElementById('header');
  const SCROLL_THRESHOLD = 60;

  function onScroll() {
    if (!header) return;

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
    if (!burger || !nav) return;

    burger.classList.remove('is-active');
    nav.classList.remove('is-open');
    burger.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }

  function openMenu() {
    if (!burger || !nav) return;

    burger.classList.add('is-active');
    nav.classList.add('is-open');
    burger.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
  }

  if (burger && nav) {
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

    // Закрыть меню при клике вне
    document.addEventListener('click', function (e) {
      if (
        nav.classList.contains('is-open') &&
        !nav.contains(e.target) &&
        !burger.contains(e.target)
      ) {
        closeMenu();
      }
    });
  }

 
// ===== Lightbox =====
const lightbox = document.getElementById('lightbox');
const lightboxImg = document.getElementById('lightboxImg');
const lightboxVideo = document.getElementById('lightboxVideo');
const lightboxClose = document.getElementById('lightboxClose');
const lightboxPrev = document.getElementById('lightboxPrev');
const lightboxNext = document.getElementById('lightboxNext');

let galleryItems = [];
let currentIndex = 0;

function getGalleryItemsByGroup(group) {
  return Array.from(document.querySelectorAll('[data-lightbox]')).filter(function (item) {
    return item.getAttribute('data-lightbox') === group;
  });
}

function openLightbox(group, index) {
  if (!lightbox || (!lightboxImg && !lightboxVideo)) return;

  galleryItems = getGalleryItemsByGroup(group);
  currentIndex = Math.max(0, index);

  if (galleryItems.length === 0) return;

  updateLightboxImage();

  lightbox.classList.add('is-active');
  lightbox.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
}

function stopLightboxVideo() {
  if (!lightboxVideo) return;

  lightboxVideo.pause();
  lightboxVideo.removeAttribute('src');
  lightboxVideo.load();
}

function closeLightbox() {
  if (!lightbox) return;

  lightbox.classList.remove('is-active');
  lightbox.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';

  if (lightboxImg) {
    lightboxImg.removeAttribute('src');
    lightboxImg.alt = '';
    lightboxImg.style.display = 'none';
  }

  stopLightboxVideo();
}

function updateLightboxImage() {
  if (galleryItems.length === 0) return;

  const item = galleryItems[currentIndex];
  const href = item.getAttribute('href');

  if (!href) return;

  const isVideo =
    item.getAttribute('data-type') === 'video' ||
    /\.(mp4|webm|ogg)(?:[?#]|$)/i.test(href);

  if (isVideo) {
    if (lightboxImg) {
      lightboxImg.removeAttribute('src');
      lightboxImg.alt = '';
      lightboxImg.style.display = 'none';
    }

    if (lightboxVideo) {
      lightboxVideo.style.display = 'block';
      lightboxVideo.src = href;
      lightboxVideo.load();

      const playPromise = lightboxVideo.play();

      if (playPromise !== undefined) {
        playPromise.catch(function (error) {
          console.log('Автозапуск видео не выполнен:', error);
        });
      }
    }
  } else {
    stopLightboxVideo();

    if (lightboxVideo) {
      lightboxVideo.style.display = 'none';
    }

    if (lightboxImg) {
      lightboxImg.style.display = 'block';
      lightboxImg.src = href;
      lightboxImg.alt = item.querySelector('img')?.alt || '';
    }
  }
}

function nextImage() {
  if (galleryItems.length === 0) return;

  currentIndex = (currentIndex + 1) % galleryItems.length;
  updateLightboxImage();
}

function prevImage() {
  if (galleryItems.length === 0) return;

  currentIndex = (currentIndex - 1 + galleryItems.length) % galleryItems.length;
  updateLightboxImage();
}

document.querySelectorAll('[data-lightbox]').forEach(function (el) {
  el.addEventListener('click', function (e) {
    e.preventDefault();

    const group = el.getAttribute('data-lightbox');
    const items = getGalleryItemsByGroup(group);
    const index = items.indexOf(el);

    openLightbox(group, index);
  });
});

if (lightboxClose) {
  lightboxClose.addEventListener('click', closeLightbox);
}

if (lightboxNext) {
  lightboxNext.addEventListener('click', nextImage);
}

if (lightboxPrev) {
  lightboxPrev.addEventListener('click', prevImage);
}

if (lightbox) {
  lightbox.addEventListener('click', function (e) {
    if (e.target === lightbox) {
      closeLightbox();
    }
  });
}

// Управление Escape, стрелками и меню

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav && nav.classList.contains('is-open')) {
      closeMenu();
    }

    if (!lightbox || !lightbox.classList.contains('is-active')) return;

    if (e.key === 'Escape') {
      closeLightbox();
    } else if (e.key === 'ArrowRight') {
      nextImage();
    } else if (e.key === 'ArrowLeft') {
      prevImage();
    }
  });

  // ===== Lazy-load для видео через IntersectionObserver =====
  if ('IntersectionObserver' in window) {
    const videoObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            const video = entry.target;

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
  }

  // ===== Плавный скролл к якорям с учётом высоты хедера =====
  document.querySelectorAll('a[href^="#"]').forEach(function (anchor) {
    anchor.addEventListener('click', function (e) {
      const targetId = this.getAttribute('href');

      if (!targetId || targetId === '#' || targetId.length < 2) return;

      const target = document.querySelector(targetId);
      if (!target) return;

      e.preventDefault();

      const headerHeight = header ? header.offsetHeight : 0;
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

  if (heroVideo && 'IntersectionObserver' in window) {
    const heroObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            const playPromise = heroVideo.play();

            if (playPromise !== undefined) {
              playPromise.catch(function () {
                /* Автозапуск заблокирован — игнорируем */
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

  // ===== Форма бронирования: отправка заявки в Telegram через backend =====
  const bookingForm = document.getElementById('bookingForm');
  const bookingSuccess = document.getElementById('bookingSuccess');

  function initBookingForm() {
    if (!bookingForm) return;

    const submitButton = bookingForm.querySelector('.booking-form__submit');
    const defaultSubmitText = submitButton ? submitButton.textContent : '';
    const note = bookingForm.querySelector('.booking-form__note');

    bookingForm.addEventListener('submit', async function (e) {
      e.preventDefault();

      resetBookingErrors();

      const formData = new FormData(bookingForm);
      const payload = {
        room: String(formData.get('room') || '').trim(),
        budget: String(formData.get('budget') || '').trim(),
        phone: String(formData.get('phone') || '').trim(),
        page: window.location.href,
      };

      const errors = validateBookingPayload(payload);

      if (errors.length > 0) {
        showBookingErrors(errors);
        return;
      }

      setBookingPending(true, submitButton, defaultSubmitText, note);

      try {
        const response = await fetch('/api/booking', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify(payload),
        });

        const result = await safeParseJson(response);

        if (!response.ok || !result.ok) {
          const serverErrors = Array.isArray(result.errors) ? result.errors : [];

          if (serverErrors.length > 0) {
            showBookingErrors(serverErrors);
          }

          throw new Error(result.message || 'Не удалось отправить заявку.');
        }

        bookingForm.reset();

        if (bookingSuccess) {
          bookingForm.hidden = true;
          bookingSuccess.hidden = false;
        } else if (note) {
          note.textContent = 'Спасибо! Мы перезвоним в течение 30 минут и подтвердим бронь.';
        }
      } catch (error) {
        console.error('Booking submit failed:', error);

        if (note) {
          note.textContent =
            'Не удалось отправить заявку. Попробуйте ещё раз или позвоните нам по телефону.';
        }
      } finally {
        setBookingPending(false, submitButton, defaultSubmitText, note);
      }
    });
  }

  function validateBookingPayload(payload) {
    const errors = [];

    if (!payload.room) {
      errors.push({
        field: 'room',
        message: 'Выберите тип домика',
      });
    }

    if (!isValidPhone(payload.phone)) {
      errors.push({
        field: 'phone',
        message: 'Введите номер в формате +7 (XXX) XXX-XX-XX',
      });
    }

    return errors;
  }

  function isValidPhone(phone) {
    const digits = phone.replace(/\D/g, '');

    if (digits.length !== 11) {
      return false;
    }

    return digits.startsWith('7') || digits.startsWith('8');
  }

  function resetBookingErrors() {
    if (!bookingForm) return;

    bookingForm.querySelectorAll('.booking-form__error').forEach(function (errorNode) {
      errorNode.hidden = true;
    });

    bookingForm.querySelectorAll('.booking-form__input').forEach(function (input) {
      input.removeAttribute('aria-invalid');
    });
  }

  function showBookingErrors(errors) {
    if (!bookingForm) return;

    errors.forEach(function (error) {
      const field = error.field;
      const errorNode = bookingForm.querySelector('[data-error-for="' + field + '"]');
      const fieldNode = bookingForm.querySelector('[name="' + field + '"]');

      if (errorNode) {
        errorNode.textContent = error.message;
        errorNode.hidden = false;
      }

      if (fieldNode) {
        fieldNode.setAttribute('aria-invalid', 'true');
      }
    });

    const firstInvalidField = bookingForm.querySelector('[aria-invalid="true"]');

    if (firstInvalidField) {
      firstInvalidField.focus();
    }
  }

  function setBookingPending(isPending, submitButton, defaultSubmitText, note) {
    if (!submitButton) return;

    submitButton.disabled = isPending;
    submitButton.textContent = isPending ? 'Отправляем...' : defaultSubmitText;

    if (isPending && note) {
      note.textContent = 'Отправляем заявку администратору в Telegram...';
    }
  }

  async function safeParseJson(response) {
    try {
      return await response.json();
    } catch (error) {
      return {
        ok: false,
        message: 'Сервер вернул некорректный ответ.',
      };
    }
  }

  initBookingForm();
})();

/* ========== ПОГОДА: ФОЛБЭК ДЛЯ IFRAME GISMETEO ==========
   Gismeteo отдаёт X-Frame-Options: SAMEORIGIN, поэтому в iframe
   на стороннем домене часто показывается пустая страница без
   события 'error'. Ждём 6 секунд: если iframe не загрузился —
   показываем текстовый fallback с кнопкой «Открыть на Gismeteo».
   ============================================================ */
(function initWeatherFallback() {
  const frame = document.querySelector('.weather__iframe');
  const fallback = document.querySelector('.weather__fallback');
  if (!frame || !fallback) return;

  let resolved = false;
  const showFallback = () => {
    if (resolved) return;
    resolved = true;
    fallback.hidden = false;
  };

  // На случай, когда Gismeteo всё-таки шлёт событие ошибки.
  frame.addEventListener('error', showFallback, { once: true });

  // Страховка: если за 6 секунд ничего не произошло, считаем фрейм
  // заблокированным и показываем fallback.
  setTimeout(showFallback, 6000);

  // Если Gismeteo поддерживает window.postMessage, отменим fallback
  // при получении любого сообщения от iframe.
  window.addEventListener('message', (event) => {
    if (event && event.source === frame.contentWindow) {
      resolved = true;
    }
  });
})();
