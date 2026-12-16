// Íconos del menú principal (trazo con el color del texto)
const base = {
  fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round',
};

// Fresa cortando una pieza (maquinado)
export const IconoMaquinado = () => (
  <svg viewBox="0 0 96 96" strokeWidth="3" {...base} aria-hidden="true">
    <rect x="10" y="68" width="76" height="18" rx="3" />
    <rect x="41" y="8" width="14" height="22" />
    <path d="M39 30h18v38H39z" />
    <path d="M39 42l18-9M39 53l18-9M39 64l18-9" />
    <path d="M26 63l5-4M66 61l5-5" />
    <circle cx="24" cy="58" r="1.6" />
    <circle cx="72" cy="50" r="1.6" />
  </svg>
);

// Inserto de carburo (rombo con barreno central)
export const IconoInserto = () => (
  <svg viewBox="0 0 96 96" strokeWidth="3" {...base} aria-hidden="true">
    <path d="M48 10L80 48L48 86L16 48Z" />
    <path d="M48 25L65 48L48 71L31 48Z" />
    <circle cx="48" cy="48" r="7" />
  </svg>
);

// Llave inglesa (ajustes)
export const IconoLlave = () => (
  <svg viewBox="0 0 24 24" strokeWidth="1.3" {...base} aria-hidden="true">
    <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
  </svg>
);

// Gráfica de condiciones de corte
export const IconoCondiciones = () => (
  <svg viewBox="0 0 96 96" strokeWidth="3" {...base} aria-hidden="true">
    <path d="M14 12v70h72" />
    <path d="M24 66c10-34 22-44 34-30s14 12 24-12" />
    <path d="M24 78h12M52 78h12" />
  </svg>
);

// Herramienta con signo de más (agregar / editar)
export const IconoAgregar = () => (
  <svg viewBox="0 0 96 96" strokeWidth="3" {...base} aria-hidden="true">
    <path d="M40 8L66 34L40 60L14 34Z" />
    <circle cx="40" cy="34" r="6" />
    <circle cx="72" cy="70" r="16" />
    <path d="M72 62v16M64 70h16" />
  </svg>
);
