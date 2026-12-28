import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, Share2 } from 'lucide-react';
import { getInviteUrl } from '../lib/gameService';

interface ShareRoomPanelProps {
  roomCode: string;
  title: string;
}

export function ShareRoomPanel({ roomCode, title }: ShareRoomPanelProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const inviteUrl = getInviteUrl(roomCode);
  const shareMessage = `انضم معي في مسابقة «${title}» على تطبيق ارطبون!\nرمز الغرفة: ${roomCode}\n${inviteUrl}`;

  const copyText = async (text: string, type: 'link' | 'code') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    if (type === 'link') {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } else {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `مسابقة ارطبون — ${title}`,
          text: `انضم إلى مسابقة «${title}» برمز ${roomCode}`,
          url: inviteUrl,
        });
      } catch {
        // User cancelled share sheet
      }
    } else {
      await copyText(shareMessage, 'link');
    }
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;

  return (
    <div className="bg-white border border-[#DCE3DF] rounded-2xl p-6">
      <div className="flex flex-col sm:flex-row items-center gap-6">
        {/* Crisp scannable QR code for majlis guests */}
        <div className="bg-[#F4F6F4] p-3.5 rounded-xl border border-[#DCE3DF] shrink-0">
          <QRCodeSVG
            value={inviteUrl}
            size={128}
            bgColor="#F4F6F4"
            fgColor="#0B3B2E"
            level="M"
          />
        </div>

        <div className="flex-1 min-w-0 w-full text-center sm:text-right">
          <p className="text-xs font-medium text-[#52635C] mb-1">رمز المسابقة للمشاركة السريعة</p>
          <div className="flex items-center justify-center sm:justify-start gap-2 mb-3">
            <span
              dir="ltr"
              className="font-mono text-3xl font-bold tracking-[0.22em] text-[#0B3B2E] tabular"
            >
              {roomCode}
            </span>
            <button
              type="button"
              onClick={() => copyText(roomCode, 'code')}
              className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-[#52635C] hover:text-[#0B3B2E] hover:bg-[#E7F1ED] transition-colors cursor-pointer"
              aria-label="نسخ الرمز"
            >
              {copiedCode ? <Check className="w-4 h-4 text-[#0B3B2E]" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>

          <p className="text-xs text-[#52635C] mb-4 leading-relaxed">
            امسح رمز الاستجابة بالكاميرا أو أرسل الرابط ليشارك الجميع مباشرة دون تحميل أي تطبيق.
          </p>

          <div className="flex flex-wrap items-center gap-2.5 justify-center sm:justify-start">
            <button
              type="button"
              onClick={() => copyText(inviteUrl, 'link')}
              className="press-settle inline-flex items-center justify-center gap-2 bg-[#0D473A] hover:bg-[#0B3B2E] text-white text-sm font-semibold px-4 py-2.5 rounded-xl min-h-[44px] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copiedLink ? 'تم نسخ الرابط' : 'نسخ الرابط'}
            </button>

            <button
              type="button"
              onClick={handleNativeShare}
              className="press-settle inline-flex items-center justify-center gap-2 bg-[#F4F6F4] hover:bg-[#E7F1ED] text-[#111C18] border border-[#DCE3DF] text-sm font-semibold px-4 py-2.5 rounded-xl min-h-[44px] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              مشاركة
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="press-settle inline-flex items-center justify-center gap-2 bg-white hover:bg-[#E7F1ED] text-[#0B3B2E] border border-[#DCE3DF] text-sm font-semibold px-4 py-2.5 rounded-xl min-h-[44px] whitespace-nowrap shrink-0"
            >
              إرسال عبر واتساب
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
