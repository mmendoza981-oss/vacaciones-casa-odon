/* El Excel de vacaciones, con el formato del Excel de facturas: logo y título
   arriba, cabeceras en la fila 4, tabla azul con filas alternas y totales en azul. */
window.ExcelVacaciones = (function () {
  'use strict';

  const F = window.Fechas;
  const { letra } = window.Xlsx;
  const FILA_CABECERAS = 4;
  const ALTOS = [30, 21, 15];
  const TITULO = { negrita: true, tamano: 22, color: '002060' };
  const SUBTITULO = { tamano: 16, color: '002060' };
  const TOTAL = { negrita: true, tamano: 12, color: 'blanco', fondo: 'azul', formato: '#,##0' };
  const FECHA = { formato: 'dd/mm/yyyy' };
  const serie = (dia) => dia + 25569; // número de fecha de Excel

  const encabezado = (datos, subtitulo) => [
    [null, { v: datos.ajustes.empresa, s: TITULO }],
    [null, { v: subtitulo, s: SUBTITULO }],
    []
  ];

  /** Una hoja con una tabla de Excel. Las columnas con `suma` llevan total. */
  function hojaConTabla(datos, { nombre, tabla, subtitulo, columnas, filas }) {
    // Una tabla necesita al menos una fila
    const cuerpo = filas.length ? filas : [columnas.map(() => null)];
    const primera = FILA_CABECERAS + 1;
    const filaTotal = FILA_CABECERAS + cuerpo.length + 1;
    const hasta = (fila) => `A${FILA_CABECERAS}:${letra(columnas.length - 1)}${fila}`;
    const totales = columnas.map((c, i) => {
      if (i === 0) return { v: 'Total', s: TOTAL };
      if (!c.suma) return { v: null, s: TOTAL };
      const v = filas.reduce((s, f) => s + f[i].v, 0);
      // SUBTOTAL suma solo lo que se ve: al filtrar, el total es el de lo filtrado
      return { v, s: TOTAL, f: `SUBTOTAL(109,${letra(i)}${primera}:${letra(i)}${filaTotal - 1})` };
    });
    return {
      nombre,
      altos: ALTOS,
      anchos: columnas.map(c => c.ancho),
      filas: [...encabezado(datos, subtitulo), columnas.map(c => c.nombre), ...cuerpo, totales],
      panel: { filas: FILA_CABECERAS, columnas: 0 },
      tabla: { nombre: tabla, columnas, rango: hasta(filaTotal), rangoSinTotales: hasta(filaTotal - 1) },
      imprimir: { titulos: [`$${FILA_CABECERAS}:$${FILA_CABECERAS}`] }
    };
  }

  function hojaSaldos(datos, c, lista) {
    const conArrastre = datos.ajustes.pasanSobrantes;
    const columnas = [
      { nombre: 'Empleado', ancho: 32 }, { nombre: 'Área', ancho: 18 },
      { nombre: 'Alta', ancho: 13 }, { nombre: 'Baja', ancho: 13 },
      { nombre: `Días ${c.anio}`, ancho: 14, suma: true },
      ...(conArrastre ? [{ nombre: 'De años anteriores', ancho: 21, suma: true }] : []),
      { nombre: 'Apuntados', ancho: 14, suma: true }, { nombre: 'Quedan', ancho: 14, suma: true }
    ];
    const fecha = (iso) => { const d = F.aDia(iso); return d === null ? null : { v: serie(d), s: FECHA }; };
    const filas = lista.map(({ e, area }, i) => {
      const n = FILA_CABECERAS + 1 + i;
      const { derecho, arrastre, apuntados, quedan } = e.saldo;
      return [e.nombre, area.nombre, fecha(e.alta), fecha(e.baja), { v: derecho },
        ...(conArrastre ? [{ v: arrastre }] : []), { v: apuntados },
        { v: quedan, s: TOTAL, f: conArrastre ? `E${n}+F${n}-G${n}` : `E${n}-F${n}` }];
    });
    return hojaConTabla(datos, { nombre: 'SALDOS', tabla: 'Saldos', subtitulo: `Saldo de vacaciones ${c.anio}`, columnas, filas });
  }

  function hojaPeriodos(datos, c, lista) {
    const columnas = [
      { nombre: 'Empleado', ancho: 32 }, { nombre: 'Área', ancho: 18 },
      { nombre: 'Primer día', ancho: 14 }, { nombre: 'Último día', ancho: 14 },
      { nombre: `Días en ${c.anio}`, ancho: 16, suma: true }
    ];
    const periodos = lista.flatMap(({ e, area }) => e.periodos.map(p => ({ e, area, p })))
      .sort((a, b) => a.p.desde - b.p.desde);
    const filas = periodos.map(({ e, area, p }, i) => {
      const n = FILA_CABECERAS + 1 + i;
      return [e.nombre, area.nombre, { v: serie(p.desde), s: FECHA }, { v: serie(p.hasta), s: FECHA },
        { v: p.dias, f: `MIN(D${n},DATE(${c.anio},12,31))-MAX(C${n},DATE(${c.anio},1,1))+1` }];
    });
    return hojaConTabla(datos, { nombre: 'PERIODOS', tabla: 'Periodos', subtitulo: `Periodos de vacaciones ${c.anio}`, columnas, filas });
  }

  /** Un día por columna: azul, de vacaciones; naranja, coincidencia en el área. */
  function hojaCuadrante(datos, c, lista) {
    const FIJAS = 3;
    const nDias = F.diasDelAnio(c.anio);
    const primero = F.primerDia(c.anio);
    const cabecera = { negrita: true, color: 'blanco', fondo: 'azul' };
    const centrada = { ...cabecera, centrado: true, borde: 'FFFFFF' };
    const numero = { color: 'negro', fondo: 'azulClaro', tamano: 8, centrado: true, borde: 'D9D9D9' };
    const finde = { ...numero, fondo: 'BFBFBF' };
    const dias = Array.from({ length: nDias }, (_, i) => primero + i);

    const meses = ['Empleado', 'Área', 'Días'].map(v => ({ v, s: cabecera }));
    const numeros = [0, 1, 2].map(() => ({ v: null, s: cabecera }));
    const combinadas = ['A4:A5', 'B4:B5', 'C4:C5'];
    F.MESES.forEach((mes, m) => {
      const desde = meses.length;
      const n = F.diasDelMes(c.anio, m);
      for (let d = 0; d < n; d++) meses.push({ v: d ? null : mes.toUpperCase(), s: centrada });
      combinadas.push(`${letra(desde)}4:${letra(desde + n - 1)}4`);
    });
    dias.forEach(d => numeros.push({ v: +F.deDia(d).slice(8), s: F.diaSemana(d) > 4 ? finde : numero }));

    const porDia = new Array(nDias).fill(0);
    const filas = lista.map(({ e, area }, i) => {
      const fondo = i % 2 ? undefined : 'azulClaro';
      const celdas = dias.map(() => ({ v: null, s: { fondo, borde: 'D9D9D9' } }));
      e.periodos.forEach(p => {
        for (let d = p.desdeAnio; d <= p.hastaAnio; d++) {
          celdas[d - primero] = { v: null, s: { fondo: area.coincidencias.has(d) ? 'ED7D31' : '2E75B6', borde: 'D9D9D9' } };
          porDia[d - primero]++;
        }
      });
      return [{ v: e.nombre, s: { fondo } }, { v: area.nombre, s: { fondo } }, { v: e.saldo.apuntados, s: { fondo, negrita: true } }, ...celdas];
    });
    const chico = { ...TOTAL, tamano: 8, centrado: true, formato: '0;-0;' };
    const suma = lista.length ? `SUM(C6:C${5 + lista.length})` : undefined;
    const totales = [{ v: 'Personas de vacaciones cada día', s: TOTAL }, { v: null, s: TOTAL },
      { v: c.apuntados, s: TOTAL, f: suma }, ...porDia.map(v => ({ v, s: chico }))];
    const leyenda = [null, null, null, { v: null, s: { fondo: '2E75B6' } }, { v: 'De vacaciones' }, null, null, null, null, null,
      { v: null, s: { fondo: 'ED7D31' } }, { v: 'Coincidencia: faltan más personas del área de las permitidas' }];

    return {
      nombre: 'CUADRANTE',
      altos: ALTOS,
      anchos: [32, 18, 8, ...dias.map(() => 2.9)],
      filas: [...encabezado(datos, `Cuadrante de vacaciones ${c.anio}`), meses, numeros, ...filas, totales, [], leyenda],
      combinadas,
      panel: { filas: 5, columnas: FIJAS },
      // Un trimestre por hoja, con los nombres repetidos en cada una
      imprimir: { escala: 42, saltos: [3, 6, 9].map(m => FIJAS + F.diaDe(c.anio, m, 1) - primero), titulos: ['$A:$C', '$4:$5'] }
    };
  }

  function partes(datos, anio) {
    const c = window.Calculos.cuadrante(datos, anio);
    const lista = c.areas.flatMap(area => area.empleados.map(e => ({ e, area })));
    return window.Xlsx.partes([hojaCuadrante, hojaSaldos, hojaPeriodos].map(h => h(datos, c, lista)), window.LogoOdon);
  }

  return {
    partes,
    crear: (datos, anio) => window.Xlsx.zip(partes(datos, anio))
  };
})();
