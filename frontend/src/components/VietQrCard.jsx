import { useState } from 'react';
import { QrCode, Copy, Check, CheckCircle2, Clock } from 'lucide-react';
import { formatCurrency } from '../utils/format';

export default function VietQrCard({ vietQr, orderCode, orderStatus }) {
  const [copiedField, setCopiedField] = useState('');

  if (!vietQr) return null;

  const copyText = (field, text) => {
    navigator.clipboard?.writeText(String(text));
    setCopiedField(field);
    setTimeout(() => setCopiedField(''), 1800);
  };

  const isConfirmed = orderStatus === 'CONFIRMED';

  return (
    <div className="overflow-hidden rounded-2xl border border-[#DCE6DE] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDF1EE] bg-[#F4F8F5] px-5 py-3.5">
        <div className="flex items-center gap-2">
          <QrCode className="h-4 w-4 text-[#173B28]" />
          <h3 className="text-sm font-bold text-[#17231C]">Thanh toán chuyển khoản VietQR</h3>
        </div>
        {isConfirmed ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Đã xác nhận thanh toán
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
            <Clock className="h-3.5 w-3.5" />
            Quét mã bằng ứng dụng ngân hàng
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 items-center gap-6 p-5 sm:grid-cols-12">
        {/* Real scannable VietQR Image */}
        <div className="flex flex-col items-center sm:col-span-5">
          <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white p-2 shadow-xs">
            <img
              src={vietQr.qrImageUrl}
              alt={`Mã VietQR thanh toán đơn ${orderCode}`}
              className="h-56 w-56 object-contain"
            />
          </div>
          <p className="mt-2 text-center text-[11px] text-slate-500">
            Hỗ trợ mọi ứng dụng Ngân hàng & Ví điện tử (Napas 247)
          </p>
        </div>

        {/* Transfer Information */}
        <div className="space-y-3 text-sm sm:col-span-7">
          <div className="rounded-xl bg-slate-50 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500">Ngân hàng</span>
              <span className="text-right font-semibold text-slate-900">
                {vietQr.bankName} ({vietQr.bankId})
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500">Số tài khoản</span>
              <div className="flex items-center gap-1.5">
                <span className="font-mono font-bold text-slate-900">{vietQr.accountNo}</span>
                <button
                  type="button"
                  onClick={() => copyText('acc', vietQr.accountNo)}
                  className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                >
                  {copiedField === 'acc' ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700">
                      <Check className="h-3 w-3" /> Đã chép
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <Copy className="h-3 w-3" /> Chép
                    </span>
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500">Chủ tài khoản</span>
              <span className="font-semibold uppercase text-slate-900">{vietQr.accountName}</span>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-slate-200 pt-2">
              <span className="text-xs text-slate-500">Số tiền cần chuyển</span>
              <span className="text-base font-bold text-[#173B28] tabular-nums">
                {formatCurrency(vietQr.amount)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500">Nội dung CK</span>
              <div className="flex items-center gap-1.5">
                <span className="rounded bg-[#E5EFE6] px-2 py-0.5 font-mono text-xs font-bold text-[#173B28]">
                  {vietQr.transferContent}
                </span>
                <button
                  type="button"
                  onClick={() => copyText('content', vietQr.transferContent)}
                  className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                >
                  {copiedField === 'content' ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700">
                      <Check className="h-3 w-3" /> Đã chép
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <Copy className="h-3 w-3" /> Chép
                    </span>
                  )}
                </button>
              </div>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-slate-500">
            Vui lòng giữ nguyên <strong>số tiền</strong> và <strong>nội dung chuyển khoản</strong> để
            cửa hàng đối soát và xác nhận đơn nhanh chóng.
          </p>
        </div>
      </div>
    </div>
  );
}
