import test from "node:test";
import assert from "node:assert/strict";
import { describeScan } from "../src/lib/scanResult.ts";

test("scan results are understood", () => {
  assert.equal(describeScan("https://example.com/a?b=1").href, "https://example.com/a?b=1");
  assert.equal(describeScan("javascript:alert(1)").href, undefined);
  const wifi = describeScan("WIFI:T:WPA;S:Home\\;Net;P:pa\\:ss;H:true;;");
  assert.deepEqual(wifi.fields, [["Network", "Home;Net"], ["Security", "WPA"], ["Password", "pa:ss"], ["Hidden", "Yes"]]);
  assert.equal(describeScan("WIFI:S:Cafe;T:nopass;;").fields[1][1], "None");
  assert.deepEqual(describeScan("mailto:a@b.co?subject=Hi").fields, [["To", "a@b.co"], ["Subject", "Hi"]]);
  assert.equal(describeScan("SMSTO:+123:Hello").fields[1][1], "Hello");
  const card = describeScan("BEGIN:VCARD\nVERSION:3.0\nN:Doe;Jane\nTEL;TYPE=cell:+1 555\nEND:VCARD");
  assert.deepEqual(card.fields, [["Name", "Jane Doe"], ["Phone", "+1 555"]]);
  assert.equal(describeScan("hello").kind, "text");
});
