import './Paginacion.css';

export default function Paginacion({ lista, nombre }) {
  const { pagina, paginas, inicio, filas, total, ir } = lista;
  if (paginas < 2) return null;

  function navegar(evento, destino) {
    const contenido = evento.currentTarget.closest('nav').previousElementSibling;
    ir(destino);
    if (contenido) requestAnimationFrame(() => contenido.scrollIntoView({ block: 'start' }));
  }

  return (
    <nav className="paginacion" aria-label={`Paginación de ${nombre}`}>
      <span aria-live="polite">{inicio + 1}–{inicio + filas.length} de {total}</span>
      <button type="button" disabled={pagina === 1}
        onClick={e => navegar(e, pagina - 1)}>Anterior</button>
      <span aria-label={`Página ${pagina} de ${paginas}`}>{pagina} / {paginas}</span>
      <button type="button" disabled={pagina === paginas}
        onClick={e => navegar(e, pagina + 1)}>Siguiente</button>
    </nav>
  );
}
