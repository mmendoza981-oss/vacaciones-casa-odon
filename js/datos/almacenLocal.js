/* Almacén que guarda en este navegador.

   Todos los almacenes tienen la misma forma, y solo js/datos/datos.js los usa:
     requiereSesion       true si hay que entrar con correo y contraseña
     alCambiarSesion(cb)  avisa con el usuario ({correo}) o con null
     entrar(correo, clave), salir()
     escuchar(cb, alFallar)  da los datos ahora y cada vez que cambien;
                             devuelve una función para dejar de escuchar
     cambiar(cambios)     { 'empleados/abc': {...}, 'vacaciones/xyz': null }
                          guarda todo o nada; null borra */
window.crearAlmacenLocal = function (clave, caja) {
  'use strict';

  clave = clave || 'vacaciones-odon';
  caja = caja || window.localStorage;

  const oyentes = new Set();

  function leer() {
    const texto = caja.getItem(clave);
    if (!texto) return null;
    try {
      return JSON.parse(texto);
    } catch (e) {
      throw new Error('Los datos guardados en este navegador están dañados.');
    }
  }

  function repartir() {
    oyentes.forEach(({ cb, alFallar }) => {
      let datos;
      try { datos = leer(); } catch (e) { alFallar(e); return; }
      cb(datos);
    });
  }

  // Otra pestaña ha guardado algo
  window.addEventListener('storage', e => { if (e.key === clave || e.key === null) repartir(); });

  return {
    requiereSesion: false,
    alCambiarSesion() {},
    async entrar() {},
    async salir() {},

    escuchar(cb, alFallar) {
      const oyente = { cb, alFallar };
      oyentes.add(oyente);
      try { cb(leer()); } catch (e) { alFallar(e); }
      return () => oyentes.delete(oyente);
    },

    async cambiar(cambios) {
      // Se vuelve a leer por si otra pestaña ha guardado entre medias
      const datos = leer() || {};
      Object.entries(cambios).forEach(([ruta, valor]) => {
        const partes = ruta.split('/');
        const ultima = partes.pop();
        const sitio = partes.reduce((o, p) => (o[p] = o[p] || {}), datos);
        if (valor === null) delete sitio[ultima];
        else sitio[ultima] = valor;
      });
      try {
        caja.setItem(clave, JSON.stringify(datos));
      } catch (e) {
        throw new Error('El navegador no ha dejado guardar los datos.');
      }
      repartir();
    }
  };
};
