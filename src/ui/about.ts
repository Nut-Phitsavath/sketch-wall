// The owner's words and links. Placeholder until they supply them (spec §6 About).
export const ABOUT = {
  paragraphs: [
    'Every sketch I make goes up on this wall, in the order I drew it. Heads, studies, full bodies: the finished ones and the messy ones.',
  ],
  links: [] as { label: string; url: string }[],
};

export function renderAbout(el: HTMLElement) {
  el.replaceChildren();
  for (const t of ABOUT.paragraphs) { const p = document.createElement('p'); p.textContent = t; el.append(p); }
  if (!ABOUT.links.length) {
    const p = document.createElement('p'); p.className = 'ph'; p.textContent = 'Placeholder: your bio and social links go here.'; el.append(p);
    return;
  }
  const p = document.createElement('p');
  ABOUT.links.forEach((l, i) => {
    const a = document.createElement('a'); a.href = l.url; a.textContent = l.label; a.rel = 'me noopener'; a.target = '_blank';
    p.append(...(i ? [' · ', a] : [a]));
  });
  el.append(p);
}
