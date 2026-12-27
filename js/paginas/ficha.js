/* La ficha de un empleado, en una hoja A4 para imprimir y firmar. */
window.PaginaFicha = (function () {
  'use strict';

  const F = window.Fechas;
  const C = window.Calculos;
  const { esc, dias } = window.UI;

  function pintar({ fichaId, fichaAnio: anio }) {
    const datos = window.Datos.actual;
    const e = datos.empleados[fichaId];
    if (!e) {
      return '<div class="tarjeta vacio"><h2>Ese empleado ya no existe</h2><a class="btn btn-primario" href="#calendario">Volver al calendario</a></div>';
    }
    const s = C.saldo(datos, fichaId, anio);
    const { trabajados, delAnio } = C.derecho(e, anio, datos.ajustes);
    const periodos = C.periodosDelAnio(datos, fichaId, anio);
    const filas = periodos.map(p => `<tr><td>${F.numerica(p.desde)}</td><td>${F.numerica(p.hasta)}</td>
      <td class="num">${p.dias}${p.dias < p.hasta - p.desde + 1 ? ` <small>(de ${p.hasta - p.desde + 1}; el resto es de otro año)</small>` : ''}</td></tr>`).join('');
    const dato = (t, v) => `<div><dt>${t}</dt><dd>${v}</dd></div>`;
    return `
      <header class="cabecera no-imprimir"><h1>Ficha para firmar</h1><span class="hueco"></span>
        <a class="btn btn-suave" href="#calendario">Volver</a>
        <button class="btn btn-primario" data-accion="imprimir">Imprimir</button></header>
      <article class="ficha">
        <header><img src="assets/logo-odon.svg" alt="Casa Odon" width="107" height="68">
          <div><p>${esc(datos.ajustes.empresa)}</p><h2>Vacaciones ${anio}</h2></div></header>
        <dl class="ficha-datos">
          ${dato('Empleado', esc(e.nombre))}${dato('Área', esc((datos.areas[e.areaId] || {}).nombre))}
          ${e.alta ? dato('Fecha de alta', F.numerica(F.aDia(e.alta))) : ''}${e.baja ? dato('Fecha de baja', F.numerica(F.aDia(e.baja))) : ''}
        </dl>
        <table><thead><tr><th>Primer día</th><th>Último día</th><th class="num">Días naturales en ${anio}</th></tr></thead>
          <tbody>${filas || `<tr><td colspan="3">Sin vacaciones apuntadas en ${anio}.</td></tr>`}</tbody>
          <tfoot><tr><td colspan="2">Total</td><td class="num">${s.apuntados}</td></tr></tfoot></table>
        <p>Vacaciones que le corresponden: ${dias(s.derecho)}${trabajados < delAnio ? ` (parte proporcional a ${trabajados} de ${delAnio} días)` : ''}${s.arrastre ? ` más ${dias(s.arrastre)} de años anteriores` : ''}.
          ${s.quedan < 0 ? `Se ha pasado en <strong>${dias(-s.quedan)}</strong>.` : `Días sin asignar: <strong>${s.quedan}</strong>.`}</p>
        ${window.calendarioIndividual(datos, fichaId, anio)}
        <p class="conforme">El empleado está conforme con las vacaciones indicadas en esta ficha.</p>
        <p>Fecha: ____ / ____ / ________</p>
        <div class="firmas"><div>Firma del empleado</div><div>Firma y sello de la empresa</div></div>
      </article>`;
  }

  return { pintar };
})();
