# Maña Bot

**Orientación jurídica gratuita en México para entender qué puedes hacer y dónde pedir ayuda.**

[**Probar la demo**](https://mañabot.org) · [**Participar**](https://mañabot.org/participa/) · [**Código fuente**](https://github.com/mennonita/mana-bot)

[![Portada del video «Más vale más maña que fuerza». Haz clic para ver el video completo.](docs/video/portada.jpg)](https://github.com/mennonita/mana-bot/releases/download/demo-hackaton/video-explicativo.mp4)

**[Ver el video explicativo «Más vale más maña que fuerza» (3 min)](https://github.com/mennonita/mana-bot/releases/download/demo-hackaton/video-explicativo.mp4)** · [Leer el guion de la edición anterior](docs/video/guion.md)

Cuando faltan dinero o contactos, hasta saber qué pedir en una ventanilla puede ser difícil. Maña Bot explica qué puedes pedir, dónde buscar ayuda gratuita y en qué fuente oficial se apoya cada orientación. El piloto combina información federal y de Jalisco. Es orientación general: no representa a nadie ni lleva un caso ante una autoridad. Si hay peligro inmediato, llama al **911** cuando sea seguro.

## Prueba la demo

1. Abre la [consulta con Maña Bot](https://mañabot.org/consulta/).
2. Pregunta, por ejemplo: **«¿Qué dice el artículo 87 de la Ley Federal del Trabajo sobre el aguinaldo?»**
3. Abre las citas para revisar la página o el portal oficial. Puedes hacer una pregunta de seguimiento.
4. En [Participa](https://mañabot.org/participa/), comparte una barrera y una alternativa que valga la pena investigar. Usa datos ficticios y no incluyas nombres ni números de expediente.

También puedes probar cómo se prepara un [escrito de seguimiento](https://mañabot.org/consulta/#escrito) o la [entrevista de práctica para una demanda laboral](https://mañabot.org/consulta/#demanda). Ambas opciones permiten descargar el resultado en Word o PDF. El navegador prepara el borrador con los datos ficticios de la conversación. La entrevista laboral sirve para practicar cómo ordenar los hechos y revisar un escrito.

### Ejemplos de fuentes oficiales

| Situación | Fuentes para abrir |
| --- | --- |
| Detuvieron a una persona | [Código Nacional de Procedimientos Penales, art. 113](https://www.diputados.gob.mx/LeyesBiblio/pdf/CNPP.pdf#page=32) · [Registro Nacional de Detenciones](https://consultasdetenciones.sspc.gob.mx/) · [Defensoría de Jalisco](https://misprogramas.jalisco.gob.mx/programas/panel/programa/229) |
| Me piden dinero para hacer un trámite | [Fiscalía Anticorrupción de Jalisco](https://fiscaliaanticorrupcion.jalisco.gob.mx/denuncia) · [Comisión Estatal de Derechos Humanos Jalisco](https://cedhj.org.mx/formulario_queja) |
| Mi pareja me amenaza | [Centros de Justicia para las Mujeres de Jalisco](https://redcjm.jalisco.gob.mx/) · [Directorio de sedes](https://redcjm.jalisco.gob.mx/paginared_sedes) |

La página también da acceso a la [Procuraduría de Protección de Niñas, Niños y Adolescentes de Jalisco](https://difjalisco.gob.mx/quienes-somos/directorio/Procuradur%C3%ADa-de-Protecci%C3%B3n-de-Ni%C3%B1as%2C%20Ni%C3%B1os%20y%20Adolescentes-del-Estado-de-Jalisco).

## Cómo funciona la búsqueda con RAG

La demo usa generación aumentada por recuperación (RAG). El Worker recupera pasajes de fuentes seleccionadas antes de pedir una respuesta al modelo:

1. **Leyes.** La base D1 independiente llamada `LEYES` contiene un índice de texto completo FTS5 de legislación federal y de Jalisco. La búsqueda identifica una ley, un artículo o un tema; filtra documentos y páginas por jurisdicción y calidad, y recupera el pasaje con su número de página. El enlace de la cita abre el documento oficial en esa página.
2. **Fichas institucionales.** Otra base D1 contiene fichas breves revisadas de servicios públicos. Una búsqueda FTS5 recupera las que corresponden al tema y a la jurisdicción. El catálogo de esta edición reúne 19 fichas nacionales y de Jalisco.
3. **Generación y comprobación.** El servicio envía a OpenAI el mensaje actual, hasta dos intercambios recientes y los pasajes o fichas recuperados. Si esos materiales no bastan, el modelo puede usar la herramienta `web_search`, limitada a dominios oficiales: `gob.mx`, `scjn.gob.mx`, `diputados.gob.mx`, `cndh.org.mx` y `cedhj.org.mx`. El servidor comprueba que las citas legales correspondan a texto recuperado y muestra enlaces oficiales.
4. **Respuesta sin explicación generada.** Si falla la generación con IA, la aplicación puede presentar las fichas o pasajes disponibles para que la persona los revise directamente. Si no encuentra respaldo suficiente, pide precisar o consultar una fuente oficial.

En el corte del 11 de diciembre de 2026, el índice de leyes preparado para el proyecto tiene 766 documentos federales y de Jalisco, con 48,922 páginas con texto extraído. Al filtrar material histórico, alterno, escaneado y otros documentos que no se consultan en este flujo, quedan 759 documentos y 46,579 páginas consultables. Los archivos del corpus completo se preparan fuera de este repositorio; el procedimiento de exportación e importación aparece en «Actualizar el índice legislativo».

El RAG de la demo usa búsqueda de texto completo FTS5. Las aportaciones de participantes pasan a revisión y **no entrenan automáticamente un modelo**.

## Alcance y privacidad

La cobertura más completa de esta edición es federal y de Jalisco: derechos ante una detención, búsqueda de personas, posibles hechos de corrupción, violencia contra las mujeres y protección de niñas, niños y adolescentes. Para otras consultas, el chat puede buscar páginas de autoridades federales; no atribuye servicios de Jalisco al resto del país. La información puede estar incompleta o cambiar. Verifica las fuentes citadas y busca asesoría profesional para decidir qué hacer en un caso concreto.

- **Consulta jurídica:** cuando genera una respuesta con IA, el servicio envía a OpenAI la pregunta y puede incluir hasta dos intercambios recientes. La solicitud usa `store: false`. No escribas nombres, domicilios, teléfonos ni números de expediente; usa un caso ficticio. La conversación se muestra en la pestaña y el servicio conserva contadores agregados de uso.
- **Escritos:** el editor prepara el texto en tu dispositivo y tú eliges dónde guardar Word o PDF. La cuenta opcional conserva únicamente los datos que confirmes; el navegador cifra el perfil antes de enviarlo al servicio de cuenta. Puede incluir un alias y, si lo eliges, datos de un trámite o un borrador de práctica. La cuenta no guarda el chat general ni las preguntas jurídicas.
- **Aportaciones:** después de confirmar, se guardan en una cola privada cuatro categorías generales y un folio, no un relato libre. Conserva el folio para pedir el retiro desde el mismo sitio. El [aviso de aportaciones](https://mañabot.org/aportar/aviso.html) explica el flujo.

Para la demo, usa datos inventados. Si creas una cuenta de prueba, guarda su archivo de acceso en un lugar privado: cualquier persona con una copia puede abrirla en otro dispositivo. Si pierdes el archivo después de cerrar todas las sesiones, no hay recuperación por correo. Puedes cambiar el alias, cerrar sesión o eliminar el perfil desde **Mi cuenta**.

## Participa y contribuye

### Comparte una experiencia

Entra a [Participa](https://mañabot.org/participa/) y selecciona el estado, la materia, la barrera y una alternativa legal. Revisa las categorías antes de confirmar. El equipo recibe el folio y las categorías en una cola privada para decidir qué fuentes o guías investigar. La aportación no se publica automáticamente. Puedes solicitar que se retire con el folio. En un evento, puedes proyectar el [QR de aportaciones](docs/qr-aportes.png).

### Ayuda con el código o las fuentes

El código está en [mennonita/mana-bot](https://github.com/mennonita/mana-bot). Puedes abrir un *issue* para describir una barrera, proponer una mejora o señalar una fuente oficial; también puedes enviar un *pull request*. Para ampliar la cobertura jurídica, incluye la jurisdicción, el enlace oficial, la fecha de consulta y qué afirmación respalda la fuente. Las actualizaciones requieren revisión antes de incorporarse al catálogo público.

## Desarrollo local

Se requiere **Node.js 22.13 o posterior** y npm. Desde la raíz del repositorio:

~~~sh
npm ci
npm run compilar:escrito
npm test
npm run check
~~~

`npm test` ejecuta pruebas con respuestas simuladas. En el NAS, la última ejecución registrada pasó **127 pruebas**. `npm run check` ejecuta `wrangler deploy --dry-run`; prepara y comprueba el Worker sin desplegarlo.

Para crear localmente la base de aportaciones y cargar sus fichas, ejecuta estos comandos en orden:

~~~sh
npx wrangler d1 execute mana-bot-aportes --local --file=datos.sql
npx wrangler d1 execute mana-bot-aportes --local --file=fuentes.sql
npx wrangler d1 execute mana-bot-aportes --local --file=fuentes-ampliadas.sql
~~~

Para probar el chat con IA en local, crea un archivo ignorado por Git llamado `.dev.vars` y añade tu clave privada:

~~~ini
OPENAI_API_KEY=PEGA_AQUI_TU_CLAVE
~~~

El modelo se configura en `wrangler.jsonc`. Nunca pongas la clave en el navegador ni la subas al repositorio. Sin clave, el endpoint de generación del chat queda desactivado. Después, inicia Wrangler:

~~~sh
npm run dev
~~~

Wrangler muestra la dirección local. Estos comandos preparan la aplicación y la base de fichas; la búsqueda legislativa completa también necesita crear e importar una base `LEYES` local con el corpus. El corpus se prepara fuera del repositorio con los scripts que se describen abajo. Las llamadas reales a OpenAI pueden consumir cuota.

### Actualizar el índice legislativo

En una máquina que tenga el corpus de fuentes, exporta y valida una carpeta de salida vacía:

~~~sh
python3 scripts/exportar-legislacion.py DIRECTORIO_CORPUS SALIDA_VACIA
python3 scripts/validar-legislacion.py DIRECTORIO_CORPUS SALIDA_VACIA
~~~

Importa los archivos SQL exportados por orden en una base D1 nueva y crea el índice de texto completo:

~~~sql
CREATE VIRTUAL TABLE paginas_fts USING fts5(texto, content='paginas', content_rowid='id', tokenize='unicode61 remove_diacritics 2');
INSERT INTO paginas_fts(paginas_fts) VALUES('rebuild');
~~~

Compara los totales con el manifiesto. Antes de activar el enlace `LEYES` del Worker, abre una página federal y una estatal desde sus fuentes oficiales. La base de aportaciones sigue su ciclo de publicación separado.

## Bibliotecas y servicios utilizados

### Código abierto de GitHub

- [Cloudflare LLM Chat Application Template](https://github.com/cloudflare/templates/tree/92317dc24e12572bf7fbb6d73c028c94bc7d48af/llm-chat-app-template): plantilla base de Worker y enrutamiento, adaptada para Maña Bot. La recuperación RAG, los catálogos, la validación de citas, los controles de privacidad y los flujos de orientación y participación son código del proyecto.
- [docx](https://github.com/dolanmiu/docx) y [pdfmake](https://github.com/bpampuch/pdfmake): generan en el navegador los archivos Word y PDF.
- [esbuild](https://github.com/evanw/esbuild): empaqueta el generador de escritos del navegador.
- [Wrangler](https://github.com/cloudflare/workers-sdk): ejecuta el Worker local y prepara la publicación o una comprobación en seco.
- [fflate](https://github.com/101arrowz/fflate): utilidad de pruebas para abrir el archivo DOCX y comprobar su contenido.

### Servicios de ejecución externos

- **Cloudflare Workers y Pages** sirven la aplicación. **D1** guarda el índice de fichas, las aportaciones y los conteos; **Workers KV** mantiene la cola de revisión de aportes; **Durable Objects** guardan los perfiles cifrados y administran la cuota del chat.
- **OpenAI Responses API** genera explicaciones a partir del contexto recuperado y puede invocar `web_search` dentro de los dominios oficiales permitidos. La clave se configura como secreto del Worker; nunca llega al navegador.

La interfaz está escrita con HTML, CSS y JavaScript. El servicio y los flujos de la aplicación están en `src/` y `public/`; la generación de escritos se compila desde `frontend/escrito/`. No se necesita un framework de interfaz.

## Próxima etapa del proyecto

Queremos desarrollar nuestro propio **harness para agentes de IA**. Será la capa de software de Maña Bot que asignará cada consulta al agente adecuado, le dará acceso a las fuentes y herramientas que necesite y pedirá revisión a una abogada o un abogado cuando el escrito lo requiera. Hoy la demo coordina la búsqueda y la respuesta mediante el Worker, el RAG y la API de OpenAI.

La ruta prevista es ampliar fuentes por jurisdicción, documentar su vigencia y construir la orquestación por etapas. Cada agente deberá limitarse a su tarea y mostrar evidencia revisable. Un agente no debe publicar una respuesta jurídica o un borrador delicado sin pasar los controles previstos.

## Licencia

El código de la aplicación usa la [licencia MIT](LICENSE). Se conserva el crédito de Cloudflare por la plantilla adaptada. Las fuentes jurídicas, servicios externos, bibliotecas y tipografías pueden tener licencias o condiciones propias.
