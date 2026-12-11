CREATE VIRTUAL TABLE IF NOT EXISTS fuentes_fts USING fts5(
  id UNINDEXED,
  caso UNINDEXED,
  jurisdiccion UNINDEXED,
  titulo UNINDEXED,
  url UNINDEXED,
  revision UNINDEXED,
  claves,
  fragmento,
  tokenize='unicode61 remove_diacritics 2'
);

DELETE FROM fuentes_fts
WHERE revision = '2026-12-11.1'
  AND id IN ('cnpp-113', 'defensoria-jal', 'fiscalia-jal', 'cedhj-queja', 'cjm-servicios', 'cjm-sedes');

INSERT INTO fuentes_fts (id, caso, jurisdiccion, titulo, url, revision, claves, fragmento)
VALUES
  (
    'cnpp-113', 'detencion', 'MX',
    'Código Nacional de Procedimientos Penales, artículo 113',
    'https://www.diputados.gob.mx/LeyesBiblio/pdf/CNPP.pdf#page=32',
    '2026-12-11.1', 'detención defensa silencio familiar derechos motivo',
    'En México, cuando detienen a una persona adulta por un posible delito, tiene derecho a saber por qué la detuvieron, a guardar silencio y a comunicarse con un familiar y con quien la defiende. Si no cuenta con un abogado particular, tiene derecho a una defensa pública.'
  ),
  (
    'defensoria-jal', 'detencion', 'JAL',
    'Defensoría Pública de Jalisco en materia penal',
    'https://misprogramas.jalisco.gob.mx/programas/panel/programa/229',
    '2026-12-11.1', 'detención defensa abogado defensor público asesoría gratuita',
    'La Defensoría Pública de Jalisco da asesoría gratuita y representa a personas que enfrentan un asunto penal local y no tienen abogado particular. Su atención puede empezar desde las primeras etapas del procedimiento.'
  ),
  (
    'fiscalia-jal', 'cobro', 'JAL',
    'Fiscalía Anticorrupción de Jalisco · Denuncia',
    'https://fiscaliaanticorrupcion.jalisco.gob.mx/denuncia',
    '2026-12-11.1', 'cobro denuncia corrupción mordida soborno dinero policía',
    'La Fiscalía Anticorrupción de Jalisco recibe denuncias sobre posibles hechos de corrupción en asuntos de su competencia. Cuenta con un portal para presentar la denuncia en línea.'
  ),
  (
    'cedhj-queja', 'cobro', 'JAL',
    'Comisión Estatal de Derechos Humanos Jalisco · Presenta tu queja',
    'https://cedhj.org.mx/formulario_queja',
    '2026-12-11.1', 'cobro queja derechos humanos policía autoridad estatal municipal',
    'La Comisión Estatal de Derechos Humanos Jalisco recibe quejas por posibles violaciones de derechos humanos cometidas por autoridades estatales o municipales. La queja se puede presentar en su formulario en línea.'
  ),
  (
    'cjm-servicios', 'violencia', 'JAL',
    'Red de Centros de Justicia para las Mujeres de Jalisco · Servicios',
    'https://redcjm.jalisco.gob.mx/paginared_servicios',
    '2026-12-11.1', 'violencia protección amenazas pareja asesoría psicológica jurídica',
    'En Jalisco, los Centros de Justicia para las Mujeres ofrecen orientación legal y psicológica a mujeres que viven violencia. También brindan apoyo para tramitar medidas de protección.'
  ),
  (
    'cjm-sedes', 'violencia', 'JAL',
    'Red de Centros de Justicia para las Mujeres de Jalisco · Directorio de sedes',
    'https://redcjm.jalisco.gob.mx/paginared_sedes',
    '2026-12-11.1', 'violencia protección sedes directorio Guadalajara atención gratuita',
    'El directorio de la Red incluye las sedes de Guadalajara, Puerto Vallarta, Colotlán, Tlajomulco de Zúñiga y San Pedro Tlaquepaque. Los centros ofrecen atención gratuita las 24 horas a mujeres que viven violencia y residen o están de paso en Jalisco.'
  );
