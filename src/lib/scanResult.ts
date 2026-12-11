/** Make sense of what a QR code or barcode holds. Pure, for tests. */
export type ScanKind = "url" | "wifi" | "email" | "phone" | "sms" | "contact" | "geo" | "text";

export interface ScanInfo {
  kind: ScanKind;
  title: string;
  fields: [string, string][];
  /** A safe link to offer (http, https, mailto, tel, sms, geo only). */
  href?: string;
}

function wifiField(raw: string, key: string): string {
  const m = new RegExp(`(?:^|;)${key}:((?:\\\\.|[^;])*)`).exec(raw);
  return m ? m[1].replace(/\\(.)/g, "$1") : "";
}

export function describeScan(text: string): ScanInfo {
  const t = text.trim();
  if (/^https?:\/\/\S+$/i.test(t)) {
    let host = t;
    try {
      host = new URL(t).host;
    } catch {
      /* keep text */
    }
    return { kind: "url", title: "Web link", fields: [["Site", host], ["Address", t]], href: t };
  }
  if (/^WIFI:/i.test(t)) {
    const body = t.slice(5);
    const security = wifiField(body, "T") || "None";
    const fields: [string, string][] = [["Network", wifiField(body, "S")], ["Security", security === "nopass" ? "None" : security]];
    const pass = wifiField(body, "P");
    if (pass) fields.push(["Password", pass]);
    if (/(?:^|;)H:true/i.test(body)) fields.push(["Hidden", "Yes"]);
    return { kind: "wifi", title: "Wi-Fi network", fields };
  }
  if (/^mailto:/i.test(t)) {
    const [addr, query = ""] = t.slice(7).split("?");
    const q = new URLSearchParams(query);
    const fields: [string, string][] = [["To", decodeURIComponent(addr)]];
    if (q.get("subject")) fields.push(["Subject", q.get("subject")!]);
    if (q.get("body")) fields.push(["Message", q.get("body")!]);
    return { kind: "email", title: "Email", fields, href: t };
  }
  if (/^MATMSG:/i.test(t)) {
    const get = (k: string) => (new RegExp(`${k}:([^;]*)`).exec(t)?.[1] ?? "");
    const to = get("TO");
    return { kind: "email", title: "Email", fields: [["To", to], ["Subject", get("SUB")], ["Message", get("BODY")]].filter((f) => f[1]) as [string, string][], href: "mailto:" + to };
  }
  if (/^tel:/i.test(t)) return { kind: "phone", title: "Phone number", fields: [["Number", t.slice(4)]], href: t };
  if (/^(sms|smsto):/i.test(t)) {
    const [, num = "", msg = ""] = /^(?:sms|smsto):([^:?]*)[:?]?(?:body=)?(.*)$/i.exec(t) ?? [];
    const fields: [string, string][] = [["Number", num]];
    if (msg) fields.push(["Message", decodeURIComponent(msg)]);
    return { kind: "sms", title: "Text message", fields, href: "sms:" + num };
  }
  if (/^geo:/i.test(t)) return { kind: "geo", title: "Location", fields: [["Coordinates", t.slice(4).split("?")[0]]], href: t };
  if (/^BEGIN:VCARD/i.test(t)) {
    const line = (k: string) => (new RegExp(`^${k}(?:;[^:]*)?:(.*)$`, "im").exec(t)?.[1] ?? "").replace(/\\,/g, ",").trim();
    const fields: [string, string][] = [
      ["Name", line("FN") || line("N").split(";").filter(Boolean).reverse().join(" ")],
      ["Phone", line("TEL")],
      ["Email", line("EMAIL")],
      ["Company", line("ORG")],
      ["Website", line("URL")],
    ];
    return { kind: "contact", title: "Contact card", fields: fields.filter((f) => f[1]) };
  }
  return { kind: "text", title: "Text", fields: [["Text", t]] };
}
