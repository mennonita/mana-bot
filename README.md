# Maña Bot

**Orientación jurídica gratuita para cualquier persona que necesite ayuda legal en México.**

¿Qué puedes pedir, dónde te ayudan gratis y qué otra vía existe si te cierran la puerta? Maña Bot nace para quien enfrenta el sistema de justicia sin dinero, poder o contactos. Llamamos *mañas* a las trabas y abusos que la gente encuentra en la práctica. Buscamos documentar cómo reconocerlos y qué opciones legales tiene una persona para responder.

## Prueba la demo del hackatón

1. Descarga el ZIP desde **Code → Download ZIP** y descomprímelo.
2. Abre **public/index.html** en un navegador. Los ejemplos funcionan sin instalar programas, abrir una cuenta o configurar una clave de IA.
3. Elige un caso y despliega la pregunta de seguimiento. Para consultar las fuentes oficiales necesitarás conexión a internet.

![Vista de la demo de Maña Bot con el caso de detención de un familiar](docs/vista.jpg)

La demo muestra tres situaciones ficticias de Jalisco. Los teléfonos y enlaces de ayuda están incluidos en la página y siguen disponibles si falla el servicio de IA.

| Situación | Orientación y fuentes |
| --- | --- |
| Detuvieron a un familiar | Derechos de la persona adulta imputada, búsqueda y defensa pública. [CNPP, art. 113](https://www.diputados.gob.mx/LeyesBiblio/pdf/CNPP.pdf#page=32) · [Registro Nacional de Detenciones](https://consultasdetenciones.sspc.gob.mx/) · [Defensoría de Jalisco](https://misprogramas.jalisco.gob.mx/programas/panel/programa/229) |
| Me piden una mordida | Diferencias entre denunciar un posible hecho de corrupción y presentar una queja por violaciones de derechos humanos. [Fiscalía Anticorrupción](https://fiscaliaanticorrupcion.jalisco.gob.mx/denuncia) · [CEDHJ](https://cedhj.org.mx/formulario_queja) |
| Mi pareja me amenaza | Atención gratuita y orientación sobre medidas de protección. [Red de Centros de Justicia para las Mujeres](https://redcjm.jalisco.gob.mx/) · [Directorio](https://redcjm.jalisco.gob.mx/paginared_sedes) |

La página incluye un acceso directo a la [Procuraduría de Protección de Niñas, Niños y Adolescentes de Jalisco](https://difjalisco.gob.mx/quienes-somos/directorio/Procuradur%C3%ADa-de-Protecci%C3%B3n-de-Ni%C3%B1as%2C-Ni%C3%B1os-y-Adolescentes-del-Estado-de-Jalisco). La información es general. Ante peligro inmediato, llama al **911** si puedes hacerlo con seguridad.

## Participa con una maña

Invitamos a las y los abogados del hackatón a compartir un ejemplo ficticio con el equipo y a revisar aportaciones de su especialidad. Una ficha útil incluye los siguientes datos.

- Estado, municipio cuando corresponda, fuero y materia.
- Una barrera concreta y cómo puede reconocerla la persona.
- Primer paso legal y seguro, una alternativa gratuita y la institución a la que puede acudir.
- Fuente oficial y fecha en que se consultó.

Protege la confidencialidad de tus clientes. Evita publicar datos personales, documentos o relatos identificables. La propuesta es revisar cada ficha con profesionales de la materia antes de usarla como referencia o caso de prueba.

## Desarrollo local

La interfaz usa HTML, CSS y JavaScript. El Worker acepta un identificador de caso y puede pedir a OpenAI una explicación adicional a partir de una ficha predefinida. Cada respuesta de IA se identifica en pantalla. Las fuentes y teléfonos de la demo están definidos en el HTML.

Para ejecutar el Worker usa Node.js 22 o posterior y npm desde la raíz del repositorio.

```sh
npm ci
npm test
npm run check
npm run dev
```

Abre la URL local que muestra Wrangler. Las pruebas usan respuestas simuladas y la verificación de compilación ejecuta una publicación en seco. Para activar **Explicar con IA**, configura `OPENAI_API_KEY` en un archivo local `.dev.vars` excluido de Git y reinicia el servidor. Verifica el acceso al modelo indicado en `wrangler.jsonc`. Las llamadas reales consumen la cuota del proyecto. [API Responses](https://developers.openai.com/api/reference/resources/responses/methods/create) · [Secretos del Worker](https://developers.cloudflare.com/workers/configuration/secrets/)

## Evolución prevista

Queremos ampliar el catálogo por jurisdicción, documentar la vigencia de las fuentes y evaluar agentes que preparen borradores editables bajo revisión profesional. La versión del hackatón usa ejemplos cerrados y fichas preparadas. Las aportaciones al proyecto requieren validación y no entrenan automáticamente un modelo.

## Licencia y atribución

Código de la aplicación bajo [licencia MIT](LICENSE). El enrutamiento del Worker se adaptó de [Cloudflare LLM Chat Application Template](https://github.com/cloudflare/templates/tree/92317dc24e12572bf7fbb6d73c028c94bc7d48af/llm-chat-app-template). Los servicios externos y las fuentes jurídicas tienen sus propias condiciones.
