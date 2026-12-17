import { expect, test } from 'vitest';
import { createElement, useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { paginar, usePagina } from '../src/hooks/usePagina';

const datos = Array.from({ length: 21 }, (_, i) => i + 1);

test('cambiar el filtro desde la segunda página vuelve a la primera', () => {
  function Consulta() {
    const [filtro, filtrar] = useState('');
    const lista = usePagina(datos, filtro);
    if (!filtro && lista.pagina === 1) lista.ir(2);
    if (!filtro && lista.pagina === 2) filtrar('U-1');
    return String(lista.pagina);
  }
  expect(renderToStaticMarkup(createElement(Consulta))).toBe('1');
});

test('recorre todos los resultados sin repetir ni omitir registros', () => {
  const paginas = [1, 2, 3].map(i => paginar(datos, i));
  expect(paginas.flatMap(p => p.filas)).toEqual(datos);
  expect(paginas[2]).toMatchObject({ filas: [21], paginas: 3, total: 21 });
});

test('retrocede cuando se elimina el único registro de la última página', () => {
  expect(paginar(datos.slice(0, 20), 3).pagina).toBe(2);
  expect(paginar([], 2)).toMatchObject({ pagina: 1, filas: [], total: 0 });
});

test('pagina las tarjetas y las opciones en grupos de seis', () => {
  expect(paginar(datos, 2, 6).filas).toEqual([7, 8, 9, 10, 11, 12]);
});
