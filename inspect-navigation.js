export const navigationSelector = ':is(header, nav, [role="navigation"]) :is(a[href], button, [role="link"], [role="button"])';

// This function runs inside Chromium through page.evaluate and has no imports.
export function inspectNavigation(selector) {
  const viewportWidth = document.documentElement.clientWidth;
  const findings = [];
  let checked = 0;

  for (const element of document.querySelectorAll(selector)) {
    if (element.closest('[hidden], [inert], [aria-hidden="true"]') ||
        !element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
      continue;
    }

    const box = element.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) continue;
    checked++;

    let left = 0;
    let right = viewportWidth;
    let clippedBy = 'viewport';
    for (let parent = element.parentElement; parent && parent !== document.documentElement; parent = parent.parentElement) {
      if (getComputedStyle(parent).overflowX === 'visible') continue;
      const boundary = parent.getBoundingClientRect();
      const scale = parent.offsetWidth ? boundary.width / parent.offsetWidth : 1;
      const innerLeft = boundary.left + parent.clientLeft * scale;
      const innerRight = innerLeft + parent.clientWidth * scale;
      if ((box.left < innerLeft && innerLeft > left) || (box.right > innerRight && innerRight < right)) {
        clippedBy = parent.id ? `#${CSS.escape(parent.id)}` : parent.localName;
      }
      left = Math.max(left, innerLeft);
      right = Math.min(right, innerRight);
    }

    const visibleWidth = Math.max(0, Math.min(box.right, right) - Math.max(box.left, left));
    const clippedWidth = box.width - visibleWidth;
    if (clippedWidth <= 2) continue;

    const labelledBy = (element.getAttribute('aria-labelledby') ?? '').split(/\s+/)
      .map(id => document.getElementById(id)?.textContent ?? '').join(' ');
    const label = [labelledBy, element.getAttribute('aria-label'), element.textContent,
      element.querySelector('img[alt]')?.getAttribute('alt'), element.getAttribute('title')]
      .map(value => value?.replace(/\s+/g, ' ').trim())
      .find(Boolean);
    findings.push({
      label: label || element.localName,
      target: element.getAttribute('href'),
      clippedBy,
      clippedPixels: Math.round(clippedWidth),
      elementPixels: Math.round(box.width),
    });
  }

  return { checked, findings };
}
