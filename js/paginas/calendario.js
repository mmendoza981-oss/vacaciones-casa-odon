/* Pantalla principal: el año entero de todos y, debajo, el del empleado elegido. */
window.PaginaCalendario = (function () {
  'use strict';

  const F = window.Fechas;
  const C = window.Calculos;
  const { esc, dias, plural } = window.UI;

  function pintar({ anio, empleadoId }) {
    const datos = window.Datos.actual;
    const c = C.cuadrante(datos, anio);
    const elegido = datos.empleados[empleadoId] && C.trabajaEn(datos.empleados[empleadoId], anio) ? empleadoId : null;
    return `
      <header class="cabecera">
        <h1>Calendario</h1>${window.UI.selectorAnio(anio)}<span class="hueco"></span>
        <button class="btn btn-suave" data-accion="excel">Exportar a Excel</button>
        <button class="btn btn-primario" data-accion="apuntar">Apuntar vacaciones</button>
      </header>
      <section class="cifras" aria-label="Resumen de ${anio}">
        ${cifra(c.apuntados, 'Días ya asignados')}
        ${cifra(c.porAsignar, 'Días por asignar')}
        ${cifra(c.coincidencias.size, 'Días con coincidencias', c.coincidencias.size ? 'ojo' : '')}
      </section>
      ${c.areas.length ? tabla(c, elegido) : vacio(datos, anio)}
      ${elegido ? detalle(datos, elegido, anio) : ''}`;
  }

  const cifra = (n, texto, clase = '') =>
    `<div class="tarjeta cifra ${clase}"><strong>${n.toLocaleString('es-ES')}</strong><span>${texto}</span></div>`;

  function vacio(datos, anio) {
    const hayGente = Object.keys(datos.empleados).length;
    return `<div class="tarjeta vacio"><h2>${hayGente ? `Nadie trabaja en ${anio}` : 'Todavía no hay empleados'}</h2>
      <p>${hayGente ? 'Revisa las fechas de alta y de baja.' : 'Da de alta a tus empleados para empezar a apuntar vacaciones.'}</p>
      <a class="btn btn-primario" href="#empleados">Ir a Empleados</a></div>`;
  }

  function tabla(c, elegido) {
    const total = F.diasDelAnio(c.anio);
    const primero = F.primerDia(c.anio);
    const pc = (n) => `${(n / total * 100).toFixed(3)}%`;
    const tramo = (desde, hasta, clase, titulo) =>
      `<i class="${clase}" style="left:${pc(desde - primero)};width:${pc(hasta - desde + 1)}"${titulo ? ` title="${esc(titulo)}"` : ''}></i>`;

    // Una raya al empezar cada mes, menos enero
    const rayas = F.MESES.slice(1).map((_, i) => {
      const x = pc(F.diaDe(c.anio, i + 1, 1) - primero);
      return `transparent calc(${x} - 1px),var(--border-color) calc(${x} - 1px),var(--border-color) ${x},transparent ${x}`;
    }).join(',');
    const columnas = F.MESES.map((_, m) => `${F.diasDelMes(c.anio, m)}fr`).join(' ');
    const hoy = F.hoy();
    const rayaHoy = F.anioDe(hoy) === c.anio ? `<i class="hoy" style="left:${pc(hoy - primero + 0.5)}"></i>` : '';

    const fila = (area) => (e) => {
      const barras = e.periodos.map(p => {
        const naranjas = [];
        for (let d = p.desdeAnio; d <= p.hastaAnio; d++) if (area.coincidencias.has(d)) naranjas.push(d);
        return tramo(p.desdeAnio, p.hastaAnio, 'barra', `${e.nombre}: ${F.tramo(p.desde, p.hasta)} (${dias(p.hasta - p.desde + 1)})`) +
          F.agrupar(naranjas).map(([a, b]) => tramo(a, b, 'barra naranja', `Coincidencia en ${area.nombre}: ${F.tramo(a, b)}`)).join('');
      }).join('');
      const { quedan } = e.saldo;
      return `<button class="fila${e.id === elegido ? ' elegida' : ''}" data-accion="elegir" data-id="${esc(e.id)}" aria-expanded="${e.id === elegido}"
          aria-label="${esc(e.nombre)}: ${plural(e.periodos.length, 'periodo', 'periodos')}, ${quedan < 0 ? `${dias(-quedan)} de más` : `quedan ${dias(quedan)}`}">
        <span class="nombre">${esc(e.nombre)}</span>
        <span class="pista">${barras}${rayaHoy}</span>
        <span class="quedan${quedan < 0 ? ' rojo' : quedan === 0 ? ' cero' : ''}">${quedan}</span></button>`;
    };
    const grupo = (area) => `<div class="grupo">
      <div class="grupo-titulo"><strong>${esc(area.nombre)}</strong>
        <span>${area.maximo ? `máximo ${area.maximo} a la vez` : 'sin máximo'}</span>
        ${area.coincidencias.size ? `<span class="etiqueta-ojo">${dias(area.coincidencias.size)} con coincidencia</span>` : ''}</div>
      ${area.empleados.map(fila(area)).join('')}</div>`;

    return `<section class="tarjeta anual" style="--rayas:linear-gradient(to right,${rayas})">
      <div class="fila-meses"><span class="nombre">Empleado</span>
        <span class="nombres-mes" style="grid-template-columns:${columnas}">${F.MESES.map(m => `<span><abbr title="${m}">${m[0]}<em>${m.slice(1, 3)}</em></abbr></span>`).join('')}</span>
        <span class="quedan">Quedan</span></div>
      ${c.areas.map(grupo).join('')}
      <p class="leyenda"><span><i class="muestra"></i>Vacaciones</span><span><i class="muestra naranja"></i>Faltan más personas del área de las permitidas</span></p>
    </section>`;
  }

  function detalle(datos, id, anio) {
    const e = datos.empleados[id];
    const s = C.saldo(datos, id, anio);
    const { trabajados, delAnio } = C.derecho(e, anio, datos.ajustes);
    const periodos = C.periodosDelAnio(datos, id, anio);
    const lista = periodos.map(p => {
      const enteros = p.hasta - p.desde + 1;
      return `<li><span><strong>${F.corta(p.desde)}${p.hasta > p.desde ? ` – ${F.corta(p.hasta)}` : ''}</strong>
          <small>${dias(p.dias)}${p.dias < enteros ? ` en ${anio} (${enteros} en total)` : ''}</small></span>
        <button class="btn btn-suave btn-chico" data-accion="editar-vacaciones" data-id="${p.id}" aria-label="Editar, ${F.corta(p.desde)}">Editar</button>
        <button class="btn btn-peligro-suave btn-chico" data-accion="borrar-vacaciones" data-id="${p.id}" aria-label="Borrar, ${F.corta(p.desde)}">Borrar</button></li>`;
    }).join('');
    return `<section class="tarjeta detalle" id="detalle" tabindex="-1" aria-label="Vacaciones de ${esc(e.nombre)}">
      <header><div><h2>${esc(e.nombre)}</h2><p>${esc((datos.areas[e.areaId] || {}).nombre)} · ${anio}</p></div><span class="hueco"></span>
        <a class="btn btn-suave" href="#ficha/${esc(id)}/${anio}">Ficha para firmar</a>
        <button class="btn btn-primario" data-accion="apuntar" data-id="${esc(id)}">Apuntar vacaciones</button>
        <button class="btn btn-suave" data-accion="cerrar-detalle">Cerrar</button></header>
      <dl class="saldo">
        <div><dt>Le corresponden</dt><dd>${s.derecho}</dd>${trabajados < delAnio ? `<small>por ${trabajados} de ${delAnio} días</small>` : ''}</div>
        ${datos.ajustes.pasanSobrantes ? `<div><dt>De años anteriores</dt><dd>${s.arrastre}</dd></div>` : ''}
        <div><dt>Apuntados</dt><dd>${s.apuntados}</dd></div>
        <div class="destacado"><dt>${s.quedan < 0 ? 'Se ha pasado' : 'Le quedan'}</dt><dd class="${s.quedan < 0 ? 'rojo' : ''}">${Math.abs(s.quedan)}</dd></div>
      </dl>
      <ul class="periodos">${lista || `<li class="nota">Sin vacaciones apuntadas en ${anio}.</li>`}</ul>
      ${window.calendarioIndividual(datos, id, anio)}
      <p class="nota">Pulsa un día libre para apuntar vacaciones desde esa fecha, o un día marcado para cambiarlas.</p>
    </section>`;
  }

  return { pintar };
})();
