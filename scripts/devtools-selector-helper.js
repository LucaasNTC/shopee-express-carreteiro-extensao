// Cole no Console do DevTools (F12 -> Console) na tela desejada para
// descobrir rapidamente a classe/ID/atributo do código de pedido/carga.
// Substitua CODIGO_DA_TELA pelo código visível na página.

const TARGET = 'CODIGO_DA_TELA';

[...document.querySelectorAll('*')]
  .filter((el) => el.children.length === 0 && (el.textContent || '').includes(TARGET))
  .map((el) => ({
    tag: el.tagName,
    id: el.id || null,
    className: el.className || null,
    dataTestId: el.getAttribute('data-testid'),
    parentClass: el.parentElement?.className || null
  }));
