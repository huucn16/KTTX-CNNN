import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  GraduationCap,
  Play,
  PlayCircle,
  QrCode,
  Shuffle,
  StopCircle,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import { ExamControlState, ShuffleMode } from '../types/quiz';

export interface QrShareTarget {
  title: string;
  meta: string;
  baseUrl: string;
  filenameSlug?: string;
  isRandomMix?: boolean;
  onStartLocalTest: (shuffleMode: ShuffleMode) => void;
}

interface QrAssignModalProps {
  target: QrShareTarget | null;
  isTeacherAuthorized?: boolean;
  isSignedIn?: boolean;
  examControl?: ExamControlState | null;
  onEndExam?: (targetClass: string, note: string) => Promise<void>;
  onReopenExam?: () => Promise<void>;
  onOpenLogin?: () => void;
  onClose: () => void;
}

const SHUFFLE_OPTIONS: { value: ShuffleMode; label: string; hint: string }[] = [
  {
    value: 'ca-hai',
    label: 'Trộn câu hỏi & đáp án',
    hint: 'Mỗi học sinh nhận thứ tự câu và A/B/C/D khác nhau',
  },
  {
    value: 'cau-hoi',
    label: 'Chỉ trộn thứ tự câu hỏi',
    hint: 'Đảo vị trí các câu, giữ nguyên thứ tự đáp án A/B/C/D',
  },
  {
    value: 'dap-an',
    label: 'Chỉ trộn đáp án A–D',
    hint: 'Giữ nguyên thứ tự câu hỏi, đảo ngẫu nhiên 4 đáp án',
  },
  {
    value: 'khong',
    label: 'Giữ nguyên đề gốc',
    hint: 'Không đảo câu hỏi và không đảo đáp án',
  },
];

export const QrAssignModal: React.FC<QrAssignModalProps> = ({
  target,
  isTeacherAuthorized = false,
  isSignedIn = false,
  examControl = null,
  onEndExam,
  onReopenExam,
  onOpenLogin,
  onClose,
}) => {
  const [presetClass, setPresetClass] = useState('');
  const [shuffleMode, setShuffleMode] = useState<ShuffleMode>('ca-hai');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [examActionPending, setExamActionPending] = useState(false);
  const [showEndExamDialog, setShowEndExamDialog] = useState(false);
  const [endTargetClass, setEndTargetClass] = useState('all');
  const [endNote, setEndNote] = useState('Giáo viên đã kết thúc bài thi trước giờ quy định.');
  const [endExamError, setEndExamError] = useState('');
  const [endSuccessSummary, setEndSuccessSummary] = useState<{
    targetClass: string;
    note: string;
  } | null>(null);

  useEffect(() => {
    if (target) {
      setShuffleMode('ca-hai');
      setExamActionPending(false);
      setShowEndExamDialog(false);
      setEndExamError('');
      setEndSuccessSummary(null);
    }
  }, [target]);

  const shareUrl = useMemo(() => {
    if (!target) return '';
    const params: string[] = [`tron=${encodeURIComponent(shuffleMode)}`];
    const trimmedClass = presetClass.trim();
    if (trimmedClass) {
      params.push(`lop=${encodeURIComponent(trimmedClass)}`);
    }
    const sep = target.baseUrl.includes('?') ? '&' : '?';
    return `${target.baseUrl}${sep}${params.join('&')}`;
  }, [target, presetClass, shuffleMode]);

  useEffect(() => {
    setCopied(false);
  }, [shareUrl]);

  useEffect(() => {
    if (!shareUrl) {
      setQrDataUrl('');
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(shareUrl, {
      width: 360,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [shareUrl]);

  if (!target) return null;

  const activeShuffleInfo =
    SHUFFLE_OPTIONS.find((opt) => opt.value === shuffleMode) ?? SHUFFLE_OPTIONS[0];

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored if blocked in restricted iframe
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    const rawSlug = target.filenameSlug
      ? target.filenameSlug
      : target.title
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/đ/gi, 'd');
    const slug = rawSlug
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-|-$/g, '');
    link.href = qrDataUrl;
    link.download = `qr-${slug || 'de-kiem-tra'}-${shuffleMode}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-assign-title"
    >
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-800">
              <QrCode className="h-4 w-4" />
              <span>Giao đề kiểm tra qua mã QR</span>
            </div>
            <h2
              id="qr-assign-title"
              className="font-display text-lg font-bold text-slate-900 leading-snug"
            >
              {target.title}
            </h2>
            <p className="font-mono-tabular text-xs text-slate-600">{target.meta}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại mã QR"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
          <div className="flex flex-col items-center gap-2 shrink-0">
            <div className="flex h-52 w-52 items-center justify-center rounded-xl border border-slate-200 bg-white p-2">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`Mã QR giao ${target.title}`}
                  className="h-full w-full object-contain"
                />
              ) : (
                <span className="text-xs text-slate-400">Đang tạo mã QR...</span>
              )}
            </div>
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-medium text-emerald-900">
              <Shuffle className="h-3 w-3 shrink-0" />
              <span>{activeShuffleInfo.label}</span>
            </span>
          </div>

          <div className="flex-1 space-y-3.5 min-w-0 w-full">
            <p className="text-xs leading-relaxed text-slate-600">
              {target.isRandomMix
                ? 'Học sinh quét mã QR hoặc nhấp đường dẫn để điền Họ tên, Lớp và làm bài ngay không cần đăng nhập; mỗi em nhận ngẫu nhiên 10 câu chuẩn ma trận (4 NB · 3 TH · 3 VD).'
                : 'Học sinh quét mã QR hoặc nhấp vào đường dẫn để điền Họ tên, Lớp và làm bài ngay không cần đăng nhập tài khoản.'}
            </p>

            {/* Shuffle Mode Selection */}
            <div>
              <label
                htmlFor="qr-shuffle-mode"
                className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-700"
              >
                <Shuffle className="h-3.5 w-3.5 text-emerald-700" />
                <span>Chế độ trộn đề khi giao cho học sinh</span>
              </label>
              <select
                id="qr-shuffle-mode"
                value={shuffleMode}
                onChange={(e) => setShuffleMode(e.target.value as ShuffleMode)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
              >
                {SHUFFLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-500">{activeShuffleInfo.hint}</p>
            </div>

            <div>
              <label
                htmlFor="qr-preset-class"
                className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-700"
              >
                <GraduationCap className="h-3.5 w-3.5 text-emerald-700" />
                <span>Gắn sẵn tên lớp (tuỳ chọn)</span>
              </label>
              <input
                id="qr-preset-class"
                type="text"
                value={presetClass}
                onChange={(e) => setPresetClass(e.target.value)}
                placeholder="Ví dụ: 11A2 (để trống nếu giao nhiều lớp)"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
              />
            </div>

            <div>
              <label
                htmlFor="qr-share-url"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Đường dẫn đề thi
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="qr-share-url"
                  type="text"
                  readOnly
                  value={shareUrl}
                  onFocus={(e) => e.target.select()}
                  className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono-tabular text-[11px] text-slate-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-50 transition-colors"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-700" />
                      <span>Đã chép</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Sao chép</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {(isTeacherAuthorized || isSignedIn) && (onEndExam || onReopenExam) && (
          <div className="flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-slate-700">
              <p className="font-semibold text-slate-900">
                Điều khiển phiên thi trực tuyến
              </p>
              <p className="mt-0.5 text-[11px] text-slate-600">
                {examControl?.status === 'ended'
                  ? `Đang tạm kết thúc (${examControl.targetClass === 'all' ? 'Tất cả lớp' : `Lớp ${examControl.targetClass}`}).`
                  : `Thu bài ngay lập tức đối với ${presetClass.trim() ? `lớp ${presetClass.trim()}` : 'tất cả các lớp đang thi'}.`}
              </p>
              {endExamError && !showEndExamDialog && (
                <p role="alert" className="mt-1 text-[11px] font-medium text-rose-700">
                  {endExamError}
                </p>
              )}
            </div>
            {examControl?.status === 'ended' ? (
              onReopenExam && (
                <button
                  type="button"
                  disabled={examActionPending}
                  onClick={async () => {
                    setEndExamError('');
                    setExamActionPending(true);
                    try {
                      await onReopenExam();
                      setEndSuccessSummary(null);
                    } catch (err) {
                      setEndExamError(
                        err instanceof Error
                          ? err.message
                          : 'Không thể mở lại bài thi mới. Vui lòng thử lại.'
                      );
                    } finally {
                      setExamActionPending(false);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-700 px-3 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-sky-800 disabled:opacity-50 transition-colors"
                >
                  <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{examActionPending ? 'Đang mở lại...' : 'Mở lại bài thi mới'}</span>
                </button>
              )
            ) : (
              onEndExam && (
                <button
                  type="button"
                  disabled={examActionPending}
                  onClick={() => {
                    setEndTargetClass(presetClass.trim() || 'all');
                    setEndNote('Giáo viên đã kết thúc bài thi trước giờ quy định.');
                    setEndExamError('');
                    setShowEndExamDialog(true);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-rose-700 disabled:opacity-50 transition-colors"
                >
                  <StopCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{examActionPending ? 'Đang kết thúc...' : 'Kết thúc ngay'}</span>
                </button>
              )
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={handleDownloadQr}
            disabled={!qrDataUrl}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-50 disabled:opacity-40 transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Tải ảnh mã QR</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-50 transition-colors"
            >
              Đóng
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                target.onStartLocalTest(shuffleMode);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-emerald-800 transition-colors"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Làm thử đề này</span>
            </button>
          </div>
        </div>
      </div>

      {/* Confirmation Dialog when clicking Kết thúc ngay */}
      {showEndExamDialog && onEndExam && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="qr-end-exam-title"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                  <StopCircle className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 id="qr-end-exam-title" className="font-display text-lg font-bold text-slate-900">
                    Kết thúc bài thi sớm?
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Hệ thống sẽ lập tức thu bài trên các thiết bị học sinh đang thi và khóa mở
                    lượt thi mới cho đến khi bạn bấm Mở lại.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={examActionPending}
                onClick={() => setShowEndExamDialog(false)}
                aria-label="Đóng hộp thoại kết thúc bài thi"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!isTeacherAuthorized && !isSignedIn && onOpenLogin) {
                  setShowEndExamDialog(false);
                  onOpenLogin();
                  return;
                }
                setEndExamError('');
                setExamActionPending(true);
                const resolvedClass = endTargetClass.trim() || 'all';
                const resolvedNote =
                  endNote.trim() || 'Giáo viên đã kết thúc bài thi trước giờ quy định.';
                try {
                  await onEndExam(resolvedClass, resolvedNote);
                  setShowEndExamDialog(false);
                  setEndSuccessSummary({ targetClass: resolvedClass, note: resolvedNote });
                } catch (err) {
                  setEndExamError(
                    err instanceof Error
                      ? err.message
                      : 'Không thể cập nhật trạng thái kết thúc bài thi. Vui lòng thử lại.'
                  );
                } finally {
                  setExamActionPending(false);
                }
              }}
              className="mt-5 space-y-4"
            >
              <div>
                <label
                  htmlFor="qr-end-target-class"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Phạm vi lớp áp dụng
                </label>
                <select
                  id="qr-end-target-class"
                  disabled={examActionPending}
                  value={endTargetClass}
                  onChange={(e) => setEndTargetClass(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-emerald-700 focus:outline-none"
                >
                  <option value="all">Tất cả các lớp đang thi</option>
                  {presetClass.trim() && (
                    <option value={presetClass.trim()}>Chỉ lớp {presetClass.trim()}</option>
                  )}
                </select>
              </div>

              <div>
                <label
                  htmlFor="qr-end-exam-note"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Thông báo gửi học sinh (tùy chọn)
                </label>
                <input
                  id="qr-end-exam-note"
                  type="text"
                  maxLength={200}
                  disabled={examActionPending}
                  value={endNote}
                  onChange={(e) => setEndNote(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>

              {endExamError && (
                <p
                  role="alert"
                  className="flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{endExamError}</span>
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={examActionPending}
                  onClick={() => setShowEndExamDialog(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={examActionPending}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  <StopCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{examActionPending ? 'Đang xử lý...' : 'Đồng ý'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Notice Dialog after ending exam */}
      {endSuccessSummary && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="qr-end-success-title"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-emerald-200 bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3
                  id="qr-end-success-title"
                  className="font-display text-lg font-bold text-slate-900"
                >
                  Đã kết thúc bài thi ngay
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Phạm vi áp dụng:{' '}
                  <strong className="text-slate-900">
                    {endSuccessSummary.targetClass === 'all'
                      ? 'Tất cả các lớp đang thi'
                      : `Lớp ${endSuccessSummary.targetClass}`}
                  </strong>
                  . Hệ thống đã tự động thu bài của các học sinh đang làm và đồng bộ điểm về Bảng
                  điểm.
                </p>
              </div>
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setEndSuccessSummary(null)}
                className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                Đã hiểu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
