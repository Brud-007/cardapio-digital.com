(function () {
      const mobileBtn = document.getElementById('mobile-menu-btn');
      const mobileNav = document.getElementById('mobile-nav');
      if (mobileBtn && mobileNav) {
        mobileBtn.addEventListener('click', function () {
          const isOpen = !mobileNav.hidden;
          mobileNav.hidden = isOpen;
          mobileBtn.setAttribute('aria-expanded', String(!isOpen));
        });
      }

      const filterBtns = document.querySelectorAll('#menu-filters [data-filter]');
      const menuCards = document.querySelectorAll('#menu-cards [data-category], #drinks-section [data-category]');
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
            card.hidden = !(selected === 'Todos' || card.dataset.category === selected);
          });
          ['menu-cards', 'drinks-section'].forEach(function (id) {
            const box = document.getElementById(id);
            if (box) box.hidden = !box.querySelector('[data-category]:not([hidden])');
          });
        });
      });


      const today = new Date().getDay();
      document.querySelectorAll('#menu-cards [data-day]').forEach(function (card) {
        if (Number(card.dataset.day) === today) {
          const label = card.querySelector('[data-card-label]');
          if (label) {
            const badge = document.createElement('span');
            badge.textContent = 'Hoje';
            badge.className = 'ml-2 rounded-full bg-light-primary text-light-on-primary px-2 py-0.5';
            label.appendChild(badge);
          }
        }
      });

      const modal = document.getElementById('reserve-modal');
      const form = document.getElementById('reserve-form');
      const successBox = document.getElementById('reserve-success');
      const msgInput = document.getElementById('res-msg');
      const nomeInput = document.getElementById('res-nome');
      const telInput = document.getElementById('res-tel');
      const dataInput = document.getElementById('res-data');
      const pessoasSelect = document.getElementById('res-pessoas');
      const horaSelect = document.getElementById('res-hora');
      const unavailableBox = document.getElementById('res-unavailable');
      const unavailableMsg = document.getElementById('res-unavailable-msg');
      const closeBtn = document.getElementById('close-modal-btn');
      const cancelBtn = document.getElementById('cancel-modal-btn');
      const doneBtn = document.getElementById('done-modal-btn');

      if (dataInput) {
        dataInput.min = new Date().toISOString().split('T')[0];
      }

      const unavailableHours = ['20:00', '22:00'];

      function checkAvailability() {
        if (!horaSelect || !unavailableBox) return true;
        const hora = horaSelect.value;
        const pessoas = pessoasSelect ? pessoasSelect.value : '1';
        if (dataInput && dataInput.value) {
          const day = new Date(dataInput.value + 'T00:00:00Z').getUTCDay();
          if (day === 1) {
            if (unavailableMsg) {
              unavailableMsg.textContent = 'Às segundas-feiras estamos encerrados. Escolhe uma data de terça a domingo.';
            }
            unavailableBox.hidden = false;
            return false;
          }
        }
        if (unavailableHours.includes(hora)) {
          if (unavailableMsg) {
            unavailableMsg.textContent = 'O horário das ' + hora + ' já está completo. Escolhe outra hora disponível (ex.: 19:00 ou 21:00).';
          }
          unavailableBox.hidden = false;
          return false;
        }
        if (pessoas === '8+' && hora === '13:30') {
          if (unavailableMsg) {
            unavailableMsg.textContent = 'Para grupos de 8+ pessoas, o turno das 13:30 está indisponível. Experimenta as 12:30 ou 19:00.';
          }
          unavailableBox.hidden = false;
          return false;
        }
        unavailableBox.hidden = true;
        return true;
      }

      if (horaSelect) horaSelect.addEventListener('change', checkAvailability);
      if (pessoasSelect) pessoasSelect.addEventListener('change', checkAvailability);
      if (dataInput) dataInput.addEventListener('change', checkAvailability);

      function openModal(dishName) {
        if (!modal) return;
        form.hidden = false;
        successBox.hidden = true;
        document.getElementById('err-nome').hidden = true;
        document.getElementById('err-tel').hidden = true;
        if (document.getElementById('err-data')) document.getElementById('err-data').hidden = true;
        document.getElementById('err-msg').hidden = true;
        checkAvailability();
        msgInput.value = dishName ? 'Olá! Gostava de pedir/reservar: ' + dishName + '.' : '';
        modal.hidden = false;
        nomeInput.focus();
      }
      function closeModal() { if (modal) modal.hidden = true; }

      document.querySelectorAll('[data-open-reserve]').forEach(function (el) { el.addEventListener('click', function () { openModal(''); }); });
      document.querySelectorAll('[data-order-dish]').forEach(function (el) { el.addEventListener('click', function () { openModal(el.dataset.orderDish); }); });
      [closeBtn, cancelBtn, doneBtn].forEach(function (btn) { if (btn) btn.addEventListener('click', closeModal); });
      if (modal) modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && modal && !modal.hidden) closeModal(); });

      if (form) {
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          const available = checkAvailability();
          const validNome = nomeInput.value.trim().length >= 2;
          const tv = telefoneValido(telInput);
          const validTel = tv.ok;
          if (!tv.ok) document.getElementById('err-tel').textContent = tv.erro;
          const validData = !!(dataInput && dataInput.value);
          const validMsg = msgInput.value.trim().length >= 10;
          document.getElementById('err-nome').hidden = validNome;
          document.getElementById('err-tel').hidden = validTel;
          if (document.getElementById('err-data')) document.getElementById('err-data').hidden = validData;
          document.getElementById('err-msg').hidden = validMsg;
          if (!available) {
            if (horaSelect) horaSelect.focus();
            return;
          }
          if (!validNome || !validTel || !validData || !validMsg) return;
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
