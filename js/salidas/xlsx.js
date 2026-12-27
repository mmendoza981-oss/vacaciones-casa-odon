/* Escribe archivos .xlsx sin librerías. Un .xlsx es un zip de archivos XML;
   aquí solo está lo que usa la app: estilos, una tabla por hoja, el logo,
   celdas combinadas y paneles fijos. */
window.Xlsx = (function () {
  'use strict';

  const CABECERA = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const NS_REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const NS_PAQ = 'http://schemas.openxmlformats.org/package/2006';
  const NS_A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
  const TIPO = 'application/vnd.openxmlformats-officedocument';
  const PX_A_EMU = 9525;

  const esc = (v) => String(v)
    // Caracteres de control: no son válidos en XML y dañarían el archivo
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  /** 0 -> A, 26 -> AA */
  function letra(i) {
    let s = '';
    for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s;
    return s;
  }

  /** Reúne los estilos usados. Un estilo: { negrita, tamano, color, fondo, formato, centrado, borde } */
  function crearEstilos() {
    const fuentes = ['<font><sz val="11"/><color theme="1"/><name val="Calibri"/><family val="2"/></font>'];
    const rellenos = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'];
    const bordes = ['<border><left/><right/><top/><bottom/><diagonal/></border>'];
    const formatos = [];
    const xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'];
    const indice = (lista, x) => {
      if (!lista.includes(x)) lista.push(x);
      return lista.indexOf(x);
    };
    // 'blanco', 'azul' y 'azulClaro' son los de la tabla de Excel, por tema
    const color = (etiqueta, c) => {
      const tema = { blanco: 'theme="0"', negro: 'theme="1"', azul: 'theme="4"', azulClaro: 'theme="4" tint="0.79998168889431442"' }[c];
      return `<${etiqueta} ${tema || `rgb="FF${c}"`}/>`;
    };
    return {
      numero(e) {
        if (!e) return 0;
        const f = indice(fuentes, `<font>${e.negrita ? '<b/>' : ''}<sz val="${e.tamano || 11}"/>${color('color', e.color || 'negro')}<name val="Calibri"/><family val="2"/></font>`);
        const r = e.fondo ? indice(rellenos, `<fill><patternFill patternType="solid">${color('fgColor', e.fondo)}<bgColor indexed="64"/></patternFill></fill>`) : 0;
        const lado = (n) => `<${n} style="thin"><color rgb="FF${e.borde}"/></${n}>`;
        const b = e.borde ? indice(bordes, `<border>${['left', 'right', 'top', 'bottom'].map(lado).join('')}<diagonal/></border>`) : 0;
        const n = e.formato ? 164 + indice(formatos, e.formato) : 0;
        return indice(xfs, `<xf numFmtId="${n}" fontId="${f}" fillId="${r}" borderId="${b}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"` +
          (e.centrado ? ' applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' : '/>'));
      },
      xml() {
        const lista = (nombre, x) => `<${nombre} count="${x.length}">${x.join('')}</${nombre}>`;
        return `${CABECERA}<styleSheet xmlns="${NS}">` +
          (formatos.length ? lista('numFmts', formatos.map((f, i) => `<numFmt numFmtId="${164 + i}" formatCode="${esc(f)}"/>`)) : '') +
          lista('fonts', fuentes) + lista('fills', rellenos) + lista('borders', bordes) +
          '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
          lista('cellXfs', xfs) +
          '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="0"/>' +
          '<tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/></styleSheet>';
      }
    };
  }

  /** Los colores de Office que ya usa el Excel de facturas. */
  function xmlTema() {
    const c = { dk1: '000000', lt1: 'FFFFFF', dk2: '1F497D', lt2: 'EEECE1', accent1: '4F81BD', accent2: 'C0504D', accent3: '9BBB59',
      accent4: '8064A2', accent5: '4BACC6', accent6: 'F79646', hlink: '0000FF', folHlink: '800080' };
    const fuente = (n, f) => `<a:${n}><a:latin typeface="${f}"/><a:ea typeface=""/><a:cs typeface=""/></a:${n}>`;
    const solido = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
    return `${CABECERA}<a:theme xmlns:a="${NS_A}" name="Office"><a:themeElements><a:clrScheme name="Office">` +
      Object.entries(c).map(([n, v]) => `<a:${n}><a:srgbClr val="${v}"/></a:${n}>`).join('') +
      `</a:clrScheme><a:fontScheme name="Office">${fuente('majorFont', 'Cambria')}${fuente('minorFont', 'Calibri')}</a:fontScheme>` +
      `<a:fmtScheme name="Office"><a:fillStyleLst>${solido.repeat(3)}</a:fillStyleLst>` +
      `<a:lnStyleLst>${`<a:ln w="9525">${solido}</a:ln>`.repeat(3)}</a:lnStyleLst>` +
      `<a:effectStyleLst>${'<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3)}</a:effectStyleLst>` +
      `<a:bgFillStyleLst>${solido.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;
  }

  /** @param {array} rel - [[tipo, destino], ...]; la primera es rId1 */
  const xmlRelaciones = (rel) => `${CABECERA}<Relationships xmlns="${NS_PAQ}/relationships">` +
    rel.map(([tipo, destino], i) => `<Relationship Id="rId${i + 1}" Type="${NS_REL}/${tipo}" Target="${destino}"/>`).join('') + '</Relationships>';

  function xmlHoja(hoja, estilos, textos, conDibujo) {
    const celda = (c, col, fila) => {
      if (c === null || c === undefined) return '';
      const { v = null, s, f } = typeof c === 'object' ? c : { v: c };
      const ref = `r="${letra(col)}${fila}" s="${estilos.numero(s)}"`;
      if (v === null) return `<c ${ref}/>`;
      const formula = f ? `<f>${esc(f)}</f>` : '';
      if (typeof v === 'number') return `<c ${ref}>${formula}<v>${v}</v></c>`;
      if (!textos.has(v)) textos.set(v, textos.size);
      return `<c ${ref} t="s"><v>${textos.get(v)}</v></c>`;
    };
    const filas = hoja.filas.map((celdas, i) => {
      const alto = hoja.altos && hoja.altos[i] ? ` ht="${hoja.altos[i]}" customHeight="1"` : '';
      return `<row r="${i + 1}"${alto}>${celdas.map((c, j) => celda(c, j, i + 1)).join('')}</row>`;
    }).join('');

    const { panel, tabla, combinadas = [], imprimir = {} } = hoja;
    const { saltos, escala } = imprimir; // columnas donde empieza hoja nueva al imprimir
    let rel = 0;
    return `${CABECERA}<worksheet xmlns="${NS}" xmlns:r="${NS_REL}">` +
      (saltos ? '' : '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>') +
      '<sheetViews><sheetView showGridLines="0" workbookViewId="0">' +
      (panel ? `<pane${panel.columnas ? ` xSplit="${panel.columnas}"` : ''} ySplit="${panel.filas}" topLeftCell="${letra(panel.columnas)}${panel.filas + 1}" activePane="${panel.columnas ? 'bottomRight' : 'bottomLeft'}" state="frozen"/>` : '') +
      '</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>' +
      `<cols>${hoja.anchos.map((a, i) => `<col min="${i + 1}" max="${i + 1}" width="${a}" customWidth="1"/>`).join('')}</cols>` +
      `<sheetData>${filas}</sheetData>` +
      (combinadas.length ? `<mergeCells count="${combinadas.length}">${combinadas.map(r => `<mergeCell ref="${r}"/>`).join('')}</mergeCells>` : '') +
      '<pageMargins left="0.4" right="0.4" top="0.4" bottom="0.4" header="0.3" footer="0.3"/>' +
      `<pageSetup paperSize="9" orientation="landscape" ${saltos ? `scale="${escala}"` : 'fitToWidth="1" fitToHeight="0"'}/>` +
      (saltos ? `<colBreaks count="${saltos.length}" manualBreakCount="${saltos.length}">${saltos.map(c => `<brk id="${c}" max="1048575" man="1"/>`).join('')}</colBreaks>` : '') +
      (conDibujo ? `<drawing r:id="rId${++rel}"/>` : '') +
      (tabla ? `<tableParts count="1"><tablePart r:id="rId${++rel}"/></tableParts>` : '') +
      '</worksheet>';
  }

  /** Tabla azul con filtros, filas alternas y una última fila de totales. */
  function xmlTabla(id, t) {
    const col = (c, i) => {
      const total = i === 0 ? ' totalsRowLabel="Total"' : c.suma ? ' totalsRowFunction="sum"' : '';
      return `<tableColumn id="${i + 1}" name="${esc(c.nombre)}"${total}/>`;
    };
    return `${CABECERA}<table xmlns="${NS}" id="${id}" name="${t.nombre}" displayName="${t.nombre}" ref="${t.rango}" totalsRowCount="1">` +
      `<autoFilter ref="${t.rangoSinTotales}"/><tableColumns count="${t.columnas.length}">${t.columnas.map(col).join('')}</tableColumns>` +
      '<tableStyleInfo name="TableStyleMedium2" showFirstColumn="0" showLastColumn="0" showRowStripes="1" showColumnStripes="0"/></table>';
  }

  function xmlDibujo({ ancho, alto }) {
    const medidas = `cx="${ancho * PX_A_EMU}" cy="${alto * PX_A_EMU}"`;
    const margen = 2 * PX_A_EMU;
    return `${CABECERA}<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="${NS_A}">` +
      `<xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>${margen}</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>${margen}</xdr:rowOff></xdr:from><xdr:ext ${medidas}/>` +
      '<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Logo" descr="Logo"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>' +
      `<xdr:blipFill><a:blip xmlns:r="${NS_REL}" r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>` +
      `<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext ${medidas}/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr>` +
      '</xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>';
  }

  /**
   * Los archivos de dentro del libro: { ruta: texto o bytes }
   * @param {array} hojas - [{ nombre, filas, anchos, altos, combinadas, panel, tabla, imprimir }]
   *   Una celda es un valor, null o { v, s: estilo, f: fórmula }.
   * @param {object} logo - { ancho, alto, base64 }, un PNG
   */
  function partes(hojas, logo) {
    const estilos = crearEstilos();
    const textos = new Map();
    const p = {};
    const tipos = [];
    hojas.forEach((h, i) => {
      const n = i + 1;
      p[`xl/worksheets/sheet${n}.xml`] = xmlHoja(h, estilos, textos, true);
      tipos.push([`worksheets/sheet${n}.xml`, 'spreadsheetml.worksheet']);
      p[`xl/worksheets/_rels/sheet${n}.xml.rels`] = xmlRelaciones(
        [['drawing', `../drawings/drawing${n}.xml`], ...(h.tabla ? [['table', `../tables/table${n}.xml`]] : [])]);
      p[`xl/drawings/drawing${n}.xml`] = xmlDibujo(logo);
      p[`xl/drawings/_rels/drawing${n}.xml.rels`] = xmlRelaciones([['image', '../media/logo.png']]);
      tipos.push([`drawings/drawing${n}.xml`, 'drawing']);
      if (h.tabla) {
        p[`xl/tables/table${n}.xml`] = xmlTabla(n, h.tabla);
        tipos.push([`tables/table${n}.xml`, 'spreadsheetml.table']);
      }
    });
    p['xl/media/logo.png'] = Uint8Array.from(atob(logo.base64), c => c.charCodeAt(0));
    p['xl/styles.xml'] = estilos.xml();
    p['xl/theme/theme1.xml'] = xmlTema();
    p['xl/sharedStrings.xml'] = `${CABECERA}<sst xmlns="${NS}">${[...textos.keys()].map(t => `<si><t xml:space="preserve">${esc(t)}</t></si>`).join('')}</sst>`;

    const titulos = hojas.map((h, i) => h.imprimir && h.imprimir.titulos
      ? `<definedName name="_xlnm.Print_Titles" localSheetId="${i}">${h.imprimir.titulos.map(r => `'${h.nombre}'!${r}`).join(',')}</definedName>` : '').join('');
    p['xl/workbook.xml'] = `${CABECERA}<workbook xmlns="${NS}" xmlns:r="${NS_REL}"><sheets>` +
      hojas.map((h, i) => `<sheet name="${esc(h.nombre)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') +
      `</sheets>${titulos ? `<definedNames>${titulos}</definedNames>` : ''}</workbook>`;
    p['xl/_rels/workbook.xml.rels'] = xmlRelaciones([...hojas.map((_, i) => ['worksheet', `worksheets/sheet${i + 1}.xml`]),
      ['styles', 'styles.xml'], ['theme', 'theme/theme1.xml'], ['sharedStrings', 'sharedStrings.xml']]);
    p['_rels/.rels'] = xmlRelaciones([['officeDocument', 'xl/workbook.xml']]);
    tipos.push(['styles.xml', 'spreadsheetml.styles'], ['theme/theme1.xml', 'theme'], ['sharedStrings.xml', 'spreadsheetml.sharedStrings']);
    p['[Content_Types].xml'] = `${CABECERA}<Types xmlns="${NS_PAQ}/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="png" ContentType="image/png"/>` +
      `<Override PartName="/xl/workbook.xml" ContentType="${TIPO}.spreadsheetml.sheet.main+xml"/>` +
      tipos.map(([ruta, t]) => `<Override PartName="/xl/${ruta}" ContentType="${TIPO}.${t}+xml"/>`).join('') + '</Types>';
    return p;
  }

  const TABLA_CRC = Array.from({ length: 256 }, (_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1;
    return n >>> 0;
  });
  function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (const b of bytes) c = TABLA_CRC[(c ^ b) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  /** Un zip sin comprimir. */
  function zip(archivos) {
    const trozos = [];
    const indice = [];
    let posicion = 0;
    const numeros = (...pares) => {
      const vista = new DataView(new ArrayBuffer(pares.reduce((s, [, tam]) => s + tam, 0)));
      let i = 0;
      pares.forEach(([v, tam]) => { tam === 2 ? vista.setUint16(i, v, true) : vista.setUint32(i, v, true); i += tam; });
      return new Uint8Array(vista.buffer);
    };
    Object.entries(archivos).forEach(([ruta, contenido]) => {
      const nombre = new TextEncoder().encode(ruta);
      const bytes = typeof contenido === 'string' ? new TextEncoder().encode(contenido) : contenido;
      // versión, marcas, sin compresión, hora, fecha (1-1-1980), crc, tamaños, largo del nombre
      const comun = [[20, 2], [0, 2], [0, 2], [0, 2], [33, 2], [crc32(bytes), 4], [bytes.length, 4], [bytes.length, 4], [nombre.length, 2], [0, 2]];
      const local = numeros([0x04034b50, 4], ...comun);
      trozos.push(local, nombre, bytes);
      indice.push(numeros([0x02014b50, 4], [20, 2], ...comun, [0, 2], [0, 2], [0, 2], [0, 4], [posicion, 4]), nombre);
      posicion += local.length + nombre.length + bytes.length;
    });
    const tamIndice = indice.reduce((s, x) => s + x.length, 0);
    const n = indice.length / 2;
    const fin = numeros([0x06054b50, 4], [0, 2], [0, 2], [n, 2], [n, 2], [tamIndice, 4], [posicion, 4], [0, 2]);
    return new Blob([...trozos, ...indice, fin], { type: `${TIPO}.spreadsheetml.sheet` });
  }

  return { partes, zip, letra };
})();
