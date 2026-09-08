/**
 * Central policy for every file the app accepts. Nothing here trusts the
 * client: the declared `file.type` is treated as a hint only — the actual
 * bytes are sniffed (magic-number check) before anything is written to
 * disk, and the stored file's extension is derived solely from that
 * sniffed, allow-listed MIME type — never from the client-supplied
 * filename, which is untrusted input and the classic path-traversal vector
 * (`"a.jpg/../../../evil"` style names).
 */
import type { UserRole } from "@/lib/roles";

export const UPLOAD_CATEGORIES = [
  "avatar",
  "lecture",
  "material",
  "assignment_prompt",
  "assignment_submission",
] as const;
export type UploadCategory = (typeof UPLOAD_CATEGORIES)[number];

export function isUploadCategory(value: unknown): value is UploadCategory {
  return typeof value === "string" && (UPLOAD_CATEGORIES as readonly string[]).includes(value);
}

// Magic-number signatures for every MIME type this app will ever accept.
// `text/plain` has no reliable magic number, so it's verified instead by
// confirming the bytes are free of control characters / null bytes (i.e.
// "looks like text"), not by a signature.
const ZIP_CONTAINER_MIME_TYPES = ["application/zip", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];

const SIMPLE_SIGNATURES: { mimeType: string; extension: string; magic: number[] }[] = [
  { mimeType: "image/png", extension: "png", magic: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { mimeType: "image/jpeg", extension: "jpg", magic: [0xff, 0xd8, 0xff] },
  { mimeType: "application/pdf", extension: "pdf", magic: [0x25, 0x50, 0x44, 0x46] }, // "%PDF"
  { mimeType: "application/msword", extension: "doc", magic: [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1] },
];
const ZIP_MAGIC = [0x50, 0x4b, 0x03, 0x04]; // "PK\x03\x04" — shared by .zip and .docx (both are ZIP containers)

function matchesMagic(buffer: Buffer, magic: number[]): boolean {
  if (buffer.length < magic.length) return false;
  for (let i = 0; i < magic.length; i++) {
    if (buffer[i] !== magic[i]) return false;
  }
  return true;
}

function looksLikeText(buffer: Buffer): boolean {
  const sample = buffer.subarray(0, Math.min(buffer.length, 4096));
  for (const byte of sample) {
    // Allow tab/newline/carriage-return; reject other control bytes and NUL.
    if (byte === 0x09 || byte === 0x0a || byte === 0x0d) continue;
    if (byte < 0x20 || byte === 0x7f) return false;
  }
  return true;
}

/**
 * Sniffs the real file content and returns the one allow-listed MIME type +
 * safe extension it actually matches, restricted to `allowedMimeTypes`.
 * Returns null if the bytes don't match anything on the allow-list — this
 * is what a spoofed/blank Content-Type or a renamed executable fails.
 */
export function sniffAllowedType(
  buffer: Buffer,
  declaredType: string,
  allowedMimeTypes: readonly string[]
): { mimeType: string; extension: string } | null {
  for (const sig of SIMPLE_SIGNATURES) {
    if (allowedMimeTypes.includes(sig.mimeType) && matchesMagic(buffer, sig.magic)) {
      return { mimeType: sig.mimeType, extension: sig.extension };
    }
  }

  // .docx and .zip are indistinguishable by magic bytes alone (both are ZIP
  // containers) — the declared type only picks *which* of the two allowed
  // candidates this is, it never grants access to a type whose bytes didn't
  // match a ZIP container in the first place.
  if (matchesMagic(buffer, ZIP_MAGIC) && ZIP_CONTAINER_MIME_TYPES.includes(declaredType) && allowedMimeTypes.includes(declaredType)) {
    return { mimeType: declaredType, extension: declaredType === "application/zip" ? "zip" : "docx" };
  }

  if (allowedMimeTypes.includes("text/plain") && looksLikeText(buffer)) {
    return { mimeType: "text/plain", extension: "txt" };
  }
  return null;
}

export interface UploadCategoryRule {
  allowedRoles: UserRole[];
  allowedMimeTypes: string[];
  maxBytes: number;
}

const DOCUMENT_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/zip",
  "text/plain",
];

export const UPLOAD_CATEGORY_RULES: Record<UploadCategory, UploadCategoryRule> = {
  // Any authenticated user may set their own avatar — images only, small cap.
  avatar: {
    allowedRoles: ["student", "teacher", "assistant", "supervisor", "admin"],
    allowedMimeTypes: ["image/png", "image/jpeg"],
    maxBytes: 2 * 1024 * 1024, // 2MB
  },
  lecture: {
    allowedRoles: ["teacher", "assistant"],
    allowedMimeTypes: DOCUMENT_TYPES,
    maxBytes: 20 * 1024 * 1024, // 20MB
  },
  material: {
    allowedRoles: ["teacher", "assistant"],
    allowedMimeTypes: DOCUMENT_TYPES,
    maxBytes: 20 * 1024 * 1024,
  },
  assignment_prompt: {
    allowedRoles: ["teacher", "assistant"],
    allowedMimeTypes: DOCUMENT_TYPES,
    maxBytes: 20 * 1024 * 1024,
  },
  // Students only ever upload their own submission — never a prompt/lecture.
  assignment_submission: {
    allowedRoles: ["student"],
    allowedMimeTypes: DOCUMENT_TYPES,
    maxBytes: 20 * 1024 * 1024,
  },
};
