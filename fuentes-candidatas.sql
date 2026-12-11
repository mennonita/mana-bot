-- Primer lote documental para revisión jurídica.
-- Aplicar fuentes.sql antes de cargar este archivo en una base de prueba.
-- Consultar la revisión candidata explícitamente para evaluar la recuperación.
-- Infancia tiene su propio grupo de búsqueda, independiente de los tres casos del chat.

DELETE FROM fuentes_fts
WHERE revision = '2026-12-11.2-candidata';

INSERT INTO fuentes_fts (id, caso, jurisdiccion, titulo, url, revision, claves, fragmento)
VALUES
  -- Cámara de Diputados del H. Congreso de la Unión · Código Nacional de Procedimientos Penales
  -- Artículo 113, fracciones II a V y XI. Ámbito territorial en el artículo 1. Consulta 2026-12-11.
  -- Texto consultado con última reforma publicada en el DOF el 2025-11-28.
  (
    'mx-cnpp-derechos-persona-imputada-detenida', 'detencion', 'MX',
    'Derechos de la persona imputada al ser detenida',
    'https://www.diputados.gob.mx/LeyesBiblio/pdf/CNPP.pdf#page=32',
    '2026-12-11.2-candidata', 'detención defensa silencio familiar derechos motivo imputación',
    'Cuando detienen a una persona imputada en un procedimiento penal, puede comunicarse con un familiar y con su defensa. El Ministerio Público debe facilitar esas comunicaciones. La persona tiene derecho a guardar silencio sin que esto se use en su perjuicio, a conocer los hechos que se le atribuyen y el motivo de la privación de libertad cuando corresponda, y a hablar en privado con su defensa. Puede elegir a su defensa desde la detención. Si carece de abogado particular, le corresponde un defensor público. Alcance: El CNPP regula procedimientos penales por delitos de competencia federal y local. El derecho a comunicarse corresponde a la persona imputada. La ficha permite explicar derechos, sin determinar la legalidad de una detención ni prometer información del expediente a sus familiares.'
  ),
  -- Secretaría de Seguridad y Protección Ciudadana · Sistema de Consulta del Registro Nacional de Detenciones
  -- Formulario «Ingrese los datos de la persona que busca». Consulta 2026-12-11.
  (
    'mx-sspc-consulta-registro-nacional-detenciones', 'detencion', 'MX',
    'Consulta pública del Registro Nacional de Detenciones',
    'https://consultasdetenciones.sspc.gob.mx/',
    '2026-12-11.2-candidata', 'detención localizar paradero registro detenciones RND',
    'El Registro Nacional de Detenciones tiene una consulta pública para buscar si aparece el registro de una detención en México. El portal muestra campos de identificación como nombre, fecha de nacimiento y CURP, además de un código de verificación y términos de uso. Los datos se ingresan directamente en el portal oficial. Alcance: Se verificó que el formulario oficial podía abrirse. Una búsqueda sin coincidencia deja el paradero sin confirmar. Si la persona sigue sin ser localizada, comunícate con la comisión de búsqueda competente de inmediato. Ingresa datos identificatorios directamente en el portal oficial.'
  ),
  -- Gobierno de Jalisco, Procuraduría Social · Mis Programas Jalisco: Defensoría Pública
  -- Modalidad «Defensoría pública en materia penal» y sección «Más información». Consulta 2026-12-11.
  -- Ficha del programa 2026, periodo publicado del 2026-01-01 al 2026-12-31.
  (
    'mx-jal-procuraduria-social-defensa-penal', 'detencion', 'JAL',
    'Defensoría pública penal gratuita de Jalisco',
    'https://misprogramas.jalisco.gob.mx/programas/apoyo/Defensoria-de-Oficio-/229',
    '2026-12-11.2-candidata', 'detención abogado defensoria penal fuero local estatal',
    'En asuntos penales del orden local en Jalisco, la Procuraduría Social ofrece asesoría y representación gratuitas a personas imputadas o procesadas que carecen de abogado particular. La ficha describe atención desde las primeras etapas del procedimiento y, según el caso, hasta la segunda instancia y el amparo. La ficha publica como contacto de la Subprocuraduría el 33 3030 2900, extensión 22902. Alcance: Verificación documental de la ficha anual. El número es un contacto publicado y su atención efectiva está por comprobar. Si se desconoce el fuero, verifica con la autoridad que lleva el asunto u ofrece las rutas estatal y federal. Actualiza la ficha para consultas posteriores al periodo publicado.'
  ),
  -- Instituto Federal de Defensoría Pública · Conócenos: Defensa Penal y mapa de delegaciones
  -- Apartado «Defensa Penal» y mapa de delegaciones, opción Jalisco. Consulta 2026-12-11.
  (
    'mx-ifdp-defensa-penal-federal', 'detencion', 'MX',
    'Defensoría pública penal federal gratuita',
    'https://ifdp.oaj.gob.mx/conocenos?data=delegaciones',
    '2026-12-11.2-candidata', 'detención abogado defensoria penal fuero federal IFDP',
    'El Instituto Federal de Defensoría Pública brinda asistencia jurídica gratuita en asuntos penales del fuero federal, desde la detención o comparecencia ante el Ministerio Público Federal o el juez hasta la ejecución penal si se dicta una sentencia. Su sitio incluye un mapa de delegaciones con Jalisco para localizar la oficina correspondiente. Alcance: La ficha aplica a defensa penal federal. Verifica qué autoridad lleva el asunto para orientar sobre el fuero. Cuando se desconozca ese dato, ofrece también la defensoría estatal como una ruta condicionada al fuero.'
  ),
  -- Congreso del Estado de Jalisco · Ley de Personas Desaparecidas del Estado de Jalisco
  -- Artículos 59, 60 y 65, páginas 34 y 35 del PDF. Consulta 2026-12-11.
  -- Compilación del Congreso que incluye el decreto 29851/LXIV/25, publicado el 2025-09-06.
  (
    'mx-jal-ley-reporte-busqueda-inmediata', 'detencion', 'JAL',
    'Reporte y búsqueda inmediata de una persona desaparecida en Jalisco',
    'https://congresoweb.congresojal.gob.mx/bibliotecavirtual/legislacion/Leyes/Documentos_PDF-Leyes/Ley%20de%20Personas%20Desaparecidas%20del%20Estado%20de%20Jalisco-121125.pdf#page=34',
    '2026-12-11.2-candidata', 'detención desaparecida desaparición paradero reporte folio búsqueda inmediata',
    'En Jalisco, cualquier persona puede solicitar la búsqueda mediante noticia, reporte o denuncia. Se puede reportar de inmediato, cualquier día y a cualquier hora, por la línea habilitada, por medios digitales o de manera presencial ante la Comisión de Búsqueda o el Ministerio Público. Tras recibir el reporte debe proporcionarse el folio único de búsqueda. La Comisión debe iniciar la búsqueda en cuanto tenga noticia o reporte. Alcance: El inicio de la búsqueda es inmediato aunque el paradero se desconozca desde hace poco. Si hay indicios de detención, la consulta al Registro Nacional de Detenciones puede hacerse en paralelo al reporte.'
  ),
  -- Gobierno del Estado de Jalisco · Estamos Buscando: Comisión de Búsqueda
  -- Secciones «¿Quiénes somos?» y «¡Contáctanos!». Consulta 2026-12-11.
  (
    'mx-jal-comision-busqueda-contacto', 'detencion', 'JAL',
    'Comisión de Búsqueda de Personas de Jalisco, contacto para reportes',
    'https://estamosbuscando.jalisco.gob.mx/comision-de-busqueda/',
    '2026-12-11.2-candidata', 'detención desaparecida desaparición localizar comisión búsqueda teléfono',
    'Si se desconoce el paradero de una persona en Jalisco, se puede contactar de inmediato a la Comisión de Búsqueda de Personas de Jalisco. Su sitio oficial anuncia atención las 24 horas y publica los teléfonos 33 1514 5422, 33 3145 6314 y 800 718 8086. Alcance: Los teléfonos y el horario se verificaron en la página oficial. La atención efectiva por llamada está por comprobar. El reporte ante la Comisión activa la ruta de búsqueda y la denuncia ante el Ministerio Público activa la ruta de investigación penal cuando corresponda.'
  ),
  -- Congreso del Estado de Jalisco · Código Penal para el Estado Libre y Soberano de Jalisco
  -- Capítulo IV, artículo 147, fracción I, página 44 del PDF. Consulta 2026-12-11.
  -- Compilación del Congreso, archivo 271026.
  (
    'mx-jal-codigo-penal-cohecho-servidor-publico', 'cobro', 'JAL',
    'Solicitud indebida de dinero por una persona servidora pública en Jalisco',
    'https://congresoweb.congresojal.gob.mx/bibliotecavirtual/legislacion/C%C3%B3digos/Documentos_PDF-C%C3%B3digos/C%C3%B3digo%20Penal%20para%20el%20Estado%20Libre%20y%20Soberano%20de%20Jalisco%20-271026.pdf#page=44',
    '2026-12-11.2-candidata', 'cobro mordida soborno dinero cohecho abuso policía',
    'El Código Penal de Jalisco incluye como supuesto de cohecho que una persona servidora pública solicite indebidamente dinero u otro beneficio para actuar o dejar de actuar en relación con su cargo. La ley contempla que la solicitud se haga de forma directa o por intermediación. La solicitud indebida aparece en el texto como conducta, incluso sin entrega de dinero. Alcance: El artículo pertenece a la legislación del estado de Jalisco. La descripción de una petición de dinero permite hablar de un posible hecho de corrupción, sin concluir que se cometió un delito, que el caso es de competencia estatal o que la detención es ilegal.'
  ),
  -- Fiscalía Especializada en Combate a la Corrupción del Estado de Jalisco · Denuncia
  -- Secciones Denuncia y Formulario. Consulta 2026-12-11.
  (
    'mx-jal-fecc-denuncia-en-linea', 'cobro', 'JAL',
    'Denuncia en línea de posibles hechos de corrupción ante la FECC de Jalisco',
    'https://fiscaliaanticorrupcion.jalisco.gob.mx/denuncia',
    '2026-12-11.2-candidata', 'cobro denuncia denuncia anónima corrupción mordida soborno dinero policía fiscalía',
    'La Fiscalía Especializada en Combate a la Corrupción del Estado de Jalisco publica un formulario para denunciar posibles hechos de corrupción. Pide narrar los hechos y sugiere incluir hora, institución y datos que permitan identificar a la persona servidora pública. La Fiscalía indica que se puede presentar la denuncia de forma anónima. El correo electrónico es opcional y, según el portal, sirve para recibir un número de seguimiento. El nombre y el teléfono de contacto también son opcionales. Alcance: Canal de la fiscalía especializada de Jalisco. La competencia debe confirmarse si la autoridad o el fuero no se conocen. Se comprobó la apertura del formulario público en navegador; el envío y el seguimiento quedaron sin prueba. El sitio indica que por seguridad no proporciona información de seguimiento por teléfono.'
  ),
  -- Congreso del Estado de Jalisco · Constitución Política del Estado de Jalisco
  -- Artículo 10, página 13 del PDF. Consulta 2026-12-11.
  -- Compilación del Congreso, 29 de octubre de 2026.
  (
    'mx-jal-constitucion-cedhj-competencia', 'cobro', 'JAL',
    'Competencia y gratuidad de la Comisión Estatal de Derechos Humanos Jalisco',
    'https://congresoweb.congresojal.gob.mx/bibliotecavirtual/legislacion/Constituci%C3%B3n/Documentos_PDF-Constituci%C3%B3n/Constituci%C3%B3n%20Pol%C3%ADtica%20del%20Estado%20de%20Jalisco-291026.pdf#page=13',
    '2026-12-11.2-candidata', 'cobro queja derechos humanos policía autoridad estatal municipal CEDHJ',
    'La Comisión Estatal de Derechos Humanos Jalisco ofrece un servicio gratuito. Su ámbito comprende quejas por presuntas violaciones de derechos humanos originadas en actos u omisiones de carácter administrativo de autoridades o personas servidoras públicas estatales o municipales. La conducta administrativa de una policía estatal o municipal puede ser materia de esta vía cuando implica una posible violación de derechos humanos. Alcance: Confirmar si la autoridad es estatal, municipal o federal antes de orientar sobre competencia. La queja ante la CEDHJ y la denuncia penal ante el Ministerio Público tienen fines distintos. El fundamento no permite prometer una liberación, sanción o resultado.'
  ),
  -- Comisión Estatal de Derechos Humanos Jalisco · Presenta tu queja
  -- Formato para la presentación de quejas, secciones Datos generales y Datos personales. Consulta 2026-12-11.
  (
    'mx-jal-cedhj-queja-en-linea', 'cobro', 'JAL',
    'Formulario de queja de la Comisión Estatal de Derechos Humanos Jalisco',
    'https://cedhj.org.mx/queja',
    '2026-12-11.2-candidata', 'cobro formulario queja derechos humanos denuncia CEDHJ',
    'La CEDHJ ofrece un formulario web para presentar una queja. Solicita indicar a quién afectó la posible violación, describir los hechos e identificar a las autoridades o personas servidoras públicas señaladas. El formulario distingue entre quien presenta la queja y la persona agraviada, y solicita datos personales a través del sitio oficial. Alcance: El formulario tiene campos de identificación obligatorios. La disponibilidad de la página se verificó por web. El envío y el seguimiento quedaron sin prueba. Los datos solicitados corresponden al formulario de la Comisión.'
  ),
  -- Comisión Estatal de Derechos Humanos Jalisco · Comisión Estatal de Derechos Humanos Jalisco
  -- Pregunta frecuente sobre orientación o quejas y sección Sede principal. Consulta 2026-12-11.
  (
    'mx-jal-cedhj-atencion-telefonica-y-presencial', 'cobro', 'JAL',
    'Orientación y quejas de la CEDHJ por teléfono o en persona',
    'https://cedhj.org.mx/',
    '2026-12-11.2-candidata', 'cobro oficina queja orientación teléfono sede CEDHJ',
    'La CEDHJ publica el 33 3669 1100 para orientación o presentación de quejas. Su sede principal está en Pedro Moreno 1616, colonia Americana, Guadalajara, Jalisco. La página publica que la sede principal atiende todos los días, las 24 horas, y enlaza su directorio de oficinas regionales para atención presencial. Alcance: El número, el domicilio y el horario de la sede principal se verificaron en la página institucional. La atención telefónica quedó sin comprobar por llamada. El horario de la sede principal no debe transferirse a otras sedes.'
  ),
  -- Red de Centros de Justicia para las Mujeres del Estado de Jalisco · Sedes
  -- Introducción y apartado Sede Guadalajara. Consulta 2026-12-11.
  (
    'mx-jal-violencia-mujeres-cjm-guadalajara', 'violencia', 'JAL',
    'Atención gratuita en el Centro de Justicia para las Mujeres de Guadalajara',
    'https://redcjm.jalisco.gob.mx/paginared_sedes',
    '2026-12-11.2-candidata', 'violencia amenazas pareja Guadalajara atención gratuita psicológica económica CJM',
    'La Red CJM ofrece atención integral especializada y gratuita a mujeres que viven o transitan por Jalisco y han sufrido violencia, incluida la psicológica, económica o patrimonial. Publica atención las 24 horas de todos los días. El teléfono que publica para la sede Guadalajara es 33 3668 1880, extensión 2. Alcance: El directorio publica la disponibilidad de atención en las sedes. El horario específico y el funcionamiento de la extensión telefónica no se comprobaron con una llamada.'
  ),
  -- Secretaría de Igualdad Sustantiva entre Mujeres y Hombres de Jalisco · Estrategia Pulso de Vida
  -- Primera indicación de emergencia. Consulta 2026-12-11.
  (
    'mx-jal-violencia-mujeres-codigo-violeta', 'violencia', 'JAL',
    '911 y Código Violeta ante emergencias por violencia de género en Jalisco',
    'https://estrategiapulsodevida.jalisco.gob.mx/es/',
    '2026-12-11.2-candidata', 'violencia amenazas pareja 911 código violeta emergencia peligro',
    'Si hay una emergencia por violencia de género en Jalisco, la estrategia estatal Pulso de Vida indica llamar al 911 y decir «Código Violeta». Alcance: La frase corresponde a la estrategia de Jalisco. La indicación se verificó en el sitio oficial y no se comprobó mediante una llamada.'
  ),
  -- Cámara de Diputados del H. Congreso de la Unión · Ley General de Acceso de las Mujeres a una Vida Libre de Violencias
  -- Artículo 31, página 21. Consulta 2026-12-11.
  -- Texto vigente publicado por la Cámara de Diputados. Última reforma DOF 2026-01-15.
  (
    'mx-violencia-mujeres-orden-proteccion-art31', 'violencia', 'MX',
    'Derecho a solicitar una orden de protección y recibir información inmediata',
    'https://www.diputados.gob.mx/LeyesBiblio/pdf/LGAMVLV.pdf#page=21',
    '2026-12-11.2-candidata', 'violencia amenazas pareja orden protección medida riesgo',
    'Cuando una mujer, adolescente o niña víctima de violencia solicita una orden de protección a la autoridad administrativa, ministerial o judicial, el artículo 31 dispone que reciba de inmediato la información disponible sobre el procedimiento. La autoridad debe explicar en lenguaje accesible el derecho a solicitar la orden y valorar el riesgo. Alcance: El artículo describe obligaciones de la autoridad ante una solicitud. La autoridad competente determina las medidas aplicables a partir de las circunstancias del caso.'
  ),
  -- Sistema DIF Jalisco · Directorio Institucional de la Procuraduría de Protección de Niñas, Niños y Adolescentes del Estado de Jalisco
  -- Departamento de Atención y Derivación de Casos de Maltrato Infantil. Consulta 2026-12-11.
  (
    'mx-jal-maltrato-infantil-dif-directorio', 'infancia', 'JAL',
    'Canal telefónico de la Procuraduría de Protección para casos de maltrato infantil en Jalisco',
    'https://difjalisco.gob.mx/quienes-somos/directorio/Procuradur%C3%ADa-de-Protecci%C3%B3n-de-Ni%C3%B1as,-Ni%C3%B1os-y-Adolescentes-del-Estado-de-Jalisco',
    '2026-12-11.2-candidata', 'infancia maltrato infantil DIF teléfono procuraduría',
    'El directorio de DIF Jalisco publica el 33 3030 8200, extensión 7114, para el Departamento de Atención y Derivación de Casos de Maltrato Infantil de la Procuraduría estatal. Alcance: El directorio departamental no indica horario para esta extensión ni la identifica como línea de emergencias. La extensión figura en el sitio oficial y no se comprobó mediante una llamada.'
  ),
  -- Sistema DIF Jalisco · Reporte por maltrato infantil o violencia familiar
  -- Procedencia del reporte, campos obligatorios y aviso de privacidad. Consulta 2026-12-11.
  (
    'mx-jal-maltrato-infantil-dif-reporte-en-linea', 'infancia', 'JAL',
    'Formulario oficial para reportar maltrato infantil o violencia familiar en Jalisco',
    'https://difjalisco.gob.mx/reporte-maltrato-infantil-o-violencia-familiar',
    '2026-12-11.2-candidata', 'infancia maltrato infantil DIF reporte formulario violencia familiar',
    'DIF Jalisco tiene un formulario oficial de reporte de maltrato infantil o violencia familiar que solicita datos de la persona afectada y datos de contacto obligatorios. La opción «Anónimo» aparece como procedencia del reporte. El sitio enlaza su aviso de privacidad. Alcance: La opción «Anónimo» no permite asegurar que se pueda enviar sin datos de identificación o contacto. Se verificó la apertura del formulario sin enviar reportes. Ante peligro inmediato corresponde usar el 911.'
  ),
  -- Cámara de Diputados del H. Congreso de la Unión · Ley General de los Derechos de Niñas, Niños y Adolescentes
  -- Artículo 12, página 8. Consulta 2026-12-11.
  -- Texto vigente publicado por la Cámara de Diputados. Última reforma DOF 2026-01-15.
  (
    'mx-maltrato-infantil-deber-informar-art12', 'infancia', 'MX',
    'Deber de informar a la autoridad al conocer una vulneración de derechos de niñas, niños o adolescentes',
    'https://www.diputados.gob.mx/LeyesBiblio/pdf/LGDNNA.pdf#page=8',
    '2026-12-11.2-candidata', 'infancia maltrato infantil reportar deber niña niño adolescente derechos',
    'El artículo 12 obliga a toda persona que conozca casos de niñas, niños o adolescentes cuyos derechos sean o hayan sido vulnerados, o que hayan sufrido violencia en los términos de la ley, a informar de inmediato a las autoridades competentes. Así puede iniciarse la investigación y valorarse la aplicación de medidas de protección. Alcance: La autoridad competente y el canal de atención dependen de la ubicación y del caso. El artículo establece el deber y no aporta un directorio de contactos.'
  ),
  -- Secretariado Ejecutivo del Sistema Nacional de Seguridad Pública · Norma Técnica para la Estandarización de los Servicios de Llamadas de Emergencia a través del Número Único Armonizado 9-1-1
  -- Apartados 3.17 y 7.1.1 a 7.1.3. Consulta 2026-12-11.
  -- Versión 2.0.
  (
    'mx-numero-unico-emergencias-911', 'infancia', 'MX',
    '911 para emergencias y situaciones de peligro inmediato en México',
    'https://www.gob.mx/cms/uploads/attachment/file/895276/NT_CALLE_2023_II-2024_final.pdf#page=51',
    '2026-12-11.2-candidata', 'infancia maltrato emergencia peligro inmediato 911 protección',
    'En México el 911 es el número único para reportar emergencias. Es gratuito y opera todos los días a toda hora. Los centros de atención canalizan emergencias a servicios como seguridad pública, ambulancias, bomberos y protección civil. Alcance: Usar para emergencias reales, incluido el peligro inmediato. La norma describe el servicio, sin garantizar el resultado de una llamada concreta.'
  ),
  -- Red de Centros de Justicia para las Mujeres de Jalisco · Red de Centros de Justicia para las Mujeres de Jalisco · Servicios
  -- Apartado Acceso a la justicia. Consulta 2026-12-11.
  (
    'mx-jal-violencia-mujeres-cjm-servicios', 'violencia', 'JAL',
    'Servicios jurídicos y apoyo para órdenes de protección en los CJM de Jalisco',
    'https://redcjm.jalisco.gob.mx/paginared_servicios',
    '2026-12-11.2-candidata', 'violencia amenazas pareja orden protección asesoría jurídica denuncia CJM',
    'La Red CJM de Jalisco publica entre sus servicios la recepción de denuncias, la asesoría y el acompañamiento en procesos penales por violencia de género y el apoyo para gestionar órdenes y medidas de protección. Alcance: La asesoría y el apoyo para gestionar la orden son servicios de la Red. La orden la emite la autoridad competente.'
  );
