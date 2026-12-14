// Test de nivel de inglés (/test-nivel-ingles). Todo en el navegador:
// sin backend, sin API y sin guardar nada. Archivo externo para cumplir la CSP
// (script-src 'self', sin inline). No usa atributos style (style-src con hashes).
//
// 30 preguntas, 6 por nivel (A1, A2, B1, B2, C1), de menos a más difícil.
// Un nivel se da por superado con 4 de 6 aciertos. El resultado es el nivel
// más alto superado (si no se supera ninguno, sale A1).
(function () {
  'use strict';

  var root = document.getElementById('test-nivel');
  if (!root) return;

  var BOOKING = 'https://calendar.app.google/sRYu3JKfnedx8V3v8';
  var LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];
  var PASS = 4;

  // a = índice (desde 0) de la opción correcta.
  var Q = [
    // A1
    { l: 'A1', q: 'My sister ___ a teacher.', o: ['am', 'is', 'are'], a: 1 },
    { l: 'A1', q: '___ you like coffee?', o: ['Do', 'Does', 'Are'], a: 0 },
    { l: 'A1', q: 'There are three ___ on the table.', o: ['apple', 'an apple', 'apples'], a: 2 },
    { l: 'A1', q: 'The opposite of "hot" is…', o: ['old', 'cold', 'tall'], a: 1 },
    { l: 'A1', q: 'I get up ___ 7 o\'clock.', o: ['at', 'in', 'on'], a: 0 },
    { l: 'A1', q: 'Tom says: "I\'m hungry." What does Tom want?', o: ['To sleep', 'A coat', 'Something to eat'], a: 2 },
    // A2
    { l: 'A2', q: 'Yesterday we ___ to the beach.', o: ['go', 'went', 'gone', 'going'], a: 1 },
    { l: 'A2', q: 'She\'s ___ than her brother.', o: ['taller', 'tall', 'more tall', 'tallest'], a: 0 },
    { l: 'A2', q: 'What ___ you doing when I called you?', o: ['did', 'was', 'are', 'were'], a: 3 },
    { l: 'A2', q: 'We haven\'t got ___ milk. Can you buy some?', o: ['some', 'many', 'any', 'a'], a: 2 },
    { l: 'A2', q: 'I\'m going to the ___ to buy some medicine.', o: ['bakery', 'chemist\'s', 'library', 'butcher\'s'], a: 1 },
    { l: 'A2', q: 'A sign on a shop door says: "Closed for lunch. Back at 2 pm." What does it mean?', o: ['The shop opens again at 2 pm.', 'The shop closes at 2 pm.', 'Lunch is served at 2 pm.'], a: 0 },
    // B1
    { l: 'B1', q: 'I ___ in Vigo since 2019.', o: ['live', 'am living', 'lived', 'have lived'], a: 3 },
    { l: 'B1', q: 'If it rains tomorrow, we ___ at home.', o: ['will stay', 'would stay', 'stayed', 'would have stayed'], a: 0 },
    { l: 'B1', q: 'The film was ___ boring that I fell asleep.', o: ['such', 'too', 'so', 'very'], a: 2 },
    { l: 'B1', q: 'At my school you ___ wear a uniform. It\'s compulsory.', o: ['mustn\'t', 'have to', 'don\'t have to', 'needn\'t'], a: 1 },
    { l: 'B1', q: 'Can you ___ the music down? I\'m trying to study.', o: ['put', 'take', 'turn', 'get'], a: 2 },
    { l: 'B1', q: 'A friend texts you: "Sorry, I can\'t make it tonight. Can we do Thursday instead?" What does your friend want?', o: ['To cancel the plan for good', 'To meet on another day', 'To invite someone else', 'To meet earlier tonight'], a: 1 },
    // B2
    { l: 'B2', q: 'By the time we arrived, the film ___.', o: ['already started', 'has already started', 'was already starting', 'had already started'], a: 3 },
    { l: 'B2', q: 'I wish I ___ more time to study last year.', o: ['had had', 'had', 'have had', 'would have'], a: 0 },
    { l: 'B2', q: 'She suggested ___ a taxi.', o: ['to take', 'take', 'taking', 'that we taking'], a: 2 },
    { l: 'B2', q: 'Don\'t worry, the report ___ by the end of the week.', o: ['will finish', 'will be finished', 'is finishing', 'will have finish'], a: 1 },
    { l: 'B2', q: 'He finally ___ up smoking after twenty years.', o: ['took', 'made', 'gave', 'put'], a: 2 },
    { l: 'B2', q: '"Not only did she pass the exam, but she also got the highest mark in her class." What do we know?', o: ['She passed with the best mark in her class.', 'She passed, but with a low mark.', 'She failed one part of the exam.', 'She was the only one who passed.'], a: 0 },
    // C1
    { l: 'C1', q: 'Hardly ___ the house when it started to pour with rain.', o: ['I had left', 'had I left', 'I left', 'have I left'], a: 1 },
    { l: 'C1', q: 'It\'s high time the government ___ something about it.', o: ['does', 'will do', 'has done', 'did'], a: 3 },
    { l: 'C1', q: 'Had I known about the traffic, I ___ earlier.', o: ['would have left', 'would leave', 'will have left', 'had left'], a: 0 },
    { l: 'C1', q: 'The new policy has ___ a lot of criticism.', o: ['made', 'done', 'drawn', 'put'], a: 2 },
    { l: 'C1', q: 'Her explanation was so ___ that nobody could follow it.', o: ['concise', 'convoluted', 'straightforward', 'lucid'], a: 1 },
    { l: 'C1', q: '"The proposal, while not without its merits, falls short of what the committee had hoped for." The writer thinks the proposal…', o: ['is excellent.', 'has no good points at all.', 'has some good points but isn\'t good enough.', 'has been rejected by the committee.'], a: 2 }
  ];

  var RESULTS = {
    A1: {
      title: 'Nivel orientativo: A1',
      text: 'Entiendes y usas frases muy básicas: presentarte, decir de dónde eres o pedir algo sencillo. Es el punto de partida perfecto para construir una base sólida.',
      exam: 'Todavía no tiene sentido preparar un examen oficial. Lo primero es ganar base con clases a tu ritmo.',
      href: '/clases-particulares-ingles-online', link: 'Ver las clases particulares online'
    },
    A2: {
      title: 'Nivel orientativo: A2',
      text: 'Te defiendes en situaciones del día a día: compras, horarios, tu familia o lo que hiciste el fin de semana, con frases sencillas.',
      exam: 'Aún es pronto para el First. El siguiente paso es llegar a un B1 sólido, y las clases 1 a 1 son la vía más directa.',
      href: '/clases-particulares-ingles-online', link: 'Ver las clases particulares online'
    },
    B1: {
      title: 'Nivel orientativo: B1',
      text: 'Te manejas en casi todas las situaciones de un viaje, cuentas experiencias y das tu opinión, aunque todavía con fallos y frases sencillas.',
      exam: 'Es el punto de partida para preparar el First (B2). Con un B1 sólido, prepararlo suele llevar entre 3 y 6 meses; si tu B1 todavía es flojo, entre 5 y 9.',
      href: '/preparacion-first-cambridge', link: 'Ver la preparación del First'
    },
    B2: {
      title: 'Nivel orientativo: B2',
      text: 'Entiendes las ideas principales de textos complejos y hablas con soltura, sin que la conversación sea un esfuerzo para ti ni para la otra persona.',
      exam: 'El examen que encaja con tu nivel es el First (B2 First de Cambridge).',
      href: '/preparacion-first-cambridge', link: 'Ver la preparación del First'
    },
    C1: {
      title: 'Nivel orientativo: C1',
      text: 'Usas el inglés con flexibilidad en el trabajo, los estudios y la vida social, y captas matices y significados que no se dicen de forma directa.',
      exam: 'El examen que encaja con tu nivel es el CAE (C1 Advanced de Cambridge).',
      href: '/preparacion-cae-online', link: 'Ver la preparación del CAE'
    }
  };

  var LETTERS = ['A', 'B', 'C', 'D'];
  var answers = [];
  var current = 0;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function track(name, params) {
    if (typeof window.gtag === 'function') window.gtag('event', name, params || {});
  }

  function focusHeading() {
    var h = root.querySelector('.tn-focus');
    if (h) h.focus({ preventScroll: true });
    // El menú fijo mide unos 70 px: si el principio del test queda debajo o
    // por encima de la pantalla, se sube hasta él para ver la pregunta entera.
    var rectTop = root.getBoundingClientRect().top;
    if (rectTop < 80) window.scrollTo(0, rectTop + window.pageYOffset - 90);
  }

  function start() {
    answers = new Array(Q.length);
    for (var i = 0; i < Q.length; i++) answers[i] = null;
    current = 0;
    track('test_nivel_inicio');
    renderQuestion();
  }

  function renderQuestion() {
    var item = Q[current];
    root.innerHTML = '';
    var card = el('div', 'tn-card');

    var head = el('div', 'tn-progress');
    var label = el('p', 'tn-progress__label', 'Pregunta ' + (current + 1) + ' de ' + Q.length);
    var bar = el('progress', 'tn-progress__bar');
    bar.max = Q.length;
    bar.value = current + 1;
    bar.setAttribute('aria-label', 'Progreso del test');
    head.appendChild(label);
    head.appendChild(bar);
    card.appendChild(head);

    var qText = el('h2', 'tn-question tn-focus', item.q);
    qText.tabIndex = -1;
    qText.lang = 'en';
    card.appendChild(qText);

    var list = el('div', 'tn-options');
    list.setAttribute('role', 'radiogroup');
    list.setAttribute('aria-label', 'Elige una respuesta');
    item.o.forEach(function (opt, idx) {
      var b = el('button', 'tn-option');
      b.type = 'button';
      b.setAttribute('role', 'radio');
      var selected = answers[current] === idx;
      b.setAttribute('aria-checked', selected ? 'true' : 'false');
      if (selected) b.classList.add('is-selected');
      var letter = el('span', 'tn-option__letter', LETTERS[idx]);
      letter.setAttribute('aria-hidden', 'true');
      var txt = el('span', 'tn-option__text', opt);
      txt.lang = 'en';
      b.appendChild(letter);
      b.appendChild(txt);
      b.addEventListener('click', function () {
        answers[current] = idx;
        list.querySelectorAll('.tn-option').forEach(function (x, j) {
          x.classList.toggle('is-selected', j === idx);
          x.setAttribute('aria-checked', j === idx ? 'true' : 'false');
        });
        next.disabled = false;
      });
      list.appendChild(b);
    });
    card.appendChild(list);

    var nav = el('div', 'tn-nav');
    var prev = el('button', 'btn btn--ghost tn-nav__prev', 'Anterior');
    prev.type = 'button';
    prev.disabled = current === 0;
    prev.addEventListener('click', function () {
      if (current > 0) { current--; renderQuestion(); focusHeading(); }
    });
    var last = current === Q.length - 1;
    var next = el('button', 'btn btn--primary tn-nav__next', last ? 'Ver mi resultado' : 'Siguiente');
    next.type = 'button';
    next.disabled = answers[current] === null;
    next.addEventListener('click', function () {
      if (answers[current] === null) return;
      if (last) { renderResult(); } else { current++; renderQuestion(); }
      focusHeading();
    });
    nav.appendChild(prev);
    nav.appendChild(next);
    card.appendChild(nav);

    root.appendChild(card);
  }

  function score() {
    var byLevel = {};
    LEVELS.forEach(function (l) { byLevel[l] = 0; });
    var total = 0;
    Q.forEach(function (item, i) {
      if (answers[i] === item.a) { byLevel[item.l]++; total++; }
    });
    var level = 'A1';
    for (var k = 0; k < LEVELS.length; k++) {
      if (byLevel[LEVELS[k]] >= PASS) level = LEVELS[k];
    }
    return { level: level, total: total, byLevel: byLevel };
  }

  function renderResult() {
    var s = score();
    var r = RESULTS[s.level];
    track('test_nivel_resultado', { nivel: s.level });
    root.innerHTML = '';
    var card = el('div', 'tn-card tn-result');
    card.setAttribute('data-nivel', s.level);

    card.appendChild(el('p', 'eyebrow', 'Tu resultado'));
    var h = el('h2', 'tn-result__title tn-focus', r.title);
    h.tabIndex = -1;
    card.appendChild(h);
    card.appendChild(el('p', 'tn-result__score', 'Has acertado ' + s.total + ' de ' + Q.length + ' preguntas.'));
    card.appendChild(el('p', 'tn-result__text', r.text));

    var exam = el('div', 'tn-result__exam');
    exam.appendChild(el('p', 'tn-result__exam-label', '¿Qué examen tiene sentido?'));
    exam.appendChild(el('p', null, r.exam));
    var link = el('a', 'tn-result__link', r.link);
    link.href = r.href;
    exam.appendChild(link);
    card.appendChild(exam);

    var table = el('ul', 'tn-levels');
    table.setAttribute('aria-label', 'Aciertos por nivel');
    LEVELS.forEach(function (l) {
      var li = el('li', 'tn-levels__item' + (s.byLevel[l] >= PASS ? ' is-pass' : ''));
      li.appendChild(el('span', 'tn-levels__name', l));
      li.appendChild(el('span', 'tn-levels__score', s.byLevel[l] + ' de 6'));
      table.appendChild(li);
    });
    card.appendChild(table);

    card.appendChild(el('p', 'tn-result__note', 'Es un resultado orientativo, no un certificado. El test mide gramática, vocabulario y comprensión de frases cortas; no mide cómo hablas, escribes o entiendes un audio.'));

    var ctas = el('div', 'tn-result__ctas');
    var book = el('a', 'btn btn--primary btn--lg', 'Reserva tu clase de prueba gratis');
    book.href = BOOKING;
    book.target = '_blank';
    book.rel = 'noopener';
    book.setAttribute('data-gtag-event', 'click_reserva');
    var review = el('button', 'btn btn--ghost btn--lg', 'Ver mis respuestas');
    review.type = 'button';
    review.setAttribute('aria-expanded', 'false');
    var again = el('button', 'btn btn--ghost btn--lg', 'Repetir el test');
    again.type = 'button';
    again.addEventListener('click', function () { start(); focusHeading(); });
    ctas.appendChild(book);
    ctas.appendChild(review);
    ctas.appendChild(again);
    card.appendChild(ctas);
    card.appendChild(el('p', 'tn-result__book-note', 'En la clase de prueba vemos también tu Speaking y tu Listening, y te decimos qué te conviene trabajar. Sin tarjeta y sin compromiso.'));

    var rev = buildReview();
    rev.hidden = true;
    review.addEventListener('click', function () {
      rev.hidden = !rev.hidden;
      review.setAttribute('aria-expanded', rev.hidden ? 'false' : 'true');
      review.textContent = rev.hidden ? 'Ver mis respuestas' : 'Ocultar mis respuestas';
    });
    card.appendChild(rev);

    root.appendChild(card);
  }

  function buildReview() {
    var wrap = el('ol', 'tn-review');
    Q.forEach(function (item, i) {
      var ok = answers[i] === item.a;
      var li = el('li', 'tn-review__item ' + (ok ? 'is-ok' : 'is-ko'));
      var q = el('p', 'tn-review__q', item.q);
      q.lang = 'en';
      li.appendChild(q);
      var mine = answers[i] === null ? 'sin responder' : item.o[answers[i]];
      var p1 = el('p', 'tn-review__a', (ok ? 'Bien: ' : 'Tu respuesta: ') + mine);
      li.appendChild(p1);
      if (!ok) li.appendChild(el('p', 'tn-review__a tn-review__a--ok', 'Correcta: ' + item.o[item.a]));
      wrap.appendChild(li);
    });
    return wrap;
  }

  var startBtn = document.getElementById('test-nivel-start');
  if (startBtn) startBtn.addEventListener('click', function () { start(); focusHeading(); });
})();
