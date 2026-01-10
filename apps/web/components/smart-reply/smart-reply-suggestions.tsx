'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CuteSparklesIcon, CuteThumbsUpIcon, CuteThumbsDownIcon, CuteCopyIcon, CuteSendIcon } from '@/components/icons/cute-icons';
import { toast } from 'sonner';

interface SmartReplySuggestion {
  id: string;
  suggestion: string;
  confidence: number;
  reasoning?: string;
}

interface SmartReplySuggestionsProps {
  messageId: string;
  onSelectReply: (reply: string) => void;
  onSendReply?: (reply: string) => void;
}

export function SmartReplySuggestions({
  messageId,
  onSelectReply,
  onSendReply,
}: SmartReplySuggestionsProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [suggestions, setSuggestions] = useState<SmartReplySuggestion[]>([]);
  const [selectedTone, setSelectedTone] = useState<'professional' | 'friendly' | 'casual' | 'formal'>('professional');
  const [selectedLength, setSelectedLength] = useState<'short' | 'medium' | 'long'>('medium');

  const generateSuggestions = async () => {
    try {
      setIsGenerating(true);
      const response = await fetch('/api/ai/smart-reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messageId,
          options: {
            tone: selectedTone,
            length: selectedLength,
            includeContext: true,
          },
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to generate suggestions');
      }

      const data = await response.json();
      setSuggestions(data.replies);
    } catch (error) {
      console.error('Error generating smart replies:', error);
      toast.error('Failed to generate reply suggestions');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSelectReply = async (reply: SmartReplySuggestion) => {
    onSelectReply(reply.suggestion);

    // Mark as used
    try {
      await fetch('/api/ai/smart-reply', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ replyId: reply.id }),
      });
    } catch (error) {
      console.error('Error marking reply as used:', error);
    }
  };

  const handleFeedback = async (replyId: string, feedback: 'helpful' | 'not_helpful') => {
    try {
      await fetch('/api/ai/smart-reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          replyId,
          feedback,
        }),
      });

      toast.success('Thanks for your feedback!');
    } catch (error) {
      console.error('Error sending feedback:', error);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success('Copied to clipboard');
  };

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <CuteSparklesIcon className="h-5 w-5 text-purple-500" />
          <span className="font-semibold">Smart Reply</span>
        </div>

        {suggestions.length === 0 && (
          <div className="flex items-center space-x-2">
            <select
              value={selectedTone}
              onChange={(e) => setSelectedTone(e.target.value as any)}
              className="text-sm border rounded-md px-2 py-1"
            >
              <option value="professional">Professional</option>
              <option value="friendly">Friendly</option>
              <option value="casual">Casual</option>
              <option value="formal">Formal</option>
            </select>

            <select
              value={selectedLength}
              onChange={(e) => setSelectedLength(e.target.value as any)}
              className="text-sm border rounded-md px-2 py-1"
            >
              <option value="short">Short</option>
              <option value="medium">Medium</option>
              <option value="long">Long</option>
            </select>

            <Button
              onClick={generateSuggestions}
              disabled={isGenerating}
              size="sm"
            >
              {isGenerating ? 'Generating...' : 'Generate'}
            </Button>
          </div>
        )}
      </div>

      {/* Suggestions */}
      {suggestions.length > 0 && (
        <div className="space-y-3">
          {suggestions.map((suggestion) => (
            <Card
              key={suggestion.id}
              className="p-4 hover:shadow-md transition-shadow cursor-pointer"
            >
              <div className="space-y-3">
                <p className="text-sm whitespace-pre-wrap">{suggestion.suggestion}</p>

                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="text-xs text-muted-foreground">
                      Confidence: {Math.round(suggestion.confidence * 100)}%
                    </span>
                    {suggestion.reasoning && (
                      <span className="text-xs text-muted-foreground">
                        • {suggestion.reasoning}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center space-x-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      onClick={() => handleFeedback(suggestion.id, 'helpful')}
                    >
                      <CuteThumbsUpIcon className="h-4 w-4" />
                    </Button>

                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      onClick={() => handleFeedback(suggestion.id, 'not_helpful')}
                    >
                      <CuteThumbsDownIcon className="h-4 w-4" />
                    </Button>

                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      onClick={() => copyToClipboard(suggestion.suggestion)}
                    >
                      <CuteCopyIcon className="h-4 w-4" />
                    </Button>

                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      onClick={() => handleSelectReply(suggestion)}
                    >
                      <CuteSendIcon className="h-4 w-4" />
                    </Button>

                    {onSendReply && (
                      <Button
                        size="sm"
                        onClick={() => {
                          handleSelectReply(suggestion);
                          onSendReply(suggestion.suggestion);
                        }}
                      >
                        Send
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          ))}

          <Button
            onClick={() => setSuggestions([])}
            variant="outline"
            size="sm"
            className="w-full"
          >
            Generate New Suggestions
          </Button>
        </div>
      )}
    </div>
  );
}