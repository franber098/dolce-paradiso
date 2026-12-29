// INTRO: logo -> licuado -> galletitas -> torta -> la forma crece y es la página
const intro = document.getElementById('intro');
if (intro) {
  const telon = intro.querySelector('#telon path');
  const logo = intro.querySelector('.logo');
  // TIEMPOS en milisegundos: cambialos para ajustar el ritmo
  const T = { logo: 600, forma: 500, cambio: 260, expandir: 1800 };
  const TONOS = ['#a70074', '#c2187f', '#8e0062'];   // el fondo cambia con cada forma
  let cuadro, turno = 0;

  const suave = p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  const vista = () => { try { return sessionStorage.getItem('introVista'); } catch { return null; } };
  const guardar = () => { try { sessionStorage.setItem('introVista', 'si'); } catch {} };

  // más grande el número, más chicos los dibujos (en celular se achican menos)
  const escala = () => Math.min(innerWidth, innerHeight) / (innerWidth < 700 ? 420 : 560);

  // pasa las formas (de -100 a 100) a píxeles en el centro de la pantalla
  function enPantalla(forma) {
    const k = escala(), cx = innerWidth / 2, cy = innerHeight / 2;
    return forma.map((anillo, i) => anillo
      ? anillo.map(([x, y]) => [cx + x * k, cy + y * k])
      : Array(i ? 180 : 1100).fill([cx, cy]));                    // parte que no se usa: un punto
  }

  const marco = () => `M0 0H${innerWidth}V${innerHeight}H0Z`;
  const camino = a => 'M' + a.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z';
  const detalle = document.createElementNS('http://www.w3.org/2000/svg', 'path');   // líneas de la torta
  telon.after(detalle);

  // ENTRAR: la silueta de la torta crece como si la cámara se metiera por ella
  function entrar(ms) {
    const cx = innerWidth / 2, cy = innerHeight / 2, k = escala();
    // distancia del centro al borde más cercano de la silueta: define cuánto hay que acercarse
    let cerca = Infinity;
    SILUETA.forEach(([ax, ay], i) => {
      const [bx, by] = SILUETA[(i + 1) % SILUETA.length], dx = bx - ax, dy = by - ay;
      const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
      cerca = Math.min(cerca, Math.hypot(ax + dx * t, ay + dy * t));
    });
    const tope = Math.hypot(cx, cy) / (cerca * k) * 1.08;
    detalle.setAttribute('d', DETALLE);
    detalle.setAttribute('fill', TONOS[2]);
    document.body.classList.add('entrando');
    return animar(ms, p => {
      // crece en proporción (zoom) y arranca suave, así se siente que avanzás
      const z = Math.pow(tope, (1 - Math.cos(Math.PI * p)) / 2);
      telon.setAttribute('d', marco() + camino(SILUETA.map(([x, y]) => [cx + x * k * z, cy + y * k * z])));
      detalle.setAttribute('transform', `translate(${cx} ${cy}) scale(${k * z})`);
      detalle.style.opacity = Math.max(0, 1 - p / .7);
    });
  }

  function dibujar(anillos) {
    telon.setAttribute('d', marco() + anillos.map(camino).join(''));
  }

  function animar(ms, paso) {
    return new Promise(listo => {
      const mio = turno, inicio = performance.now();
      (function seguir(ahora) {
        if (mio !== turno) return;
        const p = Math.min(Math.max((ahora - inicio) / ms, 0), 1);
        paso(p);
        if (p < 1) cuadro = requestAnimationFrame(seguir); else listo();
      })(inicio);
    });
  }

  const transformar = (de, a, ms) => animar(ms, p => {
    const e = suave(p);
    dibujar(de.map((anillo, n) => anillo.map(([x, y], i) => [x + (a[n][i][0] - x) * e, y + (a[n][i][1] - y) * e])));
  });
  const esperar = ms => animar(ms, () => {});

  // espera la foto del inicio, el logo y las letras, así al entrar ya está todo (máximo 5 segundos)
  function cargado() {
    const foto = document.querySelector('.portada > img');
    const logos = new Image();
    logos.src = intro.querySelector('image').getAttribute('href');
    return Promise.race([
      Promise.allSettled([foto.decode(), logos.decode(), document.fonts.ready]),
      new Promise(listo => setTimeout(listo, 5000))
    ]);
  }

  function terminar() {
    turno++;
    cancelAnimationFrame(cuadro);
    document.body.classList.remove('con-intro');
    document.body.classList.add('entrando');
    detalle.removeAttribute('d');
    guardar();
  }

  async function empezar() {
    const mio = ++turno;
    const sigue = () => mio === turno;
    document.body.classList.add('con-intro');
    intro.classList.remove('abierta');
    logo.classList.remove('sale');
    document.body.classList.remove('entrando');
    telon.setAttribute('d', '');
    telon.setAttribute('fill', TONOS[0]);
    detalle.removeAttribute('d');

    await Promise.all([esperar(T.logo), cargado()]); if (!sigue()) return;
    logo.classList.add('sale');

    const formas = FORMAS.map(enPantalla);
    let actual = formas[0].map(a => a.map(() => [innerWidth / 2, innerHeight / 2]));
    dibujar(actual);
    intro.classList.add('abierta');                    // desde acá se ve la foto a través de la silueta
    for (let i = 0; i < formas.length; i++) {
      telon.setAttribute('fill', TONOS[i]);
      await transformar(actual, formas[i], T.cambio); if (!sigue()) return;
      actual = formas[i];
      await esperar(T.forma); if (!sigue()) return;
    }
    await entrar(T.expandir); if (!sigue()) return;
    terminar();
  }

  intro.addEventListener('click', terminar);
  intro.addEventListener('keydown', terminar);
  document.getElementById('repetir').addEventListener('click', () => { scrollTo({ top: 0, behavior: 'instant' }); empezar(); });
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // al recargar (F5) la intro vuelve a salir; al volver desde otra página del sitio, no
  const recarga = performance.getEntriesByType('navigation')[0]?.type === 'reload';
  if ((recarga || !vista()) && !quieto && !location.hash) empezar();
}

// Las cosas aparecen al bajar
if ('IntersectionObserver' in window) {
  document.documentElement.classList.add('js');
  const vigia = new IntersectionObserver(lista => lista.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('visible'); vigia.unobserve(e.target); }
  }), { threshold: 0.1 });
  document.querySelectorAll('.revelar').forEach(el => vigia.observe(el));
}
