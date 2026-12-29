import { saveFile } from './save-file';

/**
 * Draws each report page exactly as the browser shows it and places it on an A4 page.
 * Letting the browser do the drawing is what keeps Arabic letters joined and in the right order.
 */
export async function savePdf(pages: HTMLElement[], filename: string) {
  const [{ toCanvas, getFontEmbedCSS }, { jsPDF }] = await Promise.all([import('html-to-image'), import('jspdf')]);
  await document.fonts.ready;
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const fontEmbedCSS = await getFontEmbedCSS(pages[0]!);
  for (const [i, page] of pages.entries()) {
    const canvas = await toCanvas(page, { pixelRatio: 2.4, backgroundColor: '#ffffff', fontEmbedCSS, skipFonts: false });
    if (i) pdf.addPage();
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.93), 'JPEG', 0, 0, 210, 297);
  }
  await saveFile(pdf.output('blob'), filename);
}
