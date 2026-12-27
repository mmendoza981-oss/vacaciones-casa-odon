/* La ventana de apuntar y editar vacaciones. */
window.Vacaciones = (function () {
  'use strict';

  const { esc, dias } = window.UI;

  /** @param {object} v - { id, empleadoId, inicio, fin }; sin id, son nuevas */
  function abrir(v) {
    const datos = window.Datos.actual;
    const { primerAnio, ultimoAnio } = window.Config;
    const limites = `min="${primerAnio}-01-01" max="${ultimoAnio}-12-31"`;
    window.UI.ventana({
      titulo: v.id ? 'Editar vacaciones' : 'Apuntar vacaciones',
      cuerpo: `
        <label class="campo">Empleado
          <select name="empleadoId"><option value="">Elige…</option>${window.UI.opcionesEmpleados(datos, v.empleadoId)}</select></label>
        <div class="campos-2">
          <label class="campo">Primer día<input type="date" name="inicio" ${limites} value="${esc(v.inicio)}"></label>
          <label class="campo">Último día<input type="date" name="fin" ${limites} value="${esc(v.fin)}"></label>
        </div>
        <p class="nota">Se cuentan todos los días seguidos, también el primero, el último y los fines de semana.</p>
        <div class="revision" aria-live="polite"></div>`,
      botones: `${v.id ? '<button type="button" class="btn btn-peligro-suave" data-borrar>Borrar</button>' : ''}
        <span class="hueco"></span>
        <button type="button" class="btn btn-suave" data-cerrar>Cancelar</button>
        <button type="submit" class="btn btn-primario">Guardar</button>`,
      alAbrir(form, cerrar) {
        const { inicio, fin } = form.elements;
        const repasar = () => pintarRevision(form, v.id, false);
        form.addEventListener('input', repasar);
        // El calendario del último día se abre ya por el primero
        const ajustar = () => { fin.min = inicio.value || `${primerAnio}-01-01`; };
        inicio.addEventListener('change', ajustar);
        ajustar();
        repasar();
        const borrar = form.querySelector('[data-borrar]');
        if (borrar) borrar.addEventListener('click', () => { cerrar(); preguntarBorrar(v.id); });
      },
      async alEnviar(form) {
        const r = pintarRevision(form, v.id, true);
        if (r.errores.length) return false;
        const nuevas = leer(form);
        const bien = await window.UI.intentar(
          () => window.Datos.cambiar({ [`vacaciones/${v.id || window.Datos.nuevoId('vac')}`]: nuevas }),
          `Guardado: ${dias(r.dias)} de vacaciones`);
        if (bien) window.App.mostrarEmpleado(nuevas.empleadoId, nuevas);
        return bien;
      }
    });
  }

  function leer(form) {
    const { empleadoId, inicio, fin } = form.elements;
    return { empleadoId: empleadoId.value, inicio: inicio.value, fin: fin.value };
  }

  /** Enseña los días, el saldo y los avisos según se rellena. */
  function pintarRevision(form, id, alGuardar) {
    const valores = leer(form);
    const r = window.Calculos.revisar(window.Datos.actual, { id, ...valores });
    // Mientras se rellena no se riñe por lo que falta
    const completo = valores.empleadoId && valores.inicio && valores.fin;
    const errores = completo || alGuardar ? r.errores : [];
    const saldos = r.saldos.map(s => `<li>${r.saldos.length > 1 ? `En ${s.anio}, ` : ''}${s.quedan < 0 ? `se pasaría en <strong class="rojo">${dias(-s.quedan)}</strong>` : `quedarían <strong>${s.quedan}</strong> de ${dias(s.disponibles)}`}</li>`).join('');
    form.querySelector('.revision').innerHTML =
      (r.dias && !errores.length ? `<div class="cuenta"><strong>${dias(r.dias)}</strong><ul>${saldos}</ul></div>` : '') +
      errores.map(t => `<p class="aviso aviso-error">${esc(t)}</p>`).join('') +
      (errores.length ? '' : r.avisos.map(t => `<p class="aviso aviso-ojo">${esc(t)}</p>`).join(''));
    form.querySelector('[type=submit]').textContent = !errores.length && r.avisos.length ? 'Guardar de todas formas' : 'Guardar';
    return r;
  }

  function preguntarBorrar(id) {
    const { vacaciones, empleados } = window.Datos.actual;
    const v = vacaciones[id];
    if (!v) return;
    const F = window.Fechas;
    window.UI.confirmar({
      titulo: 'Borrar vacaciones',
      texto: `Se borrarán las vacaciones de ${empleados[v.empleadoId].nombre} ${F.tramo(F.aDia(v.inicio), F.aDia(v.fin))}.`,
      boton: 'Borrar',
      alAceptar: () => window.UI.intentar(() => window.Datos.cambiar({ [`vacaciones/${id}`]: null }), 'Vacaciones borradas')
    });
  }

  function editar(id) {
    const v = window.Datos.actual.vacaciones[id];
    if (v) abrir({ id, ...v });
  }

  return { abrir, editar, preguntarBorrar };
})();
