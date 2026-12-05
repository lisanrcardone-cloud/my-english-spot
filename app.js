// ============================================================
// My English Spot — interaction layer
// ============================================================

// --- Medición sin cookies: Vercel Web Analytics + contador propio ---
// El script es del mismo origen (CSP 'self'). Solo cuenta en producción.
window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
(function () {
  var s = document.createElement('script');
  s.defer = true;
  s.src = '/_vercel/insights/script.js';
  document.head.appendChild(s);
}());

// Cuenta un evento (lista cerrada en api/evento.js). Sin cookies ni IDs.
function contar(evento) {
  try {
    var payload = JSON.stringify({ evento: evento, pagina: location.pathname });
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/api/evento', new Blob([payload], { type: 'application/json' }));
    } else {
      fetch('/api/evento', { method: 'POST', headers: { 'content-type': 'application/json' }, body: payload, keepalive: true }).catch(function () {});
    }
  } catch (e) {}
}

// Eventos de GA4 declarativos: cualquier elemento con data-gtag-event="nombre"
// dispara gtag('event', nombre) al hacer clic (sustituye a los onclick inline,
// que obligaban a 'unsafe-hashes' en el CSP). Un único listener delegado.
document.addEventListener('click', function (e) {
  var el = e.target && e.target.closest ? e.target.closest('[data-gtag-event]') : null;
  if (!el || typeof gtag !== 'function') return;
  gtag('event', el.getAttribute('data-gtag-event'));
});

// --- Clarity: detener en entornos que no son producción --------
(function () {
  var host = window.location.hostname;
  var isProd = host === 'www.myenglishspotclasses.com' || host === 'myenglishspotclasses.com';
  if (!isProd && typeof clarity !== 'undefined') {
    clarity('stop');
  }
}());

// --- Language toggle (ES / EN) ----------------------------------
const langButtons = document.querySelectorAll('.lang__btn');
const STORAGE_KEY = 'mes-lang';

function applyLang(lang) {
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-es]').forEach(el => {
    const next = el.getAttribute('data-' + lang);
    if (next != null) el.textContent = next;
  });
  langButtons.forEach(btn => {
    const on = btn.dataset.lang === lang;
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  try { localStorage.setItem(STORAGE_KEY, lang); } catch (e) {}
}

langButtons.forEach(btn => {
  btn.addEventListener('click', () => applyLang(btn.dataset.lang));
});

// Restore previous choice
try {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === 'en' || saved === 'es') applyLang(saved);
} catch (e) {}

// --- Nav shadow on scroll --------------------------------------
const nav = document.getElementById('nav');
const onScroll = () => {
  nav.classList.toggle('is-scrolled', window.scrollY > 8);
};
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

// --- Hamburger menu toggle ------------------------------------
const navToggle = document.getElementById('nav-toggle');
const navMenu   = document.getElementById('nav-menu');

function openMenu() {
  nav.classList.add('is-open');
  navToggle.setAttribute('aria-expanded', 'true');
  navToggle.setAttribute('aria-label', 'Cerrar menú');
}
function closeMenu() {
  nav.classList.remove('is-open');
  navToggle.setAttribute('aria-expanded', 'false');
  navToggle.setAttribute('aria-label', 'Abrir menú');
}

if (navToggle && navMenu) {
  navToggle.addEventListener('click', () => {
    nav.classList.contains('is-open') ? closeMenu() : openMenu();
  });

  navMenu.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));

  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
  document.addEventListener('click',   e => { if (!nav.contains(e.target)) closeMenu(); });
}

document.querySelectorAll('.nav__dropdown-toggle').forEach(btn => {
  const dropdown = btn.closest('.nav__dropdown');
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = dropdown.classList.toggle('is-open');
    btn.setAttribute('aria-expanded', String(isOpen));
  });
});
document.addEventListener('click', e => {
  document.querySelectorAll('.nav__dropdown.is-open').forEach(d => {
    if (!d.contains(e.target)) {
      d.classList.remove('is-open');
      d.querySelector('.nav__dropdown-toggle')?.setAttribute('aria-expanded', 'false');
    }
  });
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    document.querySelectorAll('.nav__dropdown.is-open').forEach(d => {
      d.classList.remove('is-open');
      d.querySelector('.nav__dropdown-toggle')?.setAttribute('aria-expanded', 'false');
    });
  }
});

// --- Pre-captura de lead antes de saltar a Google Calendar ------
// Oportunidad #1 de la auditoría CRO: el CTA de reserva llevaba a una
// pestaña externa sin guardar ningún dato del visitante. Si abandonaba
// ahí, el negocio no tenía forma de contactarlo. Ahora se intercepta
// cualquier enlace a Calendar, se pide nombre (obligatorio) + email
// (opcional, igual que en /gracias) en un modal propio, con opción de
// saltarlo para no bloquear a quien no quiere rellenar nada, y solo
// entonces se abre Calendar.
(function () {
  var CAL_MATCH = 'calendar.app.google';
  var modal = null;
  var pendingHref = null;

  function buildModal() {
    var el = document.createElement('div');
    el.className = 'precap';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'precap-title');
    el.innerHTML =
      '<div class="precap__backdrop" data-precap-close></div>' +
      '<div class="precap__box">' +
        '<button type="button" class="precap__close" aria-label="Cerrar" data-precap-close>' +
          '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 6l12 12M6 18L18 6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>' +
        '</button>' +
        '<span class="precap__eyebrow">Antes de reservar</span>' +
        '<h2 class="precap__title" id="precap-title">¿Cómo te llamamos?</h2>' +
        '<p class="precap__sub">Así Rocío puede contactarte si algo falla al elegir horario en el calendario. El email es opcional. No hace falta tarjeta ni ningún compromiso.</p>' +
        '<form class="precap__form" novalidate>' +
          '<div class="precap__field" data-field="nombre">' +
            '<label for="precap-nombre">Nombre</label>' +
            '<input type="text" id="precap-nombre" autocomplete="given-name" required />' +
            '<span class="precap__error">Escribe tu nombre para continuar</span>' +
          '</div>' +
          '<div class="precap__field" data-field="email">' +
            '<label for="precap-email">Email (opcional)</label>' +
            '<input type="email" id="precap-email" autocomplete="email" />' +
            '<span class="precap__error">Revisa el formato del email</span>' +
          '</div>' +
          '<div class="precap__actions">' +
            '<button type="submit" class="btn btn--primary btn--lg">Continuar a elegir horario</button>' +
            '<button type="button" class="precap__skip" data-precap-skip>Prefiero ir directo, sin dar mis datos</button>' +
          '</div>' +
        '</form>' +
      '</div>';
    document.body.appendChild(el);

    var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    function setFieldError(field, hasError) {
      field.classList.toggle('precap__field--error', hasError);
    }

    el.querySelectorAll('[data-precap-close]').forEach(function (btn) {
      btn.addEventListener('click', closeModal);
    });
    el.querySelector('[data-precap-skip]').addEventListener('click', function () {
      gtag('event', 'lead_precapture_skip', { value: 1 });
      goToCalendar();
    });
    el.querySelector('form').addEventListener('submit', function (e) {
      e.preventDefault();
      var nombreField = el.querySelector('[data-field="nombre"]');
      var emailField  = el.querySelector('[data-field="email"]');
      var nombreInput = document.getElementById('precap-nombre');
      var emailInput  = document.getElementById('precap-email');
      var nombre = nombreInput.value.trim();
      var email  = emailInput.value.trim();

      var nombreError = !nombre;
      var emailError  = email !== '' && !EMAIL_RE.test(email);
      setFieldError(nombreField, nombreError);
      setFieldError(emailField, emailError);

      if (nombreError || emailError) {
        (nombreError ? nombreInput : emailInput).focus();
        return;
      }

      gtag('event', 'lead_precapture', { value: 1 });
      fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: email, nombre: nombre, source: 'precapture' })
      }).catch(function () {});

      goToCalendar();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && modal.classList.contains('is-open')) closeModal();
    });
    return el;
  }

  function goToCalendar() {
    contar('va_al_calendario');
    if (pendingHref) window.open(pendingHref, '_blank', 'noopener');
    closeModal();
  }

  function openModal(href) {
    if (!modal) modal = buildModal();
    pendingHref = href;
    modal.classList.add('is-open');
    var firstField = document.getElementById('precap-nombre');
    if (firstField) firstField.focus();
  }

  function closeModal() {
    if (modal) modal.classList.remove('is-open');
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href*="' + CAL_MATCH + '"]');
    if (!a) return;
    e.preventDefault();
    contar('click_reserva');
    openModal(a.href);
  });
})();

// --- /gracias — conversión + envío a Rocío (WhatsApp o email) --
// El canal por defecto es WhatsApp, pero no todo el mundo lo tiene
// instalado/prefiere usarlo (sobre todo en desktop) — se ofrece un
// botón de email como alternativa, sin obligar a un único canal.
(function () {
  var form = document.getElementById('gracias-form');
  if (!form) return;

  // Disparar reserva_confirmada al cargar /gracias.
  // gtag() está definido en el <head>; los eventos se encolan en dataLayer
  // y se envían cuando GA4 termina de cargarse.
  gtag('event', 'reserva_confirmada', { value: 1 });
  contar('gracias');

  function readFields() {
    return {
      nombre:   document.getElementById('nombre').value.trim(),
      email:    document.getElementById('email').value.trim(),
      nivel:    document.getElementById('nivel').value,
      objetivo: document.getElementById('objetivo').value
    };
  }

  function buildMessage(f) {
    return '¡Hola Rocío! Acabo de reservar mi clase de prueba. Te cuento un poco sobre mí:\n\n'
      + 'Nombre: ' + f.nombre + '\n'
      + (f.email    ? 'Email: '     + f.email    + '\n' : '')
      + (f.nivel    ? 'Nivel: '     + f.nivel    + '\n' : '')
      + (f.objetivo ? 'Objetivo: '  + f.objetivo + '\n' : '')
      + '\n¡Nos vemos pronto!';
  }

  function showNombreError() {
    var input = document.getElementById('nombre');
    var error = document.getElementById('nombre-error');
    input.style.borderColor = '#b3432b';
    if (error) error.style.display = 'block';
    input.focus();
  }

  function clearNombreError() {
    var input = document.getElementById('nombre');
    var error = document.getElementById('nombre-error');
    input.style.borderColor = '';
    if (error) error.style.display = 'none';
  }

  document.getElementById('nombre').addEventListener('input', function () {
    if (this.value.trim()) clearNombreError();
  });

  function sendLead(f, source) {
    fetch('/api/subscribe', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: f.email, nombre: f.nombre, nivel: f.nivel, objetivo: f.objetivo, source: source })
    }).catch(function () {});
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var f = readFields();
    if (!f.nombre) {
      showNombreError();
      return;
    }
    clearNombreError();

    // Conversión secundaria: el alumno envió su presentación a Rocío
    gtag('event', 'lead_whatsapp', { value: 1 });
    sendLead(f, 'post_booking_whatsapp');

    var a = document.createElement('a');
    a.href = 'https://wa.me/34678703017?text=' + encodeURIComponent(buildMessage(f));
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  });

  var emailBtn = document.getElementById('gracias-email-btn');
  if (emailBtn) {
    emailBtn.addEventListener('click', function () {
      var f = readFields();
      if (!f.nombre) {
        showNombreError();
        return;
      }
      clearNombreError();

      gtag('event', 'lead_email', { value: 1 });
      sendLead(f, 'post_booking_email');

      var subject = 'Reserva de clase de prueba — ' + f.nombre;
      window.location.href = 'mailto:info@myenglishspotclasses.com'
        + '?subject=' + encodeURIComponent(subject)
        + '&body=' + encodeURIComponent(buildMessage(f));
    });
  }
})();
