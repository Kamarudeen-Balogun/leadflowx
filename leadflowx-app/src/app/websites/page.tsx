"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { WebsiteBuilderModal } from "@/components/ui/WebsiteBuilderModal";
import { Toast } from "@/components/ui/Toast";
import { GlassCard } from "@/components/ui/GlassCard";

interface WebsiteData {
  id?: string;
  name: string;
  subdomain: string;
  description: string;
  fields: WebsiteField[];
  webhookUrl?: string;
  status: "draft" | "published";
  createdAt?: string;
}

interface WebsiteField {
  id: string;
  name: string;
  label: string;
  type: "text" | "email" | "tel" | "select" | "textarea" | "checkbox";
  required: boolean;
  options?: string[];
  placeholder?: string;
}

export default function WebsitesPage() {
  const [websites, setWebsites] = useState<WebsiteData[]>([]);
  const [loading, setLoading] = useState(true);
  const [showBuilder, setShowBuilder] = useState(false);
  const [toast, setToast] = useState<{ message: string; icon: string; variant: "success" | "info" | "ai" } | null>(null);

  useEffect(() => {
    fetchWebsites();
  }, []);

  const fetchWebsites = async () => {
    try {
      const res = await fetch("/api/websites");
      if (res.ok) {
        const data = await res.json();
        setWebsites(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error("Failed to fetch websites:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleWebsiteSaved = (website: WebsiteData) => {
    setWebsites((prev) => [...prev, website]);
    setToast({ message: "Website saved successfully!", icon: "check_circle", variant: "success" });
  };

  const handleWebsitePublished = (website: WebsiteData) => {
    setWebsites((prev) => prev.map((w) => (w.id === website.id ? website : w)));
    setToast({ message: "Website published successfully!", icon: "public", variant: "success" });
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this website?")) return;
    
    try {
      const res = await fetch(`/api/websites?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        setWebsites((prev) => prev.filter((w) => w.id !== id));
        setToast({ message: "Website deleted", icon: "delete", variant: "success" });
      }
    } catch (err) {
      console.error("Failed to delete website:", err);
      setToast({ message: "Failed to delete website", icon: "error", variant: "info" });
    }
  };

  if (loading) {
    return (
      <div className="max-w-full mx-auto animate-fade-in">
        <div className="mb-6">
          <h1 className="text-headline-xl font-bold tracking-tight">Websites</h1>
          <p className="text-text-secondary text-sm mt-1">Create and manage your website forms</p>
        </div>
        <div className="flex items-center justify-center min-h-[60vh]">
          <span className="material-symbols-outlined text-4xl text-secondary animate-spin-slow">progress_activity</span>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-full mx-auto animate-fade-in">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-headline-xl font-bold tracking-tight">Websites</h1>
            <p className="text-text-secondary text-sm mt-1">Create and manage your website forms</p>
          </div>
          <Button variant="primary" onClick={() => setShowBuilder(true)}>
            <span className="material-symbols-outlined text-base">add</span>
            New Website
          </Button>
        </div>
      </div>

      {/* Websites Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {websites.length === 0 ? (
          <div className="col-span-full text-center py-16 bg-bg-deep rounded-xl border border-border-subtle border-dashed">
            <span className="material-symbols-outlined text-5xl text-text-secondary mb-4">public</span>
            <h3 className="text-lg font-semibold text-text-primary mb-2">No websites yet</h3>
            <p className="text-text-secondary mb-6">Create your first website form to start collecting leads</p>
            <Button variant="primary" onClick={() => setShowBuilder(true)}>
              <span className="material-symbols-outlined text-base">add</span>
              Create Website
            </Button>
          </div>
        ) : (
          websites.map((website) => (
            <GlassCard key={website.id} className="p-5 hover:border-primary/30 transition-all group">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-semibold text-text-primary">{website.name}</h3>
                  <p className="text-xs text-text-secondary mt-1 line-clamp-2">{website.description}</p>
                </div>
                <span className={`px-2 py-1 rounded-full text-[10px] font-semibold ${
                  website.status === "published" 
                    ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30" 
                    : "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                }`}>
                  {website.status === "published" ? "Published" : "Draft"}
                </span>
              </div>
              
              <div className="space-y-2 mb-4">
                <div className="flex items-center gap-2 text-xs text-text-secondary">
                  <span className="material-symbols-outlined text-xs">public</span>
                  <span className="truncate font-mono">{website.subdomain}.leadflowx.app</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-text-secondary">
                  <span className="material-symbols-outlined text-xs">format_list_bulleted</span>
                  <span>{website.fields.length} fields</span>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-border-subtle">
                <Button 
                  variant="secondary" 
                  size="sm" 
                  className="flex-1 justify-center"
                  onClick={() => window.open(`https://${website.subdomain}.leadflowx.app`, "_blank")}
                  disabled={website.status !== "published"}
                >
                  <span className="material-symbols-outlined text-xs">visibility</span>
                  View
                </Button>
                <Button 
                  variant="secondary" 
                  size="sm" 
                  className="flex-1 justify-center"
                  onClick={() => setShowBuilder(true)}
                >
                  <span className="material-symbols-outlined text-xs">edit</span>
                  Edit
                </Button>
                <button 
                  onClick={() => handleDelete(website.id!)}
                  className="flex items-center justify-center px-2 py-1.5 rounded-lg text-red-500 hover:bg-red-500/10 hover:text-red-600 transition-colors disabled:opacity-30"
                  title="Delete website"
                >
                  <span className="material-symbols-outlined text-xs">delete</span>
                </button>
              </div>
            </GlassCard>
          ))
        )}
      </div>

      {/* Website Builder Modal */}
      <WebsiteBuilderModal
        isOpen={showBuilder}
        onClose={() => setShowBuilder(false)}
        onSave={handleWebsiteSaved}
      />

      {/* Toast */}
      {toast && <Toast message={toast.message} icon={toast.icon} variant={toast.variant} onClose={() => setToast(null)} />}
    </div>
  );
}