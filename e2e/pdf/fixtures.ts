// Tiny 16x16 black squares on white. JPX and Group 4 encoded with Pillow;
// JBIG2 uses a single immediate MMR region. Last image is an Arabic exam heading.
const scans = [
  {
    filter: 'JPXDecode',
    bits: 8,
    data: '/0//UQApAAAAAAAQAAAAEAAAAAAAAAAAAAAAEAAAABAAAAAAAAAAAAABBwEB/1IADAAAAAEABAQEAAH/XAAQQEBISFBISFBISFBISFD/ZAAlAAFDcmVhdGVkIGJ5IE9wZW5KUEVHIHZlcnNpb24gMi41LjT/kAAKAAAAAACxAAH/k8+0CAQvx9oDH2gM/MCACQkFf8/AFn4A0fgCgA9Jmn4lD40Qxqo/EDNzhhTPwE5+ApD7RAAJ4/v7nCqg8aJXfgMJR3m/dF8fHP1/4bjqgXTiykP7eCDma2Zy/38RevoUA6GJ54wTxjYEWe0/z8BOfgJw+0JAGeSjxJ3Y2U6H9vouGwv430RM6iDdEwMYab09+M+0IfZnEpUqfC8V8xaAFCtsUOf/2Q=='
  },
  {
    filter: 'CCITTFaxDecode /DecodeParms << /K -1 /Columns 16 /Rows 16 /BlackIs1 true >>',
    bits: 1,
    data: 'JqC/8uf////4/wAQAQ=='
  },
  {
    filter: 'JBIG2Decode',
    bits: 1,
    data: 'AAAAATAAAQAAABMAAAAQAAAAEAAAAAAAAAAAAAAAAAAAAiYAAQAAABsAAAAQAAAAEAAAAAAAAAAAAAHzYv///j4AIAIAAAADMQABAAAAAA=='
  },
  {
    filter: 'FlateDecode',
    bits: 1,
    data: 'eJz7/38gwHwQ8ZNa/D8gvjpuPqb+efz//39A5jP///+gEs79PP/D//fHkPl/5M+ft0Tl34fz93+c/6H+/Hw4f/7P/mb7fn443/7nAX4mBoZKBP+B/QGDgp8IPmro2H9E5ct/RuX3H0flH+BH5X+w/080AAAmXdrv'
  }
]

function stream(bytes: string, dictionary = '') {
  return `<< /Length ${String(bytes.length)} ${dictionary} >>\nstream\n${bytes}\nendstream`
}

function pdf(objects: string[], trailer = '') {
  let data = '%PDF-1.7\n'
  const size = String(objects.length + 1)
  let xref = `xref\n0 ${size}\n0000000000 65535 f \n`
  for (const [i, object] of objects.entries()) {
    xref += `${String(data.length).padStart(10, '0')} 00000 n \n`
    data += `${String(i + 1)} 0 obj\n${object}\nendobj\n`
  }
  return Buffer.from(
    `${data}${xref}trailer\n<< /Size ${size} /Root 1 0 R ${trailer} >>\nstartxref\n${String(data.length)}\n%%EOF\n`,
    'latin1'
  )
}

function pageMark(index: number) {
  if (!scans[index]) {
    return '96 210 400 400 re f'
  }
  return `q 400 0 0 ${index === 3 ? '100' : '400'} 96 210 cm /Im Do Q`
}

export function examPdf(pages = 4, paddingPerPage = 0) {
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '']
  const kids = []
  for (let i = 0; i < pages; i++) {
    const page = objects.length + 1
    kids.push(`${String(page)} 0 R`)
    const scan = scans[i]
    const width = i % 5 === 1 ? 1200 : 595
    const resources = scan ? `/XObject << /Im ${String(page + 2)} 0 R >>` : ''
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${String(width)} 842] /Resources << ${resources} >> /Contents ${String(page + 1)} 0 R >>`
    )
    objects.push(stream(pageMark(i) + ' '.repeat(paddingPerPage)))
    if (scan) {
      objects.push(
        stream(
          Buffer.from(scan.data, 'base64').toString('latin1'),
          `/Type /XObject /Subtype /Image /Width ${i === 3 ? '128' : '16'} /Height ${i === 3 ? '32' : '16'} /ColorSpace /DeviceGray /BitsPerComponent ${String(scan.bits)} /Filter /${scan.filter}`
        )
      )
    }
  }
  objects[1] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${String(pages)} >>`
  return pdf(objects)
}

// Minimal Type 1 Helvetica text PDF so font/Bidi canvas regressions are covered.
function escapePdfLiteral(text: string) {
  return text.replaceAll('\\', '\\\\').replaceAll('(', '\\(').replaceAll(')', '\\)')
}

export function textPdf(line = 'CONCOURS (LMD) 2024: Sidi Bel Abbes') {
  return pdf([
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
    stream(`BT /F1 24 Tf 48 450 Td (${escapePdfLiteral(line)}) Tj ET`),
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'
  ])
}

// Standard encrypted trailer, enough for the reader to request a password.
export function lockedPdf() {
  const hash = 'ab'.repeat(32)
  return pdf(
    [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] >>',
      `<< /Filter /Standard /V 2 /Length 128 /R 3 /P -4 /O <${hash}> /U <${hash}> >>`
    ],
    '/Encrypt 4 0 R /ID [<01234567><01234567>]'
  )
}
