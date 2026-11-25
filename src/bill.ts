// Bill PDF on the web: Download saves the file; Share uses the phone's share sheet (WhatsApp) when it can,
// otherwise downloads the PDF and opens WhatsApp with a short message.
import { BASE, authHeader, ApiError } from './api';

export type BillInfo = { orderId: string; invoiceNo: string; total: string; shopName: string; phone?: string };
const fileName = (inv: string) => 'Shambhavi-' + inv.replace(/[^A-Za-z0-9-]/g, '-') + '.pdf';

async function fetchPdf(orderId: string): Promise<Blob> {
  let res: Response;
  try { res = await fetch(`${BASE}/api/bill/${encodeURIComponent(orderId)}`, { headers: authHeader() }); }
  catch { throw new ApiError('No internet connection. Check your network and try again.', 0, null); }
  if (!res.ok) { const d = await res.json().catch(() => ({})); throw new ApiError(d.detail || 'Could not get the bill.', res.status, d); }
  return res.blob();
}

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export async function downloadBill(b: BillInfo): Promise<string> {
  save(await fetchPdf(b.orderId), fileName(b.invoiceNo));
  return 'Bill downloaded.';
}

export async function shareBill(b: BillInfo): Promise<string> {
  const blob = await fetchPdf(b.orderId);
  const file = new File([blob], fileName(b.invoiceNo), { type: 'application/pdf' });
  const text = `Shambhavi bill ${b.invoiceNo} for ${b.shopName}: ${b.total}`;
  const nav: any = navigator;
  if (nav.canShare?.({ files: [file] })) {
    try { await nav.share({ files: [file], title: `Bill ${b.invoiceNo}`, text }); return ''; }
    catch (e: any) { if (e?.name === 'AbortError') return ''; }
  }
  save(blob, file.name);
  const to = (b.phone ?? '').replace(/\D/g, '').slice(-10);
  window.open(`https://wa.me/${to ? '91' + to : ''}?text=${encodeURIComponent(text + ' (PDF attached)')}`, '_blank');
  return 'PDF downloaded. Attach it in WhatsApp.';
}
