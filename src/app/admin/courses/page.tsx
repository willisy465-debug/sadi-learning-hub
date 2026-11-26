'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { upload } from '@vercel/blob/client';
import { BookOpen, PlusCircle, ArrowLeft, Upload, Video, CheckCircle2, FileText, Trash2, Loader2, ImagePlus, RefreshCw, Pencil } from 'lucide-react';

type UploadedDoc = { url: string; name: string; contentType: string };

type CurriculumLesson = {
  title: string;
  summary?: string;
  textContent: string;
  contentType: string;
  assetUrl?: string;
  displayOrder: number;
  durationMinutes: number;
};

type CurriculumModule = {
  title: string;
  description?: string;
  displayOrder: number;
  lessons: CurriculumLesson[];
};

type CurriculumOutline = {
  modules: CurriculumModule[];
  sourceName?: string;
  headingCount?: number;
};

const DOC_MAX_BYTES = 50 * 1024 * 1024;
const VIDEO_MAX_BYTES = 1024 * 1024 * 1024;

async function readApiJson(res: Response) {
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    const preview = text.slice(0, 120).trim() || res.statusText || 'Unknown error';
    throw new Error(
      preview.startsWith('Request Entity')
        ? 'File is too large for this upload path. Documents max 50 MB; videos max 1 GB.'
        : preview
    );
  }
}

function docContentType(name: string) {
  const lower = name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'PDF';
  if (lower.endsWith('.doc') || lower.endsWith('.docx')) return 'DOC';
  return 'FILE';
}

function formatBytes(bytes: number) {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const SELF_PACED_METHODS = new Set([
  'ONLINE_SELF_PACED',
  'SELF_PACED_VIDEOS',
  'SELF_PACED',
  'BLENDED',
]);

export default function AdminCoursesPage() {
  const [courses, setCourses] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingCourseId, setEditingCourseId] = useState<string | null>(null);
  const [isPublished, setIsPublished] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');

  // Form State
  const [code, setCode] = useState('');
  const [codeAuto, setCodeAuto] = useState(true);
  const [codeLoading, setCodeLoading] = useState(false);
  const [title, setTitle] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState('ONLINE_SELF_PACED');
  const [durationDays, setDurationDays] = useState('5');
  const [cpdPoints, setCpdPoints] = useState('0');
  const [priceZar, setPriceZar] = useState('0');
  const [priceUsd, setPriceUsd] = useState('0');
  const [savingPriceId, setSavingPriceId] = useState<string | null>(null);
  const [repairingCovers, setRepairingCovers] = useState(false);
  const [regeneratingCoverId, setRegeneratingCoverId] = useState<string | null>(null);
  const [deletingCourseId, setDeletingCourseId] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [hasHdStream, setHasHdStream] = useState(false);
  const [moduleTitle, setModuleTitle] = useState('');
  const [lessonTitle, setLessonTitle] = useState('');
  const [meetingPlatform, setMeetingPlatform] = useState('ZOOM');
  const [meetingUrl, setMeetingUrl] = useState('');
  const [documents, setDocuments] = useState<UploadedDoc[]>([]);
  const [curriculum, setCurriculum] = useState<CurriculumOutline | null>(null);
  const [parsingDocs, setParsingDocs] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [docDragOver, setDocDragOver] = useState(false);
  const [videoDragOver, setVideoDragOver] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkDragOver, setBulkDragOver] = useState(false);
  const [bulkUploading, setBulkUploading] = useState(false);
  const [bulkPreviewing, setBulkPreviewing] = useState(false);
  const [bulkPublishing, setBulkPublishing] = useState(false);
  const [bulkProposals, setBulkProposals] = useState<
    Array<{
      document: UploadedDoc;
      title: string;
      shortDescription: string;
      categoryId: string | null;
      categoryName: string | null;
      categorySlug: string | null;
      moduleCount: number;
      lessonCount: number;
      status: 'ready' | 'error';
      error?: string;
    }>
  >([]);

  const fetchCategories = async () => {
    try {
      const res = await fetch('/api/admin/categories');
      if (!res.ok) return;
      const data = await res.json();
      const list = Array.isArray(data) ? data : data.categories || [];
      setCategories(list);
      setCategoryId((prev) => prev || list[0]?.id || '');
    } catch {
      /* ignore */
    }
  };

  const fetchCourses = async () => {
    try {
      const res = await fetch('/api/admin/courses');
      const data = await res.json();
      if (res.ok && data.courses) {
        setCourses(data.courses);
      } else {
        console.error(data.error || 'Failed to load courses');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCourses();
    fetchCategories();
  }, []);

  const suggestCourseCode = async (nextCategoryId: string, force = false) => {
    if (!nextCategoryId) return;
    if (!force && !codeAuto) return;
    setCodeLoading(true);
    try {
      const res = await fetch(`/api/admin/courses/next-code?categoryId=${encodeURIComponent(nextCategoryId)}`);
      const data = await readApiJson(res);
      if (res.ok && data.code) {
        setCode(data.code);
        setCodeAuto(true);
      }
    } catch {
      /* leave blank — server will allocate on create */
    } finally {
      setCodeLoading(false);
    }
  };

  useEffect(() => {
    if (showModal && !editingCourseId && categoryId && codeAuto) {
      suggestCourseCode(categoryId, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showModal, categoryId, editingCourseId]);

  const resetForm = () => {
    setEditingCourseId(null);
    setCode('');
    setCodeAuto(true);
    setTitle('');
    setShortDescription('');
    setCategoryId(categories[0]?.id || '');
    setDeliveryMethod('ONLINE_SELF_PACED');
    setDurationDays('5');
    setCpdPoints('0');
    setPriceZar('0');
    setPriceUsd('0');
    setIsPublished(true);
    setVideoUrl('');
    setHasHdStream(false);
    setMeetingUrl('');
    setModuleTitle('');
    setLessonTitle('');
    setDocuments([]);
    setCurriculum(null);
    setDocDragOver(false);
    setVideoDragOver(false);
  };

  const isAllowedDocument = (file: File) => {
    const name = file.name.toLowerCase();
    const type = String(file.type || '').toLowerCase();
    return (
      name.endsWith('.pdf') ||
      name.endsWith('.doc') ||
      name.endsWith('.docx') ||
      type.includes('pdf') ||
      type.includes('msword') ||
      type.includes('wordprocessingml')
    );
  };

  const isAllowedVideo = (file: File) => {
    const name = file.name.toLowerCase();
    const type = String(file.type || '').toLowerCase();
    return (
      type.startsWith('video/') ||
      name.endsWith('.mp4') ||
      name.endsWith('.webm') ||
      name.endsWith('.mov') ||
      name.endsWith('.m4v')
    );
  };

  const openCreateModal = () => {
    resetForm();
    setShowModal(true);
  };

  const openBulkModal = () => {
    setBulkProposals([]);
    setBulkDragOver(false);
    setShowBulkModal(true);
    setMessage('');
  };

  const closeBulkModal = () => {
    setShowBulkModal(false);
    setBulkProposals([]);
    setBulkDragOver(false);
  };

  const runBulkPreview = async (docs: UploadedDoc[]) => {
    if (!docs.length) return;
    setBulkPreviewing(true);
    setMessage('');
    try {
      const res = await fetch('/api/admin/courses/bulk', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documents: docs }),
      });
      const data = await readApiJson(res);
      if (!res.ok) throw new Error(data.error || 'Failed to analyse documents');
      setBulkProposals(data.proposals || []);
      setMessage(
        `Detected ${data.proposals?.length || 0} course(s) with auto categories and descriptions. Review, then publish.`
      );
    } catch (err: any) {
      setMessage(`Error: ${err.message || 'Bulk preview failed'}`);
    } finally {
      setBulkPreviewing(false);
    }
  };

  const processBulkDocumentFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList || []).filter(isAllowedDocument);
    if (!files.length) {
      setMessage('Error: Drop PDF or Word (.doc / .docx) files only — one file per course.');
      return;
    }

    setBulkUploading(true);
    setBulkDragOver(false);
    setMessage(`Uploading ${files.length} document(s)…`);

    try {
      const uploaded: UploadedDoc[] = [];
      for (const file of files) {
        if (file.size > DOC_MAX_BYTES) {
          throw new Error(`"${file.name}" exceeds 50 MB.`);
        }
        const blob = await upload(`course-materials/bulk/${Date.now()}-${file.name}`, file, {
          access: 'public',
          handleUploadUrl: '/api/admin/upload',
          multipart: file.size > 4 * 1024 * 1024,
          onUploadProgress: (p) => setUploadProgress(Math.round(p.percentage)),
        });
        uploaded.push({
          url: blob.url,
          name: file.name,
          contentType: docContentType(file.name),
        });
      }
      await runBulkPreview(uploaded);
    } catch (err: any) {
      setMessage(`Error: ${err.message || 'Bulk upload failed'}`);
    } finally {
      setBulkUploading(false);
      setUploadProgress(null);
    }
  };

  const publishBulkCourses = async () => {
    const ready = bulkProposals.filter((p) => p.status === 'ready' && p.categoryId);
    if (!ready.length) {
      setMessage('Error: No valid courses to publish. Fix any parse errors first.');
      return;
    }
    setBulkPublishing(true);
    setMessage('');
    try {
      const res = await fetch('/api/admin/courses/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courses: ready.map((p) => ({
            document: p.document,
            title: p.title,
            shortDescription: p.shortDescription,
            categoryId: p.categoryId,
          })),
          deliveryMethod: 'ONLINE_SELF_PACED',
          priceZar: 0,
          priceUsd: 0,
          cpdPoints: 0,
        }),
      });
      const data = await readApiJson(res);
      if (!res.ok) throw new Error(data.error || 'Bulk publish failed');
      setMessage(
        data.message ||
          `Created ${data.created?.length || 0} course(s) with auto categories and descriptions.`
      );
      closeBulkModal();
      fetchCourses();
    } catch (err: any) {
      setMessage(`Error: ${err.message || 'Bulk publish failed'}`);
    } finally {
      setBulkPublishing(false);
    }
  };

  const openEditCourse = (course: any) => {
    setEditingCourseId(course.id);
    setCode(course.code || '');
    setCodeAuto(false);
    setTitle(course.title || '');
    setShortDescription(course.shortDescription || '');
    setCategoryId(course.categoryId || course.category?.id || '');
    setDeliveryMethod(course.deliveryMethod || 'ONLINE_SELF_PACED');
    setDurationDays(String(course.durationDays ?? 5));
    setCpdPoints(String(course.cpdPoints ?? 0));
    setPriceZar(String(course.priceZar ?? 0));
    setPriceUsd(String(course.priceUsd ?? 0));
    setIsPublished(course.isPublished !== false);
    setVideoUrl(course.promotionalVideoUrl || '');
    setHasHdStream(Boolean(course.hasHdStream) || Boolean(course.promotionalVideoUrl));
    setMeetingUrl('');
    setModuleTitle('');
    setLessonTitle('');
    setDocuments([]);
    setCurriculum(null);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    resetForm();
  };

  const processDocumentFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList || []).filter(Boolean);
    if (!files.length || uploadingDoc || uploadingVideo) return;

    const docs = files.filter(isAllowedDocument);
    if (!docs.length) {
      setMessage('Error: Drop PDF or Word (.doc / .docx) files only.');
      return;
    }
    if (docs.length < files.length) {
      setMessage('Some files were skipped — only PDF and Word documents are accepted.');
    }

    setUploadingDoc(true);
    setUploadProgress(0);
    setDocDragOver(false);
    if (docs.length === files.length) setMessage('');

    try {
      const uploaded: UploadedDoc[] = [];
      for (const file of docs) {
        if (file.size > DOC_MAX_BYTES) {
          throw new Error(
            `"${file.name}" is ${formatBytes(file.size)}. Study documents must be 50 MB or smaller.`
          );
        }
        const blob = await upload(`course-materials/${file.name}`, file, {
          access: 'public',
          handleUploadUrl: '/api/admin/upload',
          multipart: file.size > 4 * 1024 * 1024,
          onUploadProgress: (p) => setUploadProgress(Math.round(p.percentage)),
        });
        uploaded.push({
          url: blob.url,
          name: file.name,
          contentType: docContentType(file.name),
        });
      }
      const nextDocs = [...documents, ...uploaded];
      setDocuments(nextDocs);

      setParsingDocs(true);
      setMessage('Parsing headings into Coursera-style modules & lessons…');
      const parseRes = await fetch('/api/admin/parse-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documents: nextDocs }),
      });
      const parseData = await readApiJson(parseRes);
      if (!parseRes.ok) throw new Error(parseData.error || 'Failed to parse document structure');

      setCurriculum(parseData.curriculum);
      const stats = parseData.stats || {};
      setMessage(
        `Parsed ${stats.documents || nextDocs.length} document(s) into ${stats.modules || 0} modules and ${stats.lessons || 0} lessons from headings.`
      );
    } catch (err: any) {
      setMessage(`Error: ${err.message || 'Document upload failed'}`);
    } finally {
      setUploadingDoc(false);
      setParsingDocs(false);
      setUploadProgress(null);
    }
  };

  const handleDocumentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;
    await processDocumentFiles(files);
    e.target.value = '';
  };

  const processVideoFile = async (file: File) => {
    if (!file || uploadingVideo || uploadingDoc) return;
    if (!isAllowedVideo(file)) {
      setMessage('Error: Drop an MP4, WebM, or MOV video file.');
      return;
    }

    setUploadingVideo(true);
    setUploadProgress(0);
    setVideoDragOver(false);
    setMessage('');

    try {
      if (file.size > VIDEO_MAX_BYTES) {
        throw new Error(
          `"${file.name}" is ${formatBytes(file.size)}. Videos must be 1 GB or smaller.`
        );
      }

      const blob = await upload(`course-videos/${file.name}`, file, {
        access: 'public',
        handleUploadUrl: '/api/admin/upload',
        multipart: true,
        onUploadProgress: (p) => setUploadProgress(Math.round(p.percentage)),
      });

      setVideoUrl(blob.url);
      setHasHdStream(true);
      setMessage(`Video uploaded (${formatBytes(file.size)}). HD stream flagged — ready to publish.`);
    } catch (err: any) {
      setMessage(`Error: ${err.message || 'Video upload failed'}`);
    } finally {
      setUploadingVideo(false);
      setUploadProgress(null);
    }
  };

  const handleVideoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processVideoFile(file);
    e.target.value = '';
  };

  const onDocDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (uploadingDoc || uploadingVideo) return;
    setDocDragOver(true);
  };

  const onDocDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDocDragOver(false);
  };

  const onDocDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDocDragOver(false);
    if (uploadingDoc || uploadingVideo) return;
    const files = e.dataTransfer?.files;
    if (files?.length) await processDocumentFiles(files);
  };

  const onVideoDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (uploadingDoc || uploadingVideo) return;
    setVideoDragOver(true);
  };

  const onVideoDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setVideoDragOver(false);
  };

  const onVideoDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setVideoDragOver(false);
    if (uploadingDoc || uploadingVideo) return;
    const file = e.dataTransfer?.files?.[0];
    if (file) await processVideoFile(file);
  };

  const saveCoursePrice = async (courseId: string, nextZar: string, nextUsd: string) => {
    setSavingPriceId(courseId);
    setMessage('');
    try {
      const res = await fetch('/api/admin/courses', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: courseId,
          priceZar: Number(nextZar) || 0,
          priceUsd: Number(nextUsd) || 0,
        }),
      });
      const data = await readApiJson(res);
      if (!res.ok) throw new Error(data.error || 'Failed to save price');
      setCourses((prev) =>
        prev.map((c) =>
          c.id === courseId
            ? { ...c, priceZar: data.course.priceZar, priceUsd: data.course.priceUsd }
            : c
        )
      );
      setMessage(`Price updated for ${data.course.code}: ZAR ${data.course.priceZar} / USD ${data.course.priceUsd}`);
    } catch (err: any) {
      setMessage(`Error: ${err.message}`);
    } finally {
      setSavingPriceId(null);
    }
  };

  const repairBrokenCovers = async () => {
    setRepairingCovers(true);
    setMessage('');
    try {
      const res = await fetch('/api/admin/courses/covers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force: true }),
      });
      const data = await readApiJson(res);
      if (!res.ok) throw new Error(data.error || 'Cover repair failed');
      const topicHint =
        Array.isArray(data.topics) && data.topics.length
          ? ` · matched topics: ${data.topics
              .slice(0, 6)
              .map((t: any) => `${t.code}→${t.topic}`)
              .join(', ')}`
          : '';
      setMessage(
        data.repaired
          ? `Updated ${data.repaired} programme photo(s) to match course titles${topicHint}`
          : 'No programmes found to update.'
      );
      await fetchCourses();
    } catch (err: any) {
      setMessage(`Error: ${err.message}`);
    } finally {
      setRepairingCovers(false);
    }
  };

  const regenerateCover = async (courseId: string) => {
    setRegeneratingCoverId(courseId);
    setMessage('');
    try {
      const res = await fetch('/api/admin/courses', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: courseId, regenerateImage: true }),
      });
      const data = await readApiJson(res);
      if (!res.ok) throw new Error(data.error || 'Failed to regenerate cover');
      setCourses((prev) =>
        prev.map((c) =>
          c.id === courseId ? { ...c, featuredImage: data.course.featuredImage } : c
        )
      );
      setMessage(`Cover regenerated for ${data.course.code}`);
    } catch (err: any) {
      setMessage(`Error: ${err.message}`);
    } finally {
      setRegeneratingCoverId(null);
    }
  };

  const deleteCourse = async (course: { id: string; code: string; title: string }) => {
    const ok = window.confirm(
      `Delete course ${course.code} — "${course.title}"?\n\nThis permanently removes the programme, its modules, enrolments, and related records.`
    );
    if (!ok) return;

    setDeletingCourseId(course.id);
    setMessage('');
    try {
      const res = await fetch(`/api/admin/courses?id=${encodeURIComponent(course.id)}`, {
        method: 'DELETE',
      });
      const data = await readApiJson(res);
      if (!res.ok) throw new Error(data.error || 'Failed to delete course');
      setCourses((prev) => prev.filter((c) => c.id !== course.id));
      setMessage(`Deleted course ${data.deleted?.code || course.code}`);
    } catch (err: any) {
      setMessage(`Error: ${err.message}`);
    } finally {
      setDeletingCourseId(null);
    }
  };

  const removeDocument = async (url: string) => {
    const nextDocs = documents.filter((d) => d.url !== url);
    setDocuments(nextDocs);
    if (!nextDocs.length) {
      setCurriculum(null);
      return;
    }
    try {
      setParsingDocs(true);
      const parseRes = await fetch('/api/admin/parse-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documents: nextDocs }),
      });
      const parseData = await readApiJson(parseRes);
      if (parseRes.ok) setCurriculum(parseData.curriculum);
    } catch {
      /* keep previous outline */
    } finally {
      setParsingDocs(false);
    }
  };

  const updateModuleTitle = (moduleIndex: number, value: string) => {
    if (!curriculum) return;
    const modules = curriculum.modules.map((m, i) => (i === moduleIndex ? { ...m, title: value } : m));
    setCurriculum({ ...curriculum, modules });
  };

  const updateLessonTitle = (moduleIndex: number, lessonIndex: number, value: string) => {
    if (!curriculum) return;
    const modules = curriculum.modules.map((m, i) => {
      if (i !== moduleIndex) return m;
      const lessons = m.lessons.map((l, j) => (j === lessonIndex ? { ...l, title: value } : l));
      return { ...m, lessons };
    });
    setCurriculum({ ...curriculum, modules });
  };

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setMessage('Error: Course title is required.');
      return;
    }
    setSubmitting(true);
    setMessage('');

    try {
      if (editingCourseId) {
        const res = await fetch('/api/admin/courses', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editingCourseId,
            code: code.trim() || undefined,
            title: title.trim(),
            shortDescription: shortDescription.trim(),
            categoryId,
            deliveryMethod,
            durationDays,
            cpdPoints: cpdPoints === '' ? 0 : cpdPoints,
            priceZar,
            priceUsd,
            isPublished,
            videoUrl,
            hasHdStream,
            refreshCoverOnEdit: false,
          }),
        });
        const data = await readApiJson(res);
        if (!res.ok) throw new Error(data.error || 'Failed to update course');
        setMessage(`Course updated: ${data.course.code} — ${data.course.title}`);
        closeModal();
        fetchCourses();
        return;
      }

      const res = await fetch('/api/admin/courses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
          code: code.trim() || undefined,
          title,
          shortDescription: shortDescription.trim() || undefined,
          categoryId: categoryId || undefined,
          deliveryMethod,
          durationDays,
          cpdPoints: cpdPoints === '' ? 0 : cpdPoints,
          priceZar,
          priceUsd,
          videoUrl,
          hasHdStream,
          moduleTitle,
          lessonTitle,
          meetingPlatform,
          meetingUrl,
          documents,
          curriculum,
        }),
      });

      const data = await readApiJson(res);
      if (!res.ok) {
        throw new Error(data.error || 'Failed to upload course');
      }

      const structureNote = curriculum?.modules?.length
        ? ` with ${curriculum.modules.length} modules / ${curriculum.modules.reduce((n, m) => n + m.lessons.length, 0)} lessons`
        : documents.length
          ? ` with ${documents.length} study document(s)`
          : '';
      const autoBits = [
        data.auto?.code || data.course?.code ? `code ${data.auto?.code || data.course?.code}` : null,
        data.auto?.category?.name ? `category: ${data.auto.category.name}` : null,
        data.auto?.featuredImage ? 'cover image generated' : null,
        data.auto?.quizGenerated ? 'completion quiz ready' : null,
      ].filter(Boolean);
      setMessage(
        `Course uploaded${structureNote}${autoBits.length ? ` · Auto: ${autoBits.join(' · ')}` : ''}!`
      );
      closeModal();
      fetchCourses();
    } catch (err: any) {
      setMessage(`Error: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-4">
          <Link href="/admin/dashboard" className="p-2.5 rounded border border-brand-line bg-white text-slate-500 hover:text-brand-ink hover:border-brand-navy/30 shadow-sm transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-2xl font-semibold text-brand-ink">Course & Video Manager</h1>
              <span className="px-2.5 py-0.5 rounded-full bg-brand-navy/10 border border-brand-navy/20 text-brand-navy font-bold text-[10px]">
                ADMIN
              </span>
            </div>
            <p className="text-xs text-slate-500 font-medium">Upload curricula, videos, PDF/Word study packs, and tuition pricing.</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openBulkModal}
            className="px-5 py-3 rounded text-xs font-bold border border-brand-line bg-white text-brand-navy hover:bg-slate-50 inline-flex items-center gap-2 shadow-sm"
          >
            <FileText className="w-4 h-4" />
            <span>Bulk upload courses</span>
          </button>
          <button
            onClick={openCreateModal}
            className="btn-primary px-5 py-3 rounded text-xs flex items-center space-x-2 shadow-sm"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Upload Course & Video Material</span>
          </button>
        </div>
      </div>

      {message && (
        <div className={`p-4 rounded-2xl border text-xs font-semibold flex items-center space-x-2 ${
          message.startsWith('Error')
            ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
            : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
        }`}>
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {/* Upload Course & Video Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white max-w-2xl w-full p-8 rounded-xl border border-brand-line shadow-xl space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-brand-line pb-4">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-lg bg-brand-navy/10 border border-brand-navy/20 flex items-center justify-center">
                  <Upload className="w-5 h-5 text-brand-navy" />
                </div>
                <div>
                  <h3 className="font-bold text-brand-ink text-lg">
                    {editingCourseId ? 'Edit Course' : 'Upload Course & Video Lecture'}
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    {editingCourseId
                      ? 'Update programme details, category, pricing, and video link.'
                      : 'Add metadata, video links, and PDF/Word materials for self-paced learning.'}
                  </p>
                </div>
              </div>
              <button onClick={closeModal} className="text-slate-500 hover:text-brand-ink font-bold text-sm">
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveCourse} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    Course Code {codeAuto ? '(auto)' : '(custom)'}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={code}
                      onChange={(e) => {
                        setCode(e.target.value.toUpperCase());
                        setCodeAuto(false);
                      }}
                      className="w-full px-3 py-2 rounded-lg bg-white border border-brand-line text-brand-ink font-mono font-bold focus:border-brand-navy focus:outline-none focus:ring-1 focus:ring-brand-navy/20"
                      placeholder="Auto: SADI-FIN-2026-001"
                    />
                    <button
                      type="button"
                      title="Generate next code for this category"
                      disabled={!categoryId || codeLoading}
                      onClick={() => suggestCourseCode(categoryId, true)}
                      className="px-3 rounded-lg border border-brand-line bg-slate-50 text-brand-navy hover:bg-slate-100 disabled:opacity-50"
                    >
                      {codeLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                    </button>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Leave as suggested or edit. Format: SADI-&#123;CATEGORY&#125;-&#123;YEAR&#125;-&#123;SEQ&#125;
                  </p>
                </div>
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Delivery Method</label>
                  <select
                    value={deliveryMethod}
                    onChange={(e) => setDeliveryMethod(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-white border border-brand-line text-brand-ink focus:border-brand-navy focus:outline-none focus:ring-1 focus:ring-brand-navy/20"
                  >
                    <option value="ONLINE_SELF_PACED">Online Self-Paced Courses (main catalogue)</option>
                    <option value="INSTRUCTOR_LED_LIVE">Instructor-Led Live (Zoom/Teams)</option>
                    <option value="VIRTUAL_IN_HOUSE">Virtual In-House Corporate</option>
                    <option value="FACE_TO_FACE">Pretoria SADI Campus</option>
                    <option value="NAIROBI_SADI_CAMPUS">Nairobi SADI Campus</option>
                    <option value="BLENDED">Blended Online & Masterclass</option>
                  </select>
                  <p className="text-[10px] text-slate-500 mt-1">
                    Topic categories (Finance, Coaching, etc.) sit under Online Self-Paced Courses. Use campus modes for face-to-face Pretoria or Nairobi programmes.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">Course Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-brand-line text-brand-ink focus:border-brand-navy focus:outline-none focus:ring-1 focus:ring-brand-navy/20"
                  placeholder="Advanced Public Sector Financial Governance"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Course Category {editingCourseId ? '*' : '(optional — auto-detect if blank)'}
                </label>
                <select
                  required={Boolean(editingCourseId)}
                  value={categoryId}
                  onChange={(e) => {
                    const next = e.target.value;
                    setCategoryId(next);
                    if (!editingCourseId && next) {
                      setCodeAuto(true);
                      suggestCourseCode(next, true);
                    }
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-brand-line text-brand-ink focus:border-brand-navy focus:outline-none focus:ring-1 focus:ring-brand-navy/20"
                >
                  <option value="">
                    {editingCourseId ? 'Select where this course belongs…' : 'Auto-detect from title & materials'}
                  </option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-slate-500">
                  Leave blank on new uploads to auto-assign from title/document keywords.{' '}
                  <Link href="/admin/categories" className="text-brand-navy font-semibold hover:underline">
                    Manage categories
                  </Link>
                </p>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Short Description {editingCourseId ? '*' : '(optional — auto if blank)'}
                </label>
                <textarea
                  required={Boolean(editingCourseId)}
                  rows={2}
                  value={shortDescription}
                  onChange={(e) => setShortDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-brand-line text-brand-ink focus:border-brand-navy focus:outline-none focus:ring-1 focus:ring-brand-navy/20"
                  placeholder="Leave blank to auto-write from title, category, and document content"
                />
              </div>

              {/* Pricing & Duration */}
              <div className="grid grid-cols-4 gap-3 p-3 rounded-xl bg-slate-50 border border-brand-line">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Duration (Days)</label>
                  <input
                    type="number"
                    value={durationDays}
                    onChange={(e) => setDurationDays(e.target.value)}
                    className="w-full px-2 py-1.5 rounded bg-white border border-brand-line text-brand-ink font-mono focus:border-brand-navy focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-bold mb-1">CPD Points (optional)</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={cpdPoints}
                    onChange={(e) => setCpdPoints(e.target.value)}
                    className="w-full px-2 py-1.5 rounded bg-white border border-brand-line text-brand-navy font-mono focus:border-brand-navy focus:outline-none font-bold"
                    placeholder="0 = none"
                  />
                  <p className="mt-1 text-[10px] text-slate-500">Leave 0 if this course has no CPD allocation.</p>
                </div>
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Fee (ZAR) — you set</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={priceZar}
                    onChange={(e) => setPriceZar(e.target.value)}
                    className="w-full px-2 py-1.5 rounded bg-white border border-brand-line text-emerald-700 font-mono focus:border-brand-navy focus:outline-none font-bold"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Fee (USD) — you set</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={priceUsd}
                    onChange={(e) => setPriceUsd(e.target.value)}
                    className="w-full px-2 py-1.5 rounded bg-white border border-brand-line text-emerald-700 font-mono focus:border-brand-navy focus:outline-none font-bold"
                    placeholder="0"
                  />
                </div>
              </div>

              {/* Video Streaming Material Link */}
              <div className="p-4 rounded-xl bg-brand-navy/5 border border-brand-navy/20 space-y-3">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center space-x-2 text-brand-navy font-bold">
                    <Video className="w-4 h-4" />
                    <span>Video Lecture Material (up to 1 GB)</span>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasHdStream}
                      onChange={(e) => setHasHdStream(e.target.checked)}
                      className="rounded border-brand-line text-brand-navy focus:ring-brand-navy"
                    />
                    This course has HD video stream
                  </label>
                </div>
                <p className="text-[10px] text-slate-500">
                  Only tick HD stream for courses that actually include lecture video. It will auto-enable when you upload or paste a stream URL.
                </p>

                <label
                  onDragEnter={onVideoDragOver}
                  onDragOver={onVideoDragOver}
                  onDragLeave={onVideoDragLeave}
                  onDrop={onVideoDrop}
                  className={`flex flex-col items-center justify-center gap-2 px-4 py-5 rounded-lg border-2 border-dashed cursor-pointer transition-colors ${
                    videoDragOver
                      ? 'border-brand-navy bg-brand-navy/10 scale-[1.01]'
                      : 'border-brand-navy/30 bg-white hover:border-brand-navy hover:bg-brand-navy/5'
                  }`}
                >
                  {uploadingVideo ? (
                    <Loader2 className="w-6 h-6 text-brand-navy animate-spin" />
                  ) : (
                    <Upload className="w-6 h-6 text-brand-navy" />
                  )}
                  <span className="text-xs font-bold text-brand-navy text-center">
                    {uploadingVideo
                      ? `Uploading video… ${uploadProgress ?? 0}%`
                      : videoDragOver
                        ? 'Drop video to upload'
                        : 'Drag & drop lecture video here, or click to browse'}
                  </span>
                  <span className="text-[10px] text-slate-500">MP4 / WebM / MOV · max 1 GB</span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v"
                    disabled={uploadingVideo || uploadingDoc}
                    onChange={handleVideoFileUpload}
                    className="hidden"
                  />
                </label>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Or paste stream URL (YouTube / Vimeo / MP4)</label>
                  <input
                    type="url"
                    value={videoUrl}
                    onChange={(e) => {
                      const next = e.target.value;
                      setVideoUrl(next);
                      if (next.trim()) setHasHdStream(true);
                    }}
                    className="w-full px-3 py-2 rounded-lg bg-white border border-brand-line text-brand-ink font-mono focus:border-brand-navy focus:outline-none focus:ring-1 focus:ring-brand-navy/20"
                    placeholder="https://www.youtube.com/embed/... or uploaded blob URL"
                  />
                  {videoUrl && (
                    <p className="mt-1 text-[10px] text-slate-500 font-medium truncate">Current: {videoUrl}</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">Initial Module Title</label>
                    <input
                      type="text"
                      value={moduleTitle}
                      onChange={(e) => setModuleTitle(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg bg-white border border-brand-line text-brand-ink focus:border-brand-navy focus:outline-none"
                      placeholder="Module 1: IPSAS Framework"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">Initial Lesson Title</label>
                    <input
                      type="text"
                      value={lessonTitle}
                      onChange={(e) => setLessonTitle(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg bg-white border border-brand-line text-brand-ink focus:border-brand-navy focus:outline-none"
                      placeholder="Lesson 1.1: Financial Governance Overview"
                    />
                  </div>
                </div>
              </div>

              {/* Self-paced PDF / Word study materials */}
              {SELF_PACED_METHODS.has(deliveryMethod) && (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-3">
                  <div className="flex items-center space-x-2 text-emerald-800 font-bold">
                    <FileText className="w-4 h-4" />
                    <span>Self-Paced Study Documents (PDF / Word)</span>
                  </div>
                  <p className="text-[11px] text-slate-600 font-medium">
                    Upload PDF or Word (.doc/.docx) files up to 50 MB each. Learners see them in Downloads and the syllabus.
                  </p>
                  <label
                    onDragEnter={onDocDragOver}
                    onDragOver={onDocDragOver}
                    onDragLeave={onDocDragLeave}
                    onDrop={onDocDrop}
                    className={`flex flex-col items-center justify-center gap-2 px-4 py-8 rounded-lg border-2 border-dashed cursor-pointer transition-colors ${
                      docDragOver
                        ? 'border-emerald-600 bg-emerald-100 scale-[1.01]'
                        : 'border-emerald-300 bg-white hover:border-emerald-500 hover:bg-emerald-50/50'
                    }`}
                  >
                    {uploadingDoc ? (
                      <Loader2 className="w-6 h-6 text-emerald-600 animate-spin" />
                    ) : (
                      <Upload className="w-6 h-6 text-emerald-600" />
                    )}
                    <span className="text-xs font-bold text-emerald-800 text-center">
                      {uploadingDoc
                        ? `Uploading… ${uploadProgress ?? 0}%`
                        : docDragOver
                          ? 'Drop documents to upload'
                          : 'Drag & drop PDF or Word files here, or click to browse'}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      Multiple files supported · max 50 MB each · .pdf .doc .docx
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                      multiple
                      disabled={uploadingDoc || uploadingVideo}
                      onChange={handleDocumentUpload}
                      className="hidden"
                    />
                  </label>
                  {documents.length > 0 && (
                    <ul className="space-y-2">
                      {documents.map((doc) => (
                        <li
                          key={doc.url}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-emerald-200 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <FileText className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                            <span className="font-semibold text-slate-800 truncate">{doc.name}</span>
                            <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px] shrink-0">
                              {doc.contentType}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeDocument(doc.url)}
                            className="p-1.5 rounded text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                            aria-label={`Remove ${doc.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  {(parsingDocs || curriculum) && (
                    <div className="mt-3 p-3 rounded-lg bg-white border border-emerald-200 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-emerald-900 font-bold text-xs">
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>Coursera-style outline (from headings)</span>
                        </div>
                        {parsingDocs && (
                          <span className="text-[10px] text-emerald-700 font-semibold flex items-center gap-1">
                            <Loader2 className="w-3 h-3 animate-spin" /> Parsing…
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-500">
                        H1 → Module · H2 → Lesson · H3 → subsection. Edit titles before publishing.
                      </p>
                      {curriculum?.modules?.map((mod, mIdx) => (
                        <div key={`mod-${mIdx}`} className="rounded-lg border border-slate-200 overflow-hidden">
                          <div className="bg-slate-50 px-3 py-2 border-b border-slate-200">
                            <input
                              type="text"
                              value={mod.title}
                              onChange={(e) => updateModuleTitle(mIdx, e.target.value)}
                              className="w-full bg-transparent text-xs font-bold text-brand-ink focus:outline-none"
                            />
                            <p className="text-[10px] text-slate-500 mt-0.5">
                              {mod.lessons.length} item{mod.lessons.length === 1 ? '' : 's'}
                            </p>
                          </div>
                          <ul className="divide-y divide-slate-100">
                            {mod.lessons.map((lesson, lIdx) => (
                              <li key={`les-${mIdx}-${lIdx}`} className="px-3 py-2 flex items-start gap-2">
                                <span className="mt-1 text-[9px] font-bold text-slate-400 w-10 shrink-0">
                                  {String(lesson.contentType || 'READ').slice(0, 6)}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <input
                                    type="text"
                                    value={lesson.title}
                                    onChange={(e) => updateLessonTitle(mIdx, lIdx, e.target.value)}
                                    className="w-full bg-transparent text-xs font-semibold text-slate-800 focus:outline-none"
                                  />
                                  {lesson.textContent ? (
                                    <p className="text-[10px] text-slate-500 line-clamp-2 mt-0.5">
                                      {lesson.textContent.slice(0, 140)}…
                                    </p>
                                  ) : null}
                                </div>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Live Meeting details (if instructor-led or virtual in-house) */}
              {(deliveryMethod === 'INSTRUCTOR_LED_LIVE' || deliveryMethod === 'VIRTUAL_IN_HOUSE') && (
                <div className="p-4 rounded-xl bg-brand-navy/5 border border-brand-navy/20 space-y-3">
                  <div className="flex items-center space-x-2 text-brand-navy font-bold">
                    <Video className="w-4 h-4" />
                    <span>Live Session Setup (Auto-creates initial Cohort)</span>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="col-span-1">
                      <label className="block text-slate-700 font-bold mb-1">Platform</label>
                      <select
                        value={meetingPlatform}
                        onChange={(e) => setMeetingPlatform(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-lg bg-white border border-brand-line text-brand-ink focus:border-brand-navy focus:outline-none"
                      >
                        <option value="ZOOM">Zoom</option>
                        <option value="TEAMS">Microsoft Teams</option>
                        <option value="GOOGLE_MEET">Google Meet</option>
                      </select>
                    </div>
                    <div className="col-span-2">
                      <label className="block text-slate-700 font-bold mb-1">Meeting Invite URL</label>
                      <input
                        type="url"
                        value={meetingUrl}
                        onChange={(e) => setMeetingUrl(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-lg bg-white border border-brand-line text-brand-ink focus:border-brand-navy focus:outline-none"
                        placeholder="https://zoom.us/j/..."
                      />
                    </div>
                  </div>
                </div>
              )}

              {editingCourseId && (
                <label className="flex items-center gap-2 text-slate-700 font-bold">
                  <input
                    type="checkbox"
                    checked={isPublished}
                    onChange={(e) => setIsPublished(e.target.checked)}
                    className="rounded border-brand-line"
                  />
                  Published on public catalogue
                </label>
              )}

              <div className="flex items-center justify-end space-x-3 pt-4">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2.5 rounded hover:bg-slate-100 text-slate-600 font-bold transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary flex items-center space-x-2 shadow-sm"
                >
                  {editingCourseId ? <Pencil className="w-4 h-4" /> : <Upload className="w-4 h-4" />}
                  <span>
                    {submitting
                      ? editingCourseId
                        ? 'Saving…'
                        : 'Uploading Material...'
                      : editingCourseId
                        ? 'Save Course Changes'
                        : 'Publish Course & Video'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk upload: one document = one course, auto category + description */}
      {showBulkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white max-w-4xl w-full p-8 rounded-xl border border-brand-line shadow-xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-brand-line pb-4">
              <div>
                <h3 className="font-bold text-brand-ink text-lg">Bulk upload courses</h3>
                <p className="text-xs text-slate-500 font-medium mt-1">
                  Drop many PDF/Word files — each file becomes its own course. The platform detects the category and writes a short description.
                </p>
              </div>
              <button type="button" onClick={closeBulkModal} className="text-slate-500 hover:text-brand-ink font-bold text-sm">
                ✕
              </button>
            </div>

            <label
              onDragEnter={(e) => {
                e.preventDefault();
                setBulkDragOver(true);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setBulkDragOver(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setBulkDragOver(false);
              }}
              onDrop={async (e) => {
                e.preventDefault();
                setBulkDragOver(false);
                if (e.dataTransfer?.files?.length) await processBulkDocumentFiles(e.dataTransfer.files);
              }}
              className={`flex flex-col items-center justify-center gap-2 px-4 py-10 rounded-xl border-2 border-dashed cursor-pointer transition-colors ${
                bulkDragOver
                  ? 'border-brand-navy bg-brand-navy/10'
                  : 'border-brand-line bg-slate-50 hover:border-brand-navy hover:bg-brand-navy/5'
              }`}
            >
              {bulkUploading || bulkPreviewing ? (
                <Loader2 className="w-7 h-7 text-brand-navy animate-spin" />
              ) : (
                <Upload className="w-7 h-7 text-brand-navy" />
              )}
              <span className="text-sm font-bold text-brand-ink text-center">
                {bulkUploading
                  ? `Uploading… ${uploadProgress ?? 0}%`
                  : bulkPreviewing
                    ? 'Detecting categories & writing descriptions…'
                    : bulkDragOver
                      ? 'Drop files to create courses'
                      : 'Drag & drop multiple course documents here'}
              </span>
              <span className="text-[11px] text-slate-500">One PDF/Word file = one course · max 50 MB each</span>
              <input
                type="file"
                accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                multiple
                disabled={bulkUploading || bulkPreviewing || bulkPublishing}
                className="hidden"
                onChange={async (e) => {
                  if (e.target.files?.length) await processBulkDocumentFiles(e.target.files);
                  e.target.value = '';
                }}
              />
            </label>

            {bulkProposals.length > 0 && (
              <div className="space-y-3">
                <p className="text-xs font-bold text-slate-700">
                  Preview ({bulkProposals.length}) — edit title, category, or description before publishing
                </p>
                <div className="overflow-x-auto rounded-xl border border-brand-line">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[10px] uppercase text-slate-500 font-bold">
                      <tr>
                        <th className="p-2">File</th>
                        <th className="p-2">Title</th>
                        <th className="p-2">Category</th>
                        <th className="p-2">Short description</th>
                        <th className="p-2">Outline</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-brand-line">
                      {bulkProposals.map((row, idx) => (
                        <tr key={row.document.url} className={row.status === 'error' ? 'bg-rose-50' : ''}>
                          <td className="p-2 font-medium text-slate-600 max-w-[8rem] truncate">{row.document.name}</td>
                          <td className="p-2">
                            <input
                              type="text"
                              value={row.title}
                              onChange={(e) => {
                                const next = [...bulkProposals];
                                next[idx] = { ...next[idx], title: e.target.value };
                                setBulkProposals(next);
                              }}
                              className="w-full min-w-[10rem] px-2 py-1 rounded border border-brand-line"
                            />
                          </td>
                          <td className="p-2">
                            <select
                              value={row.categoryId || ''}
                              onChange={(e) => {
                                const cat = categories.find((c) => c.id === e.target.value);
                                const next = [...bulkProposals];
                                next[idx] = {
                                  ...next[idx],
                                  categoryId: e.target.value || null,
                                  categoryName: cat?.name || null,
                                  categorySlug: cat?.slug || null,
                                  status: e.target.value ? 'ready' : next[idx].status,
                                };
                                setBulkProposals(next);
                              }}
                              className="w-full min-w-[9rem] px-2 py-1 rounded border border-brand-line"
                            >
                              <option value="">Select…</option>
                              {categories.map((cat) => (
                                <option key={cat.id} value={cat.id}>
                                  {cat.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="p-2">
                            <textarea
                              rows={2}
                              value={row.shortDescription}
                              onChange={(e) => {
                                const next = [...bulkProposals];
                                next[idx] = { ...next[idx], shortDescription: e.target.value };
                                setBulkProposals(next);
                              }}
                              className="w-full min-w-[14rem] px-2 py-1 rounded border border-brand-line"
                            />
                            {row.error ? <p className="text-[10px] text-rose-600 mt-1">{row.error}</p> : null}
                          </td>
                          <td className="p-2 font-mono text-slate-500 whitespace-nowrap">
                            {row.moduleCount}m / {row.lessonCount}l
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={closeBulkModal}
                className="px-4 py-2.5 rounded hover:bg-slate-100 text-slate-600 font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={bulkPublishing || !bulkProposals.some((p) => p.status === 'ready' && p.categoryId)}
                onClick={publishBulkCourses}
                className="btn-primary inline-flex items-center gap-2 disabled:opacity-50"
              >
                {bulkPublishing ? <Loader2 className="w-4 h-4 animate-spin" /> : <PlusCircle className="w-4 h-4" />}
                <span>
                  {bulkPublishing
                    ? 'Publishing…'
                    : `Publish ${bulkProposals.filter((p) => p.status === 'ready' && p.categoryId).length} course(s)`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Course List Table */}
      <div className="p-8 rounded-xl border border-brand-line bg-white space-y-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-brand-ink flex items-center">
            <BookOpen className="w-5 h-5 text-brand-navy mr-2" />
            <span>Active Course & Video Catalogue ({courses.length})</span>
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={repairBrokenCovers}
              disabled={repairingCovers}
              className="px-3 py-2 rounded-lg border border-brand-line text-xs font-bold text-brand-navy inline-flex items-center gap-1.5 hover:bg-slate-50 disabled:opacity-50"
            >
              {repairingCovers ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5" />}
              Generate cloud AI covers
            </button>
            <Link
              href="/admin/pricing"
              className="text-xs font-bold text-brand-navy hover:underline"
            >
              Manage all course & certification prices →
            </Link>
          </div>
        </div>
        <p className="text-[11px] text-slate-500">
          Edit ZAR / USD below and click Save. Prices you set are what learners see at checkout.
        </p>

        <div className="overflow-x-auto rounded-lg border border-brand-line">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] border-b border-brand-line">
              <tr>
                <th className="p-3">Code</th>
                <th className="p-3">Course Title</th>
                <th className="p-3">Category</th>
                <th className="p-3">Delivery Mode</th>
                <th className="p-3">Duration</th>
                <th className="p-3">CPD</th>
                <th className="p-3">Your price (ZAR)</th>
                <th className="p-3">Your price (USD)</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-line">
              {loading ? (
                <tr>
                  <td colSpan={9} className="p-6 text-center text-slate-500">Loading courses...</td>
                </tr>
              ) : courses.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-6 text-center text-slate-500">No courses yet. Upload your first course to get started.</td>
                </tr>
              ) : null}
              {courses.map((course) => (
                <tr key={course.id} className="hover:bg-slate-50 transition-colors">
                  <td className="p-3 font-mono font-bold text-brand-navy">{course.code}</td>
                  <td className="p-3 font-bold text-brand-ink max-w-xs truncate">{course.title}</td>
                  <td className="p-3 text-slate-600 font-medium max-w-[10rem] truncate">
                    {course.category?.name || '—'}
                  </td>
                  <td className="p-3 font-medium text-slate-600">
                    {course.deliveryMethod === 'NAIROBI_SADI_CAMPUS'
                      ? 'Nairobi SADI Campus'
                      : course.deliveryMethod === 'FACE_TO_FACE'
                        ? 'Pretoria SADI Campus'
                        : course.deliveryMethod === 'ONLINE_SELF_PACED' ||
                            course.deliveryMethod === 'SELF_PACED' ||
                            course.deliveryMethod === 'SELF_PACED_VIDEOS' ||
                            !course.deliveryMethod
                          ? 'Online Self-Paced Courses'
                          : String(course.deliveryMethod).replace(/_/g, ' ')}
                  </td>
                  <td className="p-3 text-slate-500 font-medium">{course.durationDays} Days</td>
                  <td className="p-3 font-mono text-brand-navy font-bold">
                    {course.cpdPoints > 0 ? `${course.cpdPoints} Pts` : '—'}
                    {course.hasHdStream ? (
                      <span className="ml-1 text-[9px] uppercase text-emerald-600 font-black">HD</span>
                    ) : null}
                  </td>
                  <td className="p-3">
                    <input
                      type="number"
                      min="0"
                      defaultValue={course.priceZar ?? 0}
                      onBlur={(e) => {
                        const zar = e.target.value;
                        const usdInput = document.getElementById(`usd-${course.id}`) as HTMLInputElement | null;
                        if (Number(zar) !== Number(course.priceZar)) {
                          saveCoursePrice(course.id, zar, usdInput?.value || String(course.priceUsd ?? 0));
                        }
                      }}
                      className="w-28 px-2 py-1.5 rounded border border-brand-line font-mono font-bold text-emerald-700"
                    />
                  </td>
                  <td className="p-3">
                    <input
                      id={`usd-${course.id}`}
                      type="number"
                      min="0"
                      defaultValue={course.priceUsd ?? 0}
                      onBlur={(e) => {
                        const usd = e.target.value;
                        if (Number(usd) !== Number(course.priceUsd)) {
                          const zarInput = (e.target as HTMLElement).closest('tr')?.querySelector('input[type=number]') as HTMLInputElement | null;
                          saveCoursePrice(course.id, zarInput?.value || String(course.priceZar ?? 0), usd);
                        }
                      }}
                      className="w-24 px-2 py-1.5 rounded border border-brand-line font-mono font-bold text-emerald-700"
                    />
                  </td>
                  <td className="p-3 space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      disabled={savingPriceId === course.id}
                      onClick={() => {
                        const row = document.getElementById(`usd-${course.id}`)?.closest('tr');
                        const inputs = row?.querySelectorAll('input[type=number]');
                        const zar = (inputs?.[0] as HTMLInputElement)?.value || '0';
                        const usd = (inputs?.[1] as HTMLInputElement)?.value || '0';
                        saveCoursePrice(course.id, zar, usd);
                      }}
                      className="px-3 py-1.5 rounded bg-brand-navy text-white font-bold text-[11px] disabled:opacity-50"
                    >
                      {savingPriceId === course.id ? 'Saving…' : 'Save price'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditCourse(course)}
                      className="px-3 py-1.5 rounded bg-white border border-brand-navy/30 text-brand-navy hover:bg-brand-navy/5 font-bold text-[11px] inline-flex items-center gap-1"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={regeneratingCoverId === course.id}
                      onClick={() => regenerateCover(course.id)}
                      className="px-3 py-1.5 rounded bg-slate-100 border border-brand-line text-slate-700 hover:bg-slate-200 font-bold text-[11px] disabled:opacity-50"
                    >
                      {regeneratingCoverId === course.id ? 'Cover…' : 'New cover'}
                    </button>
                    <Link
                      href={`/courses/${course.slug}`}
                      className="px-3 py-1.5 rounded bg-slate-100 border border-brand-line text-slate-700 hover:bg-slate-200 font-bold text-[11px] transition-colors"
                    >
                      View
                    </Link>
                    <button
                      type="button"
                      disabled={deletingCourseId === course.id}
                      onClick={() => deleteCourse(course)}
                      className="px-3 py-1.5 rounded bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 font-bold text-[11px] disabled:opacity-50 inline-flex items-center gap-1"
                    >
                      {deletingCourseId === course.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
