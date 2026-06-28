"use client";

import { useEffect, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import type { AuthUser } from "@/lib/auth-client";

export default function ProfilePage() {
  const { data: session, refetch } = authClient.useSession();
  const user = session?.user as AuthUser | undefined;

  const [name, setName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [profileError, setProfileError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (user?.name) setName(user.name);
  }, [user?.name]);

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

  if (!user) {
    return <div dir="rtl" className="p-6 text-gray-500">جاري التحميل...</div>;
  }

  return (
    <div dir="rtl" className="max-w-xl mx-auto space-y-6">

      {/* صورة الطالب */}
      <div className="bg-white shadow p-6 rounded-lg text-right space-y-6">
        <div className="flex flex-col items-center gap-3">
          <Avatar className="w-24 h-24">
            {user.image ? <AvatarFallback>{user.name?.[0] ?? "S"}</AvatarFallback> : <AvatarFallback>{user.name?.[0] ?? "S"}</AvatarFallback>}
          </Avatar>
          <h2 className="text-2xl font-bold text-blue-800">الملف الشخصي</h2>
        </div>

        {/* بيانات للقراءة فقط */}
        <div className="space-y-3 text-sm text-gray-700">
          <div className="flex justify-between border-b pb-2">
            <span className="font-semibold">البريد الإلكتروني</span>
            <span>{user.email}</span>
          </div>
          {user.studentId && (
            <div className="flex justify-between border-b pb-2">
              <span className="font-semibold">الرقم الجامعي</span>
              <span>{user.studentId}</span>
            </div>
          )}
          {user.academicYear && (
            <div className="flex justify-between border-b pb-2">
              <span className="font-semibold">السنة الدراسية</span>
              <span>{user.academicYear}</span>
            </div>
          )}
          {user.classSection && (
            <div className="flex justify-between">
              <span className="font-semibold">الشعبة</span>
              <span>{user.classSection}</span>
            </div>
          )}
        </div>

        {/* تعديل الاسم */}
        <form onSubmit={handleProfileSave} className="space-y-3">
          <h3 className="font-semibold text-blue-900">تعديل الاسم</h3>
          {profileError && <p className="text-red-600 text-sm">{profileError}</p>}
          {profileSuccess && <p className="text-green-600 text-sm">{profileSuccess}</p>}
          <Input value={name} onChange={(e) => setName(e.target.value)} className="text-right" placeholder="الاسم الكامل" />
          <Button type="submit" disabled={savingProfile} className="w-full bg-blue-700 text-white hover:bg-blue-800">
            {savingProfile ? "جاري الحفظ..." : "حفظ الاسم"}
          </Button>
        </form>
      </div>

      {/* تغيير كلمة المرور */}
      <div className="bg-white shadow p-6 rounded-lg space-y-3">
        <h3 className="font-semibold text-blue-900">تغيير كلمة المرور</h3>
        {passwordError && <p className="text-red-600 text-sm">{passwordError}</p>}
        {passwordSuccess && <p className="text-green-600 text-sm">{passwordSuccess}</p>}
        <form onSubmit={handlePasswordSave} className="space-y-3">
          <Input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="text-right" placeholder="كلمة المرور الحالية" />
          <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="text-right" placeholder="كلمة المرور الجديدة" />
          <Input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="text-right" placeholder="تأكيد كلمة المرور الجديدة" />
          <Button type="submit" disabled={savingPassword} className="w-full bg-blue-700 text-white hover:bg-blue-800">
            {savingPassword ? "جاري الحفظ..." : "تغيير كلمة المرور"}
          </Button>
        </form>
      </div>
    </div>
  );
}
