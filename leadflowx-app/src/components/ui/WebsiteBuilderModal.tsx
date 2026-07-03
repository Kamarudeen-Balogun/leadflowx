"use client";

import { useState, useEffect } from "react";
import { Button } from "./Button";
import { GlassCard } from "./GlassCard";
import { Toast } from "./Toast";
import { createClient } from "@/lib/supabase/client";

interface WebsiteBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave?: (website: WebsiteData) => void;
}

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

const DEFAULT_FIELDS: WebsiteField[] = [
  { id: "name", name: "name", label: "Full Name", type: "text", required: true, placeholder: "John Doe" },
  { id: "email", name: "email", label: "Email Address", type: "email", required: true, placeholder: "john@company.com" },
  { id: "company", name: "company", label: "Company Name", type: "text", required: false, placeholder: "Acme Corp" },
  { id: "phone", name: "phone", label: "Phone Number", type: "tel", required: false, placeholder: "+1 (555) 123-4567" },
  { id: "title", name: "title", label: "Job Title", type: "text", required: false, placeholder: "VP of Sales" },
  { id: "message", name: "notes", label: "Message", type: "textarea", required: false, placeholder: "How can we help you?" },
];

export function WebsiteBuilderModal({ isOpen, onClose, onSave }: WebsiteBuilderModalProps) {
  const [toast, setToast] = useState<{ message: string; icon: string; variant: "success" | "info" | "ai" } | null>(null);
  const [step, setStep] = useState<number>(0);
  const [website, setWebsite] = useState<WebsiteData>({
    name: "",
    subdomain: "",
    description: "",
    fields: DEFAULT_FIELDS,
    status: "draft",
  });
  const [previewMode, setPreviewMode] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [existingWebsites, setExistingWebsites] = useState<WebsiteData[]>([]);
  const [checkingDuplicate, setCheckingDuplicate] = useState<boolean>(false);
  const [webhookUrl, setWebhookUrl] = useState<string>("");
  const [webhookSecret, setWebhookSecret] = useState<string>("");
  const [formStyle, setFormStyle] = useState<string>("modern");
  const [organizationId, setOrganizationId] = useState<string | null>(null);

  // Load existing websites and webhook secret on mount
  useEffect(() => {
    if (isOpen) {
      fetchOrganizationId();
      fetchExistingWebsites();
      fetchWebhookSecret();
    }
  }, [isOpen]);

  const fetchOrganizationId = async () => {
    try {
      const res = await fetch("/api/organization");
      if (res.ok) {
        const data = await res.json();
        setOrganizationId(data.organizationId);
        localStorage.setItem('organizationId', data.organizationId);
      }
    } catch (err) {
      console.error("Failed to fetch organization ID:", err);
    }
  };

  const getOrganizationId = async (): Promise<string | null> => {
    // Use the cached organization ID from state
    if (organizationId) {
      return organizationId;
    }
    
    // Fallback to localStorage
    return localStorage.getItem('organizationId');
  };

  const fetchExistingWebsites = async () => {
    try {
      const organizationId = await getOrganizationId();
      if (!organizationId) {
        setToast({ message: "Organization ID required", icon: "error", variant: "info" });
        return;
      }
      
      const res = await fetch("/api/websites", {
        method: "GET",
        headers: { 
          "x-organization-id": organizationId,
          "Content-Type": "application/json",
        },
      });
      if (res.ok) {
        const data = await res.json();
        setExistingWebsites(Array.isArray(data) ? data : []);
      } else {
        console.error("Failed to fetch websites:", res.status, res.statusText);
      }
    } catch (err) {
      console.error("Failed to fetch existing websites:", err);
    }
  };

  const fetchWebhookSecret = async () => {
    try {
      const organizationId = await getOrganizationId();
      if (!organizationId) {
        return;
      }
      
      const res = await fetch(`/api/settings?organizationId=${organizationId}`, {
        headers: { 
          "x-organization-id": organizationId,
        },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.webhookSecret) {
          // Use NEXT_PUBLIC_APP_URL from environment if available (ngrok URL)
          // Otherwise use window.location.origin (localhost for development)
          const appUrl = process.env.NEXT_PUBLIC_APP_URL || window.location.origin;
          const url = `${appUrl}/api/webhook/${data.webhookSecret}`;
          setWebhookUrl(url);
          setWebhookSecret(data.webhookSecret);
        }
      }
    } catch (err) {
      console.error("Failed to fetch webhook secret:", err);
    }
  };

  const checkDuplicate = (name: string, subdomain: string) => {
    const normalizedSubdomain = subdomain.toLowerCase().trim();
    const existing = existingWebsites.find(
      (w) =>
        w.subdomain.toLowerCase() === normalizedSubdomain ||
        w.name.toLowerCase() === name.toLowerCase()
    );
    return existing;
  };

  // Generate subdomain from name
  useEffect(() => {
    if (website.name) {
      // Only auto-generate if subdomain is empty or only has first letter
      const currentSubdomain = website.subdomain.toLowerCase().trim();
      const nameSubdomain = website.name
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "");
      
      // Auto-generate if subdomain is empty or doesn't match the name pattern
      if (!website.subdomain || currentSubdomain === nameSubdomain.substring(0, currentSubdomain.length)) {
        setWebsite((prev) => ({ ...prev, subdomain: nameSubdomain }));
      }
    }
  }, [website.name]);

  const handleFieldChange = (index: number, field: Partial<WebsiteField>) => {
    setWebsite((prev) => ({
      ...prev,
      fields: prev.fields.map((f, i) => (i === index ? { ...f, ...field } : f)),
    }));
  };

  const addField = () => {
    const newField: WebsiteField = {
      id: `field-${Date.now()}`,
      name: `custom_${Date.now()}`,
      label: "Custom Field",
      type: "text",
      required: false,
      placeholder: "Enter value...",
    };
    setWebsite((prev) => ({ ...prev, fields: [...prev.fields, newField] }));
  };

  const removeField = (index: number) => {
    setWebsite((prev) => ({
      ...prev,
      fields: prev.fields.filter((_, i) => i !== index),
    }));
  };

  const moveField = (fromIndex: number, toIndex: number) => {
    const newFields = [...website.fields];
    const [removed] = newFields.splice(fromIndex, 1);
    newFields.splice(toIndex, 0, removed);
    setWebsite((prev) => ({ ...prev, fields: newFields }));
  };

  const handleSave = async () => {
    if (!website.name.trim()) {
      setToast({ message: "Website name is required", icon: "error", variant: "info" });
      return;
    }
    if (!website.subdomain.trim()) {
      setToast({ message: "Subdomain is required", icon: "error", variant: "info" });
      return;
    }

    // Check for duplicate website
    const duplicate = checkDuplicate(website.name, website.subdomain);
    if (duplicate) {
      setToast({
        message: `A website with this name or subdomain already exists: ${duplicate.name}`,
        icon: "warning",
        variant: "info",
      });
      return;
    }

    setLoading(true);
    try {
      const organizationId = await getOrganizationId();
      if (!organizationId) {
        setToast({ message: "Organization ID required", icon: "error", variant: "info" });
        setLoading(false);
        return;
      }

      const res = await fetch("/api/websites", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "x-organization-id": organizationId,
        },
        body: JSON.stringify({
          ...website,
          webhookUrl: webhookUrl || null,
        }),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Failed to save website");
      }

      const data = await res.json();
      setToast({ message: "Website saved successfully!", icon: "check_circle", variant: "success" });
      
      setTimeout(() => {
        if (onSave) onSave(data);
        onClose();
      }, 1500);
    } catch (err: any) {
      setToast({ message: err.message || "Failed to save website", icon: "error", variant: "info" });
    } finally {
      setLoading(false);
    }
  };

  const handlePublish = async () => {
    if (!website.name.trim() || !website.subdomain.trim()) {
      setToast({ message: "Name and subdomain are required", icon: "error", variant: "info" });
      return;
    }

    setLoading(true);
    try {
      const organizationId = await getOrganizationId();
      if (!organizationId) {
        setToast({ message: "Organization ID required", icon: "error", variant: "info" });
        setLoading(false);
        return;
      }

      const res = await fetch("/api/websites/publish", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "x-organization-id": organizationId,
        },
        body: JSON.stringify({ id: website.id, subdomain: website.subdomain }),
      });

      if (!res.ok) throw new Error("Failed to publish website");

      setToast({ message: "Website published successfully!", icon: "public", variant: "success" });
      setWebsite((prev) => ({ ...prev, status: "published" }));
      
      setTimeout(() => {
        if (onSave) onSave({ ...website, status: "published" });
        onClose();
      }, 1500);
    } catch (err: any) {
      setToast({ message: err.message || "Failed to publish website", icon: "error", variant: "info" });
    } finally {
      setLoading(false);
    }
  };

  const handleBuild = async () => {
    if (!website.name.trim() || !website.subdomain.trim()) {
      setToast({ message: "Name and subdomain are required", icon: "error", variant: "info" });
      return;
    }

    setLoading(true);
    try {
      const organizationId = await getOrganizationId();
      if (!organizationId) {
        setToast({ message: "Organization ID required", icon: "error", variant: "info" });
        setLoading(false);
        return;
      }

      // Build default form page
      const res = await fetch("/api/websites/submit", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "x-organization-id": organizationId,
        },
        body: JSON.stringify({
          id: website.id,
          name: website.name,
          subdomain: website.subdomain,
          description: website.description,
          fields: website.fields,
          webhookUrl: webhookUrl || null,
          status: "published",
        }),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Failed to build website");
      }

      // Use NEXT_PUBLIC_APP_URL from environment if available (ngrok URL)
      // Otherwise use localhost for development
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
      const websiteUrl = `${appUrl}/websites/${website.subdomain}`;
      
      // Close modal immediately so user can do other tasks
      onClose();
      
      setToast({ 
        message: "Website built successfully!", 
        icon: "check_circle", 
        variant: "success" 
      });
      
      setTimeout(() => {
        setToast({ 
          message: `Website built successfully! View at: ${websiteUrl}`, 
          icon: "info", 
          variant: "info" 
        });
      }, 500);
    } catch (err: any) {
      setToast({ message: err.message || "Failed to build website", icon: "error", variant: "info" });
    } finally {
      setLoading(false);
    }
  };

  const handleBuildWithAgent = async () => {
    if (!website.name.trim() || !website.subdomain.trim()) {
      setToast({ message: "Name and subdomain are required", icon: "error", variant: "info" });
      return;
    }

    setLoading(true);
    try {
      const organizationId = await getOrganizationId();
      if (!organizationId) {
        setToast({ message: "Organization ID required", icon: "error", variant: "info" });
        setLoading(false);
        return;
      }

      // Show building in progress toast
      setToast({ 
        message: "Building website with AI agent...", 
        icon: "build", 
        variant: "ai" 
      });

      // Build well-structured landing page with AI agent
      const res = await fetch("/api/websites/build-agent", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "x-organization-id": organizationId,
        },
        body: JSON.stringify({
          name: website.name,
          subdomain: website.subdomain,
          description: website.description,
          fields: website.fields,
          webhookUrl: webhookUrl || null,
          status: "published",
          formStyle: formStyle,
        }),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Failed to build website with agent");
      }

      const data = await res.json();

      // Use NEXT_PUBLIC_APP_URL from environment if available (ngrok URL)
      // Otherwise use localhost for development
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
      const websiteUrl = `${appUrl}/websites/${data.subdomain}`;
      
      // Close modal after showing success
      onClose();
      
      setToast({ 
        message: "Website built with AI agent!", 
        icon: "auto_fix_high", 
        variant: "success" 
      });
      
      setTimeout(() => {
        setToast({ 
          message: `Website built successfully! View at: ${websiteUrl}`, 
          icon: "info", 
          variant: "info" 
        });
      }, 500);
    } catch (err: any) {
      setToast({ message: err.message || "Failed to build website with agent", icon: "error", variant: "info" });
    } finally {
      setLoading(false);
    }
  };

  const renderStep = () => {
    switch (step) {
      case 0:
        return (
          <div className="space-y-4">
            <div>
              <label className="text-xs text-text-secondary font-semibold mb-2 block">Website Name</label>
              <input
                type="text"
                value={website.name}
                onChange={(e) => setWebsite({ ...website, name: e.target.value })}
                placeholder="e.g., Contact Form, Demo Request"
                className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container"
              />
            </div>
             <div>
               <label className="text-xs text-text-secondary font-semibold mb-2 block">Subdomain</label>
               <div className="flex gap-2">
                 <div className="flex-1 flex items-center bg-bg-deep border border-border-subtle rounded-lg px-3">
                   <span className="text-text-secondary text-sm">http://localhost:3000/websites/</span>
                   <input
                     type="text"
                     value={website.subdomain}
                     onChange={(e) => {
                       const value = e.target.value.toLowerCase();
                       // Only update if user is typing (not auto-generated)
                       setWebsite((prev) => ({ ...prev, subdomain: value }));
                     }}
                     placeholder="your-site"
                     className="flex-1 bg-transparent border-none px-2 py-1 text-sm text-text-primary focus:outline-none"
                   />
                 </div>
               </div>
               <p className="text-xs text-text-secondary mt-1">
                 Your website will be accessible at: <span className="font-mono text-primary">http://localhost:3000/websites/{website.subdomain}</span>
               </p>
             </div>
            <div>
              <label className="text-xs text-text-secondary font-semibold mb-2 block">Description</label>
              <textarea
                value={website.description}
                onChange={(e) => setWebsite({ ...website, description: e.target.value })}
                placeholder="Brief description of this website..."
                rows={3}
                className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container resize-none"
              />
            </div>
          </div>
        );
      case 1:
        return (
          <div className="space-y-4">
            <div>
              <label className="text-xs text-text-secondary font-semibold mb-2 block">Webhook URL</label>
              <input
                type="text"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://your-webhook-url.com/endpoint"
                className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-primary-container"
              />
              <p className="text-xs text-text-secondary mt-1">
                Enter your webhook URL to receive form submissions
              </p>
            </div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold text-text-primary">Form Fields</h3>
              <Button variant="secondary" size="sm" onClick={addField}>
                <span className="material-symbols-outlined text-xs">add</span>
                Add Field
              </Button>
            </div>
            <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2">
              {website.fields.map((field, index) => (
                <div key={field.id} className="bg-bg-deep border border-border-subtle rounded-lg p-3">
                  <div className="flex items-center gap-2 mb-2">
                    <button
                      onClick={() => moveField(index, Math.max(0, index - 1))}
                      disabled={index === 0}
                      className="text-text-secondary hover:text-text-primary disabled:opacity-30"
                    >
                      <span className="material-symbols-outlined text-xs">arrow_upward</span>
                    </button>
                    <button
                      onClick={() => moveField(index, Math.min(website.fields.length - 1, index + 1))}
                      disabled={index === website.fields.length - 1}
                      className="text-text-secondary hover:text-text-primary disabled:opacity-30"
                    >
                      <span className="material-symbols-outlined text-xs">arrow_downward</span>
                    </button>
                    <button
                      onClick={() => removeField(index)}
                      className="text-red-500 hover:text-red-600"
                    >
                      <span className="material-symbols-outlined text-xs">delete</span>
                    </button>
                    <span className="text-xs text-text-secondary ml-auto">
                      {field.required ? "Required" : "Optional"}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={field.label}
                      onChange={(e) => handleFieldChange(index, { label: e.target.value })}
                      placeholder="Field Label"
                      className="bg-bg-surface border border-border-subtle rounded px-2 py-1 text-xs text-text-primary focus:outline-none focus:border-primary-container"
                    />
                    <select
                      value={field.type}
                      onChange={(e) => handleFieldChange(index, { type: e.target.value as any })}
                      className="bg-bg-surface border border-border-subtle rounded px-2 py-1 text-xs text-text-primary focus:outline-none focus:border-primary-container"
                    >
                      <option value="text">Text</option>
                      <option value="email">Email</option>
                      <option value="tel">Phone</option>
                      <option value="select">Select</option>
                      <option value="textarea">Textarea</option>
                      <option value="checkbox">Checkbox</option>
                    </select>
                    <input
                      type="text"
                      value={field.placeholder || ""}
                      onChange={(e) => handleFieldChange(index, { placeholder: e.target.value })}
                      placeholder="Placeholder"
                      className="bg-bg-surface border border-border-subtle rounded px-2 py-1 text-xs text-text-primary focus:outline-none focus:border-primary-container"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id={`required-${field.id}`}
                        checked={field.required}
                        onChange={(e) => handleFieldChange(index, { required: e.target.checked })}
                        className="w-4 h-4 text-primary bg-bg-deep border-border-subtle rounded focus:ring-primary"
                      />
                      <label htmlFor={`required-${field.id}`} className="text-xs text-text-secondary">
                        Required
                      </label>
                    </div>
                  </div>
                  {field.type === "select" && (
                    <div className="mt-2">
                      <input
                        type="text"
                        value={field.options?.join(", ") || ""}
                        onChange={(e) => handleFieldChange(index, { options: e.target.value.split(",").map(s => s.trim()) })}
                        placeholder="Options (comma-separated)"
                        className="w-full bg-bg-surface border border-border-subtle rounded px-2 py-1 text-xs text-text-primary focus:outline-none focus:border-primary-container"
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      case 2:
        return (
          <div className="space-y-4">
            <div>
              <label className="text-xs text-text-secondary font-semibold mb-2 block">Form Style</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: "modern", label: "Modern", icon: "style" },
                  { id: "minimal", label: "Minimal", icon: "minimize" },
                  { id: "classic", label: "Classic", icon: "style" },
                ].map((style) => (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => setFormStyle(style.id)}
                    className={`flex flex-col items-center justify-center p-3 rounded-lg border transition-all ${
                      formStyle === style.id
                        ? "bg-primary/10 border-primary text-primary"
                        : "bg-bg-deep border-border-subtle text-text-secondary hover:border-primary/50"
                    }`}
                  >
                    <span className="material-symbols-outlined text-xl mb-1">{style.icon}</span>
                    <span className="text-xs font-medium">{style.label}</span>
                  </button>
                ))}
              </div>
              <p className="text-xs text-text-secondary mt-1">
                Choose how your form will appear on the landing page
              </p>
            </div>
            <div className="bg-primary/10 border border-primary/20 rounded-lg p-4">
              <h3 className="text-sm font-semibold text-text-primary mb-2">Website Preview</h3>
              <p className="text-xs text-text-secondary mb-3">
                This is how your website will appear to visitors
              </p>
              <div className="bg-white rounded-lg overflow-hidden shadow-sm">
                <div className="bg-gray-100 px-4 py-3 border-b border-gray-200">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-red-400" />
                    <div className="w-3 h-3 rounded-full bg-yellow-400" />
                    <div className="w-3 h-3 rounded-full bg-green-400" />
                  </div>
                </div>
                <div className="p-6">
                  <h2 className="text-xl font-bold text-gray-900 mb-4">{website.name}</h2>
                  {website.description && (
                    <p className="text-gray-600 mb-6">{website.description}</p>
                  )}
                  <form className="space-y-3">
                    {website.fields.map((field) => (
                      <div key={field.id}>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          {field.label} {field.required && <span className="text-red-500">*</span>}
                        </label>
                        {field.type === "textarea" ? (
                          <textarea
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary focus:border-primary"
                            placeholder={field.placeholder}
                            rows={3}
                          />
                        ) : field.type === "select" ? (
                          <select className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary focus:border-primary">
                            <option value="">Select...</option>
                            {field.options?.map((opt) => (
                              <option key={opt} value={opt}>{opt}</option>
                            ))}
                          </select>
                        ) : field.type === "checkbox" ? (
                          <div className="flex items-center gap-2">
                            <input type="checkbox" className="w-4 h-4 text-primary" />
                            <span className="text-sm text-gray-700">{field.label}</span>
                          </div>
                        ) : (
                          <input
                            type={field.type}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-primary focus:border-primary"
                            placeholder={field.placeholder}
                          />
                        )}
                      </div>
                    ))}
                    <Button variant="primary" className="w-full justify-center mt-4">
                      Submit
                    </Button>
                  </form>
                </div>
              </div>
            </div>
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <span className="material-symbols-outlined text-yellow-600 text-lg">info</span>
                <div>
                  <h4 className="text-sm font-semibold text-yellow-800">Webhook Integration</h4>
                  <p className="text-xs text-yellow-700 mt-1">
                    When visitors submit this form, their data will be sent to your existing webhook endpoint.
                    <br />
                    <span className="font-mono text-xs bg-yellow-100 px-1 rounded mt-2 block">
                      {webhookUrl || "No webhook configured"}
                    </span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      {toast && <Toast message={toast.message} icon={toast.icon} variant={toast.variant} onClose={() => setToast(null)} />}
      <div className="relative glass-card w-full max-w-2xl p-6 mx-4 border-border-subtle shadow-2xl animate-scale-in max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-lg font-semibold">Website Builder</h2>
            <p className="text-xs text-text-secondary">
              {step === 0 && "Configure basic website settings"}
              {step === 1 && "Customize form fields"}
              {step === 2 && "Preview and publish"}
            </p>
          </div>
          <button onClick={onClose} className="text-text-secondary hover:text-text-primary transition-colors cursor-pointer">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        {/* Progress Steps */}
        <div className="flex items-center gap-2 mb-6">
          {[0, 1, 2].map((s) => (
            <div key={s} className="flex items-center">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold transition-colors ${
                  step >= s ? "bg-primary text-white" : "bg-bg-deep border border-border-subtle text-text-secondary"
                }`}
              >
                {step > s ? (
                  <span className="material-symbols-outlined text-xs">check</span>
                ) : (
                  s + 1
                )}
              </div>
              {s < 2 && (
                <div
                  className={`h-0.5 w-8 ${
                    step > s ? "bg-primary" : "bg-border-subtle"
                  }`}
                />
              )}
            </div>
          ))}
        </div>

        {/* Content */}
        <div className="mb-6">{renderStep()}</div>

         {/* Actions */}
        <div className="flex gap-3 pt-2 border-t border-border-subtle">
          {step > 0 && (
            <Button variant="secondary" onClick={() => setStep(step - 1)}>
              Back
            </Button>
          )}
          {step < 2 ? (
            <Button variant="primary" className="flex-1 justify-center" onClick={() => setStep(step + 1)}>
              {step === 0 ? "Next: Fields" : "Next: Preview"}
            </Button>
          ) : (
            <>
              <Button variant="secondary" onClick={() => setPreviewMode(!previewMode)}>
                {previewMode ? "Edit" : "Preview"}
              </Button>
              <Button
                variant="secondary"
                className="flex-1 justify-center"
                onClick={handleBuild}
                disabled={loading}
              >
                <span className="material-symbols-outlined text-base">build</span>
                {loading ? "Building..." : "Build"}
              </Button>
              <Button
                variant="ai"
                className="flex-1 justify-center"
                onClick={handleBuildWithAgent}
                disabled={loading}
              >
                <span className={`material-symbols-outlined text-base ${loading ? "animate-spin" : ""}`}>
                  {loading ? "autorenew" : "auto_fix_high"}
                </span>
                {loading ? "Building..." : "Build with Agent"}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}