export const senderKey = (name) => name.normalize("NFKC").replace(/\s+/gu, "").toLowerCase();
