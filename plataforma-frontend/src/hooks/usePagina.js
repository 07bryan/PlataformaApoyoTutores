import { useState } from 'react';

export function paginar(datos, solicitada, cantidad = 10) {
  const paginas = Math.max(1, Math.ceil(datos.length / cantidad));
  const pagina = Math.max(1, Math.min(solicitada, paginas));
  const inicio = (pagina - 1) * cantidad;
  return {
    filas: datos.slice(inicio, inicio + cantidad),
    pagina, paginas, total: datos.length, inicio,
  };
}

export function usePagina(datos, filtro = '', cantidad = 10) {
  const [estado, cambiar] = useState({ filtro, pagina: 1 });
  const actual = paginar(datos, estado.filtro === filtro ? estado.pagina : 1, cantidad);
  // Mantener una página válida al filtrar o borrar el último registro.
  if (estado.filtro !== filtro || estado.pagina !== actual.pagina) {
    cambiar({ filtro, pagina: actual.pagina });
  }
  return { ...actual, ir: pagina => cambiar({ filtro, pagina }) };
}
