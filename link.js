// نقل المفتاح إلى جهاز آخر: رمز QR يحمل المفتاح مشفّرًا، ولا يُفتح إلا بالرقم الظاهر بجانبه
const LINK = '#link=';
const linkKey = async (pin, salt) => crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 1000000 },
  await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
async function sealKey(key) {
  const pin = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0'), head = crypto.getRandomValues(new Uint8Array(28));
  const box = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: head.slice(16) }, await linkKey(pin, head.slice(0, 16)), new TextEncoder().encode(key)));
  return { pin, code: btoa(String.fromCharCode(...head, ...box)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') };
}
async function openKey(code, pin) {
  const b = Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(16, 28) }, await linkKey(pin, b.slice(0, 16)), b.slice(28)));
}
// الأرقام العربية ٠-٩ والفارسية تُقبل أيضًا
const digits = s => s.replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 1776).replace(/\D/g, '');
