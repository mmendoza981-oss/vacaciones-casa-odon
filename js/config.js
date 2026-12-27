/* Configuración general de la app. */
window.Config = {
  version: '0.1.2',
  primerAnio: 2027,
  ultimoAnio: 2060,

  /* La web de prueba, abierta a cualquiera que tenga el enlace */
  esPrueba: location.hostname.endsWith('.github.io'),

  /* Mientras sea null, los datos se guardan solo en este navegador.
     Al rellenarlo con los datos de un proyecto de Firebase (ver
     docs/FIREBASE.md) la app pide correo y contraseña y guarda allí. */
  firebase: null
};
