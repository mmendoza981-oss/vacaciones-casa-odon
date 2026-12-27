/* Áreas, reglas generales y copia de seguridad. */
window.PaginaAjustes = (function () {
  'use strict';

  const C = window.Calculos;
  const { esc, plural } = window.UI;

  function pintar() {
    const datos = window.Datos.actual;
    const { empresa, diasAnio, pasanSobrantes } = datos.ajustes;
    const areas = C.areasEnOrden(datos).map(a => {
      const n = C.empleadosDe(datos, a.id).length;
      return `<tr><td><strong>${esc(a.nombre)}</strong></td><td data-titulo="Máximo a la vez" class="num">${a.maximo || 'Sin máximo'}</td>
        <td data-titulo="Empleados" class="num">${n}</td>
        <td class="acciones"><button class="btn btn-suave btn-chico" data-accion="editar-area" data-id="${esc(a.id)}" aria-label="Editar ${esc(a.nombre)}">Editar</button>
          <button class="btn btn-peligro-suave btn-chico" data-accion="borrar-area" data-id="${esc(a.id)}" aria-label="Borrar ${esc(a.nombre)}">Borrar</button></td></tr>`;
    }).join('');
    return `<header class="cabecera"><h1>Ajustes</h1></header>
      <section class="tarjeta lista"><h2>Áreas<span class="hueco"></span><button class="btn btn-primario btn-chico" data-accion="editar-area">Añadir área</button></h2>
        ${areas ? `<table><thead><tr><th>Área</th><th class="num">Máximo a la vez</th><th class="num">Empleados</th><th></th></tr></thead><tbody>${areas}</tbody></table>`
          : '<p class="nota">Todavía no hay áreas. Añade la primera: cocina, sala…</p>'}</section>
      <form class="tarjeta formulario" id="form-ajustes" novalidate><h2>Reglas</h2>
        <label class="campo">Días de vacaciones al año<input type="number" name="diasAnio" min="0" max="366" step="1" inputmode="numeric" value="${diasAnio}">
          <small>Días naturales, para quien no tenga los suyos propios. El cambio vale para todos los años, también los pasados.</small></label>
        <label class="casilla"><input type="checkbox" name="pasanSobrantes"${pasanSobrantes ? ' checked' : ''}>
          <span>Los días sobrantes pasan al año siguiente<small>Se cuentan desde ${window.Config.primerAnio}.</small></span></label>
        <label class="campo">Nombre de la empresa<input name="empresa" maxlength="80" value="${esc(empresa)}"><small>Sale en la ficha y en el Excel.</small></label>
        <p class="aviso aviso-error" id="error-ajustes" role="alert" hidden></p>
        <button class="btn btn-primario" type="submit">Guardar reglas</button></form>
      <section class="tarjeta formulario"><h2>Copia de seguridad</h2>
        <p class="nota">${window.Datos.requiereSesion ? 'Los datos están guardados en internet, en tu cuenta.'
          : 'Por ahora los datos están solo en este navegador de este aparato. Si se borran los datos del navegador, se pierden: guarda una copia de vez en cuando.'}</p>
        <div class="botones"><button class="btn btn-suave" data-accion="guardar-copia">Guardar una copia</button>
          <button class="btn btn-suave" data-accion="recuperar-copia">Recuperar una copia</button>
          <input type="file" id="archivo-copia" accept=".json,application/json" hidden></div></section>`;
  }

  async function guardarReglas(form) {
    const { diasAnio, pasanSobrantes, empresa } = form.elements;
    const n = Number(diasAnio.value);
    const error = diasAnio.value === '' || !Number.isInteger(n) || n < 0 || n > 366 ? 'Los días al año tienen que ser un número entero, de 0 a 366.'
      : !empresa.value.trim() ? 'Escribe el nombre de la empresa.' : '';
    const p = document.getElementById('error-ajustes');
    p.hidden = !error;
    p.textContent = error;
    if (error) return;
    await window.UI.intentar(() => window.Datos.cambiar({
      ajustes: { ...window.Datos.actual.ajustes, diasAnio: n, pasanSobrantes: pasanSobrantes.checked, empresa: empresa.value.trim() }
    }), 'Reglas guardadas');
  }

  function editarArea(id) {
    const datos = window.Datos.actual;
    const a = datos.areas[id] || {};
    window.UI.ventana({
      titulo: id ? 'Editar área' : 'Añadir área',
      cuerpo: `<label class="campo">Nombre<input name="nombre" maxlength="40" autocomplete="off" value="${esc(a.nombre)}"></label>
        <label class="campo">Máximo de personas de vacaciones a la vez
          <input type="number" name="maximo" min="1" max="99" step="1" inputmode="numeric" value="${esc(a.maximo)}"><small>Vacío: sin máximo, nunca avisa.</small></label>
        <div class="revision" aria-live="polite"></div>`,
      botones: `<button type="button" class="btn btn-suave" data-cerrar>Cancelar</button><button type="submit" class="btn btn-primario">Guardar</button>`,
      async alEnviar(form) {
        const nombre = form.elements.nombre.value.trim();
        const { value, validity } = form.elements.maximo;
        const maximo = value === '' ? null : Number(value);
        const errores = [];
        if (!nombre) errores.push('Escribe el nombre.');
        const igual = (x) => x.toLocaleLowerCase('es');
        if (Object.entries(datos.areas).some(([i, x]) => i !== id && igual(x.nombre) === igual(nombre))) errores.push('Ya hay un área con ese nombre.');
        if (validity.badInput || (maximo !== null && (!Number.isInteger(maximo) || maximo < 1))) errores.push('El máximo tiene que ser un número entero, de 1 en adelante.');
        if (errores.length) {
          form.querySelector('.revision').innerHTML = errores.map(t => `<p class="aviso aviso-error">${esc(t)}</p>`).join('');
          return false;
        }
        const orden = a.orden || Math.max(0, ...Object.values(datos.areas).map(x => x.orden || 0)) + 1;
        return window.UI.intentar(() => window.Datos.cambiar({ [`areas/${id || window.Datos.nuevoId('area')}`]: { nombre, maximo, orden } }), 'Área guardada');
      }
    });
  }

  function borrarArea(id) {
    const datos = window.Datos.actual;
    const n = C.empleadosDe(datos, id).length;
    if (n) {
      window.UI.avisar(`En ${datos.areas[id].nombre} hay ${plural(n, 'empleado', 'empleados')}. Pásalos antes a otra área.`, 'mal');
      return;
    }
    window.UI.confirmar({ titulo: 'Borrar área', texto: `Se borrará el área ${datos.areas[id].nombre}.`, boton: 'Borrar',
      alAceptar: () => window.UI.intentar(() => window.Datos.cambiar({ [`areas/${id}`]: null }), 'Área borrada') });
  }

  function guardarCopia() {
    const hoy = window.Fechas.deDia(window.Fechas.hoy());
    window.UI.descargar(new Blob([window.Datos.copia()], { type: 'application/json' }), `vacaciones-copia-${hoy}.json`);
  }

  async function recuperarCopia(archivo) {
    const texto = await archivo.text();
    window.UI.confirmar({ titulo: 'Recuperar copia', boton: 'Sustituir todo',
      texto: `Todo lo que hay ahora se sustituirá por lo que contiene «${archivo.name}».`,
      alAceptar: () => window.UI.intentar(async () => window.Datos.restaurar(texto), 'Copia recuperada') });
  }

  return { pintar, guardarReglas, editarArea, borrarArea, guardarCopia, recuperarCopia };
})();
