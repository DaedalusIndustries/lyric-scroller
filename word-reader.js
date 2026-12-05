// Read the document part of a standard Word ZIP archive locally.
async function docxToText(buffer) {
  const view = new DataView(buffer);
  const u16 = offset => view.getUint16(offset, true);
  const u32 = offset => view.getUint32(offset, true);
  const decoder = new TextDecoder();
  const invalid = () => new Error('This file is not a supported Word (.docx) document.');
  let end = buffer.byteLength - 22;
  const minimum = Math.max(0, end - 65535);
  while (end >= minimum && u32(end) !== 0x06054b50) end--;
  if (end < minimum) throw invalid();
  const count = u16(end + 10);
  let pos = u32(end + 16);
  for (let i = 0; i < count; i++) {
    if (pos + 46 > end || u32(pos) !== 0x02014b50) throw invalid();
    const nameSize = u16(pos + 28);
    const name = decoder.decode(new Uint8Array(buffer, pos + 46, nameSize));
    if (name === 'word/document.xml') {
      const local = u32(pos + 42);
      if (u32(local) !== 0x04034b50 || (u16(pos + 8) & 1)) throw invalid();
      const start = local + 30 + u16(local + 26) + u16(local + 28);
      const method = u16(pos + 10);
      if (![0, 8].includes(method) || u32(pos + 24) > 16777216) throw invalid();
      let stream = new Blob([new Uint8Array(buffer, start, u32(pos + 20))]).stream();
      if (method === 8) stream = stream.pipeThrough(new DecompressionStream('deflate-raw'));
      const reader = stream.getReader();
      const chunks = [];
      let size = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > 16777216) { await reader.cancel(); throw invalid(); }
        chunks.push(value);
      }
      const xml = new DOMParser().parseFromString(await new Blob(chunks).text(), 'application/xml');
      if (xml.querySelector('parsererror')) throw invalid();
      return Array.from(xml.getElementsByTagNameNS('*', 'p'), paragraph =>
        Array.from(paragraph.getElementsByTagName('*'), el => {
          if (el.localName === 't') return el.textContent;
          if (el.localName === 'tab') return '\t';
          if (el.localName === 'br' || el.localName === 'cr') return '\n';
          return '';
        }).join('')
      ).join('\n').trim();
    }
    pos += 46 + nameSize + u16(pos + 30) + u16(pos + 32);
  }
  throw invalid();
}
