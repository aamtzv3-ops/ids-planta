// Cuadros grandes de menú, centrados y uno junto a otro
export default function MenuCards({ items }) {
  return (
    <div className="menu">
      {items.map(({ clave, titulo, descripcion, Icono, onClick }) => (
        <button key={clave} className="menu-card" onClick={onClick}>
          <Icono />
          <h2>{titulo}</h2>
          {descripcion && <small>{descripcion}</small>}
        </button>
      ))}
    </div>
  );
}
