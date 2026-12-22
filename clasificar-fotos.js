/* Clasificar varias fotos a la vez (ej. las que manda el arquitecto por WhatsApp).
   Paso 1: día de la visita (fija la semana) y se cargan todas las fotos.
   Paso 2: foto por foto se elige el área y uno o VARIOS conceptos (una foto puede servir para varios).
           "Igual que la anterior" copia los conceptos; "Vista general" la aparta y no se sube.
   Paso 3: por cada concepto se escribe una sola vez qué se hizo y el %, y se sube todo
           (cada 3 fotos de un concepto se guarda una evidencia).
   Se carga desde obras-app.html; la app le pasa sus funciones con clasApp(). */
(function (root) {
  root.clasificarFotos = function (ctx) {
    const { S, $, esc, IC, form, cerrarForm, toast, comprimir, uuid, semana, rango, today, fmtF, iso, corto, cmpCode, avanceC, finC, hojas,
      etiquetaPartida, abrirBuscador, num, zonaSoltar, enviarEvidencia, colaPut, aplicarLocal, actualizarAvance, pintar, q } = ctx;

    // fotos: {id, url, blob, claves:[], general:false, subida:false}
    const st = { fecha: today(), fotos: [], i: 0, area: null, filtro: '', paso: 1, datos: {}, nuevoAd: false };

    const areas = () => [...new Set(S.cat.map(c => c.partida))].filter(Boolean).sort(cmpCode);
    const nomArea = p => etiquetaPartida(p).replace(/^\S+\s/, '');
    const pend = () => st.fotos.filter(f => !f.subida);
    const cur = () => pend()[st.i];
    const lista = f => f.general ? 'general' : f.claves.length ? 'ok' : 'nada';
    const ultEv = k => S.ev.filter(e => e.concepto_clave === k).sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''))[0];
    const usadosHoy = () => { const m = new Map(); pend().forEach(f => f.claves.forEach(k => m.set(k, (m.get(k) || 0) + 1))); return m; };

    function sugeridos(p) {
      const w = semana(st.fecha), [a, b] = rango(Math.max(1, w)), ia = iso(a), ib = iso(b);
      const recientes = new Set(S.ev.filter(e => (e.semana || semana(e.fecha)) >= w - 4).map(e => e.concepto_clave));
      const hoy = usadosHoy();
      const q = st.filtro.trim().toLowerCase();
      const pasa = c => !q || (c.clave + ' ' + c.descripcion).toLowerCase().includes(q);
      const l = hojas().filter(c => (q ? true : c.partida === p) && pasa(c));
      const g0 = l.filter(c => hoy.has(c.clave));
      const g1 = l.filter(c => !hoy.has(c.clave) && recientes.has(c.clave) && avanceC(c) < 100);
      const g2 = l.filter(c => !hoy.has(c.clave) && !recientes.has(c.clave) && c.fecha_inicio_prog && finC(c) && c.fecha_inicio_prog <= ib && finC(c) >= ia && avanceC(c) < 100);
      const u = new Set([...g0, ...g1, ...g2].map(c => c.clave));
      const g3 = l.filter(c => !u.has(c.clave));
      return [['Ya usados en estas fotos', g0], ['En proceso (con fotos recientes)', g1], ['Programados para esta semana', g2], [q ? 'Resultados en todo el catálogo' : 'Resto del área', g3]];
    }

    /* ---------- pantalla ---------- */
    function pintar_() {
      const sc = $('formB') ? $('formB').scrollTop : 0;
      form('Clasificar fotos', st.paso === 1 ? paso1() : st.paso === 2 ? paso2() : paso3());
      $('formB').scrollTop = st.paso === 2 ? sc : 0;
      enlazar();
    }
    const barra = () => {
      const p = pend(), ok = p.filter(f => lista(f) === 'ok').length, g = p.filter(f => f.general).length, n = p.length - ok - g;
      return `<div style="display:flex;gap:6px;flex-wrap:wrap;margin:0 0 10px"><span class="chip ok">${ok} con concepto</span><span class="chip gray">${g} vista general</span><span class="chip ${n ? 'warn' : 'gray'}">${n} sin clasificar</span></div>`;
    };
    function paso1() {
      const w = semana(st.fecha);
      const rt = w > 0 ? (() => { const [a, b] = rango(w); return fmtF(iso(a)).replace(/ \d{4}$/, '') + ' al ' + fmtF(iso(b)); })() : '';
      return `<div class="card" style="margin-top:0"><div class="step done"><i>1</i>Día de la visita</div>
          <input type="date" id="cf-f" value="${esc(st.fecha)}">
          <p class="help" style="margin:6px 0 0">${w > 0 ? `<b>Semana ${w}</b> · ${esc(rt)}. Todas las fotos se guardan con este día.` : 'Esa fecha es antes del inicio de la obra.'}</p></div>
        <div class="card" id="cf-drop"><div class="step${pend().length ? ' done' : ''}"><i>2</i>Fotos (${pend().length})</div>
          <p class="help" style="margin-top:0">Arrastra aquí todas las fotos o elígelas. Pueden ser de áreas distintas: en el siguiente paso se clasifica cada una.</p>
          <button class="btn ghost" id="cf-add" type="button">${IC.cam}Elegir fotos</button><input type="file" id="cf-in" accept="image/*" multiple hidden>
          ${pend().length ? `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(64px,1fr));gap:4px;margin-top:10px">${pend().map(f => `<img src="${f.url}" alt="" style="width:100%;aspect-ratio:1;object-fit:cover;border-radius:6px">`).join('')}</div>` : ''}</div>
        ${pend().length ? `<button class="btn red" id="cf-go" type="button">Clasificar ${pend().length} fotos</button>` : ''}`;
    }
    function paso2() {
      const p = pend(), f = cur();
      if (!f) { st.i = 0; return paso1(); }
      const area = st.area || (f.claves[0] && (S.byCode.get(f.claves[0]) || {}).partida) || null;
      st.area = area;
      const prev = p[st.i - 1], ancho = window.innerWidth >= 900;
      const strip = p.map((x, k) => { const e = lista(x), col = e === 'ok' ? 'var(--ok)' : e === 'general' ? '#98a2b3' : 'transparent';
        return `<button type="button" data-j="${k}" title="Foto ${k + 1}" style="flex:0 0 auto;padding:0;border:3px solid ${k === st.i ? 'var(--red)' : col};border-radius:8px;overflow:hidden;width:54px;height:54px;cursor:pointer;background:#e8ebf3"><img src="${x.url}" alt="" style="width:100%;height:100%;object-fit:cover;display:block;${e === 'general' ? 'opacity:.4' : ''}"></button>`; }).join('');
      return `${barra()}
        <div id="cf-strip" style="display:flex;gap:4px;overflow-x:auto;padding-bottom:6px;margin-bottom:8px">${strip}</div>
        <div style="${ancho ? 'display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:12px;align-items:start' : ''}"><div style="${ancho ? 'position:sticky;top:0' : ''}">
        <div class="card" style="margin-top:0">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><b>Foto ${st.i + 1} de ${p.length}</b>
            <span class="help" style="margin:0">Teclas: ← → para moverte, G = vista general, A = igual que la anterior</span></div>
          <img src="${f.url}" alt="" style="width:100%;max-height:${ancho ? 58 : 46}vh;object-fit:contain;background:#111;border-radius:10px;display:block">
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">${f.general ? '<span class="chip gray">Vista general · no se sube</span>' :
            f.claves.length ? f.claves.map(k => `<span class="chip ok" style="display:inline-flex;gap:6px;align-items:center">${esc(k)} ${esc(corto((S.byCode.get(k) || {}).descripcion, 40))}<button type="button" data-x="${esc(k)}" aria-label="Quitar" style="border:0;background:none;color:inherit;cursor:pointer;font-weight:700">×</button></span>`).join('') : '<span class="chip warn">Sin concepto todavía</span>'}</div>
          <div class="btns" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px">
            <button class="btn ghost" id="cf-ant" type="button" ${st.i ? '' : 'disabled'}>← Anterior</button>
            <button class="btn ${f.claves.length || f.general ? 'red' : 'ghost'}" id="cf-sig" type="button">${st.i < p.length - 1 ? 'Siguiente →' : 'Terminar'}</button>
            <button class="btn ghost" id="cf-gen" type="button">${f.general ? 'Quitar vista general' : 'Vista general (no se sube)'}</button>
            <button class="btn ghost" id="cf-igu" type="button" ${prev && (prev.claves.length || prev.general) ? '' : 'disabled'}>Igual que la anterior</button>
          </div></div></div><div>
        ${f.general ? '<div class="card" style="margin-top:0"><p class="help">Esta foto queda fuera del reporte.</p></div>' : `<div class="card" style="margin-top:0"><div class="step${area ? ' done' : ''}"><i>A</i>Área</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px">${areas().map(a => `<button type="button" class="chip ${area === a ? '' : 'gray'}" data-a="${esc(a)}" style="border:0;cursor:pointer;font-size:13px">${esc(a)}.00 ${esc(corto(nomArea(a), 28))}</button>`).join('')}</div></div>
        <div class="card"><div class="step${f.claves.length ? ' done' : ''}"><i>B</i>Conceptos que se ven en esta foto <small style="font-weight:400">(puedes marcar varios)</small></div>
          <input id="cf-q" placeholder="Buscar: castillo, firme, registro… (busca en todas las áreas)" value="${esc(st.filtro)}">
          <div style="max-height:${ancho ? '52vh' : '360px'};overflow:auto;margin-top:8px">${area || st.filtro ? sugeridos(area).map(([t, l]) => l.length ? `<p class="help" style="margin:10px 0 4px"><b>${t}</b> (${l.length})</p>` + l.slice(0, 80).map(c => { const on = f.claves.includes(c.clave);
            return `<button type="button" class="item" data-c="${esc(c.clave)}" style="width:100%;text-align:left;display:flex;gap:10px;align-items:flex-start;${on ? 'background:#e1f3e8;' : ''}"><span style="flex:0 0 22px;height:22px;border-radius:6px;border:2px solid ${on ? 'var(--ok)' : '#c4cad8'};background:${on ? 'var(--ok)' : '#fff'};color:#fff;display:grid;place-items:center;font-weight:700">${on ? '✓' : ''}</span><span><span class="code">${esc(c.clave)}</span>${c.es_adicional ? '<span class="chip warn" style="font-size:11px;padding:1px 7px;margin-right:4px">Adicional</span>' : ''}${esc(corto(c.descripcion, 95))}<small style="display:block">${esc(c.unidad || '')} · avance ${num(avanceC(c))}%</small></span></button>`; }).join('') : '').join('')
            : '<p class="help">Elige primero el área o escribe en el buscador.</p>'}</div>
          ${area ? (st.nuevoAd ? `<div style="border:1px dashed var(--line);border-radius:10px;padding:10px;margin-top:10px"><b>Nuevo concepto adicional en ${esc(nomArea(area))}</b>
            <p class="help" style="margin:4px 0 6px">Para trabajos que no vienen en el catálogo (ej. cerámica de baño). Se agrega como <b>${esc(claveAd())}</b> sin tocar los conceptos que ya existen.</p>
            <label for="cf-adK" style="margin-top:0">Clave (la del presupuesto de adicionales, ej. AD-33)</label><input id="cf-adK" value="${esc(claveAd())}" autocomplete="off">
            <label for="cf-adD">Descripción</label><textarea id="cf-adD" placeholder="Descripción. Ej: Suministro y colocación de cerámica en muros de baño"></textarea>
            <div class="row2"><div><label for="cf-adU">Unidad</label><input id="cf-adU" placeholder="m2, pza, lote"></div><div><label for="cf-adQ">Cantidad total (opcional)</label><input id="cf-adQ" type="number" step="any" inputmode="decimal"></div></div>
            <div class="btns" style="display:grid;grid-template-columns:1fr 2fr;gap:8px;margin-top:8px"><button class="btn ghost" id="cf-adX" type="button">Cancelar</button><button class="btn red" id="cf-adS" type="button">${IC.check}Agregar y marcar en esta foto</button></div></div>`
            : `<button class="linkbtn" id="cf-ad" type="button">+ Agregar concepto adicional (no está en el catálogo)</button>`) : ''}</div>`}
        </div></div><div style="height:8px"></div>`;
    }
    function paso3() {
      const p = pend(), m = new Map();
      p.forEach(f => { if (!f.general) f.claves.forEach(k => { if (!m.has(k)) m.set(k, []); m.get(k).push(f); }); });
      const ks = [...m.keys()].sort(cmpCode), sin = p.filter(f => lista(f) === 'nada').length;
      const tarjetas = ks.map(k => { const c = S.byCode.get(k), fs = m.get(k), ue = ultEv(k);
        const d = st.datos[k] || (st.datos[k] = { desc: ue ? ue.descripcion : '', com: '', av: Math.round(avanceC(c)), cant: '' });
        return `<div class="card"><p style="margin:0 0 6px"><span class="code">${esc(k)}</span><b>${esc(corto(c.descripcion, 90))}</b><small class="help" style="display:block;margin:2px 0 0">${esc(nomArea(c.partida))} · ${fs.length} foto${fs.length === 1 ? '' : 's'} → ${Math.ceil(fs.length / 3)} evidencia${Math.ceil(fs.length / 3) === 1 ? '' : 's'}</small></p>
          <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:8px">${fs.map(f => `<img src="${f.url}" alt="" style="width:56px;height:56px;object-fit:cover;border-radius:6px">`).join('')}</div>
          <label>Qué se hizo</label><textarea data-k="${esc(k)}" data-f="desc" placeholder="Ej: Colado de firme en área de oficinas">${esc(d.desc)}</textarea>
          <label>Comentario (opcional)</label><input data-k="${esc(k)}" data-f="com" value="${esc(d.com)}" placeholder="Observaciones, faltantes, clima…">
          <div class="row2"><div><label>% de cumplimiento</label><div class="range"><input type="range" min="0" max="100" step="1" data-k="${esc(k)}" data-f="av" value="${d.av}"><b data-v="${esc(k)}">${d.av}%</b></div></div>
          <div><label>Cantidad ejecutada (opcional)</label><div class="unit"><input type="number" step="any" inputmode="decimal" data-k="${esc(k)}" data-f="cant" value="${esc(d.cant)}" placeholder="Vacío = con el %"><span>${esc(c.unidad || '')}</span></div></div></div></div>`; }).join('');
      return `${barra()}${sin ? `<div class="warn">${sin} foto${sin === 1 ? '' : 's'} sin clasificar no se subirán. <button class="linkbtn" id="cf-volver2" type="button" style="margin:0">Regresar a clasificarlas</button></div>` : ''}
        ${tarjetas || '<p class="help">No hay fotos con concepto.</p>'}
        <div class="btns" style="display:grid;grid-template-columns:1fr 2fr;gap:8px"><button class="btn ghost" id="cf-volver" type="button">← Seguir clasificando</button>
        ${ks.length ? `<button class="btn red" id="cf-up" type="button">${IC.check}Subir ${ks.reduce((a, k) => a + Math.ceil(m.get(k).length / 3), 0)} evidencias de ${ks.length} conceptos</button>` : ''}</div>`;
    }

    /* conceptos adicionales: claves AD-1, AD-2… dentro del área elegida (no cambia nada de lo existente) */
    function claveAd() { let max = 0; S.cat.forEach(c => { const m = /^AD-(\d+)$/.exec(c.clave); if (m) max = Math.max(max, +m[1]); }); return 'AD-' + (max + 1); }
    async function guardarAd() {
      const f = cur(), desc = $('cf-adD').value.replace(/\s+/g, ' ').trim();
      if (!desc) { toast('Escribe la descripción del concepto adicional'); $('cf-adD').focus(); return; }
      const b = $('cf-adS'); b.disabled = true;
      try {
        const clave = ($('cf-adK').value || claveAd()).toUpperCase().replace(/\s+/g, ''), cant = $('cf-adQ').value === '' ? null : Number($('cf-adQ').value);
        if (S.byCode.has(clave)) { toast('Ya existe el concepto ' + clave + ': búscalo en la lista'); b.disabled = false; return; }
        const orden = Math.max(0, ...S.cat.map(x => Number(x.orden) || 0)) + 1;
        const fila = await q(x => x.from('obra_conceptos').insert({ obra_id: S.obra.id, clave, partida: st.area, nivel: 2, descripcion: desc, unidad: $('cf-adU').value.trim() || null,
          cantidad: cant, es_grupo: false, es_equipo: false, es_adicional: true, orden }).select().single());
        S.cat.push(fila); S.cat.sort((a, c) => cmpCode(a.clave, c.clave)); S.byCode.set(fila.clave, fila);
        f.general = false; f.claves = [...f.claves, fila.clave]; st.nuevoAd = false;
        toast('Concepto adicional ' + fila.clave + ' agregado'); pintar_();
      } catch (e) { toast('No se pudo agregar: ' + (e.message || e), 6000); b.disabled = false; }
    }

    /* ---------- acciones ---------- */
    function mover(d) { const n = pend().length; st.i = Math.max(0, Math.min(n - 1, st.i + d)); st.filtro = ''; const f = cur(); if (f && f.claves[0]) st.area = (S.byCode.get(f.claves[0]) || {}).partida || st.area; pintar_(); centrarTira(); }
    function centrarTira() { const s = $('cf-strip'), b = s && s.querySelector(`[data-j="${st.i}"]`); if (b) s.scrollLeft = b.offsetLeft - s.clientWidth / 2 + 27; }
    function siguiente() { if (st.i < pend().length - 1) mover(1); else { st.paso = 3; pintar_(); } }
    function teclas(e) {
      if (st.paso !== 2 || !$('formB') || !document.getElementById('cf-sig')) return;
      if (/INPUT|TEXTAREA/.test((document.activeElement || {}).tagName)) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); siguiente(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); mover(-1); }
      else if (e.key === 'g' || e.key === 'G') { $('cf-gen').click(); }
      else if (e.key === 'a' || e.key === 'A') { if (!$('cf-igu').disabled) $('cf-igu').click(); }
    }
    document.removeEventListener('keydown', root.__cfKeys || (() => { })); root.__cfKeys = teclas; document.addEventListener('keydown', teclas);

    function enlazar() {
      if (st.paso === 1) {
        $('cf-f').onchange = () => { st.fecha = $('cf-f').value || today(); pintar_(); };
        $('cf-add').onclick = () => $('cf-in').click();
        $('cf-in').onchange = e => { const fs = [...e.target.files]; e.target.value = ''; agregar(fs); };
        zonaSoltar($('cf-drop'), fs => agregar(fs));
        if ($('cf-go')) $('cf-go').onclick = () => { st.paso = 2; st.i = Math.max(0, pend().findIndex(f => lista(f) === 'nada')); pintar_(); centrarTira(); };
        return;
      }
      if (st.paso === 2) {
        const f = cur();
        document.querySelectorAll('[data-j]').forEach(b => b.onclick = () => { st.i = +b.dataset.j; st.filtro = ''; const g = cur(); if (g.claves[0]) st.area = S.byCode.get(g.claves[0]).partida; pintar_(); });
        $('cf-ant').onclick = () => mover(-1);
        $('cf-sig').onclick = siguiente;
        $('cf-gen').onclick = () => { f.general = !f.general; if (f.general) { f.claves = []; siguiente(); } else pintar_(); };
        $('cf-igu').onclick = () => { const p = pend()[st.i - 1]; f.general = p.general; f.claves = [...p.claves]; siguiente(); };
        document.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { f.claves = f.claves.filter(k => k !== b.dataset.x); pintar_(); });
        document.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { st.area = b.dataset.a; st.filtro = ''; st.nuevoAd = false; pintar_(); });
        if ($('cf-ad')) $('cf-ad').onclick = () => { st.nuevoAd = true; pintar_(); setTimeout(() => $('cf-adD') && $('cf-adD').focus(), 30); };
        if ($('cf-adX')) $('cf-adX').onclick = () => { st.nuevoAd = false; pintar_(); };
        if ($('cf-adS')) $('cf-adS').onclick = guardarAd;
        if ($('cf-q')) $('cf-q').oninput = () => { st.filtro = $('cf-q').value; const pos = $('cf-q').selectionStart; pintar_(); const q = $('cf-q'); q.focus(); q.setSelectionRange(pos, pos); };
        document.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { const k = b.dataset.c; f.general = false;
          f.claves = f.claves.includes(k) ? f.claves.filter(x => x !== k) : [...f.claves, k]; pintar_(); });
        return;
      }
      document.querySelectorAll('[data-k][data-f]').forEach(i => i.oninput = () => { const d = st.datos[i.dataset.k]; d[i.dataset.f] = i.value;
        if (i.dataset.f === 'av') document.querySelector(`[data-v="${CSS.escape(i.dataset.k)}"]`).textContent = i.value + '%'; });
      $('cf-volver').onclick = () => { st.paso = 2; pintar_(); centrarTira(); };
      if ($('cf-volver2')) $('cf-volver2').onclick = () => { st.paso = 2; st.i = Math.max(0, pend().findIndex(f => lista(f) === 'nada')); pintar_(); centrarTira(); };
      if ($('cf-up')) $('cf-up').onclick = subirTodo;
    }

    async function agregar(files) {
      const imgs = files.filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|heic|webp)$/i.test(f.name));
      if (!imgs.length) return;
      imgs.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
      toast('Preparando ' + imgs.length + ' foto' + (imgs.length === 1 ? '' : 's') + '…');
      for (const f of imgs) { try { const r = await comprimir(f); st.fotos.push({ id: uuid(), url: r.url, blob: r.blob, claves: [], general: false, subida: false }); } catch (e) { toast('Una foto no se pudo leer: ' + f.name); } }
      pintar_();
    }

    async function subirTodo() {
      const p = pend(), m = new Map();
      p.forEach(f => { if (!f.general) f.claves.forEach(k => { if (!m.has(k)) m.set(k, []); m.get(k).push(f); }); });
      const faltan = [...m.keys()].filter(k => !(st.datos[k] && st.datos[k].desc.trim()));
      if (faltan.length) { toast('Falta escribir qué se hizo en: ' + faltan.join(', '), 6000); return; }
      const b = $('cf-up'); b.disabled = true;
      const w = semana(st.fecha) || null; let ok = 0, cola = 0;
      const total = [...m.values()].reduce((a, fs) => a + Math.ceil(fs.length / 3), 0);
      for (const [k, fs] of m) {
        const c = S.byCode.get(k), d = st.datos[k];
        let cant = d.cant !== '' ? Number(d.cant) : null;
        if (cant == null && !c.es_grupo && Number(c.cantidad) > 0) {   // lo que falta para llegar al % elegido
          const prev = S.ev.filter(e => e.concepto_clave === k).reduce((a, e) => a + (Number(e.cantidad) || 0), 0);
          const v = Number(d.av) / 100 * Number(c.cantidad) - prev; cant = v > 0.0001 ? +v.toFixed(4) : null;
        }
        for (let i = 0; i < fs.length; i += 3) {
          b.innerHTML = `<span class="spin"></span> Subiendo ${ok + cola + 1} de ${total}…`;
          const grupo = fs.slice(i, i + 3), id = uuid();
          const fila = { id, obra_id: S.obra.id, concepto_clave: k, semana: w, fecha: st.fecha, descripcion: d.desc.trim(), comentario: d.com.trim() || null,
            cantidad: c.es_grupo ? null : (i === 0 ? cant : null), avance_pct: Number(d.av), lat: null, lng: null, precision_m: null,
            fotos: grupo.map((_, j) => `${S.obra.id}/ev/${id}_${j + 1}.jpg`) };
          const blobs = grupo.map(f => f.blob);
          try { await enviarEvidencia(fila, blobs); S.ev.push(fila); aplicarLocal(fila); ok++; }
          catch (e) { console.warn(e); await colaPut({ id, fila, blobs, obra: S.obra.nombre, creado: Date.now() }); cola++; }
        }
        fs.forEach(f => f.subida = true);
      }
      p.forEach(f => { if (f.general) f.subida = true; });
      try { await actualizarAvance(); } catch (e) { }
      toast(`${ok} evidencia${ok === 1 ? '' : 's'} subida${ok === 1 ? '' : 's'}` + (cola ? ` · ${cola} quedaron en el equipo y se enviarán solas` : ''), 6000);
      if (!pend().length) { document.removeEventListener('keydown', teclas); cerrarForm(); pintar(); } else { st.paso = 2; st.i = 0; pintar_(); }
    }

    pintar_();
  };
})(window);
