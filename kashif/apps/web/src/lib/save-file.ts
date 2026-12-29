interface HostPage { use(name: 'downloads'): Promise<{ save(f: { filename: string; data: Blob }): Promise<unknown> } | null> }
const host = (window as { claude?: HostPage }).claude;

/** True when the app is shown inside a hosted preview, where printing is not available. */
export const isHosted = typeof host?.use === 'function';

export async function saveFile(data: Blob, filename: string) {
  if (isHosted) {
    const downloads = await host!.use('downloads');
    if (!downloads) throw new Error('Downloads are not available in this preview');
    await downloads.save({ filename, data });
    return;
  }
  const url = URL.createObjectURL(data);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
