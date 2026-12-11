export default {
  fetch(request, env) {
    return env.ORIENTACION.fetch(request);
  }
};
