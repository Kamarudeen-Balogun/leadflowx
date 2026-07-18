"use client";

import { useState } from "react";
import { BaseModal } from "./BaseModal";
import { Button } from "@/components/ui/Button";

export interface EmailPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSend: () => void;
  onEdit?: () => void;
  subject: string;
  body: string;
  recipientEmail: string;
  recipientName?: string;
  senderEmail?: string;
  isLoading?: boolean;
}

export function EmailPreviewModal({
  isOpen,
  onClose,
  onSend,
  onEdit,
  subject,
  body,
  recipientEmail,
  recipientName,
  senderEmail,
  isLoading = false,
}: EmailPreviewModalProps) {
  const [viewMode, setViewMode] = useState<"preview" | "raw">("preview");

  // Parse body for preview (handle HTML)
  const isHtml = body.includes("<") && body.includes(">");
  
  // Extract plain text from HTML for raw view
  const getPlainText = (html: string) => {
    if (!isHtml) return html;
    return html
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p>/gi, "\n\n")
      .replace(/<li>/gi, "• ")
      .replace(/<\/li>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/&/g, "&")
      .replace(/</g, "<")
      .replace(/>/g, ">")
      .trim();
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="Preview Email"
      description="Review before sending"
      size="lg"
      icon={
        <span className="material-symbols-outlined text-primary text-xl">
          visibility
        </span>
      }
      footer={
        <>
          {onEdit && (
            <Button variant="secondary" size="sm" onClick={onEdit}>
              <span className="material-symbols-outlined text-sm mr-1">edit</span>
              Edit
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" onClick={onSend} disabled={isLoading}>
            {isLoading ? (
              <>
                <span className="material-symbols-outlined text-sm animate-spin mr-1">
                  progress_activity
                </span>
                Sending...
              </>
            ) : (
              <>
                <span className="material-symbols-outlined text-sm mr-1">send</span>
                Send Email
              </>
            )}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Recipient Info */}
        <div className="p-3 rounded-lg bg-surface-container/50 border border-border-subtle">
          <div className="flex items-center gap-2 text-xs text-text-secondary mb-1">
            <span className="material-symbols-outlined text-sm">person</span>
            To
          </div>
          <p className="text-sm font-medium text-text-primary">
            {recipientName ? `${recipientName} <${recipientEmail}>` : recipientEmail}
          </p>
          {senderEmail && (
            <p className="text-xs text-text-secondary mt-1">From: {senderEmail}</p>
          )}
        </div>

        {/* Subject */}
        <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
          <div className="flex items-center gap-2 text-xs text-text-secondary mb-1">
            <span className="material-symbols-outlined text-sm">title</span>
            Subject
          </div>
          <p className="text-sm font-medium text-text-primary">{subject || "(No subject)"}</p>
        </div>

        {/* View Mode Toggle */}
        <div className="flex items-center gap-1 p-1 bg-surface-container/60 rounded-lg w-fit">
          <button
            onClick={() => setViewMode("preview")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
              viewMode === "preview"
                ? "bg-primary text-white"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            <span className="material-symbols-outlined text-sm">preview</span>
            Preview
          </button>
          <button
            onClick={() => setViewMode("raw")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
              viewMode === "raw"
                ? "bg-primary text-white"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            <span className="material-symbols-outlined text-sm">code</span>
            Raw
          </button>
        </div>

        {/* Email Body */}
        <div className="border border-border-subtle rounded-lg overflow-hidden">
          <div className="bg-surface-container/50 px-3 py-2 border-b border-border-subtle flex items-center gap-2">
            <span className="material-symbols-outlined text-sm text-text-secondary">mail</span>
            <span className="text-xs font-medium text-text-secondary">Message Body</span>
          </div>
          <div className="max-h-[300px] overflow-y-auto">
            {viewMode === "preview" ? (
              isHtml ? (
                <div
                  className="p-4 prose prose-sm max-w-none"
                  dangerouslySetInnerHTML={{ __html: body }}
                />
              ) : (
                <div className="p-4 text-sm text-text-primary whitespace-pre-wrap">
                  {body}
                </div>
              )
            ) : (
              <pre className="p-4 text-xs text-text-secondary font-mono whitespace-pre-wrap overflow-x-auto">
                {isHtml ? body : getPlainText(body)}
              </pre>
            )}
          </div>
        </div>

        {/* Warning for HTML emails */}
        {isHtml && viewMode === "preview" && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-warning/10 border border-warning/20 text-xs text-warning">
            <span className="material-symbols-outlined text-sm mt-0.5">info</span>
            <span>
              This is an HTML email. The actual rendering may vary slightly depending on the recipient&apos;s email client.
            </span>
          </div>
        )}
      </div>
    </BaseModal>
  );
}