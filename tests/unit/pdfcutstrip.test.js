import { describe, expect, it } from 'vitest';
import * as PDFLib from 'pdf-lib';
import { isCutLoop, stripCutColour, stripCutLoops, stripCutStrokes, stripStrokeLoops } from '../../src/core/pdfcutstrip.js';

const enc = s => new TextEncoder().encode(s), dec = b => new TextDecoder().decode(b);

describe('stripCutStrokes', () => {
  it('drops only the strokes in the cut colour', () => {
    const src = 'q 0 0 1 RG 0 0 m 10 0 l S Q\n/CutContour CS 1 SCN .25 w n 0 0 m 5 5 l h S\n0 G 1 1 m 2 2 l S';
    const r = stripCutStrokes(enc(src), n => n === 'CutContour');
    expect(r.removed).toBe(1);
    expect(dec(r.bytes)).toBe('q 0 0 1 RG 0 0 m 10 0 l S Q\n/CutContour CS 1 SCN .25 w n 0 0 m 5 5 l h n\n0 G 1 1 m 2 2 l S');
  });
  it('keeps the fill of fill-and-stroke, follows q/Q, and skips strings and inline images', () => {
    const src = 'q /C1 CS 0 0 m 1 1 l b Q 0 0 m 1 1 l S (a S b) Tj BI /W 1 ID xS\nEI /C1 CS 0 0 m B*';
    const r = stripCutStrokes(enc(src), n => n === 'C1');
    expect(dec(r.bytes)).toBe('q /C1 CS 0 0 m 1 1 l f Q 0 0 m 1 1 l S (a S b) Tj BI /W 1 ID xS\nEI /C1 CS 0 0 m f*');
  });
  it('leaves content without a cut colour as it is', () => {
    const b = enc('0 0 m 1 1 l S');
    expect(stripCutStrokes(b, () => false)).toEqual({ bytes: b, removed: 0 });
  });
});

describe('stripCutColour', () => {
  it('takes a CutContour separation out of the page', async () => {
    const doc = await PDFLib.PDFDocument.create(), page = doc.addPage([200, 200]), ctx = doc.context;
    const fn = ctx.register(ctx.flateStream('{0 exch 0 0}', { FunctionType: 4, Domain: [0, 1], Range: [0, 1, 0, 1, 0, 1, 0, 1] }));
    const sep = ctx.obj([PDFLib.PDFName.of('Separation'), PDFLib.PDFName.of('CutContour'), PDFLib.PDFName.of('DeviceCMYK'), fn]);
    page.node.set(PDFLib.PDFName.of('Resources'), ctx.obj({ ColorSpace: { CS0: sep } }));
    page.node.set(PDFLib.PDFName.of('Contents'), ctx.register(ctx.flateStream('1 0 0 rg 0 0 50 50 re f\n/CS0 CS 1 SCN 10 10 m 190 10 l 190 190 l h S')));
    const bytes = await doc.save();
    const r = await stripCutColour(PDFLib, bytes, /cut/i);
    expect(r.removed).toBe(1);
    const back = await PDFLib.PDFDocument.load(r.bytes), c = back.getPages()[0].node.Contents();
    const text = dec(PDFLib.decodePDFRawStream(c).decode());
    expect(text).toContain('0 0 50 50 re f');
    expect(text).toMatch(/h n\s*$/);
    expect((await stripCutColour(PDFLib, bytes, /nothing/)).removed).toBe(0);
  });
});

describe('stripStrokeLoops', () => {
  it('drops the stroke of a closed, stroke-only line in any colour, and nothing else', () => {
    const src = '1 0 1 RG 10 10 m 100 10 l 100 100 l 10 100 l h S\n0 0 m 50 50 l S\n1 1 m 3 1 l 3 3 l h S\n0 0 50 50 re f\n0 0 50 50 re B';
    const r = stripStrokeLoops(enc(src));
    expect(r).toMatchObject({ removed: 1, lines: 1 });
    expect(dec(r.bytes)).toBe('1 0 1 RG 10 10 m 100 10 l 100 100 l 10 100 l h n\n0 0 m 50 50 l S\n1 1 m 3 1 l 3 3 l h S\n0 0 50 50 re f\n0 0 50 50 re B');
  });
  it('measures the line on the page (cm, q/Q), takes curves, re and s, and a line that ends where it starts', () => {
    // 4 x 4 units, scaled by 10 inside q/Q (its width too): a cut line; the same outside: too small
    const src = 'q 10 0 0 10 0 0 cm .1 w 1 1 m 5 1 l 5 5 l h S Q 1 1 m 5 1 l 5 5 l h S\n'
      + '20 20 m 60 20 60 60 20 60 c 20 20 l S\n0 0 30 30 re S\n0 0 m 30 0 l 30 30 l s';
    const out = dec(stripStrokeLoops(enc(src)).bytes);
    expect(out).toBe('q 10 0 0 10 0 0 cm .1 w 1 1 m 5 1 l 5 5 l h n Q 1 1 m 5 1 l 5 5 l h S\n'
      + '20 20 m 60 20 60 60 20 60 c 20 20 l n\n0 0 30 30 re n\n0 0 m 30 0 l 30 30 l n');
  });
  it('keeps a thick stroke along the outline (the bleed), w or the graphics state\'s /LW, scaled by cm', () => {
    const loop = '10 10 m 100 10 l 100 100 l 10 100 l h S';
    const src = `q 4 w ${loop} Q q /G1 gs ${loop} Q q 10 0 0 10 0 0 cm .5 w 1 1 m 9 1 l 9 9 l h S Q q /G2 gs ${loop} Q`;
    const out = dec(stripStrokeLoops(enc(src), { gsWidth: n => ({ G1: 0.25, G2: 6 })[n] }).bytes);
    expect(out).toBe(`q 4 w ${loop} Q q /G1 gs ${loop.replace(/S$/, 'n')} Q q 10 0 0 10 0 0 cm .5 w 1 1 m 9 1 l 9 9 l h S Q q /G2 gs ${loop} Q`);
  });
  it('isCutLoop: closed, 3 points or more, bigger than 5 points both ways', () => {
    expect(isCutLoop([[0, 0], [10, 0], [10, 10]], true)).toBe(true);
    expect(isCutLoop([[0, 0], [10, 0], [10, 10]], false)).toBe(false);
    expect(isCutLoop([[0, 0], [10, 0], [10, 10], [0.2, 0.2]], false)).toBe(true);
    expect(isCutLoop([[0, 0], [10, 0], [10, 4]], true)).toBe(false);
    expect(isCutLoop([[0, 0], [10, 10]], true)).toBe(false);
  });
});

describe('stripCutLoops', () => {
  it('takes a stroked cut line out of one page and keeps the artwork', async () => {
    const doc = await PDFLib.PDFDocument.create(), ctx = doc.context;
    for (let k = 0; k < 2; k++) {
      const page = doc.addPage([200, 200]);
      page.node.set(PDFLib.PDFName.of('Contents'), ctx.register(ctx.flateStream('1 0 0 rg 20 20 160 160 re f\n1 0 1 RG .25 w 20 20 160 160 re S')));
    }
    const bytes = await doc.save();
    const r = await stripCutLoops(PDFLib, bytes, 1);
    expect(r).toMatchObject({ removed: 1, lines: 1 });
    const back = await PDFLib.PDFDocument.load(r.bytes), text = i => dec(PDFLib.decodePDFRawStream(back.getPages()[i].node.Contents()).decode());
    expect(text(1)).toContain('20 20 160 160 re f');
    expect(text(1)).toMatch(/re n\s*$/);
    expect(text(0)).toMatch(/re S\s*$/);
    const plain = await doc.save();
    expect((await stripCutLoops(PDFLib, plain, 5)).removed).toBe(0);
  });
});
