import { useState } from 'react';
import { Send, Loader2, Sparkles } from 'lucide-react';
import { useERP } from '../context/ERPContext';
import { getT } from '../lib/i18n';
import { inputCls, primaryBtnCls } from '../components/UI';

type AnalystKey = 'business' | 'inventory' | 'import' | 'financial' | 'branch' | 'credit_risk';

interface ChatMsg {
  role: 'user' | 'assistant';
  text: string;
}

export function AIView() {
  const { lang, isDemo, buildAISnapshot } = useERP();
  const t = getT(lang);

  const [activeTab, setActiveTab] = useState<AnalystKey>('business');
  const [analysisText, setAnalysisText] = useState<string | null>(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const runAnalysis = async (type: AnalystKey) => {
    setActiveTab(type);
    setAnalysisLoading(true);
    setAnalysisError(null);
    setAnalysisText(null);
    try {
      const resp = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          analystType: type,
          language: lang,
          isDemo,
          snapshot: buildAISnapshot(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Analysis request failed.');
      setAnalysisText(data.analysis);
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'Unable to reach AI analyst.');
    } finally {
      setAnalysisLoading(false);
    }
  };

  const sendQuestion = async (customText?: string) => {
    const text = (customText ?? question).trim();
    if (!text || chatLoading) return;
    setQuestion('');
    setChatError(null);
    const nextHistory: ChatMsg[] = [...messages, { role: 'user', text }];
    setMessages(nextHistory);
    setChatLoading(true);
    try {
      const resp = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: text,
          language: lang,
          isDemo,
          history: messages.slice(-8),
          snapshot: buildAISnapshot(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Chat request failed.');
      setMessages([...nextHistory, { role: 'assistant', text: data.reply }]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Unable to reach AI assistant.');
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0B1535] dark:text-white">{t.ai.title}</h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {t.ai.subtitle} {isDemo ? '· Demo Sandbox' : '· Live Database'}
        </p>
      </div>

      {/* Analyst Mode Switcher */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
        {/* Left: Structured Analysts */}
        <div className="xl:col-span-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111C44] flex flex-col">
          <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-4 dark:border-slate-800">
            {(Object.keys(t.ai.quickTabs) as AnalystKey[]).map((key) => (
              <button
                key={key}
                onClick={() => setActiveTab(key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === key
                    ? 'bg-[#172554] text-white dark:bg-[#C6A15B] dark:text-[#0B1535]'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900 dark:bg-[#0B1535] dark:text-slate-300'
                }`}
              >
                {t.ai.quickTabs[key]}
              </button>
            ))}
          </div>

          <div className="mt-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0B1535] dark:text-white">
              {t.ai.quickTabs[activeTab]}
            </h2>
            <button onClick={() => runAnalysis(activeTab)} disabled={analysisLoading} className={primaryBtnCls}>
              {analysisLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              <span>{t.ai.runAnalysis}</span>
            </button>
          </div>

          <div className="mt-4 flex-1 min-h-[240px] rounded-xl bg-[#F8FAFC] p-4 dark:bg-[#0B1535] border border-slate-100 dark:border-slate-800">
            {analysisLoading && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-[#C6A15B]" />
                <span>{t.ai.analyzing}</span>
              </div>
            )}
            {analysisError && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                {analysisError}
              </div>
            )}
            {!analysisLoading && !analysisError && !analysisText && (
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {lang === 'so'
                  ? 'Dooro mid ka mid ah falanqeeyeyaasha sare oo taabo "Samee Falanqeyn" si AI u soo saaro warbixin ku salaysan xogta shirkadda.'
                  : 'Select an analyst category above and click "Run Analysis" to generate a grounded executive report from your current snapshot.'}
              </p>
            )}
            {analysisText && (
              <div className="whitespace-pre-wrap text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                {analysisText}
              </div>
            )}
          </div>
        </div>

        {/* Right: AI Executive Chat */}
        <div className="xl:col-span-2 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111C44] flex flex-col">
          <h2 className="text-sm font-semibold text-[#0B1535] dark:text-white">
            {lang === 'so' ? 'Weydii AI Assistant' : 'Executive AI Chat'}
          </h2>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {t.ai.suggested.map((s) => (
              <button
                key={s}
                onClick={() => sendQuestion(s)}
                className="rounded-md border border-slate-200 px-2.5 py-1 text-[11px] text-slate-600 hover:border-[#C6A15B] hover:text-[#0B1535] dark:border-slate-700 dark:text-slate-300 dark:hover:text-white text-left cursor-pointer"
              >
                {s}
              </button>
            ))}
          </div>

          <div className="mt-4 flex-1 min-h-[220px] max-h-[340px] overflow-y-auto space-y-3 rounded-xl bg-[#F8FAFC] p-3 dark:bg-[#0B1535] border border-slate-100 dark:border-slate-800">
            {messages.length === 0 && (
              <p className="text-xs text-slate-400">
                {lang === 'so' ? 'Qor su\'aal Af-Soomaali ama English ah.' : 'Ask any question in Somali or English.'}
              </p>
            )}
            {messages.map((m, i) => (
              <div
                key={i}
                className={`rounded-lg px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'ml-6 bg-[#172554] text-white'
                    : 'mr-4 border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-[#111C44] dark:text-slate-200'
                }`}
              >
                {m.text}
              </div>
            ))}
            {chatLoading && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C6A15B]" />
                <span>{t.ai.analyzing}</span>
              </div>
            )}
            {chatError && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                {chatError}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuestion();
            }}
            className="mt-3 flex items-center gap-2"
          >
            <input
              className={inputCls}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={t.ai.askPlaceholder}
            />
            <button type="submit" disabled={chatLoading || !question.trim()} className={primaryBtnCls}>
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
