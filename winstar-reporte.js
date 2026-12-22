/* Reporte de Construcción para Winstar: llena la plantilla del cliente (.pptx) con lo capturado en la app de Obras.
   No cambia el diseño de la plantilla: solo sustituye textos, tablas y fotos. Se carga desde obras-app.html. */
(function (root) {
  const P = 'http://schemas.openxmlformats.org/presentationml/2006/main';
  const A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const PR = 'http://schemas.openxmlformats.org/package/2006/relationships';
  const AZUL = '2368B8', GRIS_SEG = 'C9DDF5', GRIS_PH = '98A2B3', TINTA = '101828';

  async function generarWinstar(JSZip, plantilla, d, env) {
    const zip = await JSZip.loadAsync(plantilla);
    const DP = new env.DOMParser(), XS = new env.XMLSerializer();
    const leer = async p => DP.parseFromString(await zip.file(p).async('string'), 'application/xml');
    const guardar = (p, doc) => zip.file(p, XS.serializeToString(doc));
    const original6 = await zip.file('ppt/slides/slide6.xml').async('string');
    const rels6 = await zip.file('ppt/slides/_rels/slide6.xml.rels').async('string');
    let media = 0;

    // ---------- utilidades ----------
    const forma = (doc, nombre, n = 0) => {
      const hits = [...doc.getElementsByTagNameNS(P, 'cNvPr')].filter(e => e.getAttribute('name') === nombre);
      const c = hits[n]; return c ? c.parentNode.parentNode : null;
    };
    const runs = el => [...el.getElementsByTagNameNS(A, 'r')];
    const tNode = r => r.getElementsByTagNameNS(A, 't')[0];
    function texto(el, t) {            // deja el primer renglón con su formato y cambia el texto
      if (!el) return; const ps = [...el.getElementsByTagNameNS(A, 'p')];
      ps.slice(1).forEach(p => p.parentNode.removeChild(p));
      const rs = runs(ps[0]); rs.slice(1).forEach(r => r.parentNode.removeChild(r));
      if (rs[0]) tNode(rs[0]).textContent = t; else nuevoRun(ps[0], t);
    }
    function textoRuns(el, arr) { if (!el) return; runs(el).forEach((r, i) => { if (arr[i] != null) tNode(r).textContent = arr[i]; }); }
    function color(el, de, a) { if (!el) return; [...el.getElementsByTagNameNS(A, 'srgbClr')].forEach(c => { if (c.getAttribute('val') === de) c.setAttribute('val', a); }); }
    function nuevoRun(p, t) {
      const doc = p.ownerDocument, r = doc.createElementNS(A, 'a:r'), end = p.getElementsByTagNameNS(A, 'endParaRPr')[0];
      const rp = doc.createElementNS(A, 'a:rPr');
      if (end) { [...end.attributes].forEach(at => rp.setAttribute(at.name, at.value)); [...end.childNodes].forEach(ch => rp.appendChild(ch.cloneNode(true))); }
      const tt = doc.createElementNS(A, 'a:t'); tt.textContent = t; r.appendChild(rp); r.appendChild(tt);
      p.insertBefore(r, end || null);
    }
    function celda(tc, t) {
      const ps = [...tc.getElementsByTagNameNS(A, 'p')]; ps.slice(1).forEach(p => p.parentNode.removeChild(p));
      const rs = runs(ps[0]); rs.slice(1).forEach(r => r.parentNode.removeChild(r));
      t = t == null ? '' : String(t);
      if (rs[0]) { if (t) tNode(rs[0]).textContent = t; else rs[0].parentNode.removeChild(rs[0]); }
      else if (t) nuevoRun(ps[0], t);
    }
    function tabla(doc, nombre, filas, desdeCol = 1) {   // la columna 0 (#, A, B…) se respeta
      const gf = forma(doc, nombre); if (!gf) return;
      const trs = [...gf.getElementsByTagNameNS(A, 'tr')].slice(1);
      trs.forEach((tr, i) => { const tcs = [...tr.getElementsByTagNameNS(A, 'tc')]; const f = filas[i] || [];
        tcs.slice(desdeCol).forEach((tc, j) => celda(tc, f[j])); });
    }
    const tablaPorTitulo = (doc, i) => [...doc.getElementsByTagNameNS(P, 'graphicFrame')][i];
    function tablaN(doc, i, filas) { const gf = tablaPorTitulo(doc, i); if (!gf) return; const nm = gf.getElementsByTagNameNS(P, 'cNvPr')[0].getAttribute('name'); tabla(doc, nm, filas); }
    function segmentos(doc, n, llenos) { for (let i = 1; i <= 10; i++) { const s = forma(doc, 'Segmento ' + i, n); if (i <= llenos) color(s, GRIS_SEG, AZUL); } }
    function addRel(relDoc, type, target) {
      const rs = [...relDoc.getElementsByTagNameNS(PR, 'Relationship')]; let k = 1;
      while (rs.some(r => r.getAttribute('Id') === 'rIdW' + k)) k++;
      const el = relDoc.createElementNS(PR, 'Relationship'); el.setAttribute('Id', 'rIdW' + k); el.setAttribute('Type', type); el.setAttribute('Target', target);
      relDoc.documentElement.appendChild(el); return 'rIdW' + k;
    }
    const IMG = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image';
    async function foto(doc, relDoc, pic, src) {
      if (!pic || !src) return;
      const ext = pic.getElementsByTagNameNS(A, 'xfrm')[0].getElementsByTagNameNS(A, 'ext')[0];
      const bytes = await env.recortar(src, +ext.getAttribute('cx'), +ext.getAttribute('cy'));
      if (!bytes) return;
      const nombre = 'winstar_' + (++media) + '.jpeg'; zip.file('ppt/media/' + nombre, bytes);
      const id = addRel(relDoc, IMG, '../media/' + nombre);
      const blip = pic.getElementsByTagNameNS(A, 'blip')[0]; blip.setAttributeNS(R, 'r:embed', id);
      const sr = pic.getElementsByTagNameNS(A, 'srcRect')[0]; if (sr) [...sr.attributes].forEach(a => sr.removeAttribute(a.name));
    }
    const pics = doc => [...doc.getElementsByTagNameNS(P, 'pic')].filter(p => p.getElementsByTagNameNS(P, 'cNvPr')[0].getAttribute('name') !== 'Encabezado');
    function quitar(el) { if (el) el.parentNode.removeChild(el); }

    // ---------- 1 y 2: portada ----------
    // (los textos generales se cambian al final en todas las diapositivas)
    {
      const doc = await leer('ppt/slides/slide2.xml'), rel = await leer('ppt/slides/_rels/slide2.xml.rels');
      if (d.portada) await foto(doc, rel, pics(doc)[0], d.portada);
      guardar('ppt/slides/slide2.xml', doc); guardar('ppt/slides/_rels/slide2.xml.rels', rel);
    }
    // ---------- 3: datos generales ----------
    {
      const doc = await leer('ppt/slides/slide3.xml'), rel = await leer('ppt/slides/_rels/slide3.xml.rels');
      const p = v => v == null ? '— %' : v.toFixed(1) + ' %';
      texto(forma(doc, 'Indicador'), p(d.avReal));
      const ajusta = (el, t, max) => { texto(el, t); if (el && t.length > max) { const rp = el.getElementsByTagNameNS(A, 'rPr')[0]; if (rp) rp.setAttribute('sz', String(Math.max(1000, Math.floor(1600 * max / t.length / 50) * 50))); } };
      ajusta(forma(doc, 'TextBox 13'), d.cliente || '—', 15);
      ajusta(forma(doc, 'TextBox 18'), d.contratista || '—', 15);
      if (d.cp) texto(forma(doc, 'TextBox 23'), d.cp);
      if (d.coords) texto(forma(doc, 'TextBox 24'), d.coords);
      [['TextBox 29', d.fIni], ['TextBox 34', d.fEnt], ['TextBox 39', d.fFin]].forEach(([n, v]) => { if (v) { const s = forma(doc, n); texto(s, v); color(s, GRIS_PH, TINTA); } });
      texto(forma(doc, 'TextBox 45'), p(d.avReal));
      texto(forma(doc, 'TextBox 58'), p(d.avProg));
      texto(forma(doc, 'TextBox 70'), p(d.avReal));
      if (d.avReal != null && d.avProg != null) textoRuns(forma(doc, 'TextBox 46'), [null, (d.avReal - d.avProg).toFixed(1) + ' %']);
      segmentos(doc, 0, Math.floor((d.avProg || 0) / 10)); segmentos(doc, 1, Math.floor((d.avReal || 0) / 10));
      if (d.ubicacion) { const ps = pics(doc); for (let i = 0; i < ps.length; i++) await foto(doc, rel, ps[i], d.ubicacion[i]); }
      guardar('ppt/slides/slide3.xml', doc); guardar('ppt/slides/_rels/slide3.xml.rels', rel);
    }
    // ---------- 4: seguimiento ----------
    {
      const doc = await leer('ppt/slides/slide4.xml');
      texto(forma(doc, 'Indicador'), String(d.atrasadas.length));
      tablaN(doc, 0, d.clima); tablaN(doc, 1, d.pendientes); tablaN(doc, 2, d.activas); tablaN(doc, 3, d.atrasadas);
      guardar('ppt/slides/slide4.xml', doc);
    }
    // ---------- 5: programa ----------
    {
      const doc = await leer('ppt/slides/slide5.xml'), rel = await leer('ppt/slides/_rels/slide5.xml.rels');
      texto(forma(doc, 'Indicador'), 'S' + d.semana);
      [['TextBox 13', d.fIni], ['TextBox 18', d.fEnt], ['TextBox 23', d.semanasTot ? d.semanasTot + ' semanas' : null]]
        .forEach(([n, v]) => { if (v) { const s = forma(doc, n); texto(s, v); color(s, GRIS_PH, TINTA); } });
      const ini = Math.max(1, Math.min(d.semana - 9, (d.semanasTot || 12) - 11));
      textoRuns(forma(doc, 'TextBox 28'), [null, 'S' + ini + ' A S' + (ini + 11) + ' DE ' + (d.semanasTot || 12) + ' SEMANAS']);
      for (let i = 1; i <= 12; i++) {
        const w = ini + i - 1, lab = [...doc.getElementsByTagNameNS(A, 't')].find(t => t.textContent === 'S' + i && t !== null);
        if (w <= d.semana) color(forma(doc, 'Segmento ' + i), GRIS_SEG, AZUL);
        if (lab) lab.setAttribute('data-w', w);
      }
      [...doc.getElementsByTagNameNS(A, 't')].forEach(t => { if (t.getAttribute && t.getAttribute('data-w')) { t.textContent = 'S' + t.getAttribute('data-w'); t.removeAttribute('data-w'); } });
      if (d.gantt) {
        const area = forma(doc, 'Área programa'), xf = area.getElementsByTagNameNS(A, 'xfrm')[0], off = xf.getElementsByTagNameNS(A, 'off')[0], ext = xf.getElementsByTagNameNS(A, 'ext')[0];
        const pad = 91440, x = +off.getAttribute('x') + pad, y = +off.getAttribute('y') + pad, cx = +ext.getAttribute('cx') - 2 * pad, cy = +ext.getAttribute('cy') - 2 * pad;
        const nombre = 'winstar_gantt.png'; zip.file('ppt/media/' + nombre, d.gantt);
        const id = addRel(rel, IMG, '../media/' + nombre);
        const xml = `<p:pic xmlns:p="${P}" xmlns:a="${A}" xmlns:r="${R}"><p:nvPicPr><p:cNvPr id="900" name="Programa de obra"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;
        const pic = DP.parseFromString(xml, 'application/xml').documentElement;
        area.parentNode.insertBefore(doc.importNode(pic, true), area.nextSibling);
        quitar(forma(doc, 'Indicación'));
      }
      guardar('ppt/slides/slide5.xml', doc); guardar('ppt/slides/_rels/slide5.xml.rels', rel);
    }
    // ---------- 6…: avance de obra (una por bloque; el último usa la diapositiva 7) ----------
    const bloques = d.bloques.length ? d.bloques : [{ area: '—', filas: [], fotos: [] }];
    const ct = await leer('[Content_Types].xml'), pres = await leer('ppt/presentation.xml'), presRel = await leer('ppt/_rels/presentation.xml.rels');
    const rutas = [];
    for (let b = 0; b < bloques.length - 1; b++) {
      const ruta = b === 0 ? 'ppt/slides/slide6.xml' : 'ppt/slides/slide' + (100 + b) + '.xml';
      if (b > 0) {
        zip.file(ruta, original6);
        zip.file(ruta.replace('slides/', 'slides/_rels/') + '.rels', rels6.replace(/<Relationship [^>]*notesSlide[^>]*\/>/, ''));
        const o = ct.createElementNS('http://schemas.openxmlformats.org/package/2006/content-types', 'Override');
        o.setAttribute('PartName', '/' + ruta); o.setAttribute('ContentType', 'application/vnd.openxmlformats-officedocument.presentationml.slide+xml');
        ct.documentElement.appendChild(o);
      }
      rutas.push(ruta);
    }
    async function llenarAvance(ruta, bl, ultima) {
      const relP = ruta.replace('slides/', 'slides/_rels/') + '.rels';
      const doc = await leer(ruta), rel = await leer(relP);
      const ind = forma(doc, 'Indicador'); texto(ind, bl.area);
      if (bl.area.length > 17) { const rp = ind.getElementsByTagNameNS(A, 'rPr')[0]; if (rp) rp.setAttribute('sz', String(Math.max(1200, Math.floor(2200 * 17 / bl.area.length / 50) * 50))); }
      tablaN(doc, 0, bl.filas);
      const ps = pics(doc), fs = bl.fotos.length ? bl.fotos : [];
      for (let i = 0; i < ps.length; i++) await foto(doc, rel, ps[i], fs.length ? fs[i % fs.length] : null);
      quitar(forma(doc, 'Rectángulo 13')); quitar(forma(doc, 'Rectángulo 14'));
      if (ultima) tablaN(doc, 1, (d.observaciones || []).map(o => [o]));
      guardar(ruta, doc); guardar(relP, rel);
    }
    for (let b = 0; b < rutas.length; b++) await llenarAvance(rutas[b], bloques[b], false);
    await llenarAvance('ppt/slides/slide7.xml', bloques[bloques.length - 1], true);
    if (bloques.length === 1) {   // sin bloques extra: se quita la 6
      rutas.length = 0;
    }
    // orden final de diapositivas
    const lista = pres.getElementsByTagNameNS(P, 'sldIdLst')[0];
    const ids = [...lista.getElementsByTagNameNS(P, 'sldId')];
    const relDe = id => [...presRel.getElementsByTagNameNS(PR, 'Relationship')].find(r => r.getAttribute('Id') === id);
    const porRuta = {}; ids.forEach(s => { const r = relDe(s.getAttributeNS(R, 'id')); porRuta['ppt/' + r.getAttribute('Target')] = s; });
    ids.forEach(s => lista.removeChild(s));
    const orden = ['ppt/slides/slide1.xml', 'ppt/slides/slide2.xml', 'ppt/slides/slide3.xml', 'ppt/slides/slide4.xml', 'ppt/slides/slide5.xml', ...rutas, 'ppt/slides/slide7.xml'];
    let nid = 400;
    for (const r of orden) {
      let s = porRuta[r];
      if (!s) { s = pres.createElementNS(P, 'p:sldId'); s.setAttribute('id', String(nid++)); s.setAttributeNS(R, 'r:id', addRel(presRel, 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide', r.replace('ppt/', ''))); }
      lista.appendChild(s);
    }
    if (!rutas.includes('ppt/slides/slide6.xml')) { // la 6 ya no se usa
      zip.remove('ppt/slides/slide6.xml'); zip.remove('ppt/slides/_rels/slide6.xml.rels');
      [...presRel.getElementsByTagNameNS(PR, 'Relationship')].filter(r => r.getAttribute('Target') === 'slides/slide6.xml').forEach(quitar);
      [...ct.documentElement.childNodes].filter(n => n.getAttribute && n.getAttribute('PartName') === '/ppt/slides/slide6.xml').forEach(quitar);
    }
    guardar('[Content_Types].xml', ct); guardar('ppt/presentation.xml', pres); guardar('ppt/_rels/presentation.xml.rels', presRel);

    // ---------- textos generales y paginación ----------
    const total = orden.length, mesM = d.mes.toUpperCase(), mesL = d.mes.toLowerCase().replace(' ', ' de ');
    for (let i = 0; i < orden.length; i++) {
      const doc = await leer(orden[i]);
      [...doc.getElementsByTagNameNS(A, 't')].forEach(t => {
        let s = t.textContent;
        s = s.replace('SALTILLO, COAHUILA · LAS TERESITAS · CONSTRUCCIÓN', d.ruta)
          .replace('Estación Las Teresitas', d.estacion).replace('Saltillo, Coahuila · Construcción', d.ciudadLarga + ' · Construcción')
          .replace('Saltillo, Coah.', d.ciudad).replace('Diciembre 2026', d.mes).replace('DICIEMBRE 2026', mesM)
          .replace('diciembre de 2026', mesL).replace(/Página \d+ de \d+/, 'Página ' + (i + 1) + ' de ' + total);
        if (s !== t.textContent) t.textContent = s;
      });
      guardar(orden[i], doc);
    }
    return zip.generateAsync({ type: env.tipo || 'uint8array', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
  }

  const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const fmt = s => s ? s.slice(8, 10) + ' / ' + s.slice(5, 7) + ' / ' + s.slice(0, 4) : null;
  const num = v => { const r = Math.round(v * 100) / 100; return String(r); };
  const cortoW = (s, n) => (s = (s || '').replace(/\s+/g, ' ').trim()).length > n ? s.slice(0, n - 1).trimEnd() + '…' : s;
  function filaConcepto(c) {
    const u = (c.unidad || '').toUpperCase().replace(/\./g, '').trim(), f = [cortoW(c.desc, 70), '', '', '', '', Math.round(c.pct) + '%'];
    if (!(Number(c.cant) > 0)) return f;   // sin cantidad capturada: la celda queda vacía (no "0")
    if (u === 'M2') f[1] = num(c.cant); else if (u === 'M' || u === 'ML') f[2] = num(c.cant); else if (u === 'M3') f[3] = num(c.cant);
    else f[4] = u === 'PZA' ? num(c.cant) : num(c.cant) + ' ' + u;
    return f;
  }
  /* o: obra · w: {semana, corte, areas:[{nombre, conceptos:[{desc,unidad,cant,pct,fotos}]}], atr, obs} · extra: capturas de la semana */
  function datosWinstar(o, w, extra) {
    const mes = MESES[+w.corte.slice(5, 7) - 1] + ' ' + w.corte.slice(0, 4);
    const bloques = [];
    w.areas.forEach(a => { const nb = Math.ceil(a.conceptos.length / 3), tam = Math.ceil(a.conceptos.length / nb);   // reparte parejo: 4 conceptos = 2 y 2
      for (let i = 0; i < a.conceptos.length; i += tam) {
      const cs = a.conceptos.slice(i, i + tam), fotos = [];
      for (let k = 0; fotos.length < 4 && k < 4; k++) cs.forEach(c => { if (fotos.length < 4 && c.fotos[k]) fotos.push(c.fotos[k]); });
      // si faltan fotos se completan con fotos anteriores de los MISMOS conceptos de la lámina (no de otros)
      for (let k = 0; fotos.length < 4 && k < 6; k++) cs.forEach(c => { const f = (c.prev || [])[k]; if (fotos.length < 4 && f && !fotos.includes(f)) fotos.push(f); });
      bloques.push({ area: a.nombre, filas: cs.map(filaConcepto), fotos });
    } });
    const activas = []; const vistos = new Set();
    for (let k = 0; activas.length < 5 && k < 10; k++) w.areas.forEach(a => { const c = a.conceptos.filter(c => !vistos.has(c.desc.split(' – ')[0]))[0];
      if (c && activas.length < 5) { vistos.add(c.desc.split(' – ')[0]); activas.push([cortoW(a.nombre, 28), cortoW(c.desc, 95)]); } });
    return {
      estacion: o.estacion, ciudad: o.ciudad, ciudadLarga: o.ciudadLarga, ruta: o.ruta, mes,
      cliente: o.cliente, contratista: o.contratista, cp: o.cp, coords: o.coords,
      fIni: fmt(o.fecha_inicio), fEnt: fmt(o.fecha_entrega), fFin: fmt(o.fecha_fin_real),
      avReal: w.avReal, avProg: w.avProg, semana: w.semana, semanasTot: o.semanasTot,
      clima: (extra.clima || []).map(c => [c.fecha, c.tipo, c.tiempo]),
      pendientes: (extra.pendientes || []).map(p => [p.texto, p.responsable, p.fecha]),
      activas,
      atrasadas: w.atr.map(a => [cortoW(a.desc, 60), cortoW(a.accion || 'Sin acción registrada', 60), String(a.dias)]),
      bloques, observaciones: [...(extra.observaciones || []), ...w.obs].slice(0, 6),
      portada: o.portada || (bloques[0] && bloques[0].fotos[0]) || null, ubicacion: o.fotosUbicacion || null
    };
  }
  /* Gantt por partida: meses del programa sombreados según % programado; barra azul = avance real */
  function ganttSVG(partidas, meses, corte) {
    const W = 1400, H = 1090, top = 70, rowH = Math.min(130, Math.floor((H - top - 34) / partidas.length)), L = 470, cw = (W - L - 20) / meses.length;
    const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    let g = `<rect width="${W}" height="${H}" fill="#fff"/>`;
    meses.forEach((m, i) => { const x = L + i * cw;
      g += `<rect x="${x}" y="20" width="${cw - 2}" height="36" fill="#163E73"/><text x="${x + cw / 2}" y="44" font-size="18" font-weight="700" fill="#fff" text-anchor="middle" font-family="Arial">${MESES[+m.slice(5, 7) - 1].slice(0, 3).toUpperCase()} ${m.slice(2, 4)}</text>`; });
    partidas.forEach((p, r) => { const y = top + r * rowH;
      g += `<rect x="10" y="${y}" width="${W - 20}" height="${rowH - 4}" fill="${r % 2 ? '#F7F9FC' : '#fff'}"/>`;
      g += `<text x="20" y="${y + rowH / 2 - 6}" font-size="17" font-weight="700" fill="#101828" font-family="Arial">${esc(p.clave + '  ' + p.nombre.slice(0, 34))}</text>`;
      g += `<text x="20" y="${y + rowH / 2 + 18}" font-size="15" fill="#667085" font-family="Arial">Real ${p.real.toFixed(1)}%  ·  Programado ${p.prog.toFixed(1)}%</text>`;
      meses.forEach((m, i) => { const v = p.mensual[m] || 0; if (v > 0) {
        g += `<rect x="${L + i * cw + 2}" y="${y + 10}" width="${cw - 6}" height="${rowH * 0.42}" rx="4" fill="#9CC3F0" opacity="${Math.min(1, 0.35 + v * 2)}"/>`;
        g += `<text x="${L + i * cw + cw / 2}" y="${y + 10 + rowH * 0.3}" font-size="14" fill="#163E73" text-anchor="middle" font-family="Arial">${Math.round(v * 100)}%</text>`; } });
      const ini = meses.findIndex(m => (p.mensual[m] || 0) > 0), x0 = L + Math.max(0, ini) * cw, ancho = (W - 20 - x0) * Math.min(1, p.real / 100);
      g += `<rect x="${x0 + 2}" y="${y + rowH * 0.62}" width="${Math.max(4, ancho)}" height="${rowH * 0.2}" rx="3" fill="#2368B8"/>`;
    });
    const mi = meses.findIndex(m => corte.slice(0, 7) === m.slice(0, 7));
    if (mi >= 0) { const x = L + mi * cw + cw * (+corte.slice(8, 10) / 31);
      g += `<line x1="${x}" x2="${x}" y1="18" y2="${H - 26}" stroke="#E7402B" stroke-width="3" stroke-dasharray="8 6"/><text x="${x}" y="${H - 6}" font-size="15" font-weight="700" fill="#E7402B" text-anchor="middle" font-family="Arial">Corte ${corte.slice(8, 10)}/${corte.slice(5, 7)}</text>`; }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${g}</svg>`;
  }

  /* ═══════════ Integración con la app de Obras ═══════════
     Datos que no existen en la app se guardan como JSON en el almacenamiento de la obra:
       <obra>/winstar/config.json   → datos fijos de la obra para Winstar (contratista, fechas de contrato, plantilla, fotos de ubicación)
       <obra>/winstar/S<n>.json     → capturas de la semana n (clima, pendientes, observaciones)                       */
  /* La app de Obras corre dentro de su propio bloque: le pasa aquí sus funciones (ver winApp() en obras-app.html). */
  function conApp(ctx) {
  const { S, urlCache, firmar, subir, form, cerrarForm, toast, $, esc, IC, comprimir, rango, iso, semana, hojas, finC, avanceC, pd, DAY, corto, cmpCode,
    partidas, programadoPartida, avanceGeneral, avancePartida, fmtF } = ctx;
  const base = () => S.obra.id + '/winstar/';
  async function leerJSON(path) {
    try { urlCache.delete(path); const [u] = await firmar([path]); if (!u) return null;
      const r = await fetch(u, { cache: 'no-store' }); if (!r.ok) return null; return await r.json(); } catch (e) { return null; }
  }
  async function guardarJSON(path, obj) { await subir(path, new Blob([JSON.stringify(obj)], { type: 'application/json' })); urlCache.delete(path); }
  async function bajar(path) { urlCache.delete(path); const [u] = await firmar([path]); if (!u) throw new Error('Archivo no disponible: ' + path); const r = await fetch(u, { cache: 'no-store' }); if (!r.ok) throw new Error('No se pudo descargar ' + path); return r.blob(); }

  const cfgDef = () => ({ estacion: S.obra.nombre || '', ciudad: '', ciudadLarga: '', contratista: 'Hedma Tecnocontrol', cp: '', coords: '',
    inicio: '', entrega: S.obra.fecha_fin_programada || '', plantilla: null, ubicacion: [] });
  async function cfgWinstar() { return Object.assign(cfgDef(), (await leerJSON(base() + 'config.json')) || {}); }

  /* ---- formulario "Datos Winstar" ---- */
  async function formWinstar(w) {
    form('Datos para Winstar', '<p class="empty">Cargando…</p>');
    const [c, s] = await Promise.all([cfgWinstar(), leerJSON(base() + 'S' + w + '.json')]);
    const sem = Object.assign({ clima: [], pendientes: [], observaciones: [] }, s || {});
    const v = x => esc(x == null ? '' : x);
    const filas = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
    form('Datos para Winstar', `
      <h3 style="margin-top:0">Semana ${w}</h3>
      <p class="help">Esto aparece en la lámina "Seguimiento de obra" y en Observaciones. Lo que no llenes sale vacío.</p>
      <label>Afectaciones por clima</label>
      ${filas(3, i => { const x = sem.clima[i] || {}; return `<div class="row2" style="grid-template-columns:1fr 1.4fr 1fr"><input data-cl="${i}" data-k="fecha" type="date" value="${v(x.fecha)}"><input data-cl="${i}" data-k="tipo" placeholder="Tipo (lluvia, viento…)" value="${v(x.tipo)}"><input data-cl="${i}" data-k="tiempo" placeholder="Tiempo (ej. 4 hrs)" value="${v(x.tiempo)}"></div>`; })}
      <label>Puntos pendientes · autorizaciones</label>
      ${filas(5, i => { const x = sem.pendientes[i] || {}; return `<div class="row2" style="grid-template-columns:2fr 1.2fr 1fr"><input data-pe="${i}" data-k="texto" placeholder="Pendiente ${i + 1}" value="${v(x.texto)}"><input data-pe="${i}" data-k="responsable" placeholder="Responsable" value="${v(x.responsable)}"><input data-pe="${i}" data-k="fecha" type="date" value="${v(x.fecha)}"></div>`; })}
      <label>Observaciones</label>
      ${filas(6, i => `<input data-ob="${i}" placeholder="Observación ${i + 1}" value="${v(sem.observaciones[i])}" style="margin-bottom:6px">`)}
      <h3 style="margin-top:18px">Datos de la obra para Winstar</h3>
      <p class="help">Se capturan una sola vez. No cambian la numeración de semanas de la app.</p>
      <label for="wz-e">Nombre en la presentación</label><input id="wz-e" value="${v(c.estacion)}" placeholder="Estación Equus">
      <div class="row2"><div><label for="wz-c1">Ciudad (corta)</label><input id="wz-c1" value="${v(c.ciudad)}" placeholder="Chihuahua, Chih."></div>
      <div><label for="wz-c2">Ciudad y estado</label><input id="wz-c2" value="${v(c.ciudadLarga)}" placeholder="Chihuahua, Chihuahua"></div></div>
      <label for="wz-ct">Contratista</label><input id="wz-ct" value="${v(c.contratista)}">
      <div class="row2"><div><label for="wz-cp">Código postal</label><input id="wz-cp" value="${v(c.cp)}" placeholder="31385"></div>
      <div><label for="wz-co">Coordenadas</label><input id="wz-co" value="${v(c.coords)}" placeholder="28.6, -106.1"></div></div>
      <div class="row2"><div><label for="wz-fi">Inicio del contrato</label><input id="wz-fi" type="date" value="${v(c.inicio)}"></div>
      <div><label for="wz-ff">Fecha de entrega</label><input id="wz-ff" type="date" value="${v(c.entrega)}"></div></div>
      <label for="wz-pl">Plantilla de Winstar (.pptx)</label>
      <p class="help" style="margin:0 0 6px">${c.plantilla ? 'Ya hay plantilla cargada. Sube otra solo si el cliente la cambia.' : '<b>Falta la plantilla.</b> Sube la presentación base que manda el cliente.'}</p>
      <input id="wz-pl" type="file" accept=".pptx" aria-label="Plantilla de Winstar">
      <label for="wz-ub">Fotos de localización (3: principal y dos chicas)</label>
      <p class="help" style="margin:0 0 6px">${(c.ubicacion || []).length === 3 ? 'Ya hay 3 fotos cargadas.' : 'Si no se cargan, se quedan las de la plantilla.'}</p>
      <input id="wz-ub" type="file" accept="image/*" multiple aria-label="Fotos de localización">
      <div style="height:14px"></div><button class="btn red" id="wz-s">${IC.check}Guardar</button>`);
    $('wz-s').onclick = async () => {
      const b = $('wz-s'); b.disabled = true; b.innerHTML = '<span class="spin"></span> Guardando…';
      try {
        const clima = [], pend = [];
        document.querySelectorAll('[data-cl]').forEach(i => { (clima[+i.dataset.cl] = clima[+i.dataset.cl] || {})[i.dataset.k] = i.value.trim(); });
        document.querySelectorAll('[data-pe]').forEach(i => { (pend[+i.dataset.pe] = pend[+i.dataset.pe] || {})[i.dataset.k] = i.value.trim(); });
        const lleno = o => Object.values(o).some(Boolean);
        const sNew = { clima: clima.filter(lleno), pendientes: pend.filter(lleno),
          observaciones: [...document.querySelectorAll('[data-ob]')].map(i => i.value.trim()).filter(Boolean) };
        const cNew = Object.assign(c, { estacion: $('wz-e').value.trim(), ciudad: $('wz-c1').value.trim(), ciudadLarga: $('wz-c2').value.trim(),
          contratista: $('wz-ct').value.trim(), cp: $('wz-cp').value.trim(), coords: $('wz-co').value.trim(), inicio: $('wz-fi').value, entrega: $('wz-ff').value });
        const pl = $('wz-pl').files[0];
        if (pl) { const p = base() + 'plantilla.pptx'; await subir(p, new Blob([await pl.arrayBuffer()], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' })); cNew.plantilla = p; }
        const ub = [...$('wz-ub').files];
        if (ub.length) { if (ub.length !== 3) throw new Error('Selecciona exactamente 3 fotos de localización');
          cNew.ubicacion = []; for (let i = 0; i < 3; i++) { const p = base() + 'ubicacion_' + (i + 1) + '.jpg'; await subir(p, (await comprimir(ub[i], 1800, .85)).blob); urlCache.delete(p); cNew.ubicacion.push(p); } }
        await guardarJSON(base() + 'config.json', cNew);
        await guardarJSON(base() + 'S' + w + '.json', sNew);
        cerrarForm(); toast('Datos de Winstar guardados');
      } catch (e) { toast('No se pudo guardar: ' + e.message, 5000); b.disabled = false; b.innerHTML = IC.check + 'Guardar'; }
    };
  }

  /* ---- generar la presentación ---- */
  async function reporteWinstar(w) {
    const c = await cfgWinstar();
    if (!c.plantilla) throw new Error('Falta la plantilla de Winstar. Ábrela en "Datos Winstar" y súbela.');
    const sem = Object.assign({ clima: [], pendientes: [], observaciones: [] }, (await leerJSON(base() + 'S' + w + '.json')) || {});
    const [, dom] = rango(w); const corte = iso(dom);
    const semDe = e => e.semana || semana(e.fecha);
    const partDe = e => (S.byCode.get(e.concepto_clave) || {}).partida;
    const nombreP = p => { const g = S.byCode.get(p); return p === 'AD' ? 'ADICIONALES' : (g ? corto(g.descripcion, 60) : 'Partida ' + p).toUpperCase(); };
    // áreas: las que tienen evidencias en la semana o en la anterior (si solo la anterior, se usa su última captura)
    const ps = [...new Set(S.ev.filter(e => semDe(e) === w || semDe(e) === w - 1).map(partDe).filter(Boolean))].sort(cmpCode);
    const areas = ps.map(p => {
      const evs = S.ev.filter(e => partDe(e) === p && semDe(e) <= w);
      const ult = Math.max(...evs.map(semDe)); const sel = evs.filter(e => semDe(e) === ult).sort((a, b) => cmpCode(a.concepto_clave, b.concepto_clave) || a.fecha.localeCompare(b.fecha));
      const m = new Map();
      sel.forEach(e => { const k = e.concepto_clave, cc = S.byCode.get(k) || {};
        if (!m.has(k)) m.set(k, { clave: k, desc: e.descripcion && e.descripcion !== 'Avance Capturado' ? e.descripcion : corto(cc.descripcion, 90), unidad: cc.unidad, cant: 0, pct: 0, fotos: [] });
        const x = m.get(k); x.cant += Number(e.cantidad) || 0; x.pct = Math.max(x.pct, Number(e.avance_pct) || 0); x.fotos.push(...(e.fotos || [])); });
      m.forEach(x => { x.prev = S.ev.filter(e => e.concepto_clave === x.clave && semDe(e) < ult).sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '')).flatMap(e => e.fotos || []); });
      return { p, nombre: nombreP(p), conceptos: [...m.values()] };
    });
    const atr = hojas().filter(cc => finC(cc) && finC(cc) < corte && avanceC(cc) < 100 && !cc.fecha_fin_real).map(cc => {
      const r = S.reprog.filter(x => x.concepto_clave === cc.clave).sort((a, b) => a.creado_en.localeCompare(b.creado_en)).pop();
      return { clave: cc.clave, desc: corto(cc.descripcion, 90), accion: r ? r.motivo : '', dias: Math.round((pd(corte) - pd(finC(cc))) / DAY) };
    }).sort((a, b) => b.dias - a.dias);
    const obs = [...new Set(S.ev.filter(e => semDe(e) === w).map(e => (e.comentario || '').trim()).filter(t => t && !/^Cargado desde/i.test(t)))];
    // avance real (acumulado) y programado al corte (ponderado por importe si hay precios)
    const cd = pd(corte); let prog = null;
    if (S.programa.length) { let t = 0, pr = 0, n = 0, sum = 0;
      partidas().forEach(p => { const pp = programadoPartida(p, cd); if (pp == null) return; n++; sum += pp;
        const imp = hojas().filter(x => x.partida === p).reduce((a, x) => { const y = S.precios.get(x.clave); return a + (y && y.importe ? Number(y.importe) : 0); }, 0);
        if (imp) { t += imp; pr += imp * pp / 100; } });
      prog = t ? pr / t * 100 : (n ? sum / n : null); }
    const ini = c.inicio ? pd(c.inicio) : pd(S.obra.fecha_inicio);
    const semC = Math.floor((cd - ini) / (7 * DAY)) + 1;
    const tot = c.entrega ? Math.ceil(((pd(c.entrega) - ini) / DAY + 1) / 7) : null;
    const W = { semana: semC, corte, areas, atr, obs, avReal: avanceGeneral(), avProg: prog };
    const ciudadLarga = c.ciudadLarga || c.ciudad || '';
    const nomCorto = (c.estacion || S.obra.nombre || '').replace(/^estaci[oó]n( de servicio)?\s*/i, '');
    const obra = { estacion: c.estacion || S.obra.nombre, ciudad: c.ciudad || ciudadLarga, ciudadLarga,
      ruta: [ciudadLarga, nomCorto, 'CONSTRUCCIÓN'].filter(Boolean).join(' · ').toUpperCase(),
      cliente: S.obra.cliente, contratista: c.contratista, cp: c.cp ? (/^cp/i.test(c.cp) ? c.cp : 'CP ' + c.cp) : null, coords: c.coords || S.obra.ubicacion || null,
      fecha_inicio: c.inicio || S.obra.fecha_inicio, fecha_entrega: c.entrega || S.obra.fecha_fin_programada, fecha_fin_real: null,
      semanasTot: tot, fotosUbicacion: (c.ubicacion || []).length === 3 ? c.ubicacion : null };
    const k = S.cover && S.cover[w]; if (k) { const [id, i] = k.split(':'); const e = S.ev.find(x => x.id === id); if (e && e.fotos) obra.portada = e.fotos[+i]; }
    if (c.portada) obra.portada = c.portada;   // la portada es la foto general de la obra guardada en Datos Winstar
    const d = datosWinstar(obra, W, { clima: sem.clima.map(x => ({ fecha: x.fecha ? fmtF(x.fecha) : '', tipo: x.tipo, tiempo: x.tiempo })),
      pendientes: sem.pendientes.map(x => ({ texto: x.texto, responsable: x.responsable, fecha: x.fecha ? fmtF(x.fecha) : '' })), observaciones: sem.observaciones });
    // Gantt
    const meses = [...new Set(S.programa.map(r => String(r.mes).slice(0, 7)))].sort();
    if (meses.length) {
      const parts = partidas().filter(p => S.programa.some(r => r.partida === p)).map(p => { const m = {}; S.programa.filter(r => r.partida === p).forEach(r => m[String(r.mes).slice(0, 7)] = Number(r.pct) || 0);
        return { clave: p + '.00', nombre: nombreP(p), real: avancePartida(p), prog: programadoPartida(p, cd) || 0, mensual: m }; });
      const img = new Image(); await new Promise((ok, ko) => { img.onload = ok; img.onerror = () => ko(new Error('No se pudo dibujar el programa de obra')); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(ganttSVG(parts, meses, corte)); });
      const cv = document.createElement('canvas'); cv.width = 1400; cv.height = 1090; cv.getContext('2d').drawImage(img, 0, 0);
      d.gantt = new Uint8Array(await (await new Promise(k => cv.toBlob(k, 'image/png'))).arrayBuffer());
    }
    // fotos: se recortan al tamaño exacto de cada recuadro de la plantilla
    const cache = new Map();
    const recortarFoto = async (path, cx, cy) => {
      try { let b = cache.get(path); if (!b) { b = await bajar(path); cache.set(path, b); }
        const im = await createImageBitmap(b); const ar = cx / cy; let sw = im.width, sh = im.height, sx = 0, sy = 0;
        if (sw / sh > ar) { sw = sh * ar; sx = (im.width - sw) / 2; } else { sh = sw / ar; sy = (im.height - sh) / 2; }
        const ow = Math.min(1600, Math.round(sw)), oh = Math.round(ow / ar); const cv = document.createElement('canvas'); cv.width = ow; cv.height = oh;
        cv.getContext('2d').drawImage(im, sx, sy, sw, sh, 0, 0, ow, oh); if (im.close) im.close();
        const bl = await new Promise(k => cv.toBlob(k, 'image/jpeg', .85)); return new Uint8Array(await bl.arrayBuffer());
      } catch (e) { console.warn('foto', path, e); return null; }
    };
    const tpl = await (await bajar(c.plantilla)).arrayBuffer();
    const blob = await generarWinstar(JSZip, tpl, d, { DOMParser, XMLSerializer, recortar: recortarFoto, tipo: 'blob' });
    const nom = (obra.estacion || 'Obra').replace(/[^A-Za-z0-9ÁÉÍÓÚÑáéíóúñ ]+/g, '').trim().replace(/\s+/g, '_');
    return { blob, name: 'Reporte_Construccion_' + nom + '_S' + semC + '.pptx' };
  }
  return { formWinstar, reporteWinstar };
  }
  root.formWinstar = (w, ctx) => conApp(ctx).formWinstar(w);
  root.reporteWinstar = (w, ctx) => conApp(ctx).reporteWinstar(w);
})(window);
