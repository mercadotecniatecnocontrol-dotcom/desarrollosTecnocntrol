/* Clasificar varias fotos a la vez (ej. las que manda el arquitecto por WhatsApp).
   1) Se eligen o arrastran todas las fotos y se indica el día de la visita (eso fija la semana).
   2) Se seleccionan las fotos que muestran lo mismo, se toca el ÁREA y luego el CONCEPTO.
   3) Se escribe qué se hizo y el %. Cada 3 fotos se guarda una evidencia del mismo concepto.
   4) Las fotos que son "vista general" se apartan y no se suben.
   Se carga desde obras-app.html; la app le pasa sus funciones con clasApp(). */
(function (root) {
  root.clasificarFotos = function (ctx) {
    const { S, $, esc, IC, form, cerrarForm, toast, comprimir, uuid, semana, rango, today, fmtF, iso, corto, cmpCode, avanceC, finC, hojas,
      etiquetaPartida, abrirBuscador, num, zonaSoltar, enviarEvidencia, colaPut, aplicarLocal, actualizarAvance, pintar } = ctx;

    const st = { fecha: today(), fotos: [], sel: new Set(), grupos: [], area: null, clave: null, filtro: '' };
    // fotos: {id, url, blob, estado: 'libre'|'grupo'|'descartada', g}

    const areas = () => [...new Set(S.cat.map(c => c.partida))].filter(Boolean).sort(cmpCode);
    const nomArea = p => etiquetaPartida(p).replace(/^\S+\s/, '');
    const wDe = f => semana(f);
    const libres = () => st.fotos.filter(f => f.estado === 'libre');
    const ultEv = k => S.ev.filter(e => e.concepto_clave === k).sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''))[0];

    /* conceptos sugeridos para el área: 1) con evidencias en las últimas 4 semanas, 2) programados en la semana, 3) el resto */
    function sugeridos(p) {
      const w = wDe(st.fecha), [a, b] = rango(Math.max(1, w));
      const ia = iso(a), ib = iso(b);
      const recientes = new Set(S.ev.filter(e => (e.semana || semana(e.fecha)) >= w - 4).map(e => e.concepto_clave));
      const l = hojas().filter(c => c.partida === p);
      const q = st.filtro.trim().toLowerCase();
      const pasa = c => !q || (c.clave + ' ' + c.descripcion).toLowerCase().includes(q);
      const g1 = l.filter(c => recientes.has(c.clave) && avanceC(c) < 100 && pasa(c));
      const g2 = l.filter(c => !recientes.has(c.clave) && c.fecha_inicio_prog && finC(c) && c.fecha_inicio_prog <= ib && finC(c) >= ia && avanceC(c) < 100 && pasa(c));
      const usados = new Set([...g1, ...g2].map(c => c.clave));
      const g3 = l.filter(c => !usados.has(c.clave) && pasa(c));
      return [['En proceso (con fotos recientes)', g1], ['Programados para esta semana', g2], ['Resto del área', g3]];
    }

    function pintar_() {
      const w = wDe(st.fecha), lib = libres(), selN = st.sel.size;
      const rangoTx = w > 0 ? (() => { const [a, b] = rango(w); return fmtF(iso(a)).replace(/ \d{4}$/, '') + ' al ' + fmtF(iso(b)); })() : '';
      const listos = st.grupos.length, desc = st.fotos.filter(f => f.estado === 'descartada').length;
      let h = `
      <div class="card" style="margin-top:0">
        <div class="step done"><i>1</i>Día de la visita</div>
        <input type="date" id="cf-f" value="${esc(st.fecha)}">
        <p class="help" style="margin:6px 0 0">${w > 0 ? `<b>Semana ${w}</b> · ${esc(rangoTx)}. Todas las fotos se guardan con este día.` : 'Esa fecha es antes del inicio de la obra.'}</p>
      </div>
      <div class="card" id="cf-drop">
        <div class="step${st.fotos.length ? ' done' : ''}"><i>2</i>Fotos (${st.fotos.length})</div>
        <p class="help" style="margin-top:0">Arrastra aquí las fotos o elígelas. Luego toca las que muestran <b>lo mismo</b> para seleccionarlas.</p>
        <button class="btn ghost" id="cf-add" type="button">${IC.cam}Elegir fotos</button>
        <input type="file" id="cf-in" accept="image/*" multiple hidden>
        ${lib.length ? `<div style="display:flex;gap:8px;margin:10px 0;flex-wrap:wrap">
          <span class="chip ${selN ? '' : 'gray'}">${selN} seleccionada${selN === 1 ? '' : 's'}</span>
          <span class="chip gray">${lib.length} sin clasificar</span>
          ${selN ? `<button class="linkbtn" id="cf-none" type="button" style="margin:0">Quitar selección</button>
          <button class="linkbtn" id="cf-gen" type="button" style="margin:0">Marcar como vista general (no se sube)</button>` : ''}</div>` : ''}
        <div id="cf-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:6px">
          ${lib.map(f => `<button type="button" data-f="${f.id}" style="position:relative;padding:0;border:3px solid ${st.sel.has(f.id) ? 'var(--red)' : 'transparent'};border-radius:10px;overflow:hidden;aspect-ratio:1;background:#e8ebf3;cursor:pointer">
            <img src="${f.url}" alt="" style="width:100%;height:100%;object-fit:cover;display:block;${st.sel.has(f.id) ? 'opacity:.8' : ''}">
            ${st.sel.has(f.id) ? `<span style="position:absolute;top:4px;right:4px;background:var(--red);color:#fff;border-radius:50%;width:22px;height:22px;display:grid;place-items:center">${IC.check.replace('<svg', '<svg width="14" height="14"')}</span>` : ''}</button>`).join('')}
        </div>
      </div>`;
      if (selN) {
        h += `<div class="card"><div class="step${st.area ? ' done' : ''}"><i>3</i>¿En qué área es?</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px">${areas().map(p => `<button type="button" class="chip ${st.area === p ? '' : 'gray'}" data-a="${esc(p)}" style="border:0;cursor:pointer;font-size:13px">${esc(p)}.00 ${esc(corto(nomArea(p), 32))}</button>`).join('')}</div></div>`;
        if (st.area) {
          h += `<div class="card"><div class="step${st.clave ? ' done' : ''}"><i>4</i>¿Qué concepto se ve?</div>
            <input id="cf-q" placeholder="Filtrar: castillo, firme, registro…" value="${esc(st.filtro)}">
            <div id="cf-list" style="max-height:340px;overflow:auto;margin-top:8px">${sugeridos(st.area).map(([t, l]) => l.length ? `<p class="help" style="margin:10px 0 4px"><b>${t}</b> (${l.length})</p>` + l.slice(0, 60).map(c => `<button type="button" class="item" data-c="${esc(c.clave)}" style="width:100%;text-align:left;${st.clave === c.clave ? 'outline:2px solid var(--red);' : ''}"><span class="code">${esc(c.clave)}</span>${esc(corto(c.descripcion, 90))}<small>${esc(c.unidad || '')} · avance ${num(avanceC(c))}%</small></button>`).join('') : '').join('')}</div>
            <button class="linkbtn" id="cf-bus" type="button">No está aquí: buscar en todo el catálogo</button></div>`;
        }
        if (st.clave) {
          const c = S.byCode.get(st.clave), ue = ultEv(st.clave), av = Math.round(avanceC(c));
          h += `<div class="card"><div class="step"><i>5</i>Qué se hizo</div>
            <p class="help" style="margin-top:0"><span class="code">${esc(c.clave)}</span>${esc(corto(c.descripcion, 110))}</p>
            <textarea id="cf-d" placeholder="Ej: Colado de firme en área de oficinas">${esc(ue ? ue.descripcion : '')}</textarea>
            <label for="cf-c">Comentario (opcional)</label><input id="cf-c" placeholder="Observaciones, faltantes, clima…">
            <label for="cf-av">% de cumplimiento del concepto</label><div class="range"><input type="range" id="cf-av" min="0" max="100" step="1" value="${av}"><b id="cf-avv">${av}%</b></div>
            <label for="cf-q2">Cantidad ejecutada (opcional)</label><div class="unit"><input id="cf-q2" type="number" step="any" inputmode="decimal" placeholder="Vacío = se calcula con el %"><span>${esc(c.unidad || '')}</span></div>
            <div style="height:10px"></div>
            <button class="btn red" id="cf-ok" type="button">${IC.check}Asignar ${selN} foto${selN === 1 ? '' : 's'} a ${esc(c.clave)}</button>
            ${selN > 3 ? `<p class="help">Se harán ${Math.ceil(selN / 3)} evidencias de este concepto (máximo 3 fotos cada una).</p>` : ''}</div>`;
        }
      }
      h += `<div class="card"><div class="step${listos ? ' done' : ''}"><i>6</i>Listas para subir: ${listos} evidencia${listos === 1 ? '' : 's'}</div>
        ${st.grupos.map((g, i) => `<div class="item" style="display:flex;gap:8px;align-items:center"><img src="${g.fotos[0].url}" alt="" style="width:48px;height:48px;object-fit:cover;border-radius:8px">
          <div style="flex:1"><span class="code">${esc(g.clave)}</span>${esc(corto(g.desc, 70))}<small>${g.fotos.length} foto${g.fotos.length === 1 ? '' : 's'} · ${g.av}%${g.cant != null ? ' · ' + num(g.cant) : ''}</small></div>
          <button class="linkbtn" data-u="${i}" type="button" style="margin:0">Deshacer</button></div>`).join('') || '<p class="help">Aún no hay evidencias armadas.</p>'}
        ${desc ? `<p class="help">${desc} foto${desc === 1 ? '' : 's'} marcadas como vista general (no se suben). <button class="linkbtn" id="cf-rg" type="button" style="margin:0">Regresarlas</button></p>` : ''}
        ${listos ? `<button class="btn red" id="cf-up" type="button">${IC.check}Subir ${listos} evidencia${listos === 1 ? '' : 's'}</button>` : ''}
        ${listos && lib.length ? `<p class="help">Quedan ${lib.length} fotos sin clasificar; puedes subir lo listo y seguir después.</p>` : ''}</div>`;
      const sc = $('formB').scrollTop;
      form('Clasificar fotos', h); $('formB').scrollTop = sc;
      enlazar();
    }

    function enlazar() {
      $('cf-f').onchange = () => { st.fecha = $('cf-f').value || today(); pintar_(); };
      $('cf-add').onclick = () => $('cf-in').click();
      $('cf-in').onchange = e => { const fs = [...e.target.files]; e.target.value = ''; agregar(fs); };
      zonaSoltar($('cf-drop'), fs => agregar(fs));
      document.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { const id = b.dataset.f; st.sel.has(id) ? st.sel.delete(id) : st.sel.add(id); pintar_(); });
      if ($('cf-none')) $('cf-none').onclick = () => { st.sel.clear(); pintar_(); };
      if ($('cf-gen')) $('cf-gen').onclick = () => { st.fotos.forEach(f => { if (st.sel.has(f.id)) f.estado = 'descartada'; }); st.sel.clear(); pintar_(); };
      if ($('cf-rg')) $('cf-rg').onclick = () => { st.fotos.forEach(f => { if (f.estado === 'descartada') f.estado = 'libre'; }); pintar_(); };
      document.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { st.area = b.dataset.a; st.clave = null; st.filtro = ''; pintar_(); });
      if ($('cf-q')) { $('cf-q').oninput = () => { st.filtro = $('cf-q').value; const pos = $('cf-q').selectionStart; pintar_(); const q = $('cf-q'); q.focus(); q.setSelectionRange(pos, pos); }; }
      document.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { st.clave = b.dataset.c; pintar_(); setTimeout(() => $('cf-d') && $('cf-d').scrollIntoView({ block: 'center' }), 50); });
      if ($('cf-bus')) $('cf-bus').onclick = () => abrirBuscador(c => { st.clave = c.clave; st.area = c.partida; pintar_(); }, true);
      if ($('cf-av')) $('cf-av').oninput = () => { $('cf-avv').textContent = $('cf-av').value + '%'; };
      if ($('cf-ok')) $('cf-ok').onclick = asignar;
      document.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { const g = st.grupos.splice(+b.dataset.u, 1)[0]; g.fotos.forEach(f => f.estado = 'libre'); pintar_(); });
      if ($('cf-up')) $('cf-up').onclick = subirTodo;
    }

    async function agregar(files) {
      const imgs = files.filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|heic|webp)$/i.test(f.name));
      if (!imgs.length) return;
      toast('Preparando ' + imgs.length + ' foto' + (imgs.length === 1 ? '' : 's') + '…');
      for (const f of imgs) { try { const r = await comprimir(f); st.fotos.push({ id: uuid(), url: r.url, blob: r.blob, estado: 'libre' }); } catch (e) { toast('Una foto no se pudo leer: ' + f.name); } }
      pintar_();
    }

    function asignar() {
      const c = S.byCode.get(st.clave), d = $('cf-d').value.trim();
      if (!d) { toast('Escribe qué se hizo'); $('cf-d').focus(); return; }
      const av = +$('cf-av').value, q = $('cf-q2').value, com = $('cf-c').value.trim();
      const sel = st.fotos.filter(f => st.sel.has(f.id));
      for (let i = 0; i < sel.length; i += 3) {
        const fs = sel.slice(i, i + 3); fs.forEach(f => f.estado = 'grupo');
        st.grupos.push({ clave: c.clave, desc: d, com, av, cant: i === 0 && q !== '' ? Number(q) : null, fotos: fs });
      }
      st.sel.clear(); st.clave = null; st.filtro = '';
      toast(sel.length + ' foto' + (sel.length === 1 ? '' : 's') + ' asignadas a ' + c.clave);
      pintar_();
    }

    async function subirTodo() {
      const b = $('cf-up'); b.disabled = true;
      const w = semana(st.fecha) || null; let ok = 0, cola = 0;
      const pend = [...st.grupos];
      for (const g of pend) {
        b.innerHTML = `<span class="spin"></span> Subiendo ${ok + cola + 1} de ${pend.length}…`;
        const c = S.byCode.get(g.clave), id = uuid();
        // cantidad: la indicada, o lo que falta para llegar al % elegido
        let cant = g.cant;
        if (cant == null && !c.es_grupo && Number(c.cantidad) > 0 && g === pend.find(x => x.clave === g.clave)) {
          const prev = S.ev.filter(e => e.concepto_clave === c.clave).reduce((a, e) => a + (Number(e.cantidad) || 0), 0);
          const v = g.av / 100 * Number(c.cantidad) - prev; cant = v > 0.0001 ? +v.toFixed(4) : null;
        }
        const fila = { id, obra_id: S.obra.id, concepto_clave: g.clave, semana: w, fecha: st.fecha, descripcion: g.desc, comentario: g.com || null,
          cantidad: c.es_grupo ? null : cant, avance_pct: g.av, lat: null, lng: null, precision_m: null,
          fotos: g.fotos.map((_, i) => `${S.obra.id}/ev/${id}_${i + 1}.jpg`) };
        const blobs = g.fotos.map(f => f.blob);
        try { await enviarEvidencia(fila, blobs); S.ev.push(fila); aplicarLocal(fila); ok++; }
        catch (e) { console.warn(e); await colaPut({ id, fila, blobs, obra: S.obra.nombre, creado: Date.now() }); cola++; }
        st.grupos.splice(st.grupos.indexOf(g), 1);
      }
      st.fotos = st.fotos.filter(f => f.estado !== 'grupo');
      try { await actualizarAvance(); } catch (e) { }
      toast(`${ok} evidencia${ok === 1 ? '' : 's'} subida${ok === 1 ? '' : 's'}` + (cola ? ` · ${cola} quedaron en el equipo y se enviarán solas` : ''), 6000);
      if (!libres().length) { cerrarForm(); pintar(); } else pintar_();
    }

    pintar_();
  };
})(window);
