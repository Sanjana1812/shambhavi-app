// Bill PDF on Android/iOS: download to the phone, then open the share sheet (WhatsApp, Files, print…).
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { BASE, authHeader, ApiError } from './api';

export type BillInfo = { orderId: string; invoiceNo: string; total: string; shopName: string; phone?: string };
const fileName = (inv: string) => 'Shambhavi-' + inv.replace(/[^A-Za-z0-9-]/g, '-') + '.pdf';

async function getFile(b: BillInfo) {
  try {
    return await File.downloadFileAsync(`${BASE}/api/bill/${encodeURIComponent(b.orderId)}`, new File(Paths.cache, fileName(b.invoiceNo)),
      { headers: authHeader(), idempotent: true });
  } catch {
    throw new ApiError('Could not get the bill. Check your internet and try again.', 0, null);
  }
}

async function share(b: BillInfo, title: string) {
  const f = await getFile(b);
  if (!(await Sharing.isAvailableAsync())) throw new ApiError('Sharing is not available on this phone.', 0, null);
  await Sharing.shareAsync(f.uri, { mimeType: 'application/pdf', dialogTitle: title, UTI: 'com.adobe.pdf' });
  return '';
}

export const downloadBill = (b: BillInfo) => share(b, `Save bill ${b.invoiceNo}`);
export const shareBill = (b: BillInfo) => share(b, `Send bill ${b.invoiceNo}`);
