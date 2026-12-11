import { Document, HeadingLevel, Packer, Paragraph, Tab, TextRun } from 'docx';
import pdfMake from 'pdfmake/build/pdfmake.min.js';
import regular from 'pdfmake/fonts/Roboto/Roboto-Regular.ttf';
import negrita from 'pdfmake/fonts/Roboto/Roboto-Medium.ttf';

const FUENTES = { 'Roboto-Regular.ttf': regular, 'Roboto-Medium.ttf': negrita };
pdfMake.addVirtualFileSystem(FUENTES);
pdfMake.setUrlAccessPolicy(() => false);

const ESTILOS = {
  titulo: { size: 18, bold: true, color: '183537', after: 12 },
  aviso: { size: 10, bold: false, color: '524420', after: 8 },
  normal: { size: 12, bold: false, color: '172529', after: 8 }
};

function validar(bloques) {
  if (!Array.isArray(bloques) || bloques.length < 1 || bloques.some(b =>
    !b || !Object.hasOwn(ESTILOS, b.tipo) || typeof b.texto !== 'string')) {
    throw new TypeError('Revisa el contenido del escrito.');
  }
  // Word exige caracteres XML 1.0 válidos. Ambos formatos conservan el mismo texto.
  if (bloques.some(b => /[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u.test(b.texto))) {
    throw new TypeError('El escrito contiene un carácter de control que no se puede exportar.');
  }
}

function parrafoWord({ tipo, texto }) {
  const { size, bold, color, after } = ESTILOS[tipo];
  const children = texto.replace(/\r\n?/g, '\n').split(/(\n|\t)/).map(parte => {
    if (parte === '\n') return new TextRun({ break: 1 });
    if (parte === '\t') return new TextRun({ children: [new Tab()] });
    return new TextRun({ text: parte, size: size * 2, font: 'Roboto', color, bold });
  });
  return new Paragraph({
    children,
    heading: tipo === 'titulo' ? HeadingLevel.TITLE : undefined,
    spacing: { line: 272, after: after * 20 },
    keepNext: tipo === 'titulo',
    widowControl: true
  });
}
function crearWord(bloques) {
  const margen = 1440;
  return Packer.toBlob(new Document({
    creator: 'Maña Bot', title: 'Escrito', description: '',
    styles: { default: { document: { run: { font: 'Roboto', size: 24, language: { value: 'es-MX' } } } } },
    sections: [{
      properties: { page: { size: { width: 12240, height: 15840 },
        margin: { top: margen, right: margen, bottom: margen, left: margen } } },
      children: bloques.map(parrafoWord)
    }]
  }));
}
function parrafoPdf({ tipo, texto }) {
  const { size, bold, color, after } = ESTILOS[tipo];
  // pdfmake mide cada glifo con la fuente incrustada. Un folio o una cadena sin
  // espacios también debe poder continuar en el siguiente renglón sin perder texto.
  const contenido = texto.replace(/\r\n?/g, '\n').split(/(\S{20,})/u).filter(Boolean)
    .map((parte) => /\S{20,}/u.test(parte) ? { text: parte, wordBreak: 'break-all' } : { text: parte });
  return { text: contenido, fontSize: size, bold, color: '#' + color, marginBottom: after };
}
function crearPdf(bloques) {
  return pdfMake.createPdf({
    info: { title: 'Escrito', author: 'Maña Bot', creator: 'Maña Bot' },
    language: 'es-MX', pageSize: 'LETTER', pageMargins: [72, 72, 72, 72],
    defaultStyle: { font: 'Roboto', lineHeight: 1.15 }, content: bloques.map(parrafoPdf)
  }).getBlob();
}

export async function exportarEscrito(formato, bloques) {
  validar(bloques);
  if (formato === 'docx') return crearWord(bloques);
  if (formato === 'pdf') return crearPdf(bloques);
  throw new TypeError('Selecciona Word o PDF.');
}
