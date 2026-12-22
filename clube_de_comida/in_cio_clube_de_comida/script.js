(function () {
      // 1. Mobile navigation drawer
      const mobileBtn = document.getElementById('mobile-menu-btn');
      const mobileNav = document.getElementById('mobile-nav');
      if (mobileBtn && mobileNav) {
        mobileBtn.addEventListener('click', function () {
          const isOpen = !mobileNav.hidden;
          mobileNav.hidden = isOpen;
          mobileBtn.setAttribute('aria-expanded', String(!isOpen));
        });
        mobileNav.querySelectorAll('a').forEach(function (link) {
          link.addEventListener('click', function () {
            mobileNav.hidden = true;
            mobileBtn.setAttribute('aria-expanded', 'false');
          });
        });
      }

      // 2. Category filter chips on Sugestões da casa
      const filterBtns = document.querySelectorAll('#menu-filters [data-filter]');
      const menuCards = document.querySelectorAll('#menu-cards [data-category]');
      filterBtns.forEach(function (btn) {
        btn.addEventListener('click', function () {
          const selected = btn.dataset.filter;
          filterBtns.forEach(function (b) {
            const active = b === btn;
            b.setAttribute('aria-pressed', String(active));
            b.classList.toggle('bg-light-primary', active);
            b.classList.toggle('text-light-on-primary', active);
            b.classList.toggle('border', !active);
            b.classList.toggle('border-light-outline-variant', !active);
            b.classList.toggle('bg-light-surface-container-lowest', !active);
            b.classList.toggle('text-light-on-surface', !active);
          });
          menuCards.forEach(function (card) {
            const match = selected === 'Todos' || card.dataset.category === selected;
            card.hidden = !match;
          });
        });
      });

      // 3. Testimonial carousel with auto-advance + pause on hover
      const carousel = document.getElementById('testimonial-carousel');
      const slides = document.querySelectorAll('[data-slide]');
      const dots = document.querySelectorAll('[data-dot]');
      const prevBtn = document.getElementById('prev-quote');
      const nextBtn = document.getElementById('next-quote');
      let current = 0;
      let timer = null;

      function showSlide(index) {
        current = (index + slides.length) % slides.length;
        slides.forEach(function (s, i) {
          s.hidden = i !== current;
        });
        dots.forEach(function (d, i) {
          const active = i === current;
          d.setAttribute('aria-current', String(active));
          d.classList.toggle('bg-light-primary', active);
          d.classList.toggle('bg-transparent', !active);
          d.classList.toggle('border', !active);
          d.classList.toggle('border-light-primary', !active);
        });
      }

      function startAuto() {
        clearInterval(timer);
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          timer = setInterval(function () { showSlide(current + 1); }, 6000);
        }
      }

      if (prevBtn && nextBtn && slides.length) {
        prevBtn.addEventListener('click', function () { showSlide(current - 1); startAuto(); });
        nextBtn.addEventListener('click', function () { showSlide(current + 1); startAuto(); });
        dots.forEach(function (d) {
          d.addEventListener('click', function () { showSlide(Number(d.dataset.dot)); startAuto(); });
        });
        if (carousel) {
          carousel.addEventListener('mouseenter', function () { clearInterval(timer); });
          carousel.addEventListener('mouseleave', startAuto);
        }
        startAuto();
      }

      // 4. Interactive reservation & dish order modal
      const modal = document.getElementById('reserve-modal');
      const form = document.getElementById('reserve-form');
      const successBox = document.getElementById('reserve-success');
      const msgInput = document.getElementById('res-msg');
      const nomeInput = document.getElementById('res-nome');
      const telInput = document.getElementById('res-tel');
      const closeBtn = document.getElementById('close-modal-btn');
      const cancelBtn = document.getElementById('cancel-modal-btn');
      const doneBtn = document.getElementById('done-modal-btn');

      function openModal(dishName) {
        if (!modal) return;
        form.hidden = false;
        successBox.hidden = true;
        document.getElementById('err-nome').hidden = true;
        document.getElementById('err-tel').hidden = true;
        document.getElementById('err-msg').hidden = true;
        if (dishName) {
          msgInput.value = 'Olá! Gostava de pedir/reservar: ' + dishName + '.';
        } else {
          msgInput.value = '';
        }
        modal.hidden = false;
        nomeInput.focus();
      }

      function closeModal() {
        if (!modal) return;
        modal.hidden = true;
      }

      document.querySelectorAll('[data-open-reserve]').forEach(function (el) {
        el.addEventListener('click', function () { openModal(''); });
      });
      document.querySelectorAll('[data-order-dish]').forEach(function (el) {
        el.addEventListener('click', function () { openModal(el.dataset.orderDish); });
      });

      [closeBtn, cancelBtn, doneBtn].forEach(function (btn) {
        if (btn) btn.addEventListener('click', closeModal);
      });
      if (modal) {
        modal.addEventListener('click', function (e) {
          if (e.target === modal) closeModal();
        });
      }
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && modal && !modal.hidden) closeModal();
      });

      if (form) {
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          const validNome = nomeInput.value.trim().length >= 2;
          const tv = telefoneValido(telInput);
          const validTel = tv.ok;
          if (!tv.ok) document.getElementById('err-tel').textContent = tv.erro;
          const validMsg = msgInput.value.trim().length >= 10;
          document.getElementById('err-nome').hidden = validNome;
          document.getElementById('err-tel').hidden = validTel;
          document.getElementById('err-msg').hidden = validMsg;
          if (!validNome || !validTel || !validMsg) return;
          const submitBtn = form.querySelector('[type="submit"]');
          const errMsg = document.getElementById('err-msg');
          let srvErr = document.getElementById('res-server-error');
          if (!srvErr) {
            srvErr = document.createElement('p');
            srvErr.id = 'res-server-error';
            srvErr.className = errMsg.className;
            srvErr.setAttribute('role', 'alert');
            errMsg.insertAdjacentElement('afterend', srvErr);
          }
          srvErr.hidden = true;
          if (submitBtn) submitBtn.disabled = true;
          enviarReserva(form, 'modal').then(function (r) {
            if (submitBtn) submitBtn.disabled = false;
            if (!r.ok) {
              srvErr.textContent = r.error || 'Não foi possível enviar o pedido. Tenta novamente ou liga para +244 924 381 534.';
              srvErr.hidden = false;
              return;
            }
            form.hidden = true;
            successBox.hidden = false;
          });
        });
      }
    })();


(function () {
  const list = document.getElementById('week-list');
  if (!list) return;
  const today = new Date().getDay();
  const featured = document.getElementById('today-dish');
  if (featured && !list.querySelector('li[data-day="' + today + '"]')) featured.hidden = true;
  list.querySelectorAll('li[data-day]').forEach(function (li) {
    if (Number(li.dataset.day) !== today) return;
    li.classList.add('ring-2', 'ring-light-primary');
    const label = li.querySelector('[data-week-label]');
    if (label) {
      const badge = document.createElement('span');
      badge.textContent = 'Hoje';
      badge.className = 'ml-2 rounded-full bg-light-primary text-light-on-primary px-2 py-0.5';
      label.appendChild(badge);
    }
    const img = document.getElementById('today-img');
    const thumb = li.querySelector('img');
    img.src = thumb ? thumb.src : li.dataset.img; img.alt = li.dataset.name;
    document.getElementById('today-chip').textContent = 'Hoje · ' + li.dataset.dayname;
    document.getElementById('today-price').textContent = li.dataset.price;
    document.getElementById('today-name').textContent = li.dataset.name;
    document.getElementById('today-desc').textContent = li.dataset.desc;
  });
})();
