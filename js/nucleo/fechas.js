/* Fechas como texto 'AAAA-MM-DD' y como número de día. Todo en UTC: así el
   cambio de hora no puede comerse ni repetir un día. */
window.Fechas = (function () {
  'use strict';

  const MS_DIA = 86400000;
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
    'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  /** '2027-07-01' -> número de día; null si no es una fecha que exista. */
  function aDia(iso) {
    const p = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!p) return null;
    const ms = Date.UTC(+p[1], +p[2] - 1, +p[3]);
    return new Date(ms).toISOString().slice(0, 10) === iso ? ms / MS_DIA : null;
  }

  const deDia = (dia) => new Date(dia * MS_DIA).toISOString().slice(0, 10);
  const primerDia = (anio) => Date.UTC(anio, 0, 1) / MS_DIA;
  const ultimoDia = (anio) => Date.UTC(anio, 11, 31) / MS_DIA;
  const diasDelAnio = (anio) => ultimoDia(anio) - primerDia(anio) + 1;
  const diasDelMes = (anio, mes) => new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
  const diaDe = (anio, mes, numero) => Date.UTC(anio, mes, numero) / MS_DIA;
  const anioDe = (dia) => new Date(dia * MS_DIA).getUTCFullYear();
  /** 0 = lunes ... 6 = domingo */
  const diaSemana = (dia) => (new Date(dia * MS_DIA).getUTCDay() + 6) % 7;

  function hoy() {
    const d = new Date();
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / MS_DIA;
  }

  /** '1 jul 2027' */
  function corta(dia) {
    const d = new Date(dia * MS_DIA);
    return `${d.getUTCDate()} ${MESES[d.getUTCMonth()].slice(0, 3)} ${d.getUTCFullYear()}`;
  }

  /** '01/07/2027' */
  const numerica = (dia) => deDia(dia).split('-').reverse().join('/');

  /** 'del 1 al 15 de julio', 'el 3 de mayo', 'del 28 de junio al 4 de julio' */
  function tramo(desde, hasta) {
    const [a, b] = [desde, hasta].map(x => new Date(x * MS_DIA));
    const largo = (d) => `${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}`;
    if (desde === hasta) return `el ${largo(a)}`;
    const mismoAnio = a.getUTCFullYear() === b.getUTCFullYear();
    if (mismoAnio && a.getUTCMonth() === b.getUTCMonth()) return `del ${a.getUTCDate()} al ${largo(b)}`;
    return mismoAnio ? `del ${largo(a)} al ${largo(b)}`
      : `del ${largo(a)} de ${a.getUTCFullYear()} al ${largo(b)} de ${b.getUTCFullYear()}`;
  }

  /** [1,2,3,7,8] -> [[1,3],[7,8]] */
  function agrupar(dias) {
    const tramos = [];
    [...dias].sort((a, b) => a - b).forEach(d => {
      const ultimo = tramos[tramos.length - 1];
      if (ultimo && d <= ultimo[1] + 1) ultimo[1] = d;
      else tramos.push([d, d]);
    });
    return tramos;
  }

  return { MESES, aDia, deDia, primerDia, ultimoDia, diasDelAnio, diasDelMes, diaDe,
    anioDe, diaSemana, hoy, corta, numerica, tramo, agrupar };
})();
