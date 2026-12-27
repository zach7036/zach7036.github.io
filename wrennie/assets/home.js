/** The address of a station on a home network, or null for anything else: no other site gets to ask from here. */
function homeStation(text) {
  let url;
  try { url = new URL(text); } catch { return null; }
  if (!/^https?:$/.test(url.protocol) || url.origin !== text) return null;
  const name = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (name.includes(':')) return name === '::1' || /^f[cde]/.test(name) ? url : null;
  const parts = name.split('.');
  if (parts.length === 4 && parts.every((p) => /^\d{1,3}$/.test(p))) {
    const [a, b] = parts.map(Number);
    return a === 10 || a === 127 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31) || (a === 169 && b === 254) || (a === 100 && b >= 64 && b <= 127) ? url : null;
  }
  return parts.length === 1 || /\.(local|localhost|lan|home|internal|localdomain|box|home\.arpa|ts\.net)$/.test(name) ? url : null;
}
