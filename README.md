# Maña Bot

**Orientación jurídica gratuita para cualquier persona que necesite ayuda legal en México.**

¿Qué puedes pedir, dónde te ayudan gratis y qué otra vía existe si te cierran la puerta? Maña Bot nace para quien enfrenta el sistema de justicia sin dinero, poder o contactos. Llamamos *mañas* a las trabas y abusos que la gente encuentra en la práctica. Buscamos documentar cómo reconocerlos y qué opciones legales tiene una persona para responder.

## Prueba la demo del hackatón

Abre la [demo pública de Maña Bot](https://mana-bot.fabricio-836.workers.dev/). En **Escribe tu pregunta** plantea un ejemplo ficticio con tus palabras y pulsa **Enviar pregunta**. Puedes preguntar por otra materia o continuar el mismo asunto. Abre las fuentes de la respuesta para consultar el documento original. Para probar únicamente los ejemplos sin conexión, sigue estos pasos.

1. Descarga el ZIP desde **Code → Download ZIP** y descomprímelo.
2. Abre **public/index.html** en un navegador. Los ejemplos funcionan sin instalar programas, abrir una cuenta o configurar una clave de IA.
3. Elige un caso y despliega la pregunta de seguimiento. Para consultar las fuentes oficiales necesitarás conexión a internet.

![Vista de la demo de Maña Bot con el caso de detención de un familiar](docs/vista.jpg)

Además del chat, la página incluye tres ejemplos guiados de Jalisco. Los teléfonos y enlaces de ayuda están incluidos en la página y siguen disponibles si falla el servicio de IA.

| Situación | Orientación y fuentes |
| --- | --- |
| Detuvieron a un familiar | Derechos de la persona adulta imputada, búsqueda y defensa pública. [CNPP, art. 113](https://www.diputados.gob.mx/LeyesBiblio/pdf/CNPP.pdf#page=32) · [Registro Nacional de Detenciones](https://consultasdetenciones.sspc.gob.mx/) · [Defensoría de Jalisco](https://misprogramas.jalisco.gob.mx/programas/panel/programa/229) |
| Me piden una mordida | Diferencias entre denunciar un posible hecho de corrupción y presentar una queja por violaciones de derechos humanos. [Fiscalía Anticorrupción](https://fiscaliaanticorrupcion.jalisco.gob.mx/denuncia) · [CEDHJ](https://cedhj.org.mx/formulario_queja) |
| Mi pareja me amenaza | Atención gratuita y orientación sobre medidas de protección. [Red de Centros de Justicia para las Mujeres](https://redcjm.jalisco.gob.mx/) · [Directorio](https://redcjm.jalisco.gob.mx/paginared_sedes) |

La página incluye un acceso directo a la [Procuraduría de Protección de Niñas, Niños y Adolescentes de Jalisco](https://difjalisco.gob.mx/quienes-somos/directorio/Procuradur%C3%ADa-de-Protecci%C3%B3n-de-Ni%C3%B1as%2C-Ni%C3%B1os-y-Adolescentes-del-Estado-de-Jalisco). La información es general. Ante peligro inmediato, llama al **911** si puedes hacerlo con seguridad.

## Participa con una maña

El [formulario del hackatón](https://mana-bot.fabricio-836.workers.dev/aportar/) recibe propuestas de toda la República. Elige estado, materia, barrera y alternativa legal entre opciones de catálogo. Guarda el folio que aparece al enviar para poder retirar tu aportación. El aviso se puede consultar antes del envío. En el escenario puedes proyectar el [QR del formulario](docs/qr-aportes.png).

El formulario no admite nombres, testimonios, documentos ni escritos libres. Cada aportación queda pendiente de revisión en una base privada y no se envía a OpenAI. Para la siguiente etapa proponemos que profesionales de la materia contrasten las alternativas con fuentes oficiales antes de ampliar las fichas.

## Consulta una ley y abre la página citada

Prueba «¿Qué dice el artículo 87 de la Ley Federal del Trabajo sobre el aguinaldo?». Abre la referencia para consultar la página del PDF oficial. La búsqueda legislativa usa una base independiente llamada `LEYES`. La edición del 11 de diciembre contiene 766 documentos federales y de Jalisco con 48,922 páginas con texto extraído. El índice conserva también material histórico, alterno y escaneado para revisar su procedencia. Al filtrar por estado del catálogo, tipo de documento y calidad del texto, quedan 759 documentos con 46,579 páginas consultables. Los directorios y las rutas de ayuda se mantienen en sus fichas específicas.

En [Preparar mi escrito](https://mana-bot.fabricio-836.workers.dev/escrito/crear/) puedes redactar una solicitud para conocer el estado de un trámite. Escribe la oficina, el folio, la fecha y tu petición. Revisa el borrador y descarga el Word editable o el PDF con texto seleccionable. El formulario genera ambos archivos en el navegador con la misma versión del texto. El contenido del escrito se mantiene en memoria en esa pestaña. Ningún paso presenta la solicitud ante una autoridad.

El generador integra [docx](https://github.com/dolanmiu/docx) y [pdfmake](https://github.com/bpampuch/pdfmake). La paginación puede variar entre los dos formatos. La presentación ante una oficina real requiere comprobar destinatario, anexos y vía de entrega.

La [muestra de escrito](public/escrito/index.html) permite comparar una solicitud ficticia de seguimiento en Word editable y PDF. La oficina y el folio son de ejemplo.

## Desarrollo local

La interfaz usa HTML, CSS y JavaScript. El chat libre envía la pregunta y hasta dos intercambios previos al Worker. Consulta la revisión indicada en `CHAT_CORPUS_REVISION` y puede buscar en sitios oficiales mexicanos para responder otros temas. Ante falta de sustento pide precisar la consulta. La conversación se mantiene en la pestaña mientras está abierta. Escribe ejemplos ficticios sin datos personales. El servidor configura las solicitudes a OpenAI con `store: false`. D1 guarda contadores agregados de uso del chat libre.

 Al pulsar **Explicar con IA**, el Worker busca en Cloudflare D1 los fragmentos oficiales del caso seleccionado. La búsqueda usa texto completo (FTS5), la jurisdicción y una revisión concreta del catálogo. OpenAI recibe los fragmentos recuperados y redacta una explicación breve. El servidor proporciona los enlaces oficiales para que la persona pueda abrirlos. Los canales de ayuda y el ejemplo preparado se pueden consultar aunque falle la búsqueda o la generación.

El catálogo activo contiene 19 fichas documentales de fuentes oficiales mexicanas en [fuentes-ampliadas.sql](fuentes-ampliadas.sql). Cubre detención y búsqueda de personas, corrupción, violencia contra las mujeres y protección de niñas, niños y adolescentes. Los derechos de la persona imputada se apoyan en una fuente nacional. Las instituciones y servicios del piloto corresponden a Jalisco. Para ampliar la cobertura, agrega las fuentes de la entidad y comprueba qué afirmaciones sustenta cada una antes de publicarlas. El formulario alimenta una cola de revisión separada.

Para ejecutar el Worker usa Node.js 22.13 o posterior y npm desde la raíz del repositorio.

```sh
npm ci
npm run compilar:escrito
npm test
npm run check
npx wrangler d1 execute mana-bot-aportes --local --file=datos.sql
npx wrangler d1 execute mana-bot-aportes --local --file=fuentes.sql
npx wrangler d1 execute mana-bot-aportes --local --file=fuentes-ampliadas.sql
npm run dev
```

Abre la URL local que muestra Wrangler. Las pruebas usan respuestas simuladas y la verificación de compilación ejecuta una publicación en seco. Para activar **Explicar con IA**, configura `OPENAI_API_KEY` como secreto de producción del Worker en Cloudflare. El navegador nunca necesita la clave. Para desarrollo local puedes omitirla. Verifica el acceso al modelo indicado en `wrangler.jsonc`. Las llamadas reales consumen la cuota del proyecto. [API Responses](https://developers.openai.com/api/reference/resources/responses/methods/create) · [Secretos del Worker](https://developers.cloudflare.com/workers/configuration/secrets/)

### Actualizar el índice legislativo

Ejecuta `python3 scripts/exportar-legislacion.py DIRECTORIO_CORPUS SALIDA_VACIA` en el NAS. Comprueba el resultado con `python3 scripts/validar-legislacion.py DIRECTORIO_CORPUS SALIDA_VACIA`. Importa los archivos SQL por orden en una base D1 nueva. Después crea y llena el índice de texto completo.

```sql
CREATE VIRTUAL TABLE paginas_fts USING fts5(texto, content='paginas', content_rowid='id', tokenize='unicode61 remove_diacritics 2');
INSERT INTO paginas_fts(paginas_fts) VALUES('rebuild');
```

Comprueba los totales contra el manifiesto y abre una página federal y una estatal desde sus enlaces oficiales antes de activar el nuevo enlace `LEYES` del Worker. La base de aportaciones conserva su propio ciclo de publicación.

## Evolución prevista

Queremos ampliar el catálogo por jurisdicción, documentar la vigencia de las fuentes y evaluar agentes que preparen borradores editables bajo revisión profesional. La versión del hackatón combina conversación abierta, un catálogo de fichas con revisión identificada y ejemplos guiados. Las aportaciones al proyecto requieren validación y no entrenan automáticamente un modelo.

## Licencia y atribución

Código de la aplicación bajo [licencia MIT](LICENSE). El enrutamiento del Worker se adaptó de [Cloudflare LLM Chat Application Template](https://github.com/cloudflare/templates/tree/92317dc24e12572bf7fbb6d73c028c94bc7d48af/llm-chat-app-template). Los servicios externos y las fuentes jurídicas tienen sus propias condiciones.
