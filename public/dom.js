/** Patch existing nodes so polling retains focus, selections and open disclosures. */
function key(node) {
  if (node.nodeType !== 1) return null;
  for (const attr of ['id', 'data-key', 'data-request', 'data-session', 'data-dismiss', 'data-copy', 'data-open', 'data-close', 'data-more', 'data-parked']) {
    if (node.hasAttribute(attr)) return `${node.tagName}:${attr}:${node.getAttribute(attr)}`;
  }
  return null;
}

function patchNode(node, next) {
  if (node.nodeType === 3) {
    if (node.data !== next.data) node.data = next.data;
    return;
  }
  if (node.nodeType !== 1) return;
  for (const attr of [...node.attributes]) {
    if (node.tagName === 'DETAILS' && attr.name === 'open') continue;
    if (!next.hasAttribute(attr.name)) node.removeAttribute(attr.name);
  }
  for (const attr of next.attributes) {
    if (node.getAttribute(attr.name) !== attr.value) node.setAttribute(attr.name, attr.value);
  }
  patchChildren(node, next);
}

function patchChildren(parent, next) {
  const old = [...parent.childNodes];
  const used = new Set();
  let cursor = parent.firstChild;
  for (const desired of [...next.childNodes]) {
    const id = key(desired);
    let node = old.find((candidate) => !used.has(candidate) && candidate.nodeType === desired.nodeType &&
      (id ? key(candidate) === id : !key(candidate) && candidate.nodeName === desired.nodeName));
    if (!node) node = desired.cloneNode(true);
    else patchNode(node, desired);
    used.add(node);
    if (node !== cursor) parent.insertBefore(node, cursor);
    cursor = node.nextSibling;
  }
  for (const node of old) if (!used.has(node)) node.remove();
}

export function patchHtml(container, html) {
  const template = document.createElement('template');
  template.innerHTML = html;
  patchChildren(container, template.content);
}
