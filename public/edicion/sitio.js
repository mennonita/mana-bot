(() => {
  const paginas = [
    ['/consulta/', 'Consultar'], ['/guias/', 'Guías'], ['/escritos/', 'Escritos'],
    ['/participa/', 'Participa'], ['/proyecto/', 'El proyecto']
  ];
  const enlace = ([ruta, nombre]) => {
    const actual = location.pathname === ruta ? ' aria-current="page"' :
      location.pathname.startsWith(ruta) ? ' aria-current="location"' : '';
    return `<a href="${ruta}"${actual}>${nombre}</a>`;
  };
  const marca = '<a class="mb-brand" href="/" aria-label="Maña Bot, inicio"><span class="mana-wordmark" aria-hidden="true"><strong>ma<span class="mana-tilde">n</span>a</strong><span>bot</span></span></a>';
  const ayuda = enlace(['/ayuda/', 'Ayuda urgente']).replace('<a ', '<a class="mb-help" ');
  const iconoMenu = '<svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 6h16M2 10h16M2 14h16"/></svg>';
  const cabecera = document.querySelector('[data-cabecera]');
  const pie = document.querySelector('[data-pie]');
  if (cabecera) {
    const principal = document.querySelector('main');
    if (!principal.id) principal.id = 'mb-main';
    cabecera.innerHTML = `<a class="mb-skip" href="#${principal.id}">Saltar al contenido</a>
      <div class="mb-bar">${marca}<nav class="mb-wide" aria-label="Principal">${paginas.map(enlace).join('')}</nav>
      <div class="mb-tools">${ayuda}<button class="mb-menu" type="button" aria-expanded="false" aria-controls="mb-nav"><span>Menú</span>${iconoMenu}</button></div></div>
      <nav id="mb-nav" hidden aria-label="Menú móvil">${paginas.map(enlace).join('')}</nav>`;
    const boton = cabecera.querySelector('.mb-menu');
    const menu = cabecera.querySelector('#mb-nav');
    function mostrar(abierto) {
      boton.setAttribute('aria-expanded', String(abierto));
      menu.hidden = !abierto;
    }
    boton.addEventListener('click', () => mostrar(menu.hidden));
    cabecera.addEventListener('keydown', evento => {
      if (evento.key === 'Escape' && !menu.hidden) { mostrar(false); boton.focus(); }
    });
    matchMedia('(min-width: 58.01rem)').addEventListener('change', evento => { if (evento.matches) mostrar(false); });
  }
  if (pie) {
    pie.innerHTML = `<div class="mb-foot">${marca}<nav aria-label="Pie de página">
      ${[...paginas, ['/privacidad/', 'Privacidad'], ['/mapa/', 'Mapa del sitio']].map(enlace).join('')}</nav>${ayuda}</div>`;
  }
  const avisos = document.querySelectorAll('[data-aviso-consulta]');
  if (avisos.length && ['localhost', '127.0.0.1'].includes(location.hostname)) {
    // El mismo Worker local también puede arrancar con un proveedor configurado.
    fetch('/api/status', { cache: 'no-store' })
      .then(respuesta => respuesta.ok ? respuesta.json() : null)
      .then(estado => {
        if (estado?.enabled !== false) return;
        avisos.forEach(nota => {
          nota.textContent = nota.dataset.avisoLocal || 'Vista previa con fuentes locales.';
        });
      })
      .catch(() => { /* El texto inicial explica el uso condicional de IA. */ });
  }
})();
