/* Piezas de pantalla que usan todas las páginas. */
window.UI = (function () {
  'use strict';

  /** Todo texto que venga de los datos pasa por aquí antes de ir al HTML. */
  const esc = (v) => String(v === null || v === undefined ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  const plural = (n, uno, varios) => `${n} ${Math.abs(n) === 1 ? uno : varios}`;
  const dias = (n) => plural(n, 'día', 'días');

  function avisar(texto, tipo = 'bien') {
    const div = document.createElement('div');
    div.className = `flotante flotante-${tipo}`;
    div.textContent = texto;
    document.getElementById('avisos').replaceChildren(div); // solo el último
    setTimeout(() => div.remove(), tipo === 'mal' ? 8000 : 3500);
  }

  /** Hace algo que puede fallar y, si falla, lo dice. */
  async function intentar(fn, hecho) {
    try {
      await fn();
      if (hecho) avisar(hecho);
      return true;
    } catch (e) {
      avisar(e.message, 'mal');
      return false;
    }
  }

  /**
   * Una ventana con un formulario.
   * @param {object} v - { titulo, cuerpo (HTML), botones (HTML), alAbrir(form, cerrar),
   *   alEnviar(form): devuelve false para que no se cierre }
   */
  function ventana({ titulo, cuerpo, botones, alAbrir, alEnviar }) {
    const d = document.createElement('dialog');
    d.className = 'ventana';
    d.innerHTML = `<form method="dialog" novalidate>
      <header><h2>${esc(titulo)}</h2><button type="button" class="cerrar" data-cerrar aria-label="Cerrar">×</button></header>
      <div class="ventana-cuerpo">${cuerpo}</div>
      <footer>${botones}</footer></form>`;
    const form = d.querySelector('form');
    // Se quita al momento; el evento es para cuando se cierra con Escape
    const cerrar = () => { d.close(); d.remove(); };
    d.addEventListener('close', () => d.remove());
    d.addEventListener('click', e => { if (e.target.closest('[data-cerrar]')) cerrar(); });
    let ocupado = false;
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (ocupado) return; // un doble clic no guarda dos veces
      ocupado = true;
      try { if (await alEnviar(form) !== false) cerrar(); } finally { ocupado = false; }
    });
    document.body.appendChild(d);
    d.showModal();
    if (alAbrir) alAbrir(form, cerrar);
  }

  /** Pregunta antes de algo que no se puede deshacer. */
  function confirmar({ titulo, texto, boton, alAceptar }) {
    ventana({
      titulo,
      cuerpo: `<p>${esc(texto)}</p>`,
      botones: `<button type="button" class="btn btn-suave" data-cerrar>Cancelar</button>
        <button type="submit" class="btn btn-peligro">${esc(boton)}</button>`,
      alEnviar: alAceptar
    });
  }

  function descargar(blob, nombre) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }

  /** <option> de los empleados, agrupados por área. */
  function opcionesEmpleados(datos, elegido) {
    const C = window.Calculos;
    return C.areasEnOrden(datos).map(a => {
      const opciones = C.empleadosDe(datos, a.id).map(e =>
        `<option value="${esc(e.id)}"${e.id === elegido ? ' selected' : ''}>${esc(e.nombre)}${e.baja ? ' (con baja)' : ''}</option>`).join('');
      return opciones && `<optgroup label="${esc(a.nombre)}">${opciones}</optgroup>`;
    }).join('');
  }

  const selectorAnio = (anio) => `<div class="anio" role="group" aria-label="Año">
    <button class="btn btn-suave" data-accion="anio" data-paso="-1" aria-label="Año anterior"${anio <= window.Config.primerAnio ? ' disabled' : ''}>‹</button>
    <strong aria-live="polite">${anio}</strong>
    <button class="btn btn-suave" data-accion="anio" data-paso="1" aria-label="Año siguiente"${anio >= window.Config.ultimoAnio ? ' disabled' : ''}>›</button></div>`;

  return { esc, plural, dias, avisar, intentar, ventana, confirmar, descargar, opcionesEmpleados, selectorAnio };
})();
