"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/hooks/useToast";
import { LeadImportModal } from "@/components/ui/LeadImportModal";

interface NewLeadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLeadCreated?: () => void;
}

export function NewLeadModal({ isOpen, onClose, onLeadCreated }: NewLeadModalProps) {
  const STORAGE_KEY = 'leadflowx_new_lead_draft';
  const { error } = useToast();
  const [showImportModal, setShowImportModal] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    company: "",
    title: "",
    phone: "",
    source: "WEB_FORM",
    linkedin: "",
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        setFormData(parsed);
      }
    } catch {}
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(formData));
    } catch {}
  }, [formData]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/webhooks/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          company: formData.company,
          title: formData.title,
          phone: formData.phone,
          source: formData.source,
          linkedin: formData.linkedin,
        }),
      });
      if (!res.ok) throw new Error("Failed to create lead");
      localStorage.removeItem(STORAGE_KEY);
      setFormData({
        name: "",
        email: "",
        company: "",
        title: "",
        phone: "",
        source: "WEB_FORM",
        linkedin: "",
      });
      onClose();
      onLeadCreated?.();
    } catch (err) {
      console.error("Failed to create lead:", err);
      error("Failed to create lead. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    "w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container/30 transition-all duration-200";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center animate-fade-in">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in" onClick={onClose} />
      <div className="relative glass-card w-full max-w-lg p-6 mx-4 border-border-subtle shadow-2xl animate-scale-in">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-headline-md font-semibold">Add New Lead</h2>
            <p className="text-xs text-text-secondary mt-0.5">AI agents will automatically enrich this lead</p>
          </div>
          <button 
            onClick={onClose} 
            className="text-text-secondary hover:text-text-primary transition-colors p-1 rounded-lg hover:bg-bg-deep"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        {/* Import Section - Prominent and Styled */}
        <div className="mb-6">
          <button
            type="button"
            onClick={() => setShowImportModal(true)}
            className="group w-full relative overflow-hidden rounded-xl border-2 border-dashed border-primary/40 hover:border-primary bg-gradient-to-br from-primary/5 to-secondary/5 hover:from-primary/10 hover:to-secondary/10 transition-all duration-300 p-4"
          >
            {/* Animated background effect */}
            <div className="absolute inset-0 bg-gradient-to-r from-primary/0 via-primary/10 to-primary/0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700" />
            
            <div className="relative flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                  <span className="material-symbols-outlined text-primary text-xl">upload_file</span>
                </div>
                <div className="text-left">
                  <p className="text-sm font-semibold text-text-primary">Import from CSV or Excel</p>
                  <p className="text-xs text-text-secondary mt-0.5">Bulk import multiple leads at once</p>
                </div>
              </div>
              <span className="material-symbols-outlined text-primary group-hover:translate-x-1 transition-transform duration-300">arrow_forward</span>
            </div>
            
            {/* File type badges */}
            <div className="flex items-center gap-2 mt-3 justify-center">
              <span className="px-2 py-0.5 text-[10px] font-medium bg-green-500/20 text-green-400 rounded-full">CSV</span>
              <span className="px-2 py-0.5 text-[10px] font-medium bg-blue-500/20 text-blue-400 rounded-full">XLSX</span>
              <span className="px-2 py-0.5 text-[10px] font-medium bg-purple-500/20 text-purple-400 rounded-full">XLS</span>
              <span className="text-[10px] text-text-tertiary ml-1">Max 10MB</span>
            </div>
          </button>
        </div>

        {/* Divider */}
        <div className="flex items-center gap-3 mb-6">
          <div className="flex-1 h-px bg-gradient-to-r from-transparent via-border-subtle to-transparent" />
          <span className="text-xs text-text-secondary font-medium">or add manually</span>
          <div className="flex-1 h-px bg-gradient-to-r from-transparent via-border-subtle to-transparent" />
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">Full Name *</label>
              <input
                type="text"
                required
                placeholder="John Doe"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">Email *</label>
              <input
                type="email"
                required
                placeholder="john@company.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">Company *</label>
              <input
                type="text"
                required
                placeholder="Acme Corp"
                value={formData.company}
                onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">Job Title</label>
              <input
                type="text"
                placeholder="VP of Sales"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">Phone</label>
              <input
                type="tel"
                placeholder="+1 (555) 000-0000"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">LinkedIn</label>
              <input
                type="text"
                placeholder="linkedin.com/in/johndoe"
                value={formData.linkedin}
                onChange={(e) => setFormData({ ...formData, linkedin: e.target.value })}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">Source</label>
            <select
              value={formData.source}
              onChange={(e) => setFormData({ ...formData, source: e.target.value })}
              className={inputClass}
            >
              <option value="WEB_FORM">Website Form</option>
              <option value="LINKEDIN">LinkedIn</option>
              <option value="REFERRAL">Referral</option>
              <option value="CONFERENCE">Conference</option>
              <option value="COLD_OUTREACH">Cold Outreach</option>
              <option value="FACEBOOK_ADS">Facebook Ads</option>
              <option value="GOOGLE_ADS">Google Ads</option>
              <option value="LINKEDIN_ADS">LinkedIn Ads</option>
            </select>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" type="button" onClick={onClose} disabled={submitting}>Cancel</Button>
            <Button variant="ai" type="submit" disabled={submitting} data-track="lead-add">
              <span className="material-symbols-outlined text-base animate-pulse">{submitting ? "progress_activity" : "auto_awesome"}</span>
              {submitting ? "Adding..." : "Add & Enrich"}
            </Button>
          </div>
        </form>
      </div>

      {/* Import Modal */}
      <LeadImportModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        onImportComplete={() => {
          setShowImportModal(false);
          onLeadCreated?.();
          onClose();
        }}
      />
    </div>
  );
}