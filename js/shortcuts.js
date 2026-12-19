export function initShortcuts(search) {
  const help = document.querySelector('#help');
  const input = document.querySelector('.to-do__input');
  document.querySelector('.shortcuts').onclick = () => help.showModal();
  help.querySelector('button').onclick = () => help.close();

  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.repeat ||
        document.querySelector('dialog[open], #menu:not([hidden])')) return;
    if (event.key === 'Escape' && search.isOpen) {
      event.preventDefault();
      search.close();
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey ||
        event.target.closest('input, textarea, select, [contenteditable]')) return;
    if (event.key === '?') help.showModal();
    else if (event.key === '/' || event.code === 'Slash') search.open();
    else if (event.code === 'KeyN') input.focus();
    else return;
    event.preventDefault();
  });
}
