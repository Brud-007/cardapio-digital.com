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

      const modal = document.getElementById('reserve-modal');
      const form = document.getElementById('reserve-form');
      const successBox = document.getElementById('reserve-success');
      const msgInput = document.getElementById('res-msg');
      const nomeInput = document.getElementById('res-nome');
      const telInput = document.getElementById('res-tel');
      const closeBtn = document.getElementById('close-modal-btn');
      const cancelBtn = document.getElementById('cancel-modal-btn');
      const doneBtn = document.getElementById('done-modal-btn');

      function openModal() {
        if (!modal) return;
        form.hidden = false;
        successBox.hidden = true;
        document.getElementById('err-nome').hidden = true;
        document.getElementById('err-tel').hidden = true;
        document.getElementById('err-msg').hidden = true;
        modal.hidden = false;
        nomeInput.focus();
      }
      function closeModal() {
        if (modal) modal.hidden = true;
      }

      document.querySelectorAll('[data-open-reserve]').forEach(function (el) {
        el.addEventListener('click', openModal);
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
