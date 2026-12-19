const menu = document.getElementById('menu');
let trigger = null;

export function closeMenu(restoreFocus = false) {
  if (!trigger) return;
  trigger.setAttribute('aria-expanded', 'false');
  if (restoreFocus) trigger.focus({ preventScroll: true });
  trigger = null;
  menu.hidden = true;
  menu.replaceChildren();
}

function menuIcon(name) {
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS(icon.namespaceURI, 'use');
  use.setAttribute('href', '#' + name);
  icon.setAttribute('aria-hidden', 'true');
  icon.append(use);
  return icon;
}

export function openMenu(anchor, options) {
  if (trigger === anchor) return closeMenu(true);
  closeMenu();
  trigger = anchor;
  trigger.setAttribute('aria-expanded', 'true');
  menu.classList.toggle('category-menu', options[0].icon === 'plus');
  for (const option of options) {
    const button = document.createElement('button');
    button.textContent = option.title;
    if (option.icon === 'plus') button.className = 'new-category';
    if (option.icon === 'trash') button.className = 'danger';
    if (option.selected) {
      button.className = 'selected';
      button.setAttribute('aria-current', 'true');
      button.append(menuIcon('check'));
    }
    if (option.icon) button.prepend(menuIcon(option.icon));
    button.onclick = () => {
      closeMenu(true);
      option.action();
    };
    if (option.tag) {
      button.dataset.tag = option.tag;
      button.style.setProperty('--dot', option.color);
      const row = document.createElement('div');
      const edit = document.createElement('button');
      edit.title = 'Изменить категорию «' + option.title + '»';
      edit.setAttribute('aria-label', edit.title);
      edit.className = 'edit-category';
      edit.append(menuIcon('edit'));
      edit.onclick = () => {
        closeMenu(true);
        option.onEdit();
      };
      const remove = document.createElement('button');
      remove.title = 'Удалить категорию «' + option.title + '»';
      remove.setAttribute('aria-label', remove.title);
      remove.className = 'delete-category';
      remove.append(menuIcon('trash'));
      remove.onclick = () => option.onRemove();
      row.append(button, edit, remove);
      menu.append(row);
    } else {
      menu.append(button);
    }
  }
  menu.hidden = false;
  menu.scrollTop = 0;
  const rect = anchor.getBoundingClientRect();
  const below = rect.bottom + 5;
  const above = rect.top - menu.offsetHeight - 5;
  const top = below + menu.offsetHeight < innerHeight - 8 ? below :
    above >= 8 ? above : (innerHeight - menu.offsetHeight) / 2;
  menu.style.top = Math.max(8, top) + 'px';
  menu.style.left = Math.max(8, Math.min(rect.right, innerWidth - 8) - menu.offsetWidth) + 'px';
  const selected = menu.querySelector('.selected') || menu.firstElementChild;
  selected.focus({ preventScroll: true });
  if (selected.getBoundingClientRect().bottom > menu.getBoundingClientRect().bottom) {
    selected.scrollIntoView({ block: 'nearest' });
  }
}

menu.onkeydown = event => {
  const current = document.activeElement;
  if (event.key === 'Escape') closeMenu(true);
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    const buttons = [...menu.querySelectorAll('button')];
    const step = event.key === 'ArrowDown' ? 1 : -1;
    buttons[(buttons.indexOf(current) + step + buttons.length) % buttons.length].focus();
  }
  if (event.key === 'Tab') closeMenu(true);
};
document.addEventListener('pointerdown', event => {
  if (document.querySelector('dialog[open]')) return;
  if (!menu.contains(event.target) && !trigger?.contains(event.target)) closeMenu();
});
window.addEventListener('resize', () => closeMenu());
window.addEventListener('scroll', () => closeMenu(), { passive: true });
