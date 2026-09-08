"use client";

import { useEffect, useRef, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/shared/page-header";
import { authClient } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/auth-client";
import { getAcademicYearLabel, getClassSectionLabel, getSpecializationLabel } from "@/lib/academic";

const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2MB
const ALLOWED_IMAGE_TYPES = ["image/png", "image/jpeg"];

export default function ProfilePage() {
  const { data: session, isPending, refetch } = authClient.useSession();
  const user = session?.user as AuthUser | undefined;

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [imageError, setImageError] = useState("");
  const [imageUploading, setImageUploading] = useState(false);

  const [name, setName] = useState("");

  useEffect(() => {
    if (user?.name) setName(user.name);
  }, [user?.name]);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [profileError, setProfileError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const handleImagePick = () => fileInputRef.current?.click();

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImageError("");

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setImageError("صيغة الصورة غير مدعومة، يرجى استخدام PNG أو JPEG");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setImageError("حجم الصورة يجب ألا يتجاوز 2 ميغابايت");
      return;
    }

    setImageUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("category", "avatar");
      const uploadRes = await fetch("/api/upload", { method: "POST", body: formData });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok) {
        setImageError(uploadData.error ?? "تعذر رفع الصورة");
        return;
      }
      const saveRes = await fetch("/api/profile/avatar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: uploadData.url }),
      });
      if (!saveRes.ok) {
        const saveData = await saveRes.json().catch(() => ({}));
        setImageError(saveData.error ?? "تعذر حفظ الصورة");
        return;
      }
      refetch?.();
    } catch {
      setImageError("حدث خطأ أثناء رفع الصورة");
    } finally {
      setImageUploading(false);
    }
  };

  const handleRemoveImage = async () => {
    setImageError("");
    setImageUploading(true);
    try {
      const res = await fetch("/api/profile/avatar", { method: "DELETE" });
      if (!res.ok) { setImageError("تعذر إزالة الصورة"); return; }
      refetch?.();
    } finally {
      setImageUploading(false);
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setProfileError("الاسم لا يمكن أن يكون فارغاً"); return; }
    setSavingProfile(true);
    setProfileError("");
    setProfileSuccess("");
    try {
      const { error } = await authClient.updateUser({ name: name.trim() });
      if (error) { setProfileError("حدث خطأ أثناء الحفظ"); return; }
      setProfileSuccess("تم حفظ الاسم بنجاح");
      refetch?.();
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword) { setPasswordError("يرجى إدخال كلمة المرور الحالية"); return; }
    if (newPassword.length < 8) { setPasswordError("كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل"); return; }
    if (newPassword !== confirmPassword) { setPasswordError("كلمتا المرور غير متطابقتين"); return; }
    setSavingPassword(true);
    setPasswordError("");
    setPasswordSuccess("");
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword, revokeOtherSessions: false }),
      });
      if (!res.ok) { setPasswordError("كلمة المرور الحالية غير صحيحة"); return; }
      setPasswordSuccess("تم تغيير كلمة المرور بنجاح");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } finally {
      setSavingPassword(false);
    }
  };

  if (isPending || !user) {
    return (
      <div dir="rtl" className="max-w-2xl mx-auto space-y-6">
        <Skeleton className="h-24 w-24 rounded-full mx-auto" />
        <Skeleton className="h-40 w-full rounded-lg" />
      </div>
    );
  }

  const academicFields = [
    user.studentId ? { label: "الرقم الجامعي", value: user.studentId } : null,
    user.academicYear ? { label: "السنة الدراسية", value: getAcademicYearLabel(user.academicYear) } : null,
    user.classSection ? { label: "الشعبة", value: getClassSectionLabel(user.classSection) } : null,
    user.specialization ? { label: "التخصص", value: getSpecializationLabel(user.specialization) } : null,
  ].filter(Boolean) as { label: string; value: string }[];

  return (
    <div dir="rtl" className="max-w-2xl mx-auto space-y-6">
      <PageHeader title="الملف الشخصي" description="عرض وتعديل بيانات حسابك" size="md" />

      <Card className="shadow-sm">
        <CardContent className="flex flex-col items-center gap-3 pt-2">
          <Avatar className="w-24 h-24" size="lg">
            {user.image ? (
              <AvatarImage src={user.image} alt={user.name} />
            ) : (
              <AvatarFallback className="text-2xl">{user.name?.[0] ?? "ط"}</AvatarFallback>
            )}
          </Avatar>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg"
            className="hidden"
            onChange={handleImageChange}
          />

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleImagePick}
              disabled={imageUploading}
            >
              {imageUploading ? "جاري الرفع..." : "تغيير الصورة"}
            </Button>
            {user.image && (
              <Button
                type="button"
                variant="ghost"
                className="text-red-600 hover:text-red-700"
                onClick={handleRemoveImage}
                disabled={imageUploading}
              >
                إزالة الصورة
              </Button>
            )}
          </div>
          {imageError && <p className="text-red-600 text-sm">{imageError}</p>}
          <p className="text-gray-400 text-xs">PNG أو JPEG، بحد أقصى 2 ميغابايت</p>
        </CardContent>
      </Card>

      <Card className="shadow-sm">
        <CardHeader><CardTitle className="text-right">البيانات الأكاديمية</CardTitle></CardHeader>
        <CardContent>
          <div className="space-y-3 text-sm text-gray-700">
            <div className="flex justify-between border-b pb-2">
              <span className="font-semibold">البريد الإلكتروني</span>
              <span>{user.email}</span>
            </div>
            {academicFields.map((f, i) => (
              <div
                key={f.label}
                className={`flex justify-between ${i < academicFields.length - 1 ? "border-b pb-2" : ""}`}
              >
                <span className="font-semibold">{f.label}</span>
                <span>{f.value}</span>
              </div>
            ))}
          </div>
          <p className="text-xs text-gray-400 mt-3">
            لتصحيح البيانات الأكاديمية (السنة، الشعبة، التخصص، الرقم الجامعي) يرجى التواصل مع إدارة الكلية.
          </p>
        </CardContent>
      </Card>

      <Card className="shadow-sm">
        <CardHeader><CardTitle className="text-right">تعديل الاسم</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleProfileSave} className="space-y-3">
            {profileError && <p className="text-red-600 text-sm">{profileError}</p>}
            {profileSuccess && <p className="text-green-600 text-sm">{profileSuccess}</p>}
            <Input value={name} onChange={(e) => setName(e.target.value)} className="text-right" placeholder="الاسم الكامل" />
            <Button type="submit" disabled={savingProfile} className="w-full bg-blue-700 text-white hover:bg-blue-800">
              {savingProfile ? "جاري الحفظ..." : "حفظ الاسم"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="shadow-sm">
        <CardHeader><CardTitle className="text-right">تغيير كلمة المرور</CardTitle></CardHeader>
        <CardContent>
          {passwordError && <p className="text-red-600 text-sm mb-2">{passwordError}</p>}
          {passwordSuccess && <p className="text-green-600 text-sm mb-2">{passwordSuccess}</p>}
          <form onSubmit={handlePasswordSave} className="space-y-3">
            <Input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="text-right" placeholder="كلمة المرور الحالية" />
            <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="text-right" placeholder="كلمة المرور الجديدة" />
            <Input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="text-right" placeholder="تأكيد كلمة المرور الجديدة" />
            <Button type="submit" disabled={savingPassword} className="w-full bg-blue-700 text-white hover:bg-blue-800">
              {savingPassword ? "جاري الحفظ..." : "تغيير كلمة المرور"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
