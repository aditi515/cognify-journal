import React, { useEffect, useRef, useState } from 'react';
import { Send, Sparkles, Trash2, X } from 'lucide-react';
import { api, ApiError } from '../api/client';
import type { ApiMode, AssistantMessage } from '../types/api';

interface AssistantPanelProps {
  mode: ApiMode;
  entryCount: number;
  onClose?: () => void;
}

const SUGGESTED_PROMPTS = [
  'What patterns do you notice in my walking or outdoor activity?',
  'How does late screen time relate to my morning energy?',
  'Summarize the main routines mentioned across my recent entries.',
];

export function AssistantPanel({ mode, entryCount, onClose }: AssistantPanelProps) {
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages, loading]);

  const sendQuery = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg: AssistantMessage = {
      id: `${Date.now()}-u`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setQuery('');
    setLoading(true);

    try {
      const res = await api.queryAssistant({ query: trimmed });
      const assistantMsg: AssistantMessage = {
        id: `${Date.now()}-a`,
        role: 'assistant',
        content: res.answer,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const errorText =
        err instanceof ApiError
          ? err.message
          : 'Failed to reach the AI assistant endpoint.';
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-e`,
          role: 'assistant',
          content: errorText,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendQuery(query);
    }
  };

  return (
    <aside className="assistant-pane" aria-label="AI Pattern Assistant">
      <div className="assistant-header">
        <div className="assistant-title-group">
          <Sparkles size={16} style={{ color: 'var(--accent)' }} />
          <h3>Pattern Assistant</h3>
          <span className="mode-pill" style={{ fontSize: '0.68rem', padding: '2px 8px' }}>
            {mode === 'live' ? 'RAG · llama3' : 'RAG · Demo'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          {messages.length > 0 && (
            <button
              type="button"
              className="btn-icon"
              onClick={() => setMessages([])}
              title="Clear conversation"
              aria-label="Clear conversation"
            >
              <Trash2 size={15} />
            </button>
          )}
          {onClose && (
            <button
              type="button"
              className="btn-icon"
              onClick={onClose}
              title="Close assistant panel"
              aria-label="Close assistant panel"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      <div className="assistant-disclaimer">
        Objective analysis grounded strictly in your top-5 matching journal vector
        chunks. No counseling, therapy, or speculation.
      </div>

      <div className="assistant-messages" ref={scrollRef}>
        {messages.length === 0 ? (
          <div style={{ marginTop: 8 }}>
            <p
              style={{
                fontSize: '0.84rem',
                color: 'var(--text-secondary)',
                margin: '0 0 12px',
                lineHeight: 1.5,
              }}
            >
              {entryCount > 0
                ? `Ask a factual question across your ${entryCount} saved ${
                    entryCount === 1 ? 'entry' : 'entries'
                  }:`
                : 'Write and save a journal entry first, then query patterns across your history.'}
            </p>
            <div className="assistant-prompts">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  className="prompt-chip"
                  onClick={() => void sendQuery(prompt)}
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`chat-bubble ${msg.role} ${msg.isError ? 'error' : ''}`}
            >
              <div>{msg.content}</div>
              <span className="chat-time">{msg.timestamp}</span>
            </div>
          ))
        )}

        {loading && (
          <div className="chat-bubble assistant" style={{ color: 'var(--text-secondary)' }}>
            Searching vector embeddings &amp; synthesizing factual context...
          </div>
        )}
      </div>

      <div className="assistant-composer">
        <div className="composer-box">
          <textarea
            className="textarea"
            rows={2}
            placeholder="Ask about patterns in your entries..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={loading}
          />
          <button
            type="button"
            className="btn btn-primary"
            style={{ height: 42, padding: '0 12px' }}
            disabled={loading || !query.trim()}
            onClick={() => void sendQuery(query)}
            aria-label="Send query"
          >
            <Send size={15} />
          </button>
        </div>
      </div>
    </aside>
  );
}
