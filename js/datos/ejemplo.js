/* Datos inventados para ver la app funcionando: 30 empleados que no existen. */
window.datosDeEjemplo = function () {
  'use strict';

  // [área, máximo a la vez, [[nombre, periodos de 2027 (mes-día), extra]]]
  const PLANTILLA = [
    ['Cocina', 2, [
      ['Adrián Falcón', '02-01/02-15 07-01/07-15'],
      ['Beatriz Montelongo', '03-01/03-15 07-10/07-24'],
      ['Carlos Umpiérrez', '05-03/05-17 07-12/07-26'],
      ['Diana Perdomo', '04-05/04-19 09-01/09-15'],
      ['Esteban Cabrera', '06-01/06-30'],
      ['Fátima Oramas', '01-11/01-25 10-04/10-18'],
      ['Gonzalo Betancor', '11-02/11-16'],
      ['Hilda Quintero', '09-20/10-03', { alta: '2027-06-01' }],
      ['Iván Marrero', '05-20/05-31 10-20/11-01']
    ]],
    ['Sala', 2, [
      ['Julia Armas', '01-08/01-22 06-07/06-21'],
      ['Kevin Santana', '02-01/02-15 08-02/08-16'],
      ['Laura Guedes', '03-08/03-22 08-10/08-24'],
      ['Mario Alemán', '04-12/04-26 08-12/08-26'],
      ['Nayra Suárez', '05-03/05-17 09-06/09-20'],
      ['Óscar Déniz', '07-01/07-30'],
      ['Paula Rivero', '02-20/03-06 10-11/10-25'],
      ['Quique Medina', '11-08/11-22'],
      ['Rosa Tejera', '03-24/04-07 09-22/10-06'],
      ['Sergio Vega', '01-25/02-08', { baja: '2027-09-30' }],
      ['Tania Ojeda', '12-20/01-07']
    ]],
    ['Barra', 1, [
      ['Unai Hernández', '02-08/02-22 09-13/09-27'],
      ['Vanesa León', '03-15/03-29 10-04/10-18'],
      ['Walter Pérez', '05-10/05-24 07-05/07-19'],
      ['Ximena Rodríguez', '06-14/06-28 07-17/07-31'],
      ['Yeray Santos', '11-02/11-16', { diasAnio: 35 }]
    ]],
    ['Limpieza', 1, [
      ['Zoraida Martín', '04-01/04-15 10-01/10-15'],
      ['Alicia Navarro', '06-01/06-15 11-02/11-16'],
      ['Bruno Castellano', '08-01/09-02']
    ]],
    ['Oficina', 1, [
      ['Cristina Melián', '03-01/03-15 08-16/08-30'],
      ['David Socorro', '05-17/05-31']
    ]]
  ];

  const datos = { ajustes: {}, areas: {}, empleados: {}, vacaciones: {} };
  let n = 0;
  PLANTILLA.forEach(([area, maximo, empleados], i) => {
    const areaId = `area_ejemplo${i + 1}`;
    datos.areas[areaId] = { nombre: area, maximo, orden: i + 1 };
    empleados.forEach(([nombre, periodos, extra]) => {
      const id = `emp_ejemplo${++n}`;
      datos.empleados[id] = { nombre, areaId, alta: '2020-03-01', ...extra, ejemplo: true };
      periodos.split(' ').forEach((p, j) => {
        const [inicio, fin] = p.split('/');
        datos.vacaciones[`vac_ejemplo${n}_${j + 1}`] = {
          empleadoId: id, inicio: `2027-${inicio}`, fin: `${fin < inicio ? 2028 : 2027}-${fin}`, ejemplo: true
        };
      });
    });
  });
  datos.ajustes = { ...window.Datos.actual.ajustes };
  return datos;
};
