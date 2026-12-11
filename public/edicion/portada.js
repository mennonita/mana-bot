const rutasAnteriores = new Map([
  ['#preguntar', '/consulta/'],
  ['#cuenta', '/consulta/#cuenta'],
  ['#demanda', '/consulta/#demanda'],
  ['#escrito', '/consulta/#escrito'],
  ['#aportar', '/consulta/#aportar'],
  ['#retirar', '/consulta/#retirar'],
  ['#mission', '/proyecto/'],
  ['#examples', '/consulta/'],
  ['#workflow-heading', '#escrito-titulo'],
  ['#community-heading', '/participa/']
]);

function abrirRutaAnterior() {
  const destino = rutasAnteriores.get(location.hash);
  if (destino) location.replace(destino);
}

abrirRutaAnterior();
addEventListener('hashchange', abrirRutaAnterior);

document.querySelector('#entrada').addEventListener('submit',e=>{
  e.preventDefault();
  const input=document.querySelector('#question-input'), text=input.value.trim();
  if(!text){input.setCustomValidity('Escribe tu pregunta.');input.reportValidity();return;}
  try{sessionStorage.setItem('mana-pregunta-entrada',text);}catch{input.setCustomValidity('Tu navegador bloqueó el traslado de la pregunta. Abre Consultar en el menú para escribir directamente.');input.reportValidity();return;}
  location.assign('/consulta/');
});
document.querySelector('#question-input').addEventListener('input',e=>e.target.setCustomValidity(''));
