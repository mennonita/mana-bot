# Maña Bot

**Orientación jurídica gratuita para cualquier persona que necesite ayuda legal en México.**

¿Qué puedes pedir, dónde te ayudan gratis y qué otra vía existe si te cierran la puerta? Maña Bot nace para quien enfrenta el sistema de justicia sin dinero, poder o contactos. Llamamos *mañas* a las trabas y abusos que la gente encuentra en la práctica. Buscamos documentar cómo reconocerlos y qué opciones legales tiene una persona para responder.

## Prueba la demo del hackatón

Abre la [demo pública de Maña Bot](https://mana-bot-mx.pages.dev/). En **Escribe tu pregunta** plantea un ejemplo ficticio con tus palabras y pulsa **Enviar pregunta**. Puedes preguntar por otra materia o continuar el mismo asunto. Abre las fuentes de la respuesta para consultar el documento original. Para probar únicamente los ejemplos sin conexión, sigue estos pasos.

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

Abre el [chat de aportaciones](https://mana-bot-mx.pages.dev/#aportar) y cuenta una barrera y una vía legal para atenderla, sin nombres ni datos de expedientes. El bot identifica las categorías, aclara lo necesario y muestra qué se guardará. Al confirmar, envía únicamente estado, materia, barrera, alternativa y un folio a la cola privada de revisión. Con el folio puedes pedir el retiro en el mismo chat. Los aportes nuevos se conservan en un espacio privado de Workers KV. Si la base anterior alcanza su cuota de escritura, el chat informa que el retiro de un aporte anterior está pendiente y el Worker reintenta el borrado después del reinicio diario de la cuota. En el escenario puedes proyectar el [QR de aportaciones](docs/qr-aportes.png).

## Consulta una ley y abre la página citada

Prueba «¿Qué dice el artículo 87 de la Ley Federal del Trabajo sobre el aguinaldo?». Abre la referencia para consultar la página del PDF oficial. La búsqueda legislativa usa una base independiente llamada `LEYES`. La edición del 11 de diciembre contiene 766 documentos federales y de Jalisco con 48,922 páginas con texto extraído. El índice conserva también material histórico, alterno y escaneado para revisar su procedencia. Al filtrar por estado del catálogo, tipo de documento y calidad del texto, quedan 759 documentos con 46,579 páginas consultables. Los directorios y las rutas de ayuda se mantienen en sus fichas específicas.

Pídele al bot «Hazme un escrito para saber cómo va mi trámite» en el [chat de Maña Bot](https://mana-bot-mx.pages.dev/#escrito). Puede partir de lo que ya contaste, incorporar correcciones y mostrar el texto con botones para descargarlo en Word editable o PDF. Puedes usar datos ficticios. El borrador se prepara en esa pestaña y se presenta ante la oficina correspondiente por separado.

Los dos formatos usan el mismo texto. Maña Bot integra [docx](https://github.com/dolanmiu/docx) y [pdfmake](https://github.com/bpampuch/pdfmake). Los saltos de página pueden variar.

## Cuenta opcional para escritos

Puedes pedir orientación y descargar un escrito como invitado. Si quieres reutilizar el nombre con el que firmas, abre **Mi cuenta** en el chat. Para probar la demo, usa un nombre ficticio. La cuenta conserva el nombre que confirmes. Con **Guardar este trámite** también puedes conservar la oficina, la fecha y el folio del escrito que elijas. Puedes retomar ese mismo trámite en otro dispositivo. Cada escrito nuevo empieza con sus propios datos.

Descarga el archivo de acceso y guárdalo en un lugar privado. Quien tenga una copia puede abrir la cuenta en otro dispositivo. Si pierdes el archivo y ya cerraste todas las sesiones, Maña Bot no puede recuperarlo por correo. Elige recordar la cuenta únicamente en un dispositivo tuyo. En **Mi cuenta** puedes cambiar el nombre, cerrar sesión o eliminar el perfil.

El navegador cifra el perfil antes de enviarlo al servicio de cuentas. El nombre guardado se usa en el borrador local. El chat de orientación jurídica envía a OpenAI el texto que escribas en esa consulta.

## Demanda laboral de práctica

Abre [la entrevista de despido](https://mana-bot-mx.pages.dev/#demanda) para preparar un caso ficticio de una persona empleada en una empresa privada. El chat pregunta por los datos de cada parte, las condiciones del empleo, el despido, las prestaciones reclamadas, las pruebas, la conciliación y los anexos. Puedes omitir lo que desconozcas y revisar los pendientes antes de descargar el borrador en Word o PDF. La norma de referencia es la [Ley Federal del Trabajo, artículo 872](https://www.diputados.gob.mx/LeyesBiblio/pdf/LFT.pdf#page=355).

Las respuestas de la entrevista se procesan en la pestaña. Puedes guardar el borrador de práctica cifrado en tu cuenta, retomarlo en otro dispositivo o borrarlo. Guardar una demanda requiere confirmación. Los mensajes de orientación general que escribas fuera de la entrevista se envían a OpenAI. Para un asunto real puedes consultar la [orientación gratuita de PROFEDET](https://www.gob.mx/profedet/articulos/que-hacer-si-te-despiden-profedet-defiende-tus-derechos-laborales).

## Desarrollo local

La interfaz usa HTML, CSS y JavaScript. El chat libre envía la pregunta y hasta dos intercambios previos al Worker. Consulta la revisión indicada en `CHAT_CORPUS_REVISION` y puede buscar en sitios oficiales mexicanos para responder otros temas. Ante falta de sustento pide precisar la consulta. La conversación se mantiene en la pestaña mientras está abierta. Escribe ejemplos ficticios sin datos personales. El servidor configura las solicitudes a OpenAI con `store: false`. D1 guarda contadores agregados de uso del chat libre.

 Al pulsar **Explicar con IA**, el Worker busca en Cloudflare D1 los fragmentos oficiales del caso seleccionado. La búsqueda usa texto completo (FTS5), la jurisdicción y una revisión concreta del catálogo. OpenAI recibe los fragmentos recuperados y redacta una explicación breve. El servidor proporciona los enlaces oficiales para que la persona pueda abrirlos. Los canales de ayuda y el ejemplo preparado se pueden consultar aunque falle la búsqueda o la generación.

El catálogo activo contiene 19 fichas documentales de fuentes oficiales mexicanas en [fuentes-ampliadas.sql](fuentes-ampliadas.sql). Cubre detención y búsqueda de personas, corrupción, violencia contra las mujeres y protección de niñas, niños y adolescentes. Los derechos de la persona imputada se apoyan en una fuente nacional. Las instituciones y servicios del piloto corresponden a Jalisco. Para ampliar la cobertura, agrega las fuentes de la entidad y comprueba qué afirmaciones sustenta cada una antes de publicarlas. Las aportaciones del chat alimentan una cola de revisión separada.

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

La dirección pública `mana-bot-mx.pages.dev` reenvía solicitudes al mismo Worker mediante el vínculo de servicio `ORIENTACION`. La entrada original en `workers.dev` también sirve la demo.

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
