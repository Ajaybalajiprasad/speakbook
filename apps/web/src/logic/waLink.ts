/** WhatsApp share link; no phone lets the vendor pick the contact. */
export function waLink(phone: string | undefined, text: string) {
  const digits = phone?.replace(/\D/g, "") ?? "";
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
