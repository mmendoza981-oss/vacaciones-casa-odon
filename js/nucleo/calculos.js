/* Todas las cuentas de vacaciones. Son funciones puras: reciben los datos y
   devuelven el resultado, sin tocar la pantalla ni lo guardado.

   datos = { ajustes, areas: {id: ...}, empleados: {id: ...}, vacaciones: {id: ...} } */
window.Calculos = (function () {
  'use strict';

  const F = window.Fechas;

  /** Días que comparten dos tramos, con los extremos incluidos. */
  const comunes = (a1, a2, b1, b2) => Math.max(0, Math.min(a2, b2) - Math.max(a1, b1) + 1);

  /** Primer y último día de trabajo; sin fecha, no hay límite por ese lado. */
  function contrato(empleado) {
    const alta = F.aDia(empleado.alta);
    const baja = F.aDia(empleado.baja);
    return [alta === null ? -Infinity : alta, baja === null ? Infinity : baja];
  }

  const trabajaEn = (empleado, anio) =>
    comunes(...contrato(empleado), F.primerDia(anio), F.ultimoDia(anio)) > 0;

  const diasAnuales = (empleado, ajustes) =>
    Number.isInteger(empleado.diasAnio) ? empleado.diasAnio : ajustes.diasAnio;

  /**
   * Días que le corresponden en un año. Si no trabaja el año entero, la parte
   * proporcional, redondeada al día siguiente para no quedar por debajo.
   */
  function derecho(empleado, anio, ajustes) {
    const delAnio = F.diasDelAnio(anio);
    const trabajados = comunes(...contrato(empleado), F.primerDia(anio), F.ultimoDia(anio));
    // Se multiplica antes de dividir: con enteros la división exacta no falla
    const exactos = diasAnuales(empleado, ajustes) * trabajados / delAnio;
    return { dias: Math.ceil(exactos), exactos, trabajados, delAnio };
  }

  /** Periodos de un empleado, por fecha: [{ id, desde, hasta }] */
  function periodos(datos, empleadoId) {
    return Object.entries(datos.vacaciones)
      .filter(([, v]) => v.empleadoId === empleadoId)
      .map(([id, v]) => ({ id, desde: F.aDia(v.inicio), hasta: F.aDia(v.fin) }))
      .sort((a, b) => a.desde - b.desde);
  }

  /** Los que tocan un año, con los días que caen dentro de él. */
  function periodosDelAnio(datos, empleadoId, anio) {
    const [ini, fin] = [F.primerDia(anio), F.ultimoDia(anio)];
    return periodos(datos, empleadoId)
      .map(p => ({ ...p, dias: comunes(p.desde, p.hasta, ini, fin),
        desdeAnio: Math.max(p.desde, ini), hastaAnio: Math.min(p.hasta, fin) }))
      .filter(p => p.dias > 0);
  }

  const apuntados = (datos, empleadoId, anio) =>
    periodosDelAnio(datos, empleadoId, anio).reduce((s, p) => s + p.dias, 0);

  /**
   * Saldo de un empleado en un año. Si los días sobrantes pasan de un año a
   * otro, se arrastran desde el primer año que lleva la app.
   */
  function saldo(datos, empleadoId, anio) {
    const empleado = datos.empleados[empleadoId];
    let arrastre = 0;
    if (datos.ajustes.pasanSobrantes) {
      for (let a = window.Config.primerAnio; a < anio; a++) {
        arrastre = Math.max(0, derecho(empleado, a, datos.ajustes).dias + arrastre - apuntados(datos, empleadoId, a));
      }
    }
    const { dias } = derecho(empleado, anio, datos.ajustes);
    const usados = apuntados(datos, empleadoId, anio);
    return { derecho: dias, arrastre, disponibles: dias + arrastre, apuntados: usados,
      quedan: dias + arrastre - usados };
  }

  /** Quién falta cada día en un área: Map(día -> [empleadoId, ...]) */
  function ausencias(datos, areaId, desde, hasta) {
    const porDia = new Map();
    Object.values(datos.vacaciones).forEach(v => {
      const e = datos.empleados[v.empleadoId];
      if (!e || e.areaId !== areaId) return;
      const fin = Math.min(F.aDia(v.fin), hasta);
      for (let d = Math.max(F.aDia(v.inicio), desde); d <= fin; d++) {
        if (!porDia.has(d)) porDia.set(d, []);
        porDia.get(d).push(v.empleadoId);
      }
    });
    return porDia;
  }

  /** Días en que faltan más personas del área de las permitidas. */
  function diasConCoincidencia(datos, areaId, anio) {
    const area = datos.areas[areaId];
    const dias = new Set();
    if (!area || !area.maximo) return dias; // sin máximo no hay límite
    ausencias(datos, areaId, F.primerDia(anio), F.ultimoDia(anio))
      .forEach((ids, d) => { if (ids.length > area.maximo) dias.add(d); });
    return dias;
  }

  const areasEnOrden = (datos) => Object.entries(datos.areas)
    .map(([id, a]) => ({ id, ...a }))
    .sort((a, b) => (a.orden || 0) - (b.orden || 0) || a.nombre.localeCompare(b.nombre, 'es'));

  const empleadosDe = (datos, areaId) => Object.entries(datos.empleados)
    .map(([id, e]) => ({ id, ...e }))
    .filter(e => e.areaId === areaId)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

  /** Todo lo que enseña el calendario de un año (y lo que va al Excel). */
  function cuadrante(datos, anio) {
    const coincidencias = new Set();
    const total = { apuntados: 0, porAsignar: 0 };
    const areas = areasEnOrden(datos).map(area => {
      const dias = diasConCoincidencia(datos, area.id, anio);
      dias.forEach(d => coincidencias.add(d));
      const empleados = empleadosDe(datos, area.id)
        .filter(e => trabajaEn(e, anio))
        .map(e => {
          const s = saldo(datos, e.id, anio);
          total.apuntados += s.apuntados;
          total.porAsignar += Math.max(0, s.quedan);
          return { ...e, saldo: s, periodos: periodosDelAnio(datos, e.id, anio) };
        });
      return { ...area, coincidencias: dias, empleados };
    }).filter(a => a.empleados.length);
    return { anio, areas, ...total, coincidencias };
  }

  /**
   * Revisa un periodo antes de guardarlo.
   * Los errores impiden guardar; los avisos, no.
   * @param {object} propuesta - { id, empleadoId, inicio, fin }; sin id, es nuevo
   */
  function revisar(datos, propuesta) {
    const r = { dias: 0, saldos: [], errores: [], avisos: [] };
    const empleado = datos.empleados[propuesta.empleadoId];
    const [desde, hasta] = [F.aDia(propuesta.inicio), F.aDia(propuesta.fin)];

    if (!empleado) r.errores.push('Elige un empleado.');
    if (desde === null || hasta === null) {
      r.errores.push('Pon el primer y el último día.');
      return r;
    }
    const { primerAnio, ultimoAnio } = window.Config;
    if (F.anioDe(desde) < primerAnio || F.anioDe(hasta) > ultimoAnio) {
      r.errores.push(`Las fechas tienen que estar entre ${primerAnio} y ${ultimoAnio}.`);
      return r;
    }
    if (hasta < desde) {
      r.errores.push('El último día es anterior al primero.');
      return r;
    }
    r.dias = hasta - desde + 1;
    if (!empleado) return r;

    const [alta, baja] = contrato(empleado);
    if (desde < alta) r.errores.push(`Empieza a trabajar el ${F.corta(alta)}: no puede tener vacaciones antes.`);
    if (hasta > baja) r.errores.push(`Su último día es el ${F.corta(baja)}: no puede tener vacaciones después.`);

    periodos(datos, propuesta.empleadoId)
      .filter(p => p.id !== propuesta.id && comunes(p.desde, p.hasta, desde, hasta))
      .forEach(p => r.errores.push(`Se solapa con otras vacaciones suyas, ${F.tramo(p.desde, p.hasta)}.`));

    // Cómo quedaría todo con el cambio hecho
    const id = propuesta.id || '(nuevo)';
    const { [id]: anterior, ...resto } = datos.vacaciones;
    const sin = { ...datos, vacaciones: resto };
    const con = { ...datos, vacaciones: { ...resto,
      [id]: { empleadoId: propuesta.empleadoId, inicio: propuesta.inicio, fin: propuesta.fin } } };

    const anios = new Set();
    for (let a = F.anioDe(desde); a <= F.anioDe(hasta); a++) anios.add(a);
    r.saldos = [...anios].map(anio => ({ anio, ...saldo(con, propuesta.empleadoId, anio) }));

    // Si los sobrantes pasan de año, gastar hoy puede dejar corto un año posterior
    if (datos.ajustes.pasanSobrantes) {
      periodos(con, propuesta.empleadoId).forEach(p => {
        for (let a = F.anioDe(p.desde); a <= F.anioDe(p.hasta); a++) if (a > F.anioDe(hasta)) anios.add(a);
      });
    }
    [...anios].sort().forEach(anio => {
      const s = saldo(con, propuesta.empleadoId, anio);
      if (s.quedan >= 0 || s.quedan >= saldo(sin, propuesta.empleadoId, anio).quedan) return;
      r.avisos.push(`No le quedan días suficientes en ${anio}: tiene ${s.disponibles} y con esto serían ${s.apuntados} (${-s.quedan} de más).`);
    });

    const area = datos.areas[empleado.areaId];
    if (area && area.maximo) {
      const dias = [];
      const personas = new Set();
      let maximo = 0;
      ausencias(con, empleado.areaId, desde, hasta).forEach((ids, d) => {
        const distintas = new Set(ids);
        if (distintas.size <= area.maximo) return;
        dias.push(d);
        maximo = Math.max(maximo, distintas.size);
        distintas.forEach(i => { if (i !== propuesta.empleadoId) personas.add(datos.empleados[i].nombre); });
      });
      if (dias.length) {
        const cuando = F.agrupar(dias).map(t => F.tramo(...t)).join('; ');
        r.avisos.push(`Coincidencia en ${area.nombre} ${cuando}: faltarían hasta ${maximo} personas a la vez y el máximo es ${area.maximo}. También ${personas.size === 1 ? 'está' : 'están'} de vacaciones: ${[...personas].join(', ')}.`);
      }
    }
    return r;
  }

  /**
   * Al cambiar el alta o la baja puede haber vacaciones que queden fuera del
   * contrato. Devuelve los cambios que hacen falta para recortarlas.
   */
  function recortarAlContrato(datos, empleadoId, empleado) {
    const [alta, baja] = contrato(empleado);
    const cambios = {};
    periodos(datos, empleadoId).forEach(p => {
      if (p.desde >= alta && p.hasta <= baja) return;
      const [desde, hasta] = [Math.max(p.desde, alta), Math.min(p.hasta, baja)];
      cambios[`vacaciones/${p.id}`] = desde > hasta ? null
        : { empleadoId, inicio: F.deDia(desde), fin: F.deDia(hasta) };
    });
    return cambios;
  }

  return { contrato, trabajaEn, derecho, periodos, periodosDelAnio, saldo, diasConCoincidencia,
    areasEnOrden, empleadosDe, cuadrante, revisar, recortarAlContrato };
})();
