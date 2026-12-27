/* Arranque, cambio de página y reparto de pulsaciones. */
window.App = (function () {
  'use strict';

  const { Config, Datos, UI, Fechas: F } = window;
  const paginas = { calendario: window.PaginaCalendario, empleados: window.PaginaEmpleados,
    ajustes: window.PaginaAjustes, ficha: window.PaginaFicha };
  const contenido = document.getElementById('contenido');
  const estado = {
    anio: Math.min(Config.ultimoAnio, Math.max(Config.primerAnio, new Date().getFullYear())),
    empleadoId: null
  };

  function pintar() {
    const [nombre, id, anio] = location.hash.slice(1).split('/');
    const actual = paginas[nombre] ? nombre : 'calendario';
    estado.fichaId = id;
    estado.fichaAnio = Number(anio) || estado.anio;

    // Al volver a pintar, el foco se queda en el mismo botón
    const foco = contenido.contains(document.activeElement) ? { ...document.activeElement.dataset } : {};
    const aviso = Datos.hayEjemplos() && actual !== 'ficha'
      ? `<div class="aviso aviso-ojo ejemplo"><span>Estás viendo <strong>empleados inventados</strong>, para probar.</span>
          <button class="btn btn-suave btn-chico" data-accion="quitar-ejemplos">Quitarlos y empezar</button></div>` : '';
    const prueba = Config.esPrueba && actual !== 'ficha'
      ? `<div class="aviso aviso-ojo"><span><strong>Versión de prueba.</strong> No pongas nombres ni datos reales.
          Lo que apuntes se queda en este aparato: los demás no lo ven.</span></div>` : '';
    contenido.innerHTML = prueba + aviso + paginas[actual].pintar(estado);
    if (foco.accion) {
      const mismo = [...contenido.querySelectorAll(`[data-accion="${foco.accion}"]`)]
        .find(x => x.dataset.id === foco.id && x.dataset.paso === foco.paso);
      if (mismo) mismo.focus({ preventScroll: true });
    }

    document.querySelectorAll('.menu a').forEach(a => {
      if (a.dataset.pagina === (actual === 'ficha' ? 'calendario' : actual)) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    document.title = actual === 'ficha' && Datos.actual.empleados[id]
      ? `Vacaciones ${estado.fichaAnio} - ${Datos.actual.empleados[id].nombre}` : 'Vacaciones Casa Odon';
  }

  const irAlDetalle = () => {
    const d = document.getElementById('detalle');
    if (!d) return;
    const suave = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    d.scrollIntoView({ behavior: suave ? 'smooth' : 'auto', block: 'start' });
    d.focus({ preventScroll: true });
  };

  /** Después de guardar: enseña al empleado, en un año en que salga ese periodo. */
  function mostrarEmpleado(id, { inicio, fin }) {
    const [desde, hasta] = [inicio, fin].map(x => F.anioDe(F.aDia(x)));
    if (estado.anio < desde || estado.anio > hasta) estado.anio = desde;
    estado.empleadoId = id;
    pintar();
  }

  const acciones = {
    anio(el) { estado.anio += Number(el.dataset.paso); pintar(); },
    elegir(el) { estado.empleadoId = el.dataset.id; pintar(); irAlDetalle(); },
    'cerrar-detalle'() {
      const id = estado.empleadoId;
      estado.empleadoId = null;
      pintar();
      const fila = [...contenido.querySelectorAll('.fila')].find(x => x.dataset.id === id);
      if (fila) { fila.focus({ preventScroll: true }); fila.scrollIntoView({ block: 'center' }); }
    },
    apuntar(el) { window.Vacaciones.abrir({ empleadoId: el.dataset.id || '' }); },
    'editar-vacaciones'(el) { window.Vacaciones.editar(el.dataset.id); },
    'borrar-vacaciones'(el) { window.Vacaciones.preguntarBorrar(el.dataset.id); },
    'editar-empleado'(el) { window.PaginaEmpleados.editar(el.dataset.id); },
    'borrar-empleado'(el) { window.PaginaEmpleados.preguntarBorrar(el.dataset.id); },
    'editar-area'(el) { window.PaginaAjustes.editarArea(el.dataset.id); },
    'borrar-area'(el) { window.PaginaAjustes.borrarArea(el.dataset.id); },
    'guardar-copia'() { window.PaginaAjustes.guardarCopia(); },
    'recuperar-copia'() { document.getElementById('archivo-copia').click(); },
    excel() {
      UI.intentar(async () => UI.descargar(window.ExcelVacaciones.crear(Datos.actual, estado.anio), `Vacaciones ${estado.anio}.xlsx`), 'Excel descargado');
    },
    imprimir() { window.print(); },
    salir() { Datos.salir(); },
    'quitar-ejemplos'() {
      UI.confirmar({ titulo: 'Quitar los empleados inventados', boton: 'Quitarlos',
        texto: 'Se borrarán los empleados inventados y sus vacaciones. Se quedan las áreas, que puedes cambiar en Ajustes, y lo que hayas añadido tú.',
        alAceptar: () => UI.intentar(() => Datos.quitarEjemplos(), 'Listo: ya puedes añadir a tus empleados') });
    }
  };

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-accion]');
    if (el) { acciones[el.dataset.accion](el); return; }
    const dia = e.target.closest('.detalle [data-dia]');
    if (!dia) return;
    if (dia.dataset.periodo) window.Vacaciones.editar(dia.dataset.periodo);
    else window.Vacaciones.abrir({ empleadoId: estado.empleadoId, inicio: dia.dataset.dia });
  });
  contenido.addEventListener('submit', e => {
    if (e.target.id !== 'form-ajustes') return;
    e.preventDefault();
    window.PaginaAjustes.guardarReglas(e.target);
  });
  contenido.addEventListener('change', e => {
    if (e.target.id !== 'archivo-copia' || !e.target.files[0]) return;
    window.PaginaAjustes.recuperarCopia(e.target.files[0]);
    e.target.value = '';
  });
  window.addEventListener('hashchange', () => { pintar(); window.scrollTo(0, 0); });

  function fallo(error) {
    document.getElementById('app').hidden = false;
    contenido.innerHTML = `<div class="tarjeta vacio"><h2>No se han podido abrir los datos</h2><p>${UI.esc(error.message)}</p></div>`;
  }

  function abrirDatos() {
    document.getElementById('acceso').hidden = true;
    Datos.escuchar(() => {
      // La primera vez, sin nada guardado, se enseñan datos inventados
      if (Datos.vacio && !Datos.requiereSesion) {
        Datos.cambiar(window.datosDeEjemplo()).catch(fallo);
        return;
      }
      document.getElementById('app').hidden = false;
      pintar();
    }, fallo);
  }

  document.getElementById('form-acceso').addEventListener('submit', async e => {
    e.preventDefault();
    const { correo, clave } = e.target.elements;
    const p = document.getElementById('error-acceso');
    p.hidden = true;
    try {
      await Datos.entrar(correo.value.trim(), clave.value);
      e.target.reset();
    } catch (error) {
      p.textContent = error.message;
      p.hidden = false;
    }
  });

  async function arrancar() {
    document.getElementById('version').textContent = `versión ${Config.version}`;
    await Datos.iniciar(Config.firebase ? await window.crearAlmacenFirebase(Config.firebase) : window.crearAlmacenLocal());
    if (!Datos.requiereSesion) { abrirDatos(); return; }
    Datos.alCambiarSesion(usuario => {
      document.getElementById('sesion').hidden = !usuario;
      document.getElementById('correo-sesion').textContent = usuario ? usuario.correo : '';
      if (usuario) { abrirDatos(); return; }
      Datos.dejarDeEscuchar();
      document.querySelectorAll('dialog').forEach(d => d.close());
      contenido.innerHTML = '';
      document.getElementById('app').hidden = true;
      document.getElementById('acceso').hidden = false;
    });
  }

  arrancar().catch(fallo);
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});

  return { mostrarEmpleado };
})();
