/* Alta, cambios y baja de empleados. */
window.PaginaEmpleados = (function () {
  'use strict';

  const F = window.Fechas;
  const C = window.Calculos;
  const { esc, dias, plural } = window.UI;

  function pintar({ anio }) {
    const datos = window.Datos.actual;
    const areas = C.areasEnOrden(datos);
    const n = Object.keys(datos.empleados).length;
    const cabecera = `<header class="cabecera"><h1>Empleados</h1>${window.UI.selectorAnio(anio)}<span class="hueco"></span>
      <button class="btn btn-primario" data-accion="editar-empleado"${areas.length ? '' : ' disabled'}>Añadir empleado</button></header>`;
    if (!areas.length) {
      return `${cabecera}<div class="tarjeta vacio"><h2>Primero crea las áreas</h2><p>Cada empleado pertenece a un área: cocina, sala…</p>
        <a class="btn btn-primario" href="#ajustes">Ir a Ajustes</a></div>`;
    }
    if (!n) {
      return `${cabecera}<div class="tarjeta vacio"><h2>Todavía no hay empleados</h2><p>Añade el primero: solo hacen falta el nombre y el área.</p></div>`;
    }
    const fila = (e) => {
      const s = C.saldo(datos, e.id, anio);
      const activo = C.trabajaEn(e, anio);
      const fecha = (iso) => iso ? F.corta(F.aDia(iso)) : '–';
      return `<tr class="${activo ? '' : 'apagado'}"><td><strong>${esc(e.nombre)}</strong></td>
        <td data-titulo="Alta">${fecha(e.alta)}</td><td data-titulo="Baja">${fecha(e.baja)}</td>
        <td data-titulo="Le corresponden" class="num">${s.derecho}</td>
        <td data-titulo="Quedan" class="num ${s.quedan < 0 ? 'rojo' : ''}">${s.quedan}</td>
        <td class="acciones"><button class="btn btn-suave btn-chico" data-accion="editar-empleado" data-id="${esc(e.id)}" aria-label="Editar a ${esc(e.nombre)}">Editar</button>
          <button class="btn btn-peligro-suave btn-chico" data-accion="borrar-empleado" data-id="${esc(e.id)}" aria-label="Borrar a ${esc(e.nombre)}">Borrar</button></td></tr>`;
    };
    return `${cabecera}<p class="nota">${plural(n, 'empleado', 'empleados')}. Los días son los de ${anio}.</p>
      ${areas.map(a => {
        const lista = C.empleadosDe(datos, a.id);
        return lista.length ? `<section class="tarjeta lista"><h2>${esc(a.nombre)} <small>${lista.length}</small></h2>
          <table><thead><tr><th>Nombre</th><th>Alta</th><th>Baja</th><th class="num">Le corresponden</th><th class="num">Quedan</th><th></th></tr></thead>
          <tbody>${lista.map(fila).join('')}</tbody></table></section>` : '';
      }).join('')}`;
  }

  function editar(id) {
    const datos = window.Datos.actual;
    const e = datos.empleados[id] || {};
    const areas = C.areasEnOrden(datos);
    window.UI.ventana({
      titulo: id ? 'Editar empleado' : 'Añadir empleado',
      cuerpo: `
        <label class="campo">Nombre<input name="nombre" maxlength="80" autocomplete="off" value="${esc(e.nombre)}"></label>
        <label class="campo">Área<select name="areaId">${id || areas.length === 1 ? '' : '<option value="">Elige…</option>'}
          ${areas.map(a => `<option value="${esc(a.id)}"${a.id === e.areaId ? ' selected' : ''}>${esc(a.nombre)}</option>`).join('')}</select></label>
        <div class="campos-2">
          <label class="campo">Fecha de alta<input type="date" name="alta" value="${esc(e.alta)}"><small>Vacía: ya trabajaba aquí</small></label>
          <label class="campo">Fecha de baja<input type="date" name="baja" value="${esc(e.baja)}"><small>Su último día. Vacía: sigue</small></label>
        </div>
        <label class="campo">Días de vacaciones al año<input type="number" name="diasAnio" min="0" max="366" step="1" inputmode="numeric" placeholder="${datos.ajustes.diasAnio}" value="${esc(e.diasAnio)}">
          <small>Vacío: los ${datos.ajustes.diasAnio} de Ajustes. Pon los del año entero; la parte proporcional se calcula sola.</small></label>
        <div class="revision" aria-live="polite"></div>`,
      botones: `<button type="button" class="btn btn-suave" data-cerrar>Cancelar</button><button type="submit" class="btn btn-primario">Guardar</button>`,
      alAbrir(form) {
        const repasar = () => { form.querySelector('.revision').innerHTML = proporcional(leer(form).empleado); };
        form.addEventListener('input', repasar);
        repasar();
      },
      async alEnviar(form) {
        const { empleado, errores } = leer(form);
        if (errores.length) {
          form.querySelector('.revision').innerHTML = errores.map(t => `<p class="aviso aviso-error">${esc(t)}</p>`).join('');
          return false;
        }
        const nuevoId = id || window.Datos.nuevoId('emp');
        const recortes = id ? C.recortarAlContrato(window.Datos.actual, id, empleado) : {};
        const guardar = () => window.UI.intentar(() => window.Datos.cambiar({ [`empleados/${nuevoId}`]: empleado, ...recortes }), 'Empleado guardado');
        const n = Object.keys(recortes).length;
        if (!n) return guardar();
        window.UI.confirmar({
          titulo: 'Vacaciones fuera del contrato',
          texto: `${empleado.nombre} tiene ${plural(n, 'periodo', 'periodos')} de vacaciones antes del alta o después de la baja. Si sigues, esos días se quitarán.`,
          boton: 'Guardar y quitarlos',
          alAceptar: guardar
        });
        return true;
      }
    });
  }

  function leer(form) {
    const { nombre, areaId, alta, baja, diasAnio } = form.elements;
    const errores = [];
    const empleado = { nombre: nombre.value.trim(), areaId: areaId.value, alta: alta.value || null, baja: baja.value || null,
      diasAnio: diasAnio.value === '' ? null : Number(diasAnio.value) };
    if (!empleado.nombre) errores.push('Escribe el nombre.');
    if (!empleado.areaId) errores.push('Elige el área.');
    // Una fecha a medias llega vacía: hay que distinguirla de no poner nada
    if (alta.validity.badInput || baja.validity.badInput) errores.push('Hay una fecha sin terminar.');
    if (empleado.alta && empleado.baja && empleado.baja < empleado.alta) errores.push('La baja es anterior al alta.');
    if (diasAnio.validity.badInput || (empleado.diasAnio !== null &&
      (!Number.isInteger(empleado.diasAnio) || empleado.diasAnio < 0 || empleado.diasAnio > 366))) {
      errores.push('Los días al año tienen que ser un número entero, de 0 a 366.');
    }
    return { empleado, errores };
  }

  /** Los años de alta y de baja, si no son enteros, con su parte proporcional. */
  function proporcional(empleado) {
    const anios = [empleado.alta, empleado.baja].map(F.aDia).filter(d => d !== null).map(F.anioDe);
    const [primero, ultimo] = [window.Config.primerAnio, window.Config.ultimoAnio];
    return [...new Set(anios)].filter(a => a >= primero && a <= ultimo).map(anio => {
      const d = C.derecho(empleado, anio, window.Datos.actual.ajustes);
      return d.trabajados && d.trabajados < d.delAnio
        ? `<p class="nota">En ${anio} trabaja ${d.trabajados} de ${d.delAnio} días. Vacaciones que le corresponden: <strong>${dias(d.dias)}</strong>.</p>` : '';
    }).join('');
  }

  function preguntarBorrar(id) {
    const datos = window.Datos.actual;
    const e = datos.empleados[id];
    if (!e) return;
    const suyas = C.periodos(datos, id);
    window.UI.confirmar({
      titulo: `Borrar a ${e.nombre}`,
      texto: `Se borrarán el empleado y todas sus vacaciones (${plural(suyas.length, 'periodo', 'periodos')}), también las de otros años. ` +
        'No se puede deshacer. Si ha dejado de trabajar, es mejor editarlo y poner la fecha de baja.',
      boton: 'Borrar',
      alAceptar: () => window.UI.intentar(() => window.Datos.cambiar(
        Object.fromEntries([[`empleados/${id}`, null], ...suyas.map(p => [`vacaciones/${p.id}`, null])])), 'Empleado borrado')
    });
  }

  return { pintar, editar, preguntarBorrar };
})();
