"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface ConfirmDeleteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  /** Name/title of the item being deleted, shown inside the description. */
  itemLabel?: string;
  title?: string;
  description?: string;
  /** True while the delete request is in flight — disables the confirm button and blocks closing. */
  loading?: boolean;
  /** Arabic error message shown when the last delete attempt failed. */
  error?: string;
}

/** Reusable replacement for window.confirm() when deleting a record. */
export function ConfirmDeleteDialog({
  open,
  onOpenChange,
  onConfirm,
  itemLabel,
  title = "تأكيد الحذف",
  description,
  loading = false,
  error,
}: ConfirmDeleteDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={(o) => { if (!loading) onOpenChange(o); }}>
      <AlertDialogContent dir="rtl">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-xl font-bold">{title}</AlertDialogTitle>
          <AlertDialogDescription className="text-gray-600 text-right">
            {description ?? (
              <>
                هل أنت متأكد من الحذف
                {itemLabel ? (
                  <>
                    {" "}
                    <span className="font-semibold text-red-600">{itemLabel}</span>
                  </>
                ) : null}
                ؟ لا يمكن التراجع عن هذه العملية.
              </>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && (
          <p className="text-red-600 text-sm bg-red-50 border border-red-200 rounded px-3 py-2 text-right">
            {error}
          </p>
        )}
        <AlertDialogFooter className="flex flex-row-reverse gap-2">
          <AlertDialogCancel disabled={loading} className="bg-gray-200 hover:bg-gray-300">إلغاء</AlertDialogCancel>
          <AlertDialogAction
            disabled={loading}
            className="bg-red-600 hover:bg-red-700 text-white disabled:opacity-50"
            onClick={(e) => { e.preventDefault(); onConfirm(); }}
          >
            {loading ? "جاري الحذف..." : "حذف"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
