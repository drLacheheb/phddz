export function createSamplePdfBuffer(): Buffer {
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 1200 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 7 0 R >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '6 0 obj\n<< /Length 44 >>\nstream\nBT /F1 18 Tf 72 720 Td (PhDDZ Page 1) Tj ET\nendstream\nendobj\n',
    '7 0 obj\n<< /Length 44 >>\nstream\nBT /F1 18 Tf 72 720 Td (PhDDZ Page 2) Tj ET\nendstream\nendobj\n'
  ]

  const header = '%PDF-1.7\n'
  const parts: string[] = [header]
  const offsets: number[] = [0]
  let cursor = Buffer.byteLength(header, 'utf8')

  for (const obj of objects) {
    offsets.push(cursor)
    parts.push(obj)
    cursor += Buffer.byteLength(obj, 'utf8')
  }

  const xrefOffset = cursor
  const xref: string[] = [`xref\n0 ${String(objects.length + 1)}\n`, '0000000000 65535 f \n']
  for (let i = 1; i < offsets.length; i += 1) {
    xref.push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`)
  }
  const trailer = `trailer\n<< /Size ${String(objects.length + 1)} /Root 1 0 R >>\nstartxref\n${String(xrefOffset)}\n%%EOF\n`
  parts.push(xref.join(''), trailer)
  return Buffer.from(parts.join(''), 'utf8')
}
