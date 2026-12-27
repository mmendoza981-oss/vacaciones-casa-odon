/* Almacén en Firebase, con inicio de sesión. Misma forma que almacenLocal.js.
   No se usa mientras Config.firebase sea null. Ver docs/FIREBASE.md. */
window.crearAlmacenFirebase = async function (config) {
  'use strict';

  const VERSION = '10.7.1';
  const RAIZ = 'vacaciones';

  const cargar = (nombre) => new Promise((bien, mal) => {
    const s = document.createElement('script');
    s.src = `https://www.gstatic.com/firebasejs/${VERSION}/firebase-${nombre}-compat.js`;
    s.onload = bien;
    s.onerror = () => mal(new Error('No se ha podido conectar. Comprueba la conexión a internet.'));
    document.head.appendChild(s);
  });

  if (!window.firebase) {
    await cargar('app');
    await Promise.all([cargar('auth'), cargar('database')]);
  }
  window.firebase.initializeApp(config);
  const auth = window.firebase.auth();
  const raiz = window.firebase.database().ref(RAIZ);

  const enCristiano = (error) => new Error({
    PERMISSION_DENIED: 'Esta cuenta no tiene permiso para ver las vacaciones.',
    'auth/network-request-failed': 'No hay conexión a internet.',
    'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos.'
  }[error.code] || 'No se ha podido completar. Inténtalo otra vez.');

  return {
    requiereSesion: true,

    alCambiarSesion(cb) {
      auth.onAuthStateChanged(u => cb(u ? { correo: u.email } : null));
    },

    async entrar(correo, clave) {
      try {
        await auth.signInWithEmailAndPassword(correo, clave);
      } catch (e) {
        const generales = ['auth/network-request-failed', 'auth/too-many-requests'];
        throw generales.includes(e.code) ? enCristiano(e) : new Error('El correo o la contraseña no son correctos.');
      }
    },

    salir: () => auth.signOut(),

    escuchar(cb, alFallar) {
      const alLlegar = (foto) => cb(foto.val());
      raiz.on('value', alLlegar, e => alFallar(enCristiano(e)));
      return () => raiz.off('value', alLlegar);
    },

    async cambiar(cambios) {
      try { await raiz.update(cambios); } catch (e) { throw enCristiano(e); }
    }
  };
};
