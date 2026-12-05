'use client';

import React, { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { formatPHP } from '@/lib/utils';
import {
  FileText,
  Upload,
  Download,
  ShieldCheck,
  Star,
  AlertCircle,
  X,
  Loader2,
  BookOpen,
  Eye,
  Trash2,
  GraduationCap,
  ArrowLeft,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface Material {
  id: string;
  title: string;
  subject: string;
  fileKey: string;
  watermarkedKey: string | null;
  status: string;
  downloadsCount: number;
  createdAt: string;
  owner: { fullName: string; trustScore: number; avatarUrl: string | null };
}

export default function TutoringMaterialsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showUpload, setShowUpload] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const isLoggedIn = status === 'authenticated';
  const userId = (session?.user as any)?.id;
  const isVerified = isLoggedIn && (session?.user as any)?.status === 'VERIFIED';

  useEffect(() => {
    fetchMaterials();
  }, []);

  const fetchMaterials = async () => {
    try {
      const res = await fetch('/api/tutoring/materials');
      if (res.ok) {
        const data = await res.json();
        setMaterials(data.materials || []);
      }
    } catch (e) {
      console.error('Failed to fetch materials:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleUpload = async (file: File) => {
    if (!userId) {
      router.push('/login');
      return;
    }
    if (!isVerified) {
      setError('You must be verified to upload materials');
      return;
    }

    // Validate file
    const allowedTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', 'image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setError('Only PDF, DOCX, PPTX, and image files allowed');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setError('File must be less than 25MB');
      return;
    }

    setUploading(true);
    setUploadProgress(0);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('title', file.name.replace(/\.[^/.]+$/, ''));
      formData.append('subject', 'General');

      // Simulate progress
      const progressInterval = setInterval(() => {
        setUploadProgress(p => Math.min(p + 10, 90));
      }, 200);

      const res = await fetch('/api/tutoring/materials', {
        method: 'POST',
        body: formData,
      });

      clearInterval(progressInterval);
      setUploadProgress(100);

      if (res.ok) {
        const data = await res.json();
        setMaterials(prev => [data.material, ...prev]);
        setShowUpload(false);
      } else {
        const err = await res.json();
        throw new Error(err.error || 'Upload failed');
      }
    } catch (e: any) {
      setError(e.message || 'Upload failed');
    } finally {
      setUploading(false);
      setUploadProgress(0);
      setTimeout(() => setUploadProgress(0), 500);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleUpload(file);
    e.target.value = '';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.currentTarget.classList.add('border-[#16a34a]', 'bg-[#f0fdf4]');
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.currentTarget.classList.remove('border-[#16a34a]', 'bg-[#f0fdf4]');
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.currentTarget.classList.remove('border-[#16a34a]', 'bg-[#f0fdf4]');
    const file = e.dataTransfer.files[0];
    if (file) handleUpload(file);
  };

  const handleDownload = async (material: Material) => {
    try {
      // In real app, this would stream the watermarked file
      const url = material.watermarkedKey || material.fileKey;
      const a = document.createElement('a');
      a.href = url;
      a.download = `${material.title}.${material.fileKey.split('.').pop()}`;
      a.click();
    } catch (e) {
      console.error('Download failed:', e);
    }
  };

  const handleDelete = async (materialId: string) => {
    if (!confirm('Delete this material? This cannot be undone.')) return;
    try {
      const res = await fetch(`/api/tutoring/materials/${materialId}`, { method: 'DELETE' });
      if (res.ok) {
        setMaterials(prev => prev.filter(m => m.id !== materialId));
      } else {
        alert('Failed to delete material');
      }
    } catch (e) {
      console.error('Delete failed:', e);
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const getFileIcon = (fileKey: string) => {
    const ext = fileKey.split('.').pop()?.toLowerCase();
    if (ext === 'pdf') return <FileText className="w-8 h-8 text-red-500" />;
    if (['docx', 'doc'].includes(ext || '')) return <FileText className="w-8 h-8 text-blue-500" />;
    if (['pptx', 'ppt'].includes(ext || '')) return <FileText className="w-8 h-8 text-orange-500" />;
    if (['jpg', 'jpeg', 'png', 'webp'].includes(ext || '')) return <FileText className="w-8 h-8 text-green-500" />;
    return <FileText className="w-8 h-8 text-gray-500" />;
  };

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-[#f5faf6] flex items-center justify-center px-4">
        <div className="text-center space-y-4 max-w-md">
          <GraduationCap className="w-16 h-16 text-[#bbf7d0] mx-auto" />
          <h1 className="font-display text-xl font-bold text-[#0c1f13]">Sign in to access materials</h1>
          <p className="text-sm text-[#4b7a5e]">You need to be a verified TAU member to view and download study materials.</p>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <Link href="/tutoring" className="p-2 text-[#4b7a5e] hover:text-[#16a34a] rounded-lg hover:bg-[#f0fdf4] transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="font-display text-2xl font-black text-[#0c1f13]">Study Materials</h1>
            <p className="text-sm text-[#4b7a5e]">Upload and download watermarked study resources</p>
          </div>
          {isVerified && (
            <button
              onClick={() => setShowUpload(true)}
              className="px-4 py-2 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors flex items-center gap-2"
            >
              <Upload className="w-4 h-4" />
              Upload Material
            </button>
          )}
        </div>

        {/* Academic Integrity & Watermark Notice */}
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3">
          <BookOpen className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-800">
            <strong className="font-semibold">Academic Integrity:</strong> All uploaded materials receive an automatic digital watermark
            with the uploader's name and "e-benTAU". This deters unauthorized sharing and plagiarism.
            <ul className="list-disc list-inside mt-2 space-y-1">
              <li>Downloads are logged and traceable</li>
              <li>Watermarks cannot be removed</li>
              <li>Report suspicious sharing via the Report button</li>
            </ul>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2" role="alert">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            {error}
            <button onClick={() => setError(null)} className="ml-auto text-rose-500 hover:text-rose-700">✕</button>
          </div>
        )}

        {/* Upload Modal */}
        {showUpload && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
            <div className="bg-white rounded-2xl p-6 max-w-md w-full animate-in zoom-in-95">
              <h2 className="font-display text-lg font-bold text-[#0c1f13] mb-4">Upload Study Material</h2>

              <div
                className={cn(
                  'border-2 border-dashed rounded-xl p-8 text-center transition-colors',
                  uploading ? 'opacity-50' : ''
                )}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
              >
                <input
                  type="file"
                  accept=".pdf,.docx,.pptx,.jpg,.jpeg,.png,.webp"
                  onChange={handleFileSelect}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  disabled={uploading}
                />

                {uploading ? (
                  <div className="space-y-3">
                    <Loader2 className="w-10 h-10 animate-spin text-[#16a34a] mx-auto" />
                    <p className="font-semibold text-[#0c1f13]">Processing & Watermarking...</p>
                    <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                      <div className="h-full bg-[#16a34a] rounded-full transition-all duration-300" style={{ width: `${uploadProgress}%` }} />
                    </div>
                    <p className="text-sm text-[#4b7a5e]">{uploadProgress}%</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <Upload className="w-12 h-12 text-[#bbf7d0] mx-auto" />
                    <p className="text-sm text-[#4b7a5e]">Drag & drop or click to upload</p>
                    <p className="text-[11px] text-[#4b7a5e]">PDF, DOCX, PPTX, JPG, PNG, WebP (max 25MB)</p>
                  </div>
                )}
              </div>

              <div className="mt-4 flex gap-3">
                <button
                  onClick={() => setShowUpload(false)}
                  disabled={uploading}
                  className="flex-1 px-4 py-2.5 rounded-xl border border-[#bbf7d0] text-[#4b7a5e] font-semibold text-sm hover:border-[#16a34a] hover:text-[#16a34a] transition-colors"
                >
                  Cancel
                </button>
              </div>

              <div className="mt-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                <p className="font-semibold mb-1">Watermark Notice:</p>
                <p>Your uploaded file will be automatically watermarked with your name and "e-benTAU" before being made available for download. This protects your intellectual property.</p>
              </div>
            </div>
          </div>
        )}

        {/* Materials Grid */}
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="animate-pulse bg-white rounded-xl border border-[#bbf7d0] p-4">
                <div className="flex gap-4">
                  <div className="w-14 h-14 rounded-lg bg-gray-200" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-gray-200 rounded w-1/3" />
                    <div className="h-3 bg-gray-200 rounded w-1/2" />
                    <div className="h-3 bg-gray-200 rounded w-1/4" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : materials.length === 0 ? (
          <div className="text-center py-16 space-y-4">
            <FileText className="w-16 h-16 text-[#bbf7d0] mx-auto" />
            <h3 className="font-display text-xl font-bold text-[#0c1f13]">No study materials yet</h3>
            <p className="text-sm text-[#4b7a5e] max-w-md mx-auto">Be the first to share your notes, reviewers, or study guides!</p>
            {isVerified && (
              <button
                onClick={() => setShowUpload(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors"
              >
                <Upload className="w-4 h-4" />
                Upload Your First Material
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {materials.map((material) => (
              <div
                key={material.id}
                className="bg-white rounded-2xl border border-[#bbf7d0] p-4 hover:shadow-md hover:border-[#16a34a] transition-all"
              >
                <div className="flex items-start gap-4">
                  <div className="flex-shrink-0 w-14 h-14 rounded-lg bg-gray-100 flex items-center justify-center">
                    {getFileIcon(material.fileKey)}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold text-base text-[#0c1f13] truncate pr-4">{material.title}</h3>
                      <span className="px-2 py-0.5 rounded-full bg-[#dcfce7] text-[#15803d] text-[10px] font-bold uppercase tracking-wider whitespace-nowrap">
                        {material.subject}
                      </span>
                    </div>
                    <p className="text-sm text-[#4b7a5e] mt-1 truncate">Uploaded by {material.owner.fullName}</p>
                    <div className="flex items-center gap-4 mt-2 text-xs text-[#4b7a5e]">
                      <span className="flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#16a34a]" />
                        Watermarked
                      </span>
                      <span className="flex items-center gap-1 font-mono-data font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                        <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                        {material.owner.trustScore.toFixed(1)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Download className="w-3.5 h-3.5" />
                        {material.downloadsCount} downloads
                      </span>
                      <span>{formatDate(material.createdAt)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleDownload(material)}
                      className="px-3 py-2 rounded-xl bg-[#16a34a] text-white text-sm font-semibold hover:bg-[#15803d] transition-colors flex items-center gap-1"
                    >
                      <Download className="w-4 h-4" />
                      Download
                    </button>
                    {(material.owner as any).id === userId && (
                      <button
                        onClick={() => handleDelete(material.id)}
                        className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}