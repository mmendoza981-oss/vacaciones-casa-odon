/* Los 12 meses de un empleado, con sus días marcados. Lo usan el calendario
   individual y la ficha. */
window.calendarioIndividual = function (datos, empleadoId, anio) {
  'use strict';

  const F = window.Fechas;
  const C = window.Calculos;
  const empleado = datos.empleados[empleadoId];
  const [alta, baja] = C.contrato(empleado);
  const coincidencias = C.diasConCoincidencia(datos, empleado.areaId, anio);
  const deQuien = new Map();
  C.periodosDelAnio(datos, empleadoId, anio).forEach(p => {
    for (let d = p.desdeAnio; d <= p.hastaAnio; d++) deQuien.set(d, p.id);
  });
  const hoy = F.hoy();

  return `<div class="meses">${F.MESES.map((mes, m) => {
    const primero = F.diaDe(anio, m, 1);
    const huecos = '<span></span>'.repeat(F.diaSemana(primero));
    let vacaciones = 0;
    const dias = Array.from({ length: F.diasDelMes(anio, m) }, (_, i) => {
      const d = primero + i;
      const id = deQuien.get(d);
      if (id) vacaciones++;
      const fuera = d < alta || d > baja;
      const clases = [id && 'v', id && coincidencias.has(d) && 'c', fuera && 'fuera',
        F.diaSemana(d) > 4 && 'finde', d === hoy && 'hoy'].filter(Boolean).join(' ');
      const titulo = !id ? '' : coincidencias.has(d) ? ' title="Vacaciones, con coincidencia en el área"' : ' title="Vacaciones"';
      return `<span class="${clases}"${titulo}${fuera ? '' : ` data-dia="${F.deDia(d)}"`}${id ? ` data-periodo="${id}"` : ''}>${i + 1}</span>`;
    }).join('');
    return `<section class="mes"><h4>${mes}${vacaciones ? `<small>${vacaciones}</small>` : ''}</h4>
      <div class="mes-dias"><b>L</b><b>M</b><b>X</b><b>J</b><b>V</b><b>S</b><b>D</b>${huecos}${dias}</div></section>`;
  }).join('')}</div>`;
};
