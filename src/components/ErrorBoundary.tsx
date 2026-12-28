import React from 'react';
import { RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let readable = 'حدث خطأ غير متوقع أثناء الاتصال باللعبة.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed.error?.includes('Missing or insufficient permissions')) {
        readable = 'لا تملك صلاحية تنفيذ هذا الإجراء في هذه المسابقة.';
      } else if (parsed.error?.includes('Quota exceeded')) {
        readable = 'تم الوصول إلى الحد اليومي المجاني لقاعدة البيانات. يُعاد التعيين غداً.';
      }
    } catch {
      if (error.message) readable = error.message;
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error) {
    console.error('Artabon ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen bg-[#F4F6F4] flex items-center justify-center px-6 py-12"
        >
          <div className="max-w-md w-full bg-white border border-[#DCE3DF] rounded-2xl p-8 text-center">
            <h1 className="font-display text-2xl font-bold text-[#111C18] mb-3">
              تعذّر إكمال العملية
            </h1>
            <p className="text-[#52635C] text-sm leading-relaxed mb-6">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="press-settle inline-flex items-center justify-center gap-2 bg-[#0D473A] hover:bg-[#0B3B2E] text-white font-semibold px-6 py-3 rounded-xl min-h-[48px] w-full cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              إعادة تحميل الصفحة
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
