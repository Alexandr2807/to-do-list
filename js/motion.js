const reduced = matchMedia('(prefers-reduced-motion: reduce)');

export function celebrate() {
  if (reduced.matches) return;
  document.querySelector('.brand img').animate([
    { transform: 'translate(0, 0)' },
    { transform: 'translate(-4px, 4px) rotate(-12deg)', offset: 0.22 },
    { transform: 'translate(27px, -24px) rotate(8deg)', opacity: 0, offset: 0.48 },
    { transform: 'translate(-18px, 14px)', opacity: 0, offset: 0.5 },
    { transform: 'translate(0, 0)', opacity: 1 },
  ], { duration: 850, easing: 'ease-in-out' });
}

// Only animate the layout. Persistence and undo never have to wait for a frame.
export function animateRemoval(list, index, commit) {
  const height = list.children[index]?.offsetHeight;
  commit();
  if (reduced.matches) return;
  if (!height || !list.children[index]) {
    list.parentElement.querySelector('footer').animate([
      { transform: 'translateY(12px)', opacity: .35 }, { transform: 'none', opacity: 1 },
    ], { duration: 180, easing: 'ease-out' });
    return;
  }
  for (const row of [...list.children].slice(index, index + 10)) {
    row.animate([{ transform: 'translateY(' + height + 'px)' }, { transform: 'none' }],
      { duration: 170, easing: 'ease-out' });
  }
}
