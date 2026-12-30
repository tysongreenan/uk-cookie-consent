import { describe, expect, it } from 'vitest'
import { csvCell, csvRow } from './csv'

describe('csvCell', () => {
  it.each(['=1+1', '+1', '-1', '@SUM(A1)', '\t=1', '\r=1', '  =1', '\n=1', '|cmd', '＝1'])('keeps %j from running as a formula', (value) => {
    expect(csvCell(value).replace(/^"/, '')[0]).toBe("'")
  })
  it.each([['/;=1+1;', `"/;'=1+1;"`], ['/a; "=1', `"/a;' ""=1"`], ['a\t+1', `"a\t'+1"`], ['x,-1', `"x,'-1"`]])('also after a separator: %j', (value, cell) => {
    expect(csvCell(value)).toBe(cell)
  })
  it('leaves ordinary text alone and quotes what would break a row', () => {
    expect(csvRow(['/shop/boots-1', null, 'a, b', 'say "hi"', 'two\nlines'])).toBe('/shop/boots-1,,"a, b","say ""hi""","two\nlines"\r\n')
    expect(csvCell('=HYPERLINK("x","y")')).toBe(`"'=HYPERLINK(""x"",""y"")"`)
  })
})
