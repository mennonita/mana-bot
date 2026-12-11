// Las intenciones explícitas del enlace tienen prioridad sobre un envío anterior.
try {
  const pregunta = sessionStorage.getItem('mana-pregunta-entrada');
  sessionStorage.removeItem('mana-pregunta-entrada');
  if (!location.hash && pregunta?.trim()) {
    document.querySelector('#question-input').value = pregunta;
    document.querySelector('#send-question').click();
  }
} catch {
  // El editor también funciona sin acceso al almacenamiento de la pestaña.
}
