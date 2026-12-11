/**
 * Office (Word, Excel, PowerPoint) document properties. These files are ZIP
 * packages; the properties live in docProps/core.xml and docProps/app.xml.
 * Editing rewrites only those two parts and keeps every other part as it is.
 */
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from "fflate";

export interface OfficeField {
  key: string;
  label: string;
  part: "core" | "app";
  tag: string;
  kind: "text" | "date" | "number";
}

export const officeFields: OfficeField[] = [
  { key: "title", label: "Title", part: "core", tag: "dc:title", kind: "text" },
  { key: "subject", label: "Subject", part: "core", tag: "dc:subject", kind: "text" },
  { key: "creator", label: "Author", part: "core", tag: "dc:creator", kind: "text" },
  { key: "keywords", label: "Keywords", part: "core", tag: "cp:keywords", kind: "text" },
  { key: "description", label: "Comments", part: "core", tag: "dc:description", kind: "text" },
  { key: "category", label: "Category", part: "core", tag: "cp:category", kind: "text" },
  { key: "contentStatus", label: "Status", part: "core", tag: "cp:contentStatus", kind: "text" },
  { key: "lastModifiedBy", label: "Last saved by", part: "core", tag: "cp:lastModifiedBy", kind: "text" },
  { key: "revision", label: "Revision number", part: "core", tag: "cp:revision", kind: "number" },
  { key: "created", label: "Created", part: "core", tag: "dcterms:created", kind: "date" },
  { key: "modified", label: "Last modified", part: "core", tag: "dcterms:modified", kind: "date" },
  { key: "lastPrinted", label: "Last printed", part: "core", tag: "cp:lastPrinted", kind: "date" },
  { key: "company", label: "Company", part: "app", tag: "Company", kind: "text" },
  { key: "manager", label: "Manager", part: "app", tag: "Manager", kind: "text" },
  { key: "application", label: "Application", part: "app", tag: "Application", kind: "text" },
  { key: "totalTime", label: "Total editing time (minutes)", part: "app", tag: "TotalTime", kind: "number" },
  { key: "template", label: "Template", part: "app", tag: "Template", kind: "text" },
];

const CORE = "docProps/core.xml";
const APP = "docProps/app.xml";

const EMPTY_CORE =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
  '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ' +
  'xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" ' +
  'xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
  "</cp:coreProperties>";

export function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function unescapeXml(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&amp;/g, "&");
}

function tagPattern(tag: string): RegExp {
  const t = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`<${t}(\\s[^>]*)?(?:/>|>([\\s\\S]*?)</${t}>)`);
}

export function readTag(xml: string, tag: string): string | undefined {
  const match = xml.match(tagPattern(tag));
  if (!match) return undefined;
  return unescapeXml((match[2] ?? "").replace(/<[^>]+>/g, "")).trim();
}

/** Set, add or (with an empty value) remove a simple element in a properties part. */
export function writeTag(xml: string, tag: string, value: string, kind: OfficeField["kind"]): string {
  const pattern = tagPattern(tag);
  if (!value) return xml.replace(pattern, "");
  const attrs = kind === "date" && tag.startsWith("dcterms:") ? ' xsi:type="dcterms:W3CDTF"' : "";
  const element = `<${tag}${attrs}>${escapeXml(value)}</${tag}>`;
  if (pattern.test(xml)) return xml.replace(pattern, element);
  const close = xml.lastIndexOf("</");
  if (close < 0) throw new Error("The document properties are damaged.");
  return xml.slice(0, close) + element + xml.slice(close);
}

function ensureXsi(xml: string): string {
  if (/xmlns:xsi=/.test(xml)) return xml;
  return xml.replace(/<cp:coreProperties\b/, '<cp:coreProperties xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"');
}

export interface OfficeDoc {
  files: Record<string, Uint8Array>;
  kind: "Word" | "Excel" | "PowerPoint" | "Office";
  values: Record<string, string>;
  hasCore: boolean;
  hasApp: boolean;
  /** Names of other metadata found, like custom properties or comments. */
  extras: string[];
}

export function readOffice(bytes: Uint8Array): OfficeDoc {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes);
  } catch {
    throw new Error("This document could not be opened. It may be damaged or password protected.");
  }
  if (!files["[Content_Types].xml"]) {
    throw new Error("This is not a Word, Excel or PowerPoint file, or it is password protected.");
  }
  const kind = files["word/document.xml"]
    ? "Word"
    : files["xl/workbook.xml"]
      ? "Excel"
      : files["ppt/presentation.xml"]
        ? "PowerPoint"
        : "Office";
  const core = files[CORE] ? strFromU8(files[CORE]) : "";
  const app = files[APP] ? strFromU8(files[APP]) : "";
  const values: Record<string, string> = {};
  for (const field of officeFields) {
    const value = readTag(field.part === "core" ? core : app, field.tag);
    if (value !== undefined) values[field.key] = value;
  }
  const extras: string[] = [];
  if (files["docProps/custom.xml"]) extras.push("Custom properties");
  if (Object.keys(files).some((n) => /comments\d*\.xml$|commentsExtended|threadedComments/.test(n)))
    extras.push("Comments");
  if (files["word/people.xml"] || files["xl/persons/person.xml"]) extras.push("People who edited");
  return { files, kind, values, hasCore: !!files[CORE], hasApp: !!files[APP], extras };
}

function addCorePart(files: Record<string, Uint8Array>) {
  const types = strFromU8(files["[Content_Types].xml"]);
  if (!types.includes('PartName="/docProps/core.xml"')) {
    files["[Content_Types].xml"] = strToU8(
      types.replace(
        "</Types>",
        '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>',
      ),
    );
  }
  const relsName = "_rels/.rels";
  if (files[relsName]) {
    const rels = strFromU8(files[relsName]);
    if (!rels.includes("docProps/core.xml")) {
      files[relsName] = strToU8(
        rels.replace(
          "</Relationships>",
          '<Relationship Id="rIdZipizyCore" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>',
        ),
      );
    }
  }
  files[CORE] = strToU8(EMPTY_CORE);
}

function pack(files: Record<string, Uint8Array>): Uint8Array {
  const zippable: Zippable = {};
  // [Content_Types].xml first, like Office writes it.
  const names = Object.keys(files).sort((a, b) =>
    a === "[Content_Types].xml" ? -1 : b === "[Content_Types].xml" ? 1 : 0,
  );
  for (const name of names) zippable[name] = [files[name], { level: 6 }];
  return zipSync(zippable);
}

/**
 * Save new property values. Keys left out keep their old value; an empty
 * string removes the property.
 */
export function writeOffice(doc: OfficeDoc, values: Record<string, string>): Uint8Array {
  const files = { ...doc.files };
  const wantsCore = officeFields.some((f) => f.part === "core" && values[f.key]);
  if (!files[CORE] && wantsCore) addCorePart(files);
  let core = files[CORE] ? ensureXsi(strFromU8(files[CORE])) : "";
  let app = files[APP] ? strFromU8(files[APP]) : "";
  for (const field of officeFields) {
    if (!(field.key in values)) continue;
    const value = (values[field.key] ?? "").trim();
    if (field.part === "core" && core) core = writeTag(core, field.tag, value, field.kind);
    if (field.part === "app" && app) app = writeTag(app, field.tag, value, field.kind);
  }
  if (core) files[CORE] = strToU8(core);
  if (app) files[APP] = strToU8(app);
  return pack(files);
}

/** Remove personal properties: everything editable, custom properties and editor names. */
export function stripOffice(doc: OfficeDoc): Uint8Array {
  const files = { ...doc.files };
  if (files["docProps/custom.xml"]) {
    files["docProps/custom.xml"] = strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"></Properties>',
    );
  }
  const values: Record<string, string> = {};
  for (const field of officeFields) values[field.key] = "";
  return writeOffice({ ...doc, files }, values);
}

/** Office stores times in UTC like 2024-03-01T09:30:00Z. */
export function toW3CDTF(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, "Z");
}
