"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/hooks/useToast";
import { trackEvent } from "@/lib/usage-tracker";

interface LeadImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportComplete?: () => void;
}

interface ParsedData {
  headers: string[];
  rows: Record<string, any>[];
}

interface ColumnMapping {
  [fileColumn: string]: string;
}

interface ImportResult {
  success: boolean;
  imported: number;
  updated: number;
  duplicates: number;
  failed: number;
  validationErrors: number;
  details?: {
    created: Array<{ id: string; name: string; email: string }>;
    updated: Array<{ id: string; name: string; email: string; fieldsUpdated: string[] }>;
    duplicates: Array<{ email: string; name: string; existingId: string }>;
    failed: Array<{ email: string; name: string; error: string }>;
    validationErrors: Array<{ row: number; errors: string[] }>;
  };
  mapping?: ColumnMapping;
}

const FIELD_INFO: Record<string, { label: string; required: boolean; description: string }> = {
  email: { label: "Email", required: true, description: "Valid email address" },
  name: { label: "Full Name", required: true, description: "Contact's full name" },
  phone: { label: "Phone", required: false, description: "Phone number" },
  title: { label: "Job Title", required: false, description: "Job title/position" },
  company: { label: "Company", required: false, description: "Company name" },
  location: { label: "Location", required: false, description: "City, state, or country" },
  linkedin: { label: "LinkedIn", required: false, description: "LinkedIn profile URL" },
  companyWebsite: { label: "Company Website", required: false, description: "Company website URL" },
  bio: { label: "Bio", required: false, description: "Personal bio/description" },
  notes: { label: "Notes", required: false, description: "Additional notes" },
  industry: { label: "Industry", required: false, description: "Industry sector" },
  companySize: { label: "Company Size", required: false, description: "Number of employees" },
  interests: { label: "Interests", required: false, description: "Interests/topics" },
  source: { label: "Source", required: false, description: "Lead source channel" },
};

export function LeadImportModal({ isOpen, onClose, onImportComplete }: LeadImportModalProps) {
  const { success, error } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<"upload" | "mapping" | "importing" | "result">("upload");
  const [file, setFile] = useState<File | null>(null);
  const [parsedData, setParsedData] = useState<ParsedData | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const resetState = useCallback(() => {
    setStep("upload");
    setFile(null);
    setParsedData(null);
    setMapping({});
    setImportResult(null);
    setIsProcessing(false);
    setUploadProgress(0);
  }, []);

  // Lock body scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isOpen]);

  const handleClose = () => {
    resetState();
    onClose();
  };

  const parseFile = async (file: File): Promise<ParsedData> => {
    return new Promise((resolve, reject) => {
      const extension = file.name.split(".").pop()?.toLowerCase();

      if (extension === "csv") {
        Papa.parse(file, {
          header: true,
          skipEmptyLines: true,
          complete: (results) => {
            if (results.errors.length > 0) {
              console.warn("CSV parse warnings:", results.errors);
            }
            const headers = results.meta.fields || [];
            const rows = results.data as Record<string, any>[];
            resolve({ headers, rows });
          },
          error: (err) => reject(new Error(`CSV parse error: ${err.message}`)),
        });
      } else if (extension === "xlsx" || extension === "xls") {
        const reader = new FileReader();
        reader.onload = (e) => {
          try {
            const data = new Uint8Array(e.target?.result as ArrayBuffer);
            const workbook = XLSX.read(data, { type: "array" });
            const sheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];
            const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];

            if (jsonData.length < 2) {
              reject(new Error("File appears to be empty or has no data rows"));
              return;
            }

            const headers = jsonData[0].map((h) => String(h || ""));
            const rows = jsonData.slice(1).map((row) => {
              const obj: Record<string, any> = {};
              headers.forEach((header, i) => {
                obj[header] = row[i] !== undefined ? row[i] : "";
              });
              return obj;
            });

            resolve({ headers, rows });
          } catch (err) {
            reject(new Error("Failed to parse Excel file"));
          }
        };
        reader.onerror = () => reject(new Error("Failed to read file"));
        reader.readAsArrayBuffer(file);
      } else {
        reject(new Error("Unsupported file format"));
      }
    });
  };

  const handleFile = async (file: File) => {
    if (file.size > 10 * 1024 * 1024) {
      error("File is too large. Maximum size is 10MB.");
      return;
    }

    const extension = file.name.split(".").pop()?.toLowerCase();
    if (!["csv", "xlsx", "xls"].includes(extension || "")) {
      error("Unsupported file format. Please use CSV, XLSX, or XLS files.");
      return;
    }

    setIsProcessing(true);
    setFile(file);
    setUploadProgress(10);

    try {
      // Simulate progress for better UX
      const progressInterval = setInterval(() => {
        setUploadProgress((prev) => Math.min(prev + 10, 80));
      }, 100);

      const data = await parseFile(file);
      
      clearInterval(progressInterval);
      setUploadProgress(90);

      if (data.rows.length === 0) {
        error("File contains no data rows");
        setIsProcessing(false);
        setUploadProgress(0);
        return;
      }

      if (data.headers.length === 0) {
        error("File has no column headers");
        setIsProcessing(false);
        setUploadProgress(0);
        return;
      }

      setParsedData(data);
      setUploadProgress(100);

      // Get smart mapping from server
      setTimeout(async () => {
        const response = await fetch("/api/leads/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ leads: data.rows.slice(0, 10) }),
        });

        if (response.ok) {
          const result = await response.json();
          setMapping(result.mapping || {});
        }

        setIsProcessing(false);
        setStep("mapping");
      }, 300);
    } catch (err) {
      console.error("Parse error:", err);
      error(err instanceof Error ? err.message : "Failed to parse file");
      setIsProcessing(false);
      setUploadProgress(0);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  };

  const handleMappingChange = (fileColumn: string, dbField: string) => {
    setMapping((prev) => ({
      ...prev,
      [fileColumn]: dbField,
    }));
  };

  const handleImport = async () => {
    if (!parsedData) return;

    trackEvent("lead-import", { metadata: { count: parsedData.rows.length } });
    setStep("importing");
    setIsProcessing(true);
    setUploadProgress(0);

    try {
      // Simulate progress
      const progressInterval = setInterval(() => {
        setUploadProgress((prev) => Math.min(prev + 5, 90));
      }, 200);

      const response = await fetch("/api/leads/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leads: parsedData.rows,
          mapping,
        }),
      });

      clearInterval(progressInterval);
      setUploadProgress(100);

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Import failed");
      }

      setImportResult(result);
      
      setTimeout(() => {
        setStep("result");
        setIsProcessing(false);
        if (result.imported > 0) {
          success(`Successfully imported ${result.imported} lead${result.imported > 1 ? "s" : ""}`);
        }
      }, 300);
    } catch (err) {
      console.error("Import error:", err);
      error(err instanceof Error ? err.message : "Failed to import leads");
      setStep("mapping");
      setIsProcessing(false);
      setUploadProgress(0);
    }
  };

  const handleFinish = () => {
    if (importResult && importResult.imported > 0) {
      onImportComplete?.();
    }
    handleClose();
  };

  if (!isOpen) return null;

  const requiredFieldsMissing = ["email", "name"].filter(
    (field) => !Object.values(mapping).includes(field)
  );

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center animate-fade-in">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm animate-fade-in" onClick={handleClose} />
      <div className="relative glass-card w-full max-w-3xl max-h-[85vh] overflow-hidden p-6 mx-4 border-border-subtle shadow-2xl animate-scale-in flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-headline-md font-semibold flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">upload_file</span>
              Import Leads
            </h2>
            <p className="text-xs text-text-secondary mt-0.5">
              {step === "upload" && "Upload a CSV or Excel file to bulk import leads"}
              {step === "mapping" && "Review and adjust column mappings"}
              {step === "importing" && "Importing your leads..."}
              {step === "result" && "Import complete"}
            </p>
          </div>
          <button 
            onClick={handleClose} 
            className="text-text-secondary hover:text-text-primary transition-colors p-1 rounded-lg hover:bg-bg-deep"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        {/* Content */}
        <div className="overflow-y-auto flex-1 min-h-0 pr-1">
          {/* Step 1: Upload */}
          {step === "upload" && (
            <div className="space-y-4 animate-fade-in">
              {/* Drag and drop zone */}
              <div
                className={`relative border-2 border-dashed rounded-xl p-12 text-center transition-all duration-300 ${
                  dragActive
                    ? "border-primary bg-primary/10 scale-[1.02]"
                    : "border-border-subtle hover:border-primary/50 bg-bg-deep/50"
                }`}
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={handleFileInput}
                  className="hidden"
                />
                
                {/* Progress overlay */}
                {isProcessing && (
                  <div className="absolute inset-0 bg-bg-deep/80 backdrop-blur-sm rounded-xl flex flex-col items-center justify-center z-10">
                    <div className="relative w-20 h-20 mb-4">
                      <svg className="w-20 h-20 transform -rotate-90" viewBox="0 0 100 100">
                        <circle
                          cx="50"
                          cy="50"
                          r="40"
                          stroke="currentColor"
                          strokeWidth="8"
                          fill="none"
                          className="text-border-subtle"
                        />
                        <circle
                          cx="50"
                          cy="50"
                          r="40"
                          stroke="currentColor"
                          strokeWidth="8"
                          fill="none"
                          strokeDasharray={`${uploadProgress * 2.51} 251`}
                          strokeLinecap="round"
                          className="text-primary transition-all duration-300"
                        />
                      </svg>
                      <span className="absolute inset-0 flex items-center justify-center text-lg font-bold text-primary">
                        {uploadProgress}%
                      </span>
                    </div>
                    <p className="text-sm text-text-secondary">Processing file...</p>
                  </div>
                )}

                <div className="flex flex-col items-center gap-4">
                  <div className={`w-16 h-16 rounded-xl flex items-center justify-center transition-all duration-300 ${
                    dragActive ? "bg-primary/20 scale-110" : "bg-primary/10"
                  }`}>
                    <span className="material-symbols-outlined text-4xl text-primary">
                      cloud_upload
                    </span>
                  </div>
                  
                  {!isProcessing && (
                    <>
                      <div>
                        <p className="text-lg font-semibold text-text-primary mb-1">
                          Drag and drop your file here
                        </p>
                        <p className="text-sm text-text-secondary">
                          or{" "}
                          <button
                            onClick={() => fileInputRef.current?.click()}
                            className="text-primary hover:underline font-medium"
                          >
                            browse to upload
                          </button>
                        </p>
                      </div>
                      
                      {/* File type info - simple text */}
                      <p className="text-xs text-text-secondary mt-2">
                        Accepted: <span className="text-text-primary font-medium">CSV, XLSX, XLS</span> • Max 10MB
                      </p>
                    </>
                  )}
                </div>
              </div>

              {/* Expected format info */}
              <div className="bg-bg-deep rounded-xl p-4 border border-border-subtle">
                <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary text-base">info</span>
                  Expected Column Structure
                </h3>
                <p className="text-xs text-text-secondary mb-3">
                  Your file should have these columns. Our smart mapping will automatically detect variations like &quot;Email Address&quot;, &quot;E-mail&quot;, &quot;Correo&quot;, etc.
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {Object.entries(FIELD_INFO).map(([key, info]) => (
                    <div key={key} className="flex items-center gap-2 text-xs bg-bg-medium/50 px-2 py-1.5 rounded-lg">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${info.required ? "bg-primary animate-pulse" : "bg-text-tertiary"}`} />
                      <span className="text-text-primary truncate">{info.label}</span>
                      {info.required && (
                        <span className="text-[10px] text-primary font-bold">*</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Tips */}
              <div className="bg-tertiary/10 rounded-xl p-4 border border-tertiary/20">
                <h3 className="text-sm font-semibold mb-2 flex items-center gap-2 text-tertiary">
                  <span className="material-symbols-outlined text-base">lightbulb</span>
                  Tips for Best Results
                </h3>
                <ul className="text-xs text-text-secondary space-y-1.5">
                  <li className="flex items-start gap-2">
                    <span className="material-symbols-outlined text-tertiary text-sm mt-0.5">check_circle</span>
                    First row should contain column headers
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="material-symbols-outlined text-tertiary text-sm mt-0.5">check_circle</span>
                    Email and Name are required fields
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="material-symbols-outlined text-tertiary text-sm mt-0.5">check_circle</span>
                    Duplicate emails will be skipped automatically
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="material-symbols-outlined text-tertiary text-sm mt-0.5">check_circle</span>
                    URLs will be auto-formatted (https:// added if missing)
                  </li>
                </ul>
              </div>
            </div>
          )}

          {/* Step 2: Mapping */}
          {step === "mapping" && parsedData && (
            <div className="space-y-4 animate-fade-in">
              {/* File info */}
              <div className="flex items-center gap-3 bg-primary/10 rounded-xl p-4 border border-primary/20">
                <div className="w-12 h-12 rounded-lg bg-primary/20 flex items-center justify-center">
                  <span className="material-symbols-outlined text-primary text-2xl">description</span>
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-text-primary">{file?.name}</p>
                  <p className="text-xs text-text-secondary mt-0.5">
                    <span className="text-primary font-medium">{parsedData.rows.length}</span> rows • 
                    <span className="text-primary font-medium ml-1">{parsedData.headers.length}</span> columns
                  </p>
                </div>
                <button
                  onClick={() => {
                    setParsedData(null);
                    setMapping({});
                    setStep("upload");
                  }}
                  className="text-xs text-text-secondary hover:text-text-primary px-3 py-1.5 rounded-lg hover:bg-bg-deep transition-colors"
                >
                  Change file
                </button>
              </div>

              {/* Mapping errors */}
              {requiredFieldsMissing.length > 0 && (
                <div className="bg-error/10 border border-error/20 rounded-xl p-4 animate-shake">
                  <p className="text-sm text-error flex items-center gap-2 font-medium">
                    <span className="material-symbols-outlined">warning</span>
                    Required fields not mapped: {requiredFieldsMissing.join(", ")}
                  </p>
                  <p className="text-xs text-error/80 mt-1">Please map these fields before importing</p>
                </div>
              )}

              {/* Column mapping table */}
              <div className="border border-border-subtle rounded-xl overflow-hidden">
                <div className="bg-bg-deep px-4 py-3 border-b border-border-subtle">
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-base">tune</span>
                    Column Mapping
                  </h3>
                </div>
                <div className="divide-y divide-border-subtle max-h-64 overflow-y-auto">
                  {parsedData.headers.map((header, index) => (
                    <div key={header} className="flex items-center gap-4 px-4 py-3 hover:bg-bg-deep/50 transition-colors">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-full bg-bg-medium flex items-center justify-center text-xs text-text-secondary font-medium">
                            {index + 1}
                          </span>
                          <p className="text-sm font-medium text-text-primary truncate">{header}</p>
                        </div>
                        <p className="text-xs text-text-secondary truncate ml-8 mt-0.5">
                          Sample: <span className="text-text-primary">{String(parsedData.rows[0]?.[header] || "—").slice(0, 40)}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="material-symbols-outlined text-text-tertiary text-lg">arrow_forward</span>
                        <select
                          value={mapping[header] || ""}
                          onChange={(e) => handleMappingChange(header, e.target.value)}
                          className={`bg-bg-deep border rounded-lg px-3 py-2 text-sm min-w-[160px] transition-all duration-200 ${
                            mapping[header] && mapping[header] !== "_skip" 
                              ? "border-primary bg-primary/5" 
                              : "border-border-subtle"
                          }`}
                        >
                          <option value="">Skip column</option>
                          {Object.entries(FIELD_INFO).map(([key, info]) => (
                            <option key={key} value={key}>
                              {info.label} {info.required ? "*" : ""}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Preview */}
              <div className="border border-border-subtle rounded-xl overflow-hidden">
                <div className="bg-bg-deep px-4 py-3 border-b border-border-subtle">
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-base">visibility</span>
                    Preview (first 5 rows)
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-bg-deep/50">
                      <tr>
                        {Object.entries(mapping)
                          .filter(([, field]) => field && field !== "_skip")
                          .map(([col, field]) => (
                            <th key={col} className="px-4 py-2 text-left font-semibold text-text-primary whitespace-nowrap">
                              {FIELD_INFO[field]?.label || field}
                            </th>
                          ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle">
                      {parsedData.rows.slice(0, 5).map((row, i) => (
                        <tr key={i} className="hover:bg-bg-deep/30 transition-colors">
                          {Object.entries(mapping)
                            .filter(([, field]) => field && field !== "_skip")
                            .map(([col, field]) => (
                              <td key={col} className="px-4 py-2 text-text-secondary whitespace-nowrap max-w-[200px] truncate">
                                {String(row[col] || "—")}
                              </td>
                            ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Importing */}
          {step === "importing" && (
            <div className="flex flex-col items-center justify-center py-16 animate-fade-in">
              <div className="relative w-32 h-32 mb-6">
                {/* Outer ring */}
                <div className="absolute inset-0 rounded-full border-4 border-border-subtle" />
                {/* Progress ring */}
                <svg className="w-32 h-32 transform -rotate-90 absolute inset-0">
                  <circle
                    cx="64"
                    cy="64"
                    r="56"
                    stroke="currentColor"
                    strokeWidth="8"
                    fill="none"
                    strokeDasharray={`${uploadProgress * 3.52} 352`}
                    strokeLinecap="round"
                    className="text-primary transition-all duration-500"
                  />
                </svg>
                {/* Center content */}
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-bold text-primary">{uploadProgress}%</span>
                </div>
              </div>
              
              <div className="flex items-center gap-2 mb-2">
                <span className="material-symbols-outlined text-primary animate-spin">progress_activity</span>
                <p className="text-lg font-semibold text-text-primary">Importing leads...</p>
              </div>
              <p className="text-sm text-text-secondary">Please wait while we process your file</p>
              
              {/* Progress steps */}
              <div className="flex items-center gap-4 mt-6">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-primary animate-pulse" />
                  <span className="text-xs text-text-secondary">Validating</span>
                </div>
                <div className="w-8 h-px bg-border-subtle" />
                <div className="flex items-center gap-2">
                  <span className={`w-3 h-3 rounded-full ${uploadProgress > 50 ? 'bg-primary animate-pulse' : 'bg-border-subtle'}`} />
                  <span className="text-xs text-text-secondary">Mapping</span>
                </div>
                <div className="w-8 h-px bg-border-subtle" />
                <div className="flex items-center gap-2">
                  <span className={`w-3 h-3 rounded-full ${uploadProgress > 80 ? 'bg-primary animate-pulse' : 'bg-border-subtle'}`} />
                  <span className="text-xs text-text-secondary">Creating</span>
                </div>
              </div>
            </div>
          )}

          {/* Step 4: Result */}
          {step === "result" && importResult && (
            <div className="space-y-4 animate-fade-in">
              {/* Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="bg-gradient-to-br from-tertiary/20 to-tertiary/5 rounded-xl p-4 text-center border border-tertiary/20">
                  <div className="w-10 h-10 rounded-lg bg-tertiary/20 flex items-center justify-center mx-auto mb-2">
                    <span className="material-symbols-outlined text-tertiary text-xl">check_circle</span>
                  </div>
                  <p className="text-3xl font-bold text-tertiary">{importResult.imported}</p>
                  <p className="text-xs text-text-secondary mt-1">Imported</p>
                </div>
                <div className="bg-gradient-to-br from-primary/20 to-primary/5 rounded-xl p-4 text-center border border-primary/20">
                  <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center mx-auto mb-2">
                    <span className="material-symbols-outlined text-primary text-xl">sync_alt</span>
                  </div>
                  <p className="text-3xl font-bold text-primary">{importResult.updated || 0}</p>
                  <p className="text-xs text-text-secondary mt-1">Enriched</p>
                </div>
                <div className="bg-gradient-to-br from-warning/20 to-warning/5 rounded-xl p-4 text-center border border-warning/20">
                  <div className="w-10 h-10 rounded-lg bg-warning/20 flex items-center justify-center mx-auto mb-2">
                    <span className="material-symbols-outlined text-warning text-xl">content_copy</span>
                  </div>
                  <p className="text-3xl font-bold text-warning">{importResult.duplicates}</p>
                  <p className="text-xs text-text-secondary mt-1">Skipped</p>
                </div>
                <div className="bg-gradient-to-br from-error/20 to-error/5 rounded-xl p-4 text-center border border-error/20">
                  <div className="w-10 h-10 rounded-lg bg-error/20 flex items-center justify-center mx-auto mb-2">
                    <span className="material-symbols-outlined text-error text-xl">error</span>
                  </div>
                  <p className="text-3xl font-bold text-error">{importResult.failed}</p>
                  <p className="text-xs text-text-secondary mt-1">Failed</p>
                </div>
                <div className="bg-gradient-to-br from-text-secondary/20 to-text-secondary/5 rounded-xl p-4 text-center border border-border-subtle">
                  <div className="w-10 h-10 rounded-lg bg-text-secondary/20 flex items-center justify-center mx-auto mb-2">
                    <span className="material-symbols-outlined text-text-secondary text-xl">warning</span>
                  </div>
                  <p className="text-3xl font-bold text-text-secondary">{importResult.validationErrors}</p>
                  <p className="text-xs text-text-secondary mt-1">Invalid</p>
                </div>
              </div>

              {/* Success message */}
              {(importResult.imported > 0 || (importResult.updated || 0) > 0) && (
                <div className="bg-tertiary/10 border border-tertiary/20 rounded-xl p-4 flex items-center gap-3">
                  <span className="material-symbols-outlined text-tertiary text-2xl">celebration</span>
                  <div>
                    <p className="text-sm font-semibold text-tertiary">Import Complete!</p>
                    <p className="text-xs text-text-secondary">
                      {importResult.imported > 0 && `${importResult.imported} new lead${importResult.imported > 1 ? "s" : ""} added`}
                      {importResult.imported > 0 && (importResult.updated || 0) > 0 && " • "}
                      {(importResult.updated || 0) > 0 && `${importResult.updated} existing lead${(importResult.updated || 0) > 1 ? "s" : ""} enriched with new data`}
                    </p>
                  </div>
                </div>
              )}

              {/* Details */}
              {importResult.details && (
                <>
                  {/* Updated/Enriched Leads */}
                  {importResult.details.updated && importResult.details.updated.length > 0 && (
                    <div className="border border-primary/20 rounded-xl overflow-hidden">
                      <div className="bg-primary/10 px-4 py-3">
                        <h3 className="text-sm font-semibold text-primary flex items-center gap-2">
                          <span className="material-symbols-outlined text-sm">sync_alt</span>
                          Leads Enriched ({importResult.details.updated.length})
                        </h3>
                        <p className="text-xs text-primary/80 mt-1">These existing leads were updated with new information from your import.</p>
                      </div>
                      <div className="max-h-32 overflow-y-auto">
                        {importResult.details.updated.slice(0, 10).map((upd, i) => (
                          <div key={i} className="px-4 py-2 text-xs border-t border-border-subtle flex justify-between items-center hover:bg-bg-deep/50 transition-colors">
                            <div className="flex-1">
                              <span className="text-text-primary font-medium">{upd.name}</span>
                              <span className="text-text-secondary ml-2">{upd.email}</span>
                            </div>
                            <div className="flex gap-1 flex-wrap justify-end">
                              {upd.fieldsUpdated.slice(0, 3).map((field, j) => (
                                <span key={j} className="px-1.5 py-0.5 bg-primary/10 text-primary rounded text-[10px]">
                                  {FIELD_INFO[field]?.label || field}
                                </span>
                              ))}
                              {upd.fieldsUpdated.length > 3 && (
                                <span className="px-1.5 py-0.5 bg-bg-deep text-text-secondary rounded text-[10px]">
                                  +{upd.fieldsUpdated.length - 3}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                        {importResult.details.updated.length > 10 && (
                          <p className="px-4 py-2 text-xs text-text-secondary text-center">
                            +{importResult.details.updated.length - 10} more...
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Duplicates */}
                  {importResult.details.duplicates.length > 0 && (
                    <div className="border border-warning/20 rounded-xl overflow-hidden">
                      <div className="bg-warning/10 px-4 py-3">
                        <h3 className="text-sm font-semibold text-warning flex items-center gap-2">
                          <span className="material-symbols-outlined text-sm">content_copy</span>
                          Duplicates Skipped ({importResult.details.duplicates.length})
                        </h3>
                        <p className="text-xs text-warning/80 mt-1">These leads already exist with all the same information - nothing new to add.</p>
                      </div>
                      <div className="max-h-32 overflow-y-auto">
                        {importResult.details.duplicates.slice(0, 10).map((dup, i) => (
                          <div key={i} className="px-4 py-2 text-xs border-t border-border-subtle flex justify-between hover:bg-bg-deep/50 transition-colors">
                            <span className="text-text-primary">{dup.name}</span>
                            <span className="text-text-secondary">{dup.email}</span>
                          </div>
                        ))}
                        {importResult.details.duplicates.length > 10 && (
                          <p className="px-4 py-2 text-xs text-text-secondary text-center">
                            +{importResult.details.duplicates.length - 10} more...
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Validation Errors */}
                  {importResult.details.validationErrors.length > 0 && (
                    <div className="border border-error/20 rounded-xl overflow-hidden">
                      <div className="bg-error/10 px-4 py-3">
                        <h3 className="text-sm font-semibold text-error flex items-center gap-2">
                          <span className="material-symbols-outlined text-sm">error</span>
                          Validation Errors ({importResult.details.validationErrors.length})
                        </h3>
                      </div>
                      <div className="max-h-32 overflow-y-auto">
                        {importResult.details.validationErrors.slice(0, 5).map((err, i) => (
                          <div key={i} className="px-4 py-2 text-xs border-t border-border-subtle hover:bg-bg-deep/50 transition-colors">
                            <p className="font-medium text-text-primary">Row {err.row}:</p>
                            <p className="text-text-secondary">{err.errors.join(", ")}</p>
                          </div>
                        ))}
                        {importResult.details.validationErrors.length > 5 && (
                          <p className="px-4 py-2 text-xs text-text-secondary text-center">
                            +{importResult.details.validationErrors.length - 5} more errors...
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-between items-center pt-4 mt-4 border-t border-border-subtle">
          <div className="text-xs text-text-secondary">
            {step === "mapping" && parsedData && (
              <span className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-sm">tune</span>
                {Object.values(mapping).filter((v) => v && v !== "_skip").length} of {parsedData.headers.length} columns mapped
              </span>
            )}
          </div>
          <div className="flex gap-3">
            {step === "upload" && (
              <Button variant="secondary" onClick={handleClose}>
                Cancel
              </Button>
            )}
            {step === "mapping" && (
              <>
                <Button variant="secondary" onClick={() => setStep("upload")}>
                  <span className="material-symbols-outlined text-base">arrow_back</span>
                  Back
                </Button>
                <Button
                  variant="ai"
                  onClick={handleImport}
                  disabled={requiredFieldsMissing.length > 0 || isProcessing}
                >
                  <span className="material-symbols-outlined text-base">
                    {isProcessing ? "progress_activity" : "upload"}
                  </span>
                  Import {parsedData?.rows.length || 0} Leads
                </Button>
              </>
            )}
            {step === "importing" && (
              <Button variant="secondary" disabled>
                <span className="material-symbols-outlined text-base animate-spin">progress_activity</span>
                Please wait...
              </Button>
            )}
            {step === "result" && (
              <Button variant="ai" onClick={handleFinish}>
                <span className="material-symbols-outlined text-base">check</span>
                Done
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}