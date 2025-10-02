  // Lazy-load PDF libraries on demand
  let pdfLibsLoaded = false;
  async function loadPdfLibs(){
    if(pdfLibsLoaded) return;
    const loadScript = (src) => new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src; s.defer = true; s.onload = resolve; s.onerror = reject;
      document.body.appendChild(s);
    });
    await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
    await loadScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
    pdfLibsLoaded = true;
  }

(() => {
  'use strict';

  const RATE_PER_HOUR = 3000; // COP
  const STORAGE_KEY = 'parking_sessions_v1';

  const $ = (sel, ctx=document) => ctx.querySelector(sel);
  const $$ = (sel, ctx=document) => Array.from(ctx.querySelectorAll(sel));

  const fmtCurrency = (v) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(v);
  const fmtDT = (v) => new Date(v).toLocaleString('es-CO');
  const todayStr = () => new Date().toISOString().slice(0,10); // YYYY-MM-DD
  const nowTimeStr = () => new Date().toTimeString().slice(0,8); // HH:MM:SS

  // Live clock for time inputs (runs every second unless user edited)
  function ensureAutoClock(input){
    const el = typeof input === 'string' ? $(input) : input;
    if(!el) return;
    if(el.dataset.clockInterval) return; // already running
    el.value = nowTimeStr();
    const id = setInterval(() => {
      if(el.dataset.userEdited !== '1') el.value = nowTimeStr();
    }, 1000);
    el.dataset.clockInterval = String(id);
  }
  function stopAutoClock(input){
    const el = typeof input === 'string' ? $(input) : input;
    if(!el) return;
    const id = Number(el.dataset.clockInterval || 0);
    if(id) clearInterval(id);
    delete el.dataset.clockInterval;
  }

  const loadSessions = () => {
    try{ return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); }catch{ return []; }
  };
  const saveSessions = (arr) => localStorage.setItem(STORAGE_KEY, JSON.stringify(arr));

  const state = {
    sessions: loadSessions(),
  };

  // Pull active sessions from backend and merge into local state
  async function syncFromServer(){
    const res = await syncToAPI('list', {});
    if(!res || !res.ok || !Array.isArray(res.data)) return;
    const serverActivos = res.data.map(r => ({
      id: r.idparking_sessions || crypto.randomUUID(),
      nombre: r.full_name,
      documento: r.document_id,
      contacto: r.contact,
      placa: r.plate,
      tipo: r.type,
      entradaHora: r.entry_time,
      salidaHora: null,
      totalHoras: null,
      totalPagar: null,
      synced: true,
    }));
    // Remove local active and replace with server-provided active
    const exited = state.sessions.filter(s => !!s.salidaHora);
    state.sessions = [...exited, ...serverActivos];
    saveSessions(state.sessions);
  }

  function validateForm(form){
    form.classList.add('was-validated');
    return form.checkValidity();
  }

  function renderTable(filter=''){
    const tbody = $('#tbodyActivos');
    tbody.innerHTML = '';
    const q = filter.trim().toUpperCase();
    const active = state.sessions.filter(s => !s.salidaHora);
    active
      .filter(s => !q || s.placa.includes(q) || s.nombre.toUpperCase().includes(q))
      .forEach(s => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td><span class="badge text-bg-dark">${s.placa}</span></td>
          <td class="text-capitalize">${s.tipo}</td>
          <td>${s.nombre}</td>
          <td>${s.documento}</td>
          <td>${s.contacto}</td>
          <td><time datetime="${s.entradaHora}">${fmtDT(s.entradaHora)}</time></td>
          <td class="text-end">
            <button class="btn btn-sm btn-outline-primary" data-exit="${s.placa}"><i class="bi bi-receipt"></i> Facturar</button>
          </td>`;
        tbody.appendChild(tr);
      });
  }

  function upsertSession(session){
    const ix = state.sessions.findIndex(s => s.placa === session.placa && !s.salidaHora);
    if(ix >= 0) state.sessions[ix] = session; else state.sessions.push(session);
    saveSessions(state.sessions);
  }

  function findActiveByPlate(placa){
    return state.sessions.find(s => s.placa === placa.toUpperCase() && !s.salidaHora);
  }

  function diffHoursRoundedUp(startISO, endISO){
    const ms = Math.max(0, new Date(endISO) - new Date(startISO));
    const hours = ms / 3600000;
    return Math.max(1, Math.ceil(hours));
  }

  async function syncToAPI(path, payload){
    try{
      const res = await fetch(`api/parking.php?action=${encodeURIComponent(path)}`,{
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
      });
      if(!res.ok) throw new Error('HTTP '+res.status);
      return await res.json();
    }catch(err){
      console.warn('API offline, trabajando localmente', err);
      return { ok: false, offline: true };
    }
  }

  async function handleEntrada(e){
    e.preventDefault();
    const form = e.currentTarget;
    // Auto-set current time on submit only if user did not edit or field empty
    const entradaHoraEl = $('#entradaHora');
    const entradaFechaEl = $('#entradaFecha');
    const entradaEdited = entradaHoraEl.dataset.userEdited === '1';
    if(!entradaEdited || !entradaHoraEl.value){ entradaHoraEl.value = nowTimeStr(); }
    if(!entradaFechaEl.value) entradaFechaEl.value = todayStr();
    if(!validateForm(form)) return;

    const data = Object.fromEntries(new FormData(form).entries());
    const entradaFecha = (data.entradaFecha || '').trim();
    const entradaTime = (data.entradaHora || '').trim();
    const entradaDT = `${entradaFecha}T${entradaTime}`;
    const session = {
      id: crypto.randomUUID(),
      nombre: data.nombre.trim(),
      documento: data.documento.trim(),
      contacto: data.contacto.trim(),
      placa: data.placa.trim().toUpperCase(),
      tipo: data.tipo,
      entradaHora: entradaDT,
      salidaHora: null,
      totalHoras: null,
      totalPagar: null,
      synced: false,
    };

    upsertSession(session);
    renderTable($('#buscar').value || '');
    form.reset();
    form.classList.remove('was-validated');

    // Try to sync (non-blocking)
    syncToAPI('entry', session).then(r => { if(r.ok){ session.synced = true; upsertSession(session); } });
  }

  function buildInvoiceHTML(session){
    const end = session.salidaHora || new Date().toISOString();
    const hours = diffHoursRoundedUp(session.entradaHora, end);
    const total = hours * RATE_PER_HOUR;

    return {
      html: `
        <div style="font-family: system-ui, -apple-system, Segoe UI, Roboto, Arial; width: 700px; padding: 24px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
            <div>
              <div style="font-size:20px; font-weight:700; color:#0d6efd;">Parqueadero</div>
              <div style="color:#6c757d;">Factura</div>
            </div>
            <div style="text-align:right; color:#6c757d;">
              <div>ID: ${session.id}</div>
              <div>${new Date().toLocaleString('es-CO')}</div>
            </div>
          </div>

          <hr>

          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:16px; margin-bottom:16px;">
            <div>
              <div style="font-weight:600; margin-bottom:8px; color:#0d6efd;">Propietario</div>
              <div><strong>Nombre:</strong> ${session.nombre}</div>
              <div><strong>Documento:</strong> ${session.documento}</div>
              <div><strong>Contacto:</strong> ${session.contacto}</div>
            </div>
            <div>
              <div style="font-weight:600; margin-bottom:8px; color:#0d6efd;">Vehículo</div>
              <div><strong>Placa:</strong> ${session.placa}</div>
              <div><strong>Tipo:</strong> ${session.tipo}</div>
              <div style="margin-top:8px; font-weight:600; color:#0d6efd;">Tiempos</div>
              <div><strong>Entrada:</strong> ${fmtDT(session.entradaHora)}</div>
              <div><strong>Salida:</strong> ${fmtDT(end)}</div>
            </div>
          </div>

          <table style="width:100%; border-collapse:collapse; margin-bottom:12px;">
            <thead>
              <tr>
                <th style="text-align:left; border-bottom:1px solid #dee2e6; padding:8px;">Descripción</th>
                <th style="text-align:right; border-bottom:1px solid #dee2e6; padding:8px;">Cantidad</th>
                <th style="text-align:right; border-bottom:1px solid #dee2e6; padding:8px;">Tarifa</th>
                <th style="text-align:right; border-bottom:1px solid #dee2e6; padding:8px;">Total</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style="padding:8px;">Tiempo de parqueo</td>
                <td style="padding:8px; text-align:right;">${hours} h</td>
                <td style="padding:8px; text-align:right;">${fmtCurrency(RATE_PER_HOUR)}</td>
                <td style="padding:8px; text-align:right; font-weight:600;">${fmtCurrency(total)}</td>
              </tr>
            </tbody>
          </table>

          <div style="display:flex; justify-content:flex-end;">
            <div style="width:300px;">
              <div style="display:flex; justify-content:space-between; padding:8px 0; border-top:1px dashed #dee2e6;">
                <span><strong>Total a pagar</strong></span>
                <span style="font-weight:700; color:#198754;">${fmtCurrency(total)}</span>
              </div>
            </div>
          </div>

          <div style="margin-top:16px; color:#6c757d; font-size:12px;">
            Gracias por preferirnos.
          </div>
        </div>
      `,
      hours, total, end
    };
  }

  async function generatePDF(session){
    await loadPdfLibs();
    const { jsPDF } = window.jspdf;
    const { html } = buildInvoiceHTML(session);

    const wrapper = document.createElement('div');
    wrapper.style.position = 'fixed';
    wrapper.style.left = '-9999px';
    wrapper.innerHTML = html;
    document.body.appendChild(wrapper);

    const canvas = await html2canvas(wrapper, { scale: 2, backgroundColor: '#ffffff' });
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF('p', 'pt', 'a4');

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const imgWidth = pageWidth - 48; // margins
    const imgHeight = canvas.height * imgWidth / canvas.width;

    pdf.addImage(imgData, 'PNG', 24, 24, imgWidth, imgHeight, undefined, 'FAST');
    pdf.save(`Factura_${session.placa}.pdf`);

    wrapper.remove();
  }

  async function handleSalida(e){
    e.preventDefault();
    const form = e.currentTarget;
    // Auto-set current time on submit only if user did not edit or field empty
    const salidaHoraEl = $('#salidaHora');
    const salidaFechaEl = $('#salidaFecha');
    const salidaEdited = salidaHoraEl.dataset.userEdited === '1';
    if(!salidaEdited || !salidaHoraEl.value){ salidaHoraEl.value = nowTimeStr(); }
    if(!salidaFechaEl.value) salidaFechaEl.value = todayStr();
    if(!validateForm(form)) return;

    const placa = $('#placaSalida').value.trim().toUpperCase();
    const salidaFecha = $('#salidaFecha').value;
    const salidaTime = $('#salidaHora').value;
    const salidaDT = (salidaFecha && salidaTime) ? `${salidaFecha}T${salidaTime}` : '';

    const session = findActiveByPlate(placa);
    if(!session){
      alert('No se encontró un vehículo activo con esa placa.');
      return;
    }

    // Prefer server-calculated totals if online; fallback to local calc
    let calc = buildInvoiceHTML(session);
    // Tentative values
    session.salidaHora = salidaDT || calc.end;
    session.totalHoras = calc.hours;
    session.totalPagar = calc.total;

    // Try sync and use authoritative totals
    try{
      const r = await syncToAPI('exit', session);
      if(r && r.ok){
        session.synced = true;
        session.totalHoras = r.total_hours ?? session.totalHoras;
        session.totalPagar = r.total_amount ?? session.totalPagar;
        // Rebuild calc HTML using current session.salidaHora
        calc = buildInvoiceHTML(session);
      }
    }catch{ /* offline fallback already set */ }

    upsertSession(session);
    renderTable($('#buscar').value || '');

    await generatePDF(session);

    form.reset();
    form.classList.remove('was-validated');
  }

  function bindEvents(){
    $('#formEntrada').addEventListener('submit', handleEntrada);
    $('#formSalida').addEventListener('submit', handleSalida);
    $('#refrescar').addEventListener('click', async () => { await syncFromServer(); renderTable($('#buscar').value || ''); });
    $('#buscar').addEventListener('input', (e) => renderTable(e.target.value));

    // Delegate click on Facturar buttons in table
    $('#tbodyActivos').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-exit]');
      if(!btn) return;
      $('#placaSalida').value = btn.getAttribute('data-exit');
      $('#salidaFecha').value = todayStr();
      $('#salidaHora').value = nowTimeStr();
      $('#salidaHora').dataset.userEdited = '0';
      ensureAutoClock('#salidaHora');
      document.location.hash = '#salida';
      $('#formSalida').scrollIntoView({ behavior:'smooth', block:'start' });
      $('#salidaHora').focus();
    });

    // Set default: today for dates, current time with seconds for times
    $('#entradaFecha').value = todayStr();
    $('#entradaHora').value = nowTimeStr();
    $('#salidaFecha').value = todayStr();
    $('#salidaHora').value = nowTimeStr();
    // Track manual edits on time inputs
    $('#entradaHora').dataset.userEdited = '0';
    $('#salidaHora').dataset.userEdited = '0';
    $('#entradaHora').addEventListener('input', () => { $('#entradaHora').dataset.userEdited = '1'; });
    $('#salidaHora').addEventListener('input', () => { $('#salidaHora').dataset.userEdited = '1'; });
    // Start live clocks
    ensureAutoClock('#entradaHora');
    ensureAutoClock('#salidaHora');

    // Reset handlers to restore defaults and clocks
    $('#formEntrada').addEventListener('reset', () => {
      setTimeout(() => { // wait for browser reset
        $('#entradaFecha').value = todayStr();
        $('#entradaHora').dataset.userEdited = '0';
        ensureAutoClock('#entradaHora');
      });
    });
    $('#formSalida').addEventListener('reset', () => {
      setTimeout(() => {
        $('#salidaFecha').value = todayStr();
        $('#salidaHora').dataset.userEdited = '0';
        ensureAutoClock('#salidaHora');
      });
    });
  }

  // Simple router to toggle views by hash
  function showView(targetHash){
    const target = (targetHash || '#entrada');
    const id = target.startsWith('#') ? target.slice(1) : target;
    const views = $$('.app-view');
    const combined = (id === 'entrada' || id === 'salida');
    const idsToShow = combined ? ['entrada','salida'] : [id];
    views.forEach(v => v.classList.toggle('d-none', !idsToShow.includes(v.id)));

    // Manage live clocks to reduce CPU when not needed
    if(combined){
      ensureAutoClock('#entradaHora');
      ensureAutoClock('#salidaHora');
    } else {
      stopAutoClock('#entradaHora');
      stopAutoClock('#salidaHora');
    }

    // Update nav active state (combined Entrada/Salida under #entrada)
    $$('#nav .nav-link').forEach(a => {
      const href = a.getAttribute('href');
      const isCombined = (id === 'entrada' || id === 'salida') && href === '#entrada';
      const isExact = href === `#${id}`;
      a.classList.toggle('active', isCombined || isExact);
    });
  }

  // Init
  document.addEventListener('DOMContentLoaded', () => {
    // Try to pull activos from server first
    syncFromServer().finally(() => renderTable());
    bindEvents();
    // Initial view
    showView(location.hash || '#entrada');
  });

  // Listen to hash changes
  window.addEventListener('hashchange', () => showView(location.hash || '#entrada'));
})();
