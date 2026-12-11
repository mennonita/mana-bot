-- Catálogo de consulta. Cargar después de fuentes.sql.
-- La revisión documental corresponde al 11 de diciembre de 2026.

DELETE FROM fuentes_fts
WHERE revision = '2026-12-11.2';

INSERT INTO fuentes_fts (id, caso, jurisdiccion, titulo, url, revision, claves, fragmento)
VALUES
  -- Cámara de Diputados del H. Congreso de la Unión · Código Nacional de Procedimientos Penales
  -- Artículo 113, fracciones II a V y XI. Ámbito territorial en el artículo 1. Consulta 2026-12-11.
  -- Texto consultado con última reforma publicada en el DOF el 2025-11-28.
  (
    'mx-cnpp-derechos-persona-imputada-detenida', 'detencion', 'MX',
    'Derechos de la persona imputada al ser detenida',
    'https://www.diputados.gob.mx/LeyesBiblio/pdf/CNPP.pdf#page=32',
    '2026-12-11.2', 'detención defensa silencio familiar derechos motivo imputación',
    'En un procedimiento penal en México, la persona imputada detenida tiene derecho a saber por qué la detuvieron, guardar silencio y comunicarse con un familiar y con su defensa. El Ministerio Público debe facilitar que la persona detenida se comunique con un familiar y con quien la defiende. La persona imputada puede hablar en privado con su defensa y contar con un defensor público si carece de abogado particular.'
  ),
  -- Secretaría de Seguridad y Protección Ciudadana · Sistema de Consulta del Registro Nacional de Detenciones
  -- Formulario «Ingrese los datos de la persona que busca». Consulta 2026-12-11.
  (
    'mx-sspc-consulta-registro-nacional-detenciones', 'detencion', 'MX',
    'Consulta pública del Registro Nacional de Detenciones',
    'https://consultasdetenciones.sspc.gob.mx/',
    '2026-12-11.2', 'detención localizar paradero registro detenciones RND',
    'El Registro Nacional de Detenciones permite consultar si existe un registro a nombre de una persona detenida en México. Ingresa los datos de identificación directamente en el portal oficial del Registro Nacional de Detenciones. Una consulta sin coincidencias en el Registro no confirma el paradero de la persona ni descarta que esté detenida.'
  ),
  -- Gobierno de Jalisco, Procuraduría Social · Mis Programas Jalisco: Defensoría Pública
  -- Modalidad «Defensoría pública en materia penal» y sección «Más información». Consulta 2026-12-11.
  -- Ficha del programa 2026, periodo publicado del 2026-01-01 al 2026-12-31.
  (
    'mx-jal-procuraduria-social-defensa-penal', 'detencion', 'JAL',
    'Defensoría pública penal gratuita de Jalisco',
    'https://misprogramas.jalisco.gob.mx/programas/panel/programa/229',
    '2026-12-11.2', 'detención abogado defensoria penal fuero local estatal',
    'En asuntos penales del fuero local en Jalisco, la Defensoría Pública ofrece asesoría y representación gratuitas a personas imputadas o procesadas que carecen de abogado particular. La atención de la Defensoría Pública de Jalisco puede comenzar desde las primeras etapas del procedimiento. El directorio del programa estatal de 2026 indica dónde solicitar atención.'
  ),
  -- Instituto Federal de Defensoría Pública · Conócenos: Defensa Penal y mapa de delegaciones
  -- Apartado «Defensa Penal» y mapa de delegaciones, opción Jalisco. Consulta 2026-12-11.
  (
    'mx-ifdp-defensa-penal-federal', 'detencion', 'MX',
    'Defensoría pública penal federal gratuita',
    'https://ifdp.oaj.gob.mx/conocenos?data=delegaciones',
    '2026-12-11.2', 'detención abogado defensoria penal fuero federal IFDP',
    'El Instituto Federal de Defensoría Pública brinda defensa penal gratuita en asuntos del fuero federal desde la detención o comparecencia ante el Ministerio Público Federal o el juez. El directorio del Instituto Federal de Defensoría Pública permite localizar sus delegaciones, incluida la de Jalisco.'
  ),
  -- Congreso del Estado de Jalisco · Ley de Personas Desaparecidas del Estado de Jalisco
  -- Artículos 59, 60 y 65, páginas 34 a 36 del PDF. Consulta 2026-12-11.
  -- Compilación del Congreso estatal, archivo 110826.
  (
    'mx-jal-ley-reporte-busqueda-inmediata', 'detencion', 'JAL',
    'Reporte y búsqueda inmediata de una persona desaparecida en Jalisco',
    'https://congresoweb.congresojal.gob.mx/bibliotecavirtual/legislacion/Leyes/Documentos_PDF-Leyes/Ley%20de%20Personas%20Desaparecidas%20del%20Estado%20de%20Jalisco-110826.pdf#page=34',
    '2026-12-11.2', 'desaparición desapareció desaparecido desaparecida paradero reporte folio único búsqueda inmediata esperar horas localizar',
    'En Jalisco puedes reportar la desaparición de una persona de inmediato, a cualquier hora y cualquier día, ante la Comisión de Búsqueda o el Ministerio Público. En Jalisco puedes reportar una desaparición por la línea habilitada, por medios digitales o de manera presencial. Al recibir el reporte de desaparición en Jalisco, la autoridad debe proporcionar el folio único de búsqueda. La Comisión de Búsqueda de Jalisco debe iniciar la búsqueda en cuanto tenga noticia o reporte de una desaparición.'
  ),
  -- Gobierno del Estado de Jalisco · Estamos Buscando: Comisión de Búsqueda
  -- Secciones «¿Quiénes somos?» y «¡Contáctanos!». Consulta 2026-12-11.
  (
    'mx-jal-comision-busqueda-contacto', 'detencion', 'JAL',
    'Comisión de Búsqueda de Personas de Jalisco, contacto para reportes',
    'https://estamosbuscando.jalisco.gob.mx/comision-de-busqueda/',
    '2026-12-11.2', 'detención desaparecida desaparición localizar comisión búsqueda teléfono',
    'Si se desconoce el paradero de una persona en Jalisco, la Comisión de Búsqueda de Personas del Estado publica en su portal los contactos para recibir reportes las 24 horas.'
  ),
  -- Congreso del Estado de Jalisco · Código Penal para el Estado Libre y Soberano de Jalisco
  -- Capítulo IV, artículo 147, fracción I, página 44 del PDF. Consulta 2026-12-11.
  -- Compilación del Congreso, archivo 271026.
  (
    'mx-jal-codigo-penal-cohecho-servidor-publico', 'cobro', 'JAL',
    'Solicitud indebida de dinero por una persona servidora pública en Jalisco',
    'https://congresoweb.congresojal.gob.mx/bibliotecavirtual/legislacion/C%C3%B3digos/Documentos_PDF-C%C3%B3digos/C%C3%B3digo%20Penal%20para%20el%20Estado%20Libre%20y%20Soberano%20de%20Jalisco%20-271026.pdf#page=44',
    '2026-12-11.2', 'cobro mordida soborno dinero cohecho abuso policía',
    'En Jalisco, el Código Penal contempla como posible cohecho que una persona servidora pública pida indebidamente, directamente o mediante otra persona, dinero, un regalo o un servicio para hacer o dejar de hacer un acto relacionado con su cargo. El Código Penal de Jalisco incluye la solicitud indebida como una conducta de cohecho aun si no se ha entregado el dinero.'
  ),
  -- Fiscalía Especializada en Combate a la Corrupción del Estado de Jalisco · Denuncia
  -- Secciones Denuncia y Formulario. Consulta 2026-12-11.
  (
    'mx-jal-fecc-denuncia-en-linea', 'cobro', 'JAL',
    'Denuncia en línea de posibles hechos de corrupción ante la FECC de Jalisco',
    'https://fiscaliaanticorrupcion.jalisco.gob.mx/denuncia',
    '2026-12-11.2', 'cobro denuncia denunciar anónima anonimato seguimiento corrupción mordida soborno dinero policía fiscalía',
    'La Fiscalía Especializada en Combate a la Corrupción de Jalisco recibe denuncias sobre posibles hechos de corrupción en su formulario oficial. En el portal de la Fiscalía Anticorrupción de Jalisco se pueden presentar denuncias anónimas. Para recibir por correo un número de seguimiento de la denuncia, la Fiscalía Anticorrupción de Jalisco pide indicar un correo electrónico en su formulario. La Fiscalía permite presentar la denuncia aunque se deje vacío el campo de correo.'
  ),
  -- Congreso del Estado de Jalisco · Constitución Política del Estado de Jalisco
  -- Artículo 10, página 13 del PDF. Consulta 2026-12-11.
  -- Compilación del Congreso, 4 de diciembre de 2026.
  (
    'mx-jal-constitucion-cedhj-competencia', 'cobro', 'JAL',
    'Competencia y gratuidad de la Comisión Estatal de Derechos Humanos Jalisco',
    'https://congresoweb.congresojal.gob.mx/bibliotecavirtual/legislacion/Constituci%C3%B3n/Documentos_PDF-Constituci%C3%B3n/Constituci%C3%B3n%20Pol%C3%ADtica%20del%20Estado%20de%20Jalisco-041226.pdf#page=13',
    '2026-12-11.2', 'cobro queja derechos humanos policía autoridad estatal municipal CEDHJ',
    'La Comisión Estatal de Derechos Humanos Jalisco presta un servicio gratuito y recibe quejas por presuntas violaciones de derechos humanos derivadas de actos u omisiones administrativos de autoridades estatales o municipales.'
  ),
  -- Comisión Estatal de Derechos Humanos Jalisco · Presenta tu queja
  -- Formato para la presentación de quejas, secciones Datos generales y Datos personales. Consulta 2026-12-11.
  (
    'mx-jal-cedhj-queja-en-linea', 'cobro', 'JAL',
    'Formulario de queja de la Comisión Estatal de Derechos Humanos Jalisco',
    'https://cedhj.org.mx/formulario_queja',
    '2026-12-11.2', 'cobro formulario queja derechos humanos denuncia CEDHJ',
    'El formulario oficial de la Comisión Estatal de Derechos Humanos Jalisco permite presentar una queja e indicar a quién afectaron los hechos y qué autoridad intervino. Los datos que pide la Comisión se ingresan directamente en su formulario oficial.'
  ),
  -- Comisión Estatal de Derechos Humanos Jalisco · Comisión Estatal de Derechos Humanos Jalisco
  -- Pregunta frecuente sobre orientación o quejas y sección Sede principal. Consulta 2026-12-11.
  (
    'mx-jal-cedhj-atencion-telefonica-y-presencial', 'cobro', 'JAL',
    'Orientación y quejas de la CEDHJ por teléfono o en persona',
    'https://cedhj.org.mx/',
    '2026-12-11.2', 'cobro oficina queja orientación teléfono sede CEDHJ',
    'La Comisión Estatal de Derechos Humanos Jalisco publica el teléfono 33 3669 1100 para orientación y quejas. La sede principal de la Comisión Estatal de Derechos Humanos Jalisco está en Pedro Moreno 1616, colonia Americana, Guadalajara. La CEDHJ anuncia atención las 24 horas todos los días en su sede principal y publica un directorio para localizar sus oficinas regionales.'
  ),
  -- Red de Centros de Justicia para las Mujeres del Estado de Jalisco · Sedes
  -- Introducción y apartado Sede Guadalajara. Consulta 2026-12-11.
  (
    'mx-jal-violencia-mujeres-cjm-guadalajara', 'violencia', 'JAL',
    'Atención gratuita en el Centro de Justicia para las Mujeres de Guadalajara',
    'https://redcjm.jalisco.gob.mx/paginared_sedes',
    '2026-12-11.2', 'violencia amenazas pareja Guadalajara atención gratuita psicológica económica CJM',
    'Los Centros de Justicia para las Mujeres ofrecen atención gratuita a mujeres que residen o están de paso en Jalisco y viven violencia, incluida la psicológica, económica o patrimonial. El directorio de la Red de Centros de Justicia para las Mujeres de Jalisco anuncia atención las 24 horas. Para la sede de Guadalajara, el directorio de la Red CJM publica el teléfono 33 3668 1880, extensión 2.'
  ),
  -- Secretaría de Igualdad Sustantiva entre Mujeres y Hombres de Jalisco · Estrategia Pulso de Vida
  -- Primera indicación de emergencia. Consulta 2026-12-11.
  (
    'mx-jal-violencia-mujeres-codigo-violeta', 'violencia', 'JAL',
    '911 y Código Violeta ante emergencias por violencia de género en Jalisco',
    'https://estrategiapulsodevida.jalisco.gob.mx/es/',
    '2026-12-11.2', 'violencia amenazas pareja 911 código violeta emergencia peligro',
    'Ante una emergencia por violencia de género en Jalisco, la estrategia estatal Pulso de Vida indica llamar al 911 si es seguro hacerlo y decir «Código Violeta».'
  ),
  -- Cámara de Diputados del H. Congreso de la Unión · Ley General de Acceso de las Mujeres a una Vida Libre de Violencias
  -- Artículo 31, página 21. Consulta 2026-12-11.
  -- Texto vigente publicado por la Cámara de Diputados. Última reforma DOF 2026-01-15.
  (
    'mx-violencia-mujeres-orden-proteccion-art31', 'violencia', 'MX',
    'Derecho a solicitar una orden de protección y recibir información inmediata',
    'https://www.diputados.gob.mx/LeyesBiblio/pdf/LGAMVLV.pdf#page=21',
    '2026-12-11.2', 'violencia amenazas pareja orden protección medida riesgo',
    'En México, cuando una mujer, adolescente o niña víctima de violencia solicita una orden de protección, la autoridad administrativa, ministerial o judicial debe darle de inmediato la información disponible sobre el procedimiento. La autoridad debe explicar el derecho a solicitar una orden de protección en lenguaje claro y valorar el riesgo.'
  ),
  -- Sistema DIF Jalisco · Directorio Institucional de la Procuraduría de Protección de Niñas, Niños y Adolescentes del Estado de Jalisco
  -- Departamento de Atención y Derivación de Casos de Maltrato Infantil. Consulta 2026-12-11.
  (
    'mx-jal-maltrato-infantil-dif-directorio', 'infancia', 'JAL',
    'Canal telefónico de la Procuraduría de Protección para casos de maltrato infantil en Jalisco',
    'https://difjalisco.gob.mx/quienes-somos/directorio/Procuradur%C3%ADa-de-Protecci%C3%B3n-de-Ni%C3%B1as,-Ni%C3%B1os-y-Adolescentes-del-Estado-de-Jalisco',
    '2026-12-11.2', 'infancia maltrato infantil DIF teléfono procuraduría',
    'El directorio del DIF Jalisco publica el 33 3030 8200, extensión 7114, para el Departamento de Atención y Derivación de Casos de Maltrato Infantil. Esa extensión del DIF Jalisco es un contacto departamental y el directorio no especifica su horario de atención.'
  ),
  -- Sistema DIF Jalisco · Reporte por maltrato infantil o violencia familiar
  -- Procedencia del reporte, campos obligatorios y aviso de privacidad. Consulta 2026-12-11.
  (
    'mx-jal-maltrato-infantil-dif-reporte-en-linea', 'infancia', 'JAL',
    'Formulario oficial para reportar maltrato infantil o violencia familiar en Jalisco',
    'https://difjalisco.gob.mx/reporte-maltrato-infantil-o-violencia-familiar',
    '2026-12-11.2', 'infancia maltrato infantil menores menores de edad DIF reporte reportar formulario violencia familiar anonimato',
    'El DIF Jalisco tiene un formulario oficial para reportar maltrato infantil o violencia familiar. El formulario del DIF Jalisco incluye la opción «Anónimo» en la procedencia del reporte y marca como obligatorios el correo de quien reporta y datos de identificación de la persona afectada. Ingresa los datos del reporte directamente en la página oficial del DIF Jalisco.'
  ),
  -- Cámara de Diputados del H. Congreso de la Unión · Ley General de los Derechos de Niñas, Niños y Adolescentes
  -- Artículo 12, página 8. Consulta 2026-12-11.
  -- Texto vigente publicado por la Cámara de Diputados. Última reforma DOF 2026-01-15.
  (
    'mx-maltrato-infantil-deber-informar-art12', 'infancia', 'MX',
    'Deber de informar a la autoridad al conocer una vulneración de derechos de niñas, niños o adolescentes',
    'https://www.diputados.gob.mx/LeyesBiblio/pdf/LGDNNA.pdf#page=8',
    '2026-12-11.2', 'infancia maltrato infantil reportar deber obligación informar denunciar niña niño adolescente menores vulneración derechos',
    'En México, toda persona que sepa que una niña, niño o adolescente sufre o sufrió una vulneración de sus derechos debe comunicarlo de inmediato a las autoridades competentes. El aviso a la autoridad permite investigar la vulneración de derechos de la niña, niño o adolescente y determinar si corresponden medidas de protección.'
  ),
  -- Secretariado Ejecutivo del Sistema Nacional de Seguridad Pública · Norma Técnica para la Estandarización de los Servicios de Llamadas de Emergencia a través del Número Único Armonizado 9-1-1
  -- Apartados 3.17 y 7.1.1 a 7.1.3. Consulta 2026-12-11.
  -- Versión 2.0.
  (
    'mx-numero-unico-emergencias-911', 'infancia', 'MX',
    '911 para emergencias y situaciones de peligro inmediato en México',
    'https://www.gob.mx/cms/uploads/attachment/file/895276/NT_CALLE_2023_II-2024_final.pdf#page=51',
    '2026-12-11.2', 'infancia maltrato emergencia peligro inmediato 911 protección',
    'El 911 es el número único y gratuito para reportar emergencias en México, con atención las 24 horas, todos los días. Los centros de atención al 911 canalizan las emergencias a los servicios correspondientes, como ambulancias, seguridad pública, bomberos y protección civil.'
  ),
  -- Red de Centros de Justicia para las Mujeres de Jalisco · Red de Centros de Justicia para las Mujeres de Jalisco · Servicios
  -- Apartado Acceso a la justicia. Consulta 2026-12-11.
  (
    'mx-jal-violencia-mujeres-cjm-servicios', 'violencia', 'JAL',
    'Servicios jurídicos y apoyo para órdenes de protección en los CJM de Jalisco',
    'https://redcjm.jalisco.gob.mx/paginared_servicios',
    '2026-12-11.2', 'violencia amenazas pareja orden protección asesoría jurídica denuncia CJM',
    'Los Centros de Justicia para las Mujeres de Jalisco ofrecen asesoría y acompañamiento en procesos penales por violencia de género, así como apoyo para gestionar órdenes y medidas de protección. La Red de Centros de Justicia para las Mujeres de Jalisco también incluye la recepción de denuncias entre sus servicios.'
  );
