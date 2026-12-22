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

      const form = document.getElementById('contact-form');
      const successBox = document.getElementById('contact-success');
      const resetBtn = document.getElementById('reset-form-btn');
      const specialBtn = document.getElementById('special-reserve-btn');
      const specialBanner = document.getElementById('special-reserve-banner');
      const nome = document.getElementById('c-nome');
      const tel = document.getElementById('c-tel');
      const dataInput = document.getElementById('c-data');
      const pessoas = document.getElementById('c-pessoas');
      const hora = document.getElementById('c-hora');
      const unavailableBox = document.getElementById('c-unavailable');
      const unavailableMsg = document.getElementById('c-unavailable-msg');
      const msg = document.getElementById('c-msg');

      if (dataInput) {
        dataInput.min = new Date().toISOString().split('T')[0];
      }

      const unavailableHours = ['20:00', '22:00'];

      function syncSpecialBanner() {
        if (!specialBanner || !pessoas) return;
        specialBanner.hidden = pessoas.value !== '8+';
      }

      function checkAvailability() {
        if (!hora || !unavailableBox) return true;
        const h = hora.value;
        const p = pessoas ? pessoas.value : '1';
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
        if (unavailableHours.includes(h)) {
          if (unavailableMsg) {
            unavailableMsg.textContent = 'As mesas para as ' + h + ' já estão completas. Escolhe outra hora disponível (ex.: 19:00 ou 21:00).';
          }
          unavailableBox.hidden = false;
          return false;
        }
        if (p === '8+' && h === '13:30') {
          if (unavailableMsg) {
            unavailableMsg.textContent = 'Para grupos de 8+ pessoas, o turno das 13:30 está indisponível. Experimenta as 12:30 ou 19:00.';
          }
          unavailableBox.hidden = false;
          return false;
        }
        unavailableBox.hidden = true;
        return true;
      }

      if (hora) hora.addEventListener('change', checkAvailability);
      if (pessoas) pessoas.addEventListener('change', function () {
        syncSpecialBanner();
        checkAvailability();
      });
      if (dataInput) dataInput.addEventListener('change', checkAvailability);

      if (specialBtn) {
        specialBtn.addEventListener('click', function () {
          if (successBox) successBox.hidden = true;
          if (form) form.hidden = false;
          if (pessoas) pessoas.value = '8+';
          if (hora && hora.value === '13:30') hora.value = '19:00';
          syncSpecialBanner();
          checkAvailability();
          if (msg && !msg.value.trim()) {
            msg.value = 'Reserva especial de grupo (+8 pessoas) — Evento/Jantar para cerca de __ convidados.';
          }
          const formSection = document.getElementById('formulario-reserva');
          if (formSection) formSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
          if (nome) nome.focus();
        });
      }

      if (form) {
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          const available = checkAvailability();
          const okNome = nome.value.trim().length >= 2;
          const tv = telefoneValido(tel);
          const okTel = tv.ok;
          if (!tv.ok) document.getElementById('ce-tel').textContent = tv.erro;
          const okData = !!(dataInput && dataInput.value);
          const okMsg = msg.value.trim().length >= 10;
          document.getElementById('ce-nome').hidden = okNome;
          document.getElementById('ce-tel').hidden = okTel;
          if (document.getElementById('ce-data')) document.getElementById('ce-data').hidden = okData;
          document.getElementById('ce-msg').hidden = okMsg;
          if (!available) {
            if (hora) hora.focus();
            return;
          }
          if (!okNome || !okTel || !okData || !okMsg) return;
          const submitBtn = form.querySelector('[type="submit"]');
          if (submitBtn) submitBtn.disabled = true;
          enviarReserva(form, 'contacto').then(function (r) {
            if (submitBtn) submitBtn.disabled = false;
            if (!r.ok) {
              if (unavailableMsg) unavailableMsg.textContent = r.error || 'Não foi possível enviar o pedido. Tenta novamente ou liga para +244 924 381 534.';
              if (unavailableBox) unavailableBox.hidden = false;
              return;
            }

            const horaVal = hora ? hora.value : '';
            const summaryEl = document.getElementById('contact-summary');
            if (summaryEl) {
              summaryEl.textContent = 'Obrigado, ' + nome.value.trim() + '! O teu pedido (n.º ' + r.id + ') para ' + dataInput.value + ' às ' + horaVal + ' está a ser processado. Quando confirmarmos o teu pedido, recebes aqui uma notificação com o código QR. Mantém o site aberto num separador (ou volta a abri-lo neste navegador).';
            }
            form.hidden = true;
            successBox.hidden = false;
          });
        });
      }
      if (resetBtn) {
        resetBtn.addEventListener('click', function () {
          form.reset();
          syncSpecialBanner();
          checkAvailability();
          successBox.hidden = true;
          form.hidden = false;
          nome.focus();
        });
      }
    })();
