/* La única puerta a los datos. Las pantallas leen Datos.actual y guardan con
   Datos.cambiar; ninguna sabe si detrás está el navegador o Firebase. */
window.Datos = (function () {
  'use strict';

  const AJUSTES = { empresa: 'RESTAURANTE ODON, S.L.', diasAnio: 30, pasanSobrantes: false };
  const COLECCIONES = ['areas', 'empleados', 'vacaciones'];

  let almacen = null;
  let soltar = null;

  const api = {
    /** Lo guardado, siempre con todas sus partes. */
    actual: completar(null),
    vacio: true,

    async iniciar(nuevoAlmacen) {
      almacen = nuevoAlmacen;
      api.requiereSesion = almacen.requiereSesion;
    },

    alCambiarSesion: (cb) => almacen.alCambiarSesion(cb),
    entrar: (correo, clave) => almacen.entrar(correo, clave),
    salir: () => almacen.salir(),

    escuchar(cb, alFallar) {
      if (soltar) soltar();
      soltar = almacen.escuchar(leido => {
        api.vacio = !leido;
        api.actual = completar(leido);
        cb();
      }, alFallar);
    },

    dejarDeEscuchar() {
      if (soltar) soltar();
      soltar = null;
      api.vacio = true;
      api.actual = completar(null);
    },

    /** { 'empleados/abc': {...}, 'vacaciones/xyz': null }: todo o nada. */
    cambiar: (cambios) => almacen.cambiar(cambios),

    /** Identificador propio y fijo: no depende del nombre ni del área. */
    nuevoId(prefijo) {
      const n = crypto.getRandomValues(new Uint8Array(8));
      return `${prefijo}_${[...n].map(b => b.toString(16).padStart(2, '0')).join('')}`;
    },

    hayEjemplos: () => COLECCIONES.slice(1).some(c => Object.values(api.actual[c]).some(x => x.ejemplo)),

    /** Quita los empleados inventados y sus vacaciones; las áreas se quedan. */
    quitarEjemplos() {
      const { empleados, vacaciones } = api.actual;
      const cambios = {};
      Object.entries(empleados).forEach(([id, e]) => { if (e.ejemplo) cambios[`empleados/${id}`] = null; });
      Object.entries(vacaciones).forEach(([id, v]) => {
        if (v.ejemplo || `empleados/${v.empleadoId}` in cambios) cambios[`vacaciones/${id}`] = null;
      });
      return api.cambiar(cambios);
    },

    copia: () => JSON.stringify({ app: 'vacaciones', version: 1, datos: api.actual }, null, 2),

    /** Sustituye todo por una copia de seguridad. */
    restaurar: (texto) => api.cambiar(validarCopia(texto))
  };

  function completar(leido) {
    const d = leido || {};
    return {
      ajustes: { ...AJUSTES, ...d.ajustes },
      areas: d.areas || {},
      empleados: d.empleados || {},
      vacaciones: d.vacaciones || {}
    };
  }

  /** Comprueba el archivo entero antes de tocar lo que hay guardado. */
  function validarCopia(texto) {
    const mal = (motivo) => new Error(`Ese archivo no es una copia válida (${motivo}). No se ha cambiado nada.`);
    let copia;
    try { copia = JSON.parse(texto); } catch (e) { throw mal('no se puede leer'); }
    if (!copia || copia.app !== 'vacaciones' || !copia.datos) throw mal('no es de esta app');

    const { ajustes, areas, empleados, vacaciones } = completar(copia.datos);
    const F = window.Fechas;
    const texto_ = (v) => typeof v === 'string' && v.trim() !== '';
    const fechaOpcional = (v) => !v || F.aDia(v) !== null;
    const objetos = (o) => typeof o === 'object' && !Array.isArray(o) &&
      Object.entries(o).every(([id, v]) => /^[\w-]+$/.test(id) && v && typeof v === 'object');

    if (![areas, empleados, vacaciones].every(objetos)) throw mal('le faltan partes');
    if (!Number.isInteger(ajustes.diasAnio) || !texto_(ajustes.empresa)) throw mal('ajustes');
    if (!Object.values(areas).every(a => texto_(a.nombre) && (!a.maximo || Number.isInteger(a.maximo)))) throw mal('áreas');
    if (!Object.values(empleados).every(e => texto_(e.nombre) && areas[e.areaId] && fechaOpcional(e.alta) &&
      fechaOpcional(e.baja) && (e.diasAnio == null || Number.isInteger(e.diasAnio)))) throw mal('empleados');
    if (!Object.values(vacaciones).every(v => empleados[v.empleadoId] && F.aDia(v.inicio) !== null &&
      F.aDia(v.fin) !== null && v.inicio <= v.fin)) throw mal('vacaciones');
    return { ajustes, areas, empleados, vacaciones };
  }

  return api;
})();
